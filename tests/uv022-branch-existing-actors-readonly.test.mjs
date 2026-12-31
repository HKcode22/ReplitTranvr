import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {existingActorSlots,protectedExistingActorHost,
 observeExistingActorSessions,EXISTING_ACTORS_CONFIRM} from "../scripts/uv022-branch-existing-actors-readonly.mjs";
const code="a".repeat(40);
const base={
 GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
 GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
 GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/phase6b/uv022-clean-restart",
 GITHUB_JOB:"protected-branch-existing-actors-readonly",
 GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",
 GITHUB_RUN_ID:"123456789",GITHUB_SHA:code,UV022_EXISTING_ACTORS_CONFIRM:EXISTING_ACTORS_CONFIRM,
 ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0"
};
const fixtureUrl="postgresql://phase5_p5_source_login_20261108:secret@ep-example.neon.tech/replitdb?sslmode=require";
test("S068 disarmed correct branch, native roles and NO new role plan",()=>{
 assert.equal(protectedExistingActorHost(base,code),true);
 assert.equal(existingActorSlots.length,6);
 for(const k of ["UV022_PROTECTED_ROLE_PLAN_BASE64","UV022_PROTECTED_ROLE_PLAN_SHA256"]){
  assert(!existingActorSlots.some(x=>x.env===k));
 }
 for(const drift of [{GITHUB_SHA:"b".repeat(40)},{GITHUB_RUN_ATTEMPT:"2"},
  {GITHUB_JOB:"protected-branch-signed-source-one-get"},{DATABASE_URL:"some"},
  {AERODATABOX_API_KEY:"forbidden"},{NODE_TLS_REJECT_UNAUTHORIZED:"0"},
  {ADB_AUTO_COLLECT:"1"},{V39_PHASE6_PROCESS_ARMED:"1"},
  {GITHUB_REF:"refs/heads/main"}])
  assert.equal(protectedExistingActorHost({...base,...drift},code),false);
});
test("S068 missing all existing scoped actors is an explicit local census, never paid or green",async()=>{
 const r=await observeExistingActorSessions(base,code,{createPool:()=>{throw Error("unexpected pool")}});
 assert.equal(r.observed,0);assert.equal(r.missing,6);
 assert.equal(r.held,0);assert.equal(r.paidGo,false);assert.equal(r.providerCalls,0);
 assert.equal(r.fullContractAndEndpointCommissioningProven,false);
 assert(r.actors.every(x=>x.status==="EXISTING_CREDENTIAL_NOT_EXPOSED_IN_THIS_JOB"));
});
test("S068 actual restricted pool selection stays scoped and sanitized with independent real session readback",async()=>{
 const calls=[],env={...base,V39_P5_SOURCE_DATABASE_URL:fixtureUrl},tracker={};
 const make=scope=>{
  calls.push(scope);
  return {connect:async()=>({query:async q=>{
   assert.equal(q,"SELECT current_user AS actor,session_user AS login");
   return {rowCount:1,rows:[{actor:"phase5_fids_source_prod_20261107",
    login:"phase5_p5_source_login_20261108"}]}
  },release:()=>{tracker.released=true}}),end:async()=>{tracker.closed=true}};
 };
 const r=await observeExistingActorSessions(env,code,{createPool:make});
 assert.equal(r.observed,1);assert.equal(r.missing,5);assert.equal(r.held,0);
 assert.equal(r.actors[0].status,"EXISTING_RESTRICTED_ACTOR_SESSION_VERIFIED");
 assert.equal(r.actors[0].existingEndpointPinMatched,false);
 assert.equal(r.actors[0].independentFunctionAndTableContractNotVerified,true);
 assert.equal(calls.length,1);assert.equal(calls[0].actor,"SOURCE");
 assert.equal(calls[0].maxConnections,1);
 assert.equal(tracker.released,true);assert.equal(tracker.closed,true);
 assert.equal(r.secretValuesPrinted,false);
 assert.doesNotMatch(JSON.stringify(r),/postgresql:\/\/|secret@|phase5_p5_source_login_20261108:secret/);
});
test("a held login names the failed step and the error code, never the message",async()=>{
 const env={...base,V39_P5_SOURCE_DATABASE_URL:fixtureUrl};
 const fail=code=>()=>({connect:async()=>{throw Object.assign(Error(fixtureUrl),{code})},end:async()=>{}});
 const held=(await observeExistingActorSessions(env,code,{createPool:fail("ETIMEDOUT")})).actors[0];
 assert.deepEqual([held.status,held.failedStep,held.errorCode],["ACTOR_SESSION_HELD","OPEN","ETIMEDOUT"]);
 const odd=(await observeExistingActorSessions(env,code,{createPool:fail(fixtureUrl)})).actors[0];
 assert.equal(odd.errorCode,"NO_CODE");
 assert.doesNotMatch(JSON.stringify([held,odd]),/postgresql:|secret/);
});
test("S068 existing reviewed endpoint mismatch refuses checkout without new permissions",async()=>{
 const env={...base,V39_P5_SOURCE_DATABASE_URL:fixtureUrl,
  P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256:"b".repeat(64)};
 let count=0;
 const r=await observeExistingActorSessions(env,code,{createPool:()=>{count++;throw Error("not called")}});
 assert.equal(count,0);assert.equal(r.held,1);
 assert.equal(r.actors[0].status,"EXISTING_ENDPOINT_PIN_DIFFERENT_DATABASE_NO_GO");
});
test("S068 same registered protected workflow, read only credentials, no scheduler",()=>{
 const wf=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 const owner=readFileSync("AGENTS.md","utf8");
 // Exact complete-main offline CI intentionally retains the original main
 // registered controller workflow with its historical cron and does not
 // promote an UV022 branch job into main. Prove original identity there,
 // while strictly checking the branch job on the actual isolated branch.
 if(!/^name: UV022 clean-branch scoped operations \(STOP DEFAULT\)$/m.test(wf)){
  assert.match(owner,/^# ReplitTranvr — standing operator\/tool boundary/m);
  assert.match(wf,/^name: Phase6 autonomous GitHub controller heartbeat/m);
  return;
 }
 assert.match(wf,/protected-branch-existing-actors-readonly:/);
 assert.match(wf,/UV022_AUDIT_EXISTING_ACTORS_NO_PAID/);
 assert.match(wf,/environment: phase6-protected-runtime/);
 assert.match(wf,/node scripts\/uv022-branch-existing-actors-readonly\.mjs --read-only/);
 assert.doesNotMatch(wf,/cron:/);
});


test("S109 manual-only registered workflow admits only original exact restricted actor inventory",()=>{
 const e={...base,GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-private-transport-two-login-readonly-manual.yml@refs/heads/phase6b/uv022-clean-restart"};
 assert.equal(protectedExistingActorHost(e,code),true);
 assert.equal(protectedExistingActorHost({...e,GITHUB_REF:"refs/heads/main"},code),false);
 assert.equal(protectedExistingActorHost({...e,DATABASE_URL:"forbidden"},code),false);
});
