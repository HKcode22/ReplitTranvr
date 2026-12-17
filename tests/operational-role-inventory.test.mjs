
import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {productionActors} from "../server/collection/roles.mjs";
import {protectedLaneRoleAliases,protectedRoleActorAliases} from "../server/collection/protected-runtime.mjs";
import {runtimeLaneNames} from "../server/collection/runtime.mjs";

test("C009/S009: actual protected SOURCE/PRE/POST/retention actor map is one immutable operational inventory",()=>{
 const map=protectedLaneRoleAliases;
 assert.deepEqual(Object.keys(map),["SOURCE","PREPARE","PRE","POST_ACQUIRE","POST_RECOVER","PRIMARY_RETENTION","PRIVATE_RETENTION"]);
 for(const [lane,aliases] of Object.entries(map)){
  assert.ok(Object.isFrozen(aliases));
  assert.ok(runtimeLaneNames.includes(lane));
  assert.equal(aliases.length,new Set(aliases).size);
  for(const alias of aliases){
   assert.ok(Object.hasOwn(protectedRoleActorAliases,alias));
   assert.ok(Object.hasOwn(productionActors,protectedRoleActorAliases[alias]));
  }
 }
 assert.deepEqual(map.SOURCE,["SOURCE_WRITE","DAY_READER","HTTP_RECEIPT_READER"]);
 assert.deepEqual(map.PRE,["DAY_READER","PRE_WRITER","SOURCE_READ","FRAGMENT_READER"]);
 assert.deepEqual(map.POST_ACQUIRE,["SOURCE_WRITE","POST_REVIEW","POST_RESERVE","HTTP_RECEIPT_READER","DAY_READER"]);
 assert.deepEqual(map.POST_RECOVER,["DAY_READER","SOURCE_READ"]);
 assert.deepEqual(map.PRIMARY_RETENTION,["PRIMARY_WRITER","PRIMARY_READER"]);
 assert.deepEqual(map.PRIVATE_RETENTION,["PRIVATE_WRITER","PRIVATE_READER"]);
 assert.ok(Object.isFrozen(map));
});
test("C009/S009: offline operator inventory lists actual actor bindings without credential or commissioning claim",()=>{
 const cmd=spawnSync(process.execPath,["scripts/uv022-operator-audit.mjs","--inventory"],{
  encoding:"utf8",env:{PATH:process.env.PATH??"",LANG:"C",HOME:process.env.HOME??""}
 });
 assert.equal(cmd.status,0,cmd.stderr);
 const out=JSON.parse(cmd.stdout);
 assert.equal(out.status,"UV022_OFFLINE_RUNTIME_INVENTORY");
 assert.deepEqual(out.lanes,runtimeLaneNames);
 assert.deepEqual(out.coreLaneRoleBindings.SOURCE.map(x=>x.alias),protectedLaneRoleAliases.SOURCE);
 assert.deepEqual(out.coreLaneRoleBindings.POST_ACQUIRE.map(x=>x.actor),protectedLaneRoleAliases.POST_ACQUIRE.map(a=>protectedRoleActorAliases[a]));
 assert.ok(out.modeDependentLanes.includes("PRE_REVIEW"));
 assert.ok(out.modeDependentLanes.includes("WEATHER"));
 assert.ok(out.modeDependentLanes.includes("ADS_B"));
 assert.equal(out.contractCommissioningVerified,false);
 assert.equal(out.roleGrantCreated,false);
 assert.equal(out.liveStartupEnabled,false);
 assert.equal(out.providerCalls,0);assert.equal(out.databaseWrites,0);
 assert.ok(!/postgresql:\/\//i.test(cmd.stdout));
 assert.ok(!/password|dsn|secret/i.test(cmd.stdout));
});
