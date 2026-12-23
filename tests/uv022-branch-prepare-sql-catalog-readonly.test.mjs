import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {enrollmentFunctionPins} from "../server/collection/production.mjs";
import {observeExistingPrepareCodePinnedCatalog,observeExistingActorSessions,
 EXISTING_ACTORS_CONFIRM} from "../scripts/uv022-branch-existing-actors-readonly.mjs";

const signatures=Object.entries(enrollmentFunctionPins);
const rows=()=>signatures.map(([sig,pin])=>({
 sig,body_sha256:pin,prosecdef:true,proconfig:["search_path=pg_catalog,pg_temp"],
 owner:"phase5_cd_source_registration_owner_v39",
 allowed:true,source_allowed:false,public_allowed:false
}));
const grants=()=>({task_insert:false,task_update:false,raw_read:false,member_read:false});
function client({badRow=null,badGrants=null,errorAt=null}={}){
 const calls=[],state={closed:false};
 return {calls,state,async query(sql,params){
  calls.push({sql,params});
  if(errorAt==="functions"&&sql.includes("pg_proc"))throw Error("raw private SQL error: do not disclose");
  if(sql==="BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY")return {rowCount:0,rows:[]};
  if(sql==="ROLLBACK"){state.closed=true;return {rowCount:0,rows:[]}}
  if(sql.includes("pg_proc")){
   assert.deepEqual(params[0],signatures.map(x=>x[0]));
   assert.equal(params[1],"phase5_fids_source_prod_20261107");
   const v=rows();if(badRow)Object.assign(v[0],badRow);
   return {rowCount:v.length,rows:v}
  }
  if(sql.includes("has_table_privilege")){
   return {rowCount:1,rows:[{...grants(),...badGrants}]}
  }
  throw Error("unexpected SQL");
 }};
}
test("S084 existing PREPARE SQL read-only body and negative privilege match is explicitly NOT an independent approval",async()=>{
 const c=client(),o=await observeExistingPrepareCodePinnedCatalog(c);
 assert.equal(o.status,"EXISTING_PREPARE_CODE_PINNED_SQL_MATCH_NOT_APPROVAL");
 assert.equal(o.codePinnedFunctionsMatched,4);
 assert.equal(o.functionAndTableAclIndependentlyReviewed,false);
 assert.equal(o.paidGo,false);assert.equal(o.databaseWrites,0);assert.equal(o.providerCalls,0);
 assert.equal(c.state.closed,true);
 assert.equal(c.calls[0].sql,"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
 assert.equal(c.calls.at(-1).sql,"ROLLBACK");
 assert(c.calls.every(x=>!/(?:INSERT INTO|UPDATE\\s+clean|DELETE FROM|CREATE ROLE|GRANT\\s+)/i.test(x.sql)));
});
test("S084 bad historical function body or unsafe privilege yields HOLD not approval",async()=>{
 for(const input of [
  {badRow:{body_sha256:"e".repeat(64)}},
  {badRow:{public_allowed:true}},
  {badRow:{allowed:false}},
  {badRow:{source_allowed:true}},
  {badRow:{prosecdef:false}},
  {badRow:{owner:"owner_drift"}},
  {badRow:{proconfig:["search_path=public"]}},
  {badGrants:{raw_read:true}},
  {badGrants:{task_insert:true}},
  {badGrants:{member_read:true}},
 ]){
  const c=client(input),o=await observeExistingPrepareCodePinnedCatalog(c);
  assert.equal(o.status,"EXISTING_PREPARE_CODE_PINNED_SQL_HOLD");
  assert.equal(o.paidGo,false);assert.equal(c.state.closed,true);
 }
});
test("S084 catalog query failure always attempts ROLLBACK; error not exposed to protected public telemetry",async()=>{
 const c=client({errorAt:"functions"});
 await assert.rejects(observeExistingPrepareCodePinnedCatalog(c),/raw private SQL error/);
 assert.equal(c.state.closed,true);
});
test("S084 actual protected six-actor census observes PREPARE separately, preserves all independent role identities",async()=>{
 const code="a".repeat(40);
 const e={
  GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
  GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
  GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/phase6b/uv022-clean-restart",
  GITHUB_JOB:"protected-branch-existing-actors-readonly",GITHUB_EVENT_NAME:"workflow_dispatch",
  GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"50995205473",GITHUB_SHA:code,
  UV022_EXISTING_ACTORS_CONFIRM:EXISTING_ACTORS_CONFIRM,
  ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",
  P5_V39_PREPARE_DATABASE_URL:"postgresql://phase5_p30_prepare_login_20261107:private@ep-example.neon.tech/replitdb?sslmode=require"
 };
 const src=client();
 const out=await observeExistingActorSessions(e,code,{createPool:({actor})=>{
  assert.equal(actor,"PREPARE");
  return {
   async connect(){return {
    async query(sql,params){
     if(sql==="SELECT current_user AS actor,session_user AS login")
      return {rowCount:1,rows:[{actor:"phase5_fids_prepare_prod_20261107",login:"phase5_p30_prepare_login_20261107"}]};
     return src.query(sql,params);
    },
    release(destroy){assert.equal(destroy,true)}
   }},
   async end(){}
  };
 }});
 assert.equal(out.observed,1);assert.equal(out.missing,5);assert.equal(out.held,0);
 assert.equal(out.actors[2].status,"EXISTING_RESTRICTED_ACTOR_SESSION_VERIFIED");
 assert.equal(out.actors[2].prepareCodePinnedSqlCatalog.status,"EXISTING_PREPARE_CODE_PINNED_SQL_MATCH_NOT_APPROVAL");
 assert.equal(out.fullContractAndEndpointCommissioningProven,false);
 assert.equal(out.paidGo,false);
 assert.doesNotMatch(JSON.stringify(out),/private@|postgresql:\/\//);
});
test("S084 original protected census remains no-paid and never imports new reviewed-plan secrets",()=>{
 const code=readFileSync("scripts/uv022-branch-existing-actors-readonly.mjs","utf8");
 // S085 extends the same ESM import with a separately scoped no-paid
 // source catalog observer; keep the original historical pin assertion,
 // without depending on an exact import declaration's whitespace/list.
 assert(code.includes("enrollmentFunctionPins"));
 assert(code.includes("observeExistingPrepareCodePinnedCatalog"));
 assert(code.includes('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'));
 assert(code.includes('if(slot.actor==="PREPARE")'));
 assert(!code.includes("UV022_PROTECTED_ROLE_PLAN_BASE64"));
 assert(!code.includes("UV022_PROTECTED_ROLE_PLAN_SHA256"));
 const workflow=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 // The isolated complete-main compatibility overlay intentionally preserves
 // original main's historical heartbeat workflow. Branch-only actor
 // diagnostics must be asserted only in the actual clean-branch context.
 const owner=readFileSync("AGENTS.md","utf8");
 if(/^name: UV022 clean-branch scoped operations \(STOP DEFAULT\)$/m.test(workflow))
  assert(workflow.includes("node scripts/uv022-branch-existing-actors-readonly.mjs --read-only"));
 else
  assert.match(workflow,/^name: Phase6 autonomous GitHub controller heartbeat/m);
});
