import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {inspectProductionSourceStorageReadOnly} from "../server/collection/production.mjs";
import {inspectProductionPreQueueReadOnly} from "../server/collection/pre-queue.mjs";
import {observeExistingActorSessions,EXISTING_ACTORS_CONFIRM} from "../scripts/uv022-branch-existing-actors-readonly.mjs";

// Exact code-visible, never an independently reviewed plan or SQL grant.
const sourceBody=(()=>{
 const src=readFileSync("server/collection/production.mjs","utf8");
 const match=src.match(/const expected="(BEGIN IF NEW.source_type = 'fids'[\s\S]*?)";\n  return typeof t.prosrc/);
 assert(match,"original SOURCE storage trigger code pin intact");
 return match[1];
})();
const goodSourceTrigger=()=>({prosrc:sourceBody,prosecdef:true,
 proconfig:["search_path=pg_catalog, pg_temp"],owned:true,exact_trigger:true,
 attached:1,direct_execute:false,direct_insert:false,
 direct_update:false,direct_delete:false,seq:true});
const goodSourceShape=()=>({modern:true,exact_index:true,custody:true});
const goodSourceIdentity=()=>({db:"replitdb",role:"phase5_fids_source_prod_20261107",
 login:"phase5_p5_source_login_20261108",ver:160002,ro:"on",
 now:new Date("2026-12-22T07:00:00.000Z"),rolsuper:false,rolcreaterole:false,
 rolbypassrls:false,rolcreatedb:false});
function makeSource({trigger={},shape={},identity={},throwAt=""}={}){
 const calls=[],released=[];
 const c={connectionParameters:{database:"replitdb"},
  async query(q){
   calls.push(q);
   if(q.includes("current_database() AS db"))return {rowCount:1,rows:[{...goodSourceIdentity(),...identity}]};
   if(q.includes("phase5_fids_original_binding_v39']) n")){
    if(throwAt==="shape")throw Error("secret not to print");
    return {rowCount:1,rows:[{...goodSourceShape(),...shape}]};
   }
   if(q.includes("FROM pg_proc p WHERE p.oid=")){
    if(throwAt==="trigger")throw Error("private trigger error");
    return {rowCount:1,rows:[{...goodSourceTrigger(),...trigger}]};
   }
   return {rowCount:0,rows:[]};
  },
  release(destroy){released.push(destroy)}
 };
 return {calls,released,pool:{async connect(){return c}}};
}
test("S085 SOURCE uses actual runtime storage guard in strictly READ ONLY transaction, no provider or independent review claimed",async()=>{
 const q=makeSource(),result=await inspectProductionSourceStorageReadOnly({pool:q.pool});
 assert.equal(result.status,"EXISTING_SOURCE_CODE_VISIBLE_STORAGE_MATCH_NOT_APPROVAL");
 assert.equal(result.independentlyReviewedRolePlan,false);
 assert.equal(result.paidGo,false);assert.equal(result.databaseWrites,0);assert.equal(result.providerCalls,0);
 assert(q.calls[0].startsWith("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"));
 assert.equal(q.calls.at(-1),"ROLLBACK");
 assert.deepEqual(q.released,[true]);
 assert(q.calls.every(v=>!/(INSERT INTO|UPDATE clean|DELETE FROM|CREATE ROLE|GRANT ALL)/i.test(v)));
});
test("S085 SOURCE source-index/custody/trigger/session drift holds rather than claiming reviewed SQL",async()=>{
 for(const candidate of [
  {shape:{modern:false}}, {shape:{exact_index:false}}, {shape:{custody:false}},
  {trigger:{prosrc:"BEGIN RETURN NEW; END"}},{trigger:{prosecdef:false}},
  {trigger:{exact_trigger:false}},{trigger:{direct_insert:true}},
  {trigger:{seq:false}},{identity:{role:"wrong_login"}},
  {throwAt:"shape"},{throwAt:"trigger"}
 ]){
  const q=makeSource(candidate),v=await inspectProductionSourceStorageReadOnly({pool:q.pool});
  assert.equal(v.status,"EXISTING_SOURCE_CODE_VISIBLE_STORAGE_HOLD");
  assert.equal(v.paidGo,false);assert.deepEqual(q.released,[true]);
 }
});
const preFunctions=[
 "clean.phase5_cd_claim_signed_roster_v39(text[],text[],text,integer,integer)",
 "clean.phase5_cd_mark_write_started_v39(bigint,text,bigint)",
 "clean.phase5_cd_ack_verified_v39(bigint,text,bigint,bigint,text)",
 "clean.phase5_cd_claim_due_v39(text,integer,integer)",
 "clean.phase5_cd_claim_signed_roster_prospective_v39(text[],text[],text,text,text,text,text,text,integer,integer)",
 "clean.phase5_cd_pre_timing_profile_matches_v39(text,text,text,text,text)"
];
function makePre({badFn={},badGrant={},identity={},fail=""}={}){
 const calls=[],released=[];
 const c={connectionParameters:{database:"replitdb"},async query(q,params){
  calls.push(q);
  if(q.includes("current_database() db"))return {rowCount:1,rows:[{
   db:"replitdb",actor:"phase5_fids_pre_writer_prod_20261107",
   login:"phase5_p30_pre_login_20261107",ver:160005,ro:"on",
   replica:false,now:new Date("2026-12-22T07:00:00.000Z"),
   rolsuper:false,rolcreaterole:false,rolcreatedb:false,
   rolbypassrls:false,rolinherit:false,rolreplication:false,rolcanlogin:true,
   ...identity
  }]};
  if(q.includes("FROM unnest($1::text[]) AS x(sig) JOIN pg_proc")){
   if(fail==="functions")throw Error("hidden SQL error");
   assert.deepEqual(params[0],preFunctions);
   const rows=preFunctions.map((sig,i)=>({sig,
    owner:"phase5_cd_queue_function_owner_v39",prosecdef:true,
    allowed:i!==3,public_allowed:false,proconfig:["search_path=pg_catalog,pg_temp"]}));
   Object.assign(rows[0],badFn);
   return {rowCount:rows.length,rows}
  }
  if(q.includes("phase5_fids_physical_attempt_v39','INSERT")){
   return {rowCount:1,rows:[{
    task_insert:false,task_update:false,task_delete:false,paid_insert:false,
    ...badGrant
   }]};
  }
  return {rowCount:0,rows:[]}
 },release(destroy){released.push(destroy)}};
 return {calls,released,pool:{async connect(){return c}}};
}
test("S085 PRE examines native prospective queue signatures and negative direct grants in read-only transaction, never authorizes science",async()=>{
 const q=makePre(),v=await inspectProductionPreQueueReadOnly({pool:q.pool});
 assert.equal(v.status,"EXISTING_PRE_CODE_VISIBLE_QUEUE_MATCH_NOT_APPROVAL");
 assert.equal(v.bodyHashesIndependentlyReviewed,false);
 assert.equal(v.paidGo,false);assert.equal(v.databaseWrites,0);
 assert(q.calls[0].startsWith("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"));
 assert.equal(q.calls.at(-1),"ROLLBACK");
 assert.deepEqual(q.released,[true]);
});
test("S085 PRE wrong function owner, EXECUTE, PUBLIC, direct grants or SQL errors hold",async()=>{
 for(const input of [
  {badFn:{owner:"wrong_owner"}},{badFn:{allowed:false}},
  {badFn:{public_allowed:true}},{badFn:{prosecdef:false}},
  {badFn:{proconfig:["search_path=public"]}},
  {badGrant:{task_insert:true}},{badGrant:{paid_insert:true}},
  {identity:{ro:"off"}},{fail:"functions"}
 ]){
  const q=makePre(input),v=await inspectProductionPreQueueReadOnly({pool:q.pool});
  assert.equal(v.status,"EXISTING_PRE_CODE_VISIBLE_QUEUE_HOLD");
  assert.equal(v.paidGo,false);assert.equal(v.databaseWrites,0);
  assert.deepEqual(q.released,[true]);
 }
});
test("S085 six-actor census preserves SOURCE/PRE separate code-visible results, without any reviewed role plan",async()=>{
 const code="a".repeat(40),fixture={
  GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
  GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
  GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/phase6b/uv022-clean-restart",
  GITHUB_JOB:"protected-branch-existing-actors-readonly",GITHUB_EVENT_NAME:"workflow_dispatch",
  GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"51001129702",GITHUB_SHA:code,
  UV022_EXISTING_ACTORS_CONFIRM:EXISTING_ACTORS_CONFIRM,
  ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",
  V39_P5_SOURCE_DATABASE_URL:"postgresql://phase5_p5_source_login_20261108:private@ep-example.neon.tech/replitdb?sslmode=require",
  P5_V39_PRE_DATABASE_URL:"postgresql://phase5_p30_pre_login_20261107:private@ep-example.neon.tech/replitdb?sslmode=require"
 };
 const first={SOURCE:0,PRE:0};
 const observed=await observeExistingActorSessions(fixture,code,{createPool:({actor})=>{
  assert(["SOURCE","PRE"].includes(actor));
  const mock=actor==="SOURCE"?makeSource():makePre();
  return {async connect(){
   first[actor]++;
   if(first[actor]===1)return {
    async query(q){
     assert.equal(q,"SELECT current_user AS actor,session_user AS login");
     return {rowCount:1,rows:[{
      actor:actor==="SOURCE"?"phase5_fids_source_prod_20261107":"phase5_fids_pre_writer_prod_20261107",
      login:actor==="SOURCE"?"phase5_p5_source_login_20261108":"phase5_p30_pre_login_20261107"
     }]};
    },release(destroy){assert.equal(destroy,true)}
   };
   return mock.pool.connect();
  },async end(){}}
 }});
 assert.equal(observed.observed,2);assert.equal(observed.missing,4);
 assert.equal(observed.actors[0].runtimeCodeVisibleSqlCatalog.status,"EXISTING_SOURCE_CODE_VISIBLE_STORAGE_MATCH_NOT_APPROVAL");
 assert.equal(observed.actors[3].runtimeCodeVisibleSqlCatalog.status,"EXISTING_PRE_CODE_VISIBLE_QUEUE_MATCH_NOT_APPROVAL");
 assert.equal(observed.fullContractAndEndpointCommissioningProven,false);
 assert.equal(observed.paidGo,false);
 assert.doesNotMatch(JSON.stringify(observed),/postgresql:\/\/|private@/);
});
test("S085 exact protected no-paid workflow gate and existing Stage B approvals unchanged",()=>{
 const src=readFileSync("scripts/uv022-branch-existing-actors-readonly.mjs","utf8");
 assert(src.includes("inspectProductionSourceStorageReadOnly"));
 assert(src.includes("inspectProductionPreQueueReadOnly"));
 assert(!src.includes("UV022_PROTECTED_ROLE_PLAN_BASE64"));
 const wf=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 const owner=readFileSync("AGENTS.md","utf8");
 if(/^name: UV022 clean-branch scoped operations \(STOP DEFAULT\)$/m.test(wf)){
  assert(wf.includes("node scripts/uv022-branch-existing-actors-readonly.mjs --read-only"));
  assert(wf.includes("UV022_AUDIT_EXISTING_ACTORS_NO_PAID"));
 }else{
  assert.match(wf,/^name: Phase6 autonomous GitHub controller heartbeat/m);
 }
});
