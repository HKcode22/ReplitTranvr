import test from "node:test";
import assert from "node:assert/strict";
import {productionActors} from "../server/collection/roles.mjs";
import {readonlyCatalogSql,readonlyMembershipSql,inspectExistingRoleCatalog,summarizeExistingRoleCatalog,compareCandidateWorkspaceEndpoint,conventionalPgBouncerEndpoint} from "../scripts/uv022-readonly-role-catalog.mjs";
const all=[...new Set(Object.values(productionActors).flatMap(x=>[x.group,...(x.login?[x.login]:[])]))];
const row=n=>({rolname:n,rolcanlogin:true,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolreplication:false,rolbypassrls:false});
const tls={encrypted:true,authorized:true};
const exactMembers=Object.entries(productionActors).filter(([_,x])=>x.login&&x.login!==x.group).map(([actor,x])=>({actor,login:x.login,role_group:x.group,set_option:true,inherit_option:false,admin_option:false}));
test("actual allowlisted production roles are reported by names only",()=>{
 const r=summarizeExistingRoleCatalog(all.map(row),{versionNum:160012,tls:true},exactMembers,tls);
 assert.equal(r.postgresql16,true);assert.equal(r.connectedViaTls,true);
 assert.equal(r.clientTlsEncrypted,true);assert.equal(r.clientCertificateAuthorized,true);
 assert.equal(r.tlsDisposition,"END_TO_END_TLS_OBSERVED");
 assert.equal(r.status,"UV022_WORKSPACE_ROLE_CATALOG_NOT_PRODUCTION_PROOF");
 assert.equal(r.catalogScope,"DEVELOPMENT");
 assert.equal(r.expectedLoginGroupSetMembershipFound.length,exactMembers.length);
 assert.deepEqual(r.expectedLoginGroupSetMembershipMissingOrInvalid,[]);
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
test("development Helium may show backend TLS false; cannot be treated as a production security failure or proof",()=>{
 const dev=summarizeExistingRoleCatalog(all.map(row),{versionNum:160009,tls:false},exactMembers,{encrypted:false,authorized:false});
 assert.equal(dev.catalogScope,"DEVELOPMENT");
 assert.equal(dev.status,"UV022_WORKSPACE_ROLE_CATALOG_NOT_PRODUCTION_PROOF");
 assert.equal(dev.rolesObserved,all.length);
 assert.equal(dev.productionDatabaseIdentityIndependentlyProven,false);
});
test("explicit production scope fails closed on TLS or intermediate proxy ambiguity despite all existing groups",()=>{
 const plain=summarizeExistingRoleCatalog(all.map(row),{versionNum:160009,tls:false},exactMembers,{encrypted:false,authorized:false},"PRODUCTION");
 assert.equal(plain.status,"UV022_PRODUCTION_ROLE_CATALOG_TLS_OR_VERSION_NO_GO");
 assert.equal(plain.connectedViaTls,false);
 assert.equal(plain.tlsDisposition,"TRANSPORT_TLS_NOT_PROVEN");
 assert.equal(plain.rolesObserved,all.length);
 const proxied=summarizeExistingRoleCatalog(all.map(row),{versionNum:160009,tls:false},exactMembers,tls,"PRODUCTION");
 assert.equal(proxied.tlsDisposition,"CLIENT_TLS_DATABASE_BACKEND_UNVERIFIED_POSSIBLE_PROXY");
 assert.equal(proxied.status,"UV022_PRODUCTION_ROLE_CATALOG_TLS_OR_VERSION_NO_GO");
 assert.equal(proxied.protectedStartupCommissioned,false);
});
test("malformed, contradictory and unexpected catalog memberships are rejected or reported without grant",()=>{
 const foreign={...exactMembers[0],role_group:"not_reviewed_group"};
 assert.throws(()=>summarizeExistingRoleCatalog([], {versionNum:160009,tls:true},[foreign],tls),/MEMBERSHIP_SHAPE/);
 assert.throws(()=>summarizeExistingRoleCatalog([], {versionNum:160009,tls:true},
  [exactMembers[0],exactMembers[0]],tls),/MEMBERSHIP_DUPLICATE/);
 const malformed={...exactMembers[0],set_option:"true"};
 assert.throws(()=>summarizeExistingRoleCatalog([], {versionNum:160009,tls:true},[malformed],tls),/MEMBERSHIP_SHAPE/);
 const bad=summarizeExistingRoleCatalog(all.map(row),{versionNum:160009,tls:true},
  [{...exactMembers[0],inherit_option:true}],tls);
 assert(bad.expectedLoginGroupSetMembershipMissingOrInvalid.includes(exactMembers[0].actor));
 assert.equal(bad.roleMembershipVerified,false);
});
test("only one read-only transaction, three catalog SELECTs and explicit rollback",async()=>{
 const calls=[],connect=async()=>({connection:{stream:{encrypted:true,authorized:true}},query:async(sql,params)=>{calls.push([sql,params]);
  if(sql.startsWith("SELECT current_setting"))return {rowCount:1,rows:[{version_num:160004,tls:true}]};
  if(sql===readonlyCatalogSql||sql===readonlyMembershipSql)return {rowCount:0,rows:[]};
  return {rowCount:0,rows:[]};
 },end:async()=>{calls.push(["CLOSE"])}});
 const r=await inspectExistingRoleCatalog({connect});
 assert.equal(r.rolesObserved,0);
 assert.deepEqual(calls.map(x=>x[0]),["BEGIN TRANSACTION READ ONLY","SET LOCAL statement_timeout='8000ms'",
  "SELECT current_setting('server_version_num')::int AS version_num, EXISTS (SELECT 1 FROM pg_catalog.pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl) AS tls",
  readonlyCatalogSql,readonlyMembershipSql,"ROLLBACK","CLOSE"]);
 assert.equal(calls[3][1].length,1);
 assert.equal(calls[4][1].length,2);
 assert.equal(r.clientTlsEncrypted,true);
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

test("production TLS + named membership are still just read-only evidence, not production admission",()=>{
 const r=summarizeExistingRoleCatalog(all.map(row),{versionNum:160009,tls:true},exactMembers,tls,"PRODUCTION");
 assert.equal(r.status,"UV022_PRODUCTION_ROLE_CATALOG_READONLY_NOT_COMMISSIONED");
 assert.equal(r.productionDatabaseIdentityIndependentlyProven,false);
 assert.equal(r.roleMembershipVerified,false);
 assert.equal(r.protectedStartupCommissioned,false);
});
test("unsupported catalog scope never falls back to development or commissioned",()=>{
 assert.throws(()=>summarizeExistingRoleCatalog(all.map(row),{versionNum:160009,tls:true},exactMembers,tls,"OTHER"),/CATALOG_SCOPE/);
});

test("owner typed production URL is privately compared to Replit workspace URL, no contents leak",()=>{
 const prod="postgresql://operator:top-secret@production.example.net:5432/fids?sslmode=require";
 const other="postgresql://other:different@production.example.net:5432/fids?sslmode=verify-full";
 const diff="postgresql://operator:top-secret@another.example.net:5432/fids?sslmode=require";
 const same=compareCandidateWorkspaceEndpoint(prod,other);
 assert.equal(same.comparable,true);
 assert.equal(same.identicalHostAndDb,true);
 const redacted=JSON.stringify(same);
 assert(!redacted.includes("operator"));assert(!redacted.includes("top-secret"));
 assert(!redacted.includes("production.example.net"));
 assert.equal(compareCandidateWorkspaceEndpoint(prod,diff).identicalHostAndDb,false);
 const unknown=compareCandidateWorkspaceEndpoint(prod,"");
 assert.equal(unknown.comparable,false);
 assert.equal(unknown.identicalHostAndDb,null);
});
test("production candidate matching workspace is flagged but does not invent independent identity",()=>{
 const same=compareCandidateWorkspaceEndpoint(
  "postgresql://u:p@example.net/database?sslmode=require",
  "postgresql://u:different@example.net/database?sslmode=require");
 const x=summarizeExistingRoleCatalog(all.map(row),{versionNum:160000,tls:false},exactMembers,tls,"PRODUCTION",same);
 assert.equal(x.workspaceEndpointCollisionRequiresOwnerReview,true);
 assert.equal(x.backendTlsProxyOrTerminalHopUnverified,true);
 assert.equal(x.productionDatabaseIdentityIndependentlyProven,false);
 assert.equal(x.protectedStartupCommissioned,false);
});

test("known Replit/Neon transaction pooler is visible as boolean without revealing its hostname",()=>{
 const raw="postgresql://owner:secret@ep-demo-pooler.neon.tech/travnr?sslmode=require";
 assert.equal(conventionalPgBouncerEndpoint(raw),true);
 assert.equal(conventionalPgBouncerEndpoint(raw.replace("-pooler","")),false);
 assert.equal(conventionalPgBouncerEndpoint("invalid"),null);
});

test("real Neon direct proxy terminates verified TLS before PG16 without declaring unsafe transport",()=>{
 const host="ep-authentic.eu-west-1.aws.neon.tech";
 const snap=summarizeExistingRoleCatalog(all.map(row),{versionNum:160016,tls:false},
  exactMembers,{encrypted:true,authorized:true},"PRODUCTION",null,host);
 assert.equal(snap.postgresql16,true);
 assert.equal(snap.status,"UV022_PRODUCTION_ROLE_CATALOG_READONLY_NOT_COMMISSIONED");
 assert.equal(snap.documentedNeonDirectTlsTerminationObserved,true);
 assert.equal(snap.tlsDisposition,"NEON_DIRECT_CERTIFIED_CLIENT_TLS_BACKEND_PROXY_TERMINATED");
 assert.equal(snap.dbBackendTlsObserved,false);
 assert.equal(snap.protectedStartupCommissioned,false);
 assert.equal(snap.productionDatabaseIdentityIndependentlyProven,false);
 const pooled=summarizeExistingRoleCatalog(all.map(row),{versionNum:160016,tls:false},
  exactMembers,{encrypted:true,authorized:true},"PRODUCTION",null,
  "ep-authentic-pooler.eu-west-1.aws.neon.tech");
 assert.equal(pooled.status,"UV022_PRODUCTION_ROLE_CATALOG_TLS_OR_VERSION_NO_GO");
 assert.equal(pooled.documentedNeonDirectTlsTerminationObserved,false);
 const untrusted=summarizeExistingRoleCatalog(all.map(row),{versionNum:160016,tls:false},
  exactMembers,{encrypted:false,authorized:true},"PRODUCTION",null,host);
 assert.equal(untrusted.status,"UV022_PRODUCTION_ROLE_CATALOG_TLS_OR_VERSION_NO_GO");
});
