import test from "node:test";
import assert from "node:assert/strict";
import {productionActors} from "../server/collection/roles.mjs";
import {readonlyCatalogSql,inspectExistingRoleCatalog,summarizeExistingRoleCatalog} from "../scripts/uv022-readonly-role-catalog.mjs";
const all=[...new Set(Object.values(productionActors).flatMap(x=>[x.group,...(x.login?[x.login]:[])]))];
const row=n=>({rolname:n,rolcanlogin:true,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolreplication:false,rolbypassrls:false});
test("actual allowlisted production roles are reported by names only",()=>{
 const r=summarizeExistingRoleCatalog(all.map(row),{versionNum:160012,tls:true});
 assert.equal(r.postgresql16,true);assert.equal(r.connectedViaTls,true);
 assert.equal(r.rolesObserved,all.length);assert.deepEqual(r.actorGroupsMissing,[]);
 assert.deepEqual(r.requiredNamedLoginsMissing,[]);
 assert.equal(r.roleMembershipVerified,false);assert.equal(r.reviewedRolePlanConfigured,false);
 assert.equal(r.databaseWrites,0);assert.equal(r.paidGoGranted,false);
});
test("missing installed actors differ from missing reviewed role-plan approval",()=>{
 const r=summarizeExistingRoleCatalog([], {versionNum:160000,tls:true});
 assert.equal(r.rolesObserved,0);assert(r.actorGroupsMissing.includes("SOURCE"));
 assert.equal(r.reviewedRolePlanConfigured,false);
 assert.equal(r.functionGrantsVerified,false);
});
test("conflicting or unknown SQL rows refuse inventing catalog evidence",()=>{
 assert.throws(()=>summarizeExistingRoleCatalog([row("not_an_expected_actor")],{versionNum:160001,tls:true}),/RESULT_SHAPE/);
 assert.throws(()=>summarizeExistingRoleCatalog([row(all[0]),row(all[0])],{versionNum:160001,tls:true}),/RESULT_SHAPE/);
 assert.throws(()=>summarizeExistingRoleCatalog([{...row(all[0]),rolsuper:"yes"}],{versionNum:160001,tls:true}),/RESULT_SHAPE/);
});
test("elevated observed group attributes flagged, not misclassified as launch authority",()=>{
 const r=summarizeExistingRoleCatalog([{...row(productionActors.SOURCE.group),rolsuper:true}],{versionNum:160000,tls:true});
 assert(r.elevatedGroupAttributesObserved.includes("SOURCE"));
 assert.equal(r.protectedStartupCommissioned,false);
});
test("only one read-only transaction, two catalog SELECTs and explicit rollback",async()=>{
 const calls=[],connect=async()=>({query:async(sql,params)=>{calls.push([sql,params]);
  if(sql.startsWith("SELECT current_setting"))return {rowCount:1,rows:[{version_num:160004,tls:true}]};
  if(sql===readonlyCatalogSql)return {rowCount:0,rows:[]};
  return {rowCount:0,rows:[]};
 },end:async()=>{calls.push(["CLOSE"])}});
 const r=await inspectExistingRoleCatalog({connect});
 assert.equal(r.rolesObserved,0);
 assert.deepEqual(calls.map(x=>x[0]),["BEGIN TRANSACTION READ ONLY","SET LOCAL statement_timeout='8000ms'",
  "SELECT current_setting('server_version_num')::int AS version_num, EXISTS (SELECT 1 FROM pg_catalog.pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl) AS tls",
  readonlyCatalogSql,"ROLLBACK","CLOSE"]);
 assert.equal(calls[3][1].length,1);
});
test("catalog failures still rollback, close, and never grant or write",async()=>{
 const calls=[],connect=async()=>({query:async(sql)=>{calls.push(sql);
  if(sql==="BEGIN TRANSACTION READ ONLY")return {};
  if(sql.startsWith("SELECT current_setting"))throw Error("fixture private credential");
  return {};
 },end:async()=>calls.push("CLOSE")});
 await assert.rejects(inspectExistingRoleCatalog({connect}),/fixture private credential/);
 assert(calls.includes("ROLLBACK"));assert(calls.includes("CLOSE"));
 assert(!calls.some(x=>/\b(?:CREATE|GRANT|INSERT|UPDATE|DELETE|ALTER)\b/.test(x)));
});
