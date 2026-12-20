import {verifiedPrimaryIdle} from "./primary-idle-fixture.mjs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {runOneWakeLanes,runRoleBoundOneWake} from "../server/collection/one-wake.mjs";
import {snapshotProtectedCollectorInputs} from "../server/collection/protected-runtime.mjs";
import {executeUv022ProtectedOneWake,protectedOneWakeHostApproved,uv022OneWakeExitCode,protectedReviewEnvironmentApproved} from "../scripts/uv022-one-wake-runtime.mjs";
const signal=()=>new AbortController().signal;
const retention=(overrides={})=>({status:"NO_DUE_WORK",dueCount:0,hardOverdue:0,foreignHardOverdue:0,invalid:0,deletionStopUnresolved:false,...overrides});

test("F015/S040: one wake enforces primary-before-private deletion and preserves independent PRE",async()=>{
 const called=[],r=await runOneWakeLanes({signal:signal(),lanes:{
  PRIMARY_RETENTION:{tick:async()=>{called.push("primary");return verifiedPrimaryIdle()}},
  PREPARE:{tick:async()=>{called.push("prepare");return {status:"ENROLLMENT_TICK_COMPLETE",newlyRegistered:3,providerCalls:0}}},
  PRIVATE_RETENTION:{tick:async()=>{assert.ok(called.includes("primary"));called.push("private");return retention()}}
 }});
 assert.deepEqual(called.slice(-1),["private"]);
 assert.equal(r.status,"ONE_WAKE_EXECUTED_NO_GO");
 assert.equal(r.lanes.PREPARE.newlyRegistered,3);
 assert.equal(r.releaseReady,false);
});
test("F015/S040: private deletion cannot start on primary backlog, STOP or unverifiable census",async()=>{
 for(const bad of [undefined,retention({status:"RETENTION_REMAINS",dueCount:7}),retention({invalid:1}),retention({foreignHardOverdue:1}),retention({deletionStopUnresolved:true}),retention({hardOverdue:1}),retention({status:"UNKNOWN_DELETE_NO_REPLAY"})]){
  let privateCalls=0;const lanes={
   ...(bad===undefined?{}:{PRIMARY_RETENTION:{tick:async()=>bad}}),
   PRIVATE_RETENTION:{tick:async()=>{privateCalls++;return retention()}}
  };
  const r=await runOneWakeLanes({lanes,signal:signal()});
  assert.equal(privateCalls,0);assert.equal(r.lanes.PRIVATE_RETENTION.status,"PRIVATE_EXPIRY_SKIPPED_PRIMARY_HOLD");
  assert.equal(r.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
 }
});
test("F048/S019: unknown paid custody holds only that original wake; unrelated PRE and POST recovery finish",async()=>{
 const calls=[],observed=[];
 const r=await runOneWakeLanes({signal:signal(),report:x=>{observed.push(x);throw Error("report ignored")},lanes:{
  SOURCE:{tick:async()=>{calls.push("source");throw Error("unknown reservation")}},
  PRE:{tick:async()=>{calls.push("pre");return {status:"PRE_TICK_COMPLETE",verified:1,privateBody:"MUST_NOT_REPORT"}}},
  POST_RECOVER:{tick:async()=>{calls.push("recover");return {status:"POST_RECOVERY_TICK_COMPLETE",recoveredCaptures:2}}}
 }});
 assert.equal(r.lanes.SOURCE.status,"LANE_EXECUTION_UNKNOWN_NO_REPLAY");
 assert.equal(r.lanes.PRE.verified,1);
 assert.equal(r.lanes.POST_RECOVER.recoveredCaptures,2);
 assert.equal(r.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
 assert.deepEqual(calls.sort(),["pre","recover","source"]);
 assert.equal(JSON.stringify(r).includes("MUST_NOT_REPORT"),false);
 assert.equal(observed.length,3);
});
test("C009/F048: untrusted lane descriptors cannot execute before wake admission",async()=>{
 let calls=0;
 const tick=async()=>{calls++;return {status:"PRE_TICK_COMPLETE"}};
 const inherited=Object.create({PRE:{tick}});
 const getter={};Object.defineProperty(getter,"PRE",{enumerable:true,get(){throw Error("getter executed")}});
 const nonenumerable={};Object.defineProperty(nonenumerable,"PRE",{value:{tick}});
 const inheritedTick={PRE:Object.create({tick})};
 for(const lanes of [inherited,getter,nonenumerable,inheritedTick]){
  await assert.rejects(runOneWakeLanes({lanes,signal:signal()}),/UV022_WAKE_LANES/);
 }
 assert.equal(calls,0);
});
test("F048: one wake never calls any lane twice and rejects malformed completion",async()=>{
 let ticks=0;
 const r=await runOneWakeLanes({signal:signal(),lanes:{PRE:{tick:async()=>{ticks++;return {status:"ok",scientificPreVerified:true}}}}});
 assert.equal(ticks,1);
 assert.equal(r.lanes.PRE.status,"LANE_RESULT_INVALID_NO_REPLAY");
 assert.equal(r.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
});
test("C009: pre-aborted session or invalid config cannot commission or open roles",async()=>{
 const c=new AbortController();c.abort();
 assert.equal((await runOneWakeLanes({lanes:{SOURCE:{tick:()=>{throw Error("must not execute")}}},signal:c.signal})).status,"ONE_WAKE_ABORTED_BEFORE_WORK");
 assert.equal((await runRoleBoundOneWake({plan:{},env:{},actualCodeSha:"",inputs:{},signal:c.signal,sessionDeadlineMs:1000})).status,"ONE_WAKE_ABORTED_BEFORE_WORK");
 await assert.rejects(runRoleBoundOneWake({plan:{},env:{},inputs:{},signal:signal(),sessionDeadlineMs:0}),/UV022_WAKE_SESSION/);
 await assert.rejects(executeUv022ProtectedOneWake({planBase64:"",planSha256:"",actualCodeSha:"",env:{},inputs:{},signal:signal()}),/UV022_ONE_WAKE_PINNED_INPUT/);
});
test("C009: new script cannot start itself without a protected existing owner",()=>{
 const out=spawnSync(process.execPath,["scripts/uv022-one-wake-runtime.mjs"],{encoding:"utf8",env:{...process.env,DATABASE_URL:"",AERODATABOX_API_KEY:""}});
 assert.equal(out.status,2);assert.match(out.stderr,/UV022_ONE_WAKE_PROTECTED_OWNER_REQUIRED/);
});

test("C009/F048: owner native GitHub scope and first attempt are required before restricted runtime startup",()=>{
 const good={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
  GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-one-signed-day-source-child-dispatch.yml@refs/heads/main",
  GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"49756974726",GITHUB_SHA:"a".repeat(40)};
 assert.equal(protectedOneWakeHostApproved(good,good.GITHUB_SHA),true);
 // An inherited lane or getter must never influence protected admission.
 assert.equal(protectedOneWakeHostApproved(good,good.GITHUB_SHA,Object.create({source:{}})),false);
 const accessor={};Object.defineProperty(accessor,"pre",{enumerable:true,get(){throw Error("must not evaluate lane getter")}});
 assert.equal(protectedOneWakeHostApproved(good,good.GITHUB_SHA,accessor),false);
 // A hidden paid SOURCE field must not bypass a PRE-only native workflow
 // allowlist merely because Object.keys() doesn't enumerate it.
 const hiddenPaid={pre:{}};
 Object.defineProperty(hiddenPaid,"source",{value:{runtime:{credential:"forbidden"}},enumerable:false});
 assert.equal(protectedOneWakeHostApproved(good,good.GITHUB_SHA,hiddenPaid),false);
 const symbolLane={pre:{}};symbolLane[Symbol("hidden-paid")]=Object.freeze({source:{}});
 assert.equal(protectedOneWakeHostApproved(good,good.GITHUB_SHA,symbolLane),false);
 assert.equal(protectedOneWakeHostApproved(good,good.GITHUB_SHA,{pre:{}}),true);
 for(const change of [{NODE_TLS_REJECT_UNAUTHORIZED:"0"},{GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart"},{GITHUB_RUN_ATTEMPT:"2"},
  {GITHUB_SHA:"b".repeat(40)},{GITHUB_WORKFLOW_REF:"other/repo/.github/workflows/replay.yml@refs/heads/main"},
  {DATABASE_URL:"postgresql://admin:secret@host/neondb"},{GITHUB_EVENT_NAME:"pull_request"}]){
  assert.equal(protectedOneWakeHostApproved({...good,...change},good.GITHUB_SHA),false);
 }
 assert.equal(uv022OneWakeExitCode({status:"ONE_WAKE_EXECUTED_NO_GO"}),0);
 assert.equal(uv022OneWakeExitCode({status:"ONE_WAKE_NO_DUE_WORK_NO_GO"}),0);
 assert.equal(uv022OneWakeExitCode({status:"ONE_WAKE_CONFIGURATION_HELD"}),2);
 assert.equal(uv022OneWakeExitCode({status:"ONE_WAKE_EXECUTED_NO_GO",configurationHeld:["PRE"]}),2);
});

test("F017/F048: nominal SOURCE and POST batch statuses cannot hide held members or unknown HTTP receipts",async()=>{
 const base={PRE:{tick:async()=>({status:"PRE_TICK_COMPLETE",verified:1})}};
 const pairs=[
  ["SOURCE",{status:"COLLECTION_TICK_COMPLETE",outcomes:{HOLD_SCOPE_OR_STOP:1,PROVIDER_NO_CONTENT:1}}],
  ["POST_ACQUIRE",{status:"POST_ACQUISITION_TICK_COMPLETE",unacknowledgedOutcomes:1}],
  ["PRIMARY_RETENTION",{status:"NO_DUE_WORK",dueCount:0,hardOverdue:0,foreignHardOverdue:0,invalid:0,deletionStopUnresolved:false,deadlineEvidenceHold:true}],
  ["POST_REVIEW",{status:"POST_REVIEW_PUBLISHED_VERIFIED",outcomes:{DETACHED_RESTART_CAPTURE_UNAVAILABLE_NO_REPLAY:1}}]
 ];
 for(const [lane,output] of pairs){
  const r=await runOneWakeLanes({signal:signal(),lanes:{...base,[lane]:{tick:async()=>output}}});
  assert.equal(r.status,"ONE_WAKE_RECONCILIATION_REQUIRED",lane);
  assert.equal(r.lanes.PRE.verified,1);
 }
});
test("F003/F017: acknowledged HTTP 204 remains truthful missingness, not an unresolved write",async()=>{
 const r=await runOneWakeLanes({signal:signal(),lanes:{
  SOURCE:{tick:async()=>({status:"COLLECTION_TICK_COMPLETE",processed:1,outcomes:{PROVIDER_NO_CONTENT:1},non200HttpStatusCounts:{"204":1},unacknowledgedOutcomes:0})}
 }});
 assert.equal(r.status,"ONE_WAKE_EXECUTED_NO_GO");
 assert.equal(r.lanes.SOURCE.non200HttpStatusCounts["204"],1);
});

test("S023/S026: existing scheduled PRE owner may invoke nonpaid reviewed lanes but not paid SOURCE or POST",()=>{
 const base={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
  GITHUB_EVENT_NAME:"schedule",GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-cd-github-bounded-pre-tick.yml@refs/heads/main",
  GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"49759147382",GITHUB_SHA:"a".repeat(40)};
 const nonpaid={prepare:{},pre:{}};
 assert.equal(protectedOneWakeHostApproved(base,base.GITHUB_SHA,nonpaid),true);
 for(const denied of [{source:{}},{post:{}},{postRecovery:{}},{postSettlement:{}},{postReview:{}},{preReview:{}},{preAttestation:{}},{retention:{primary:{}}}]){
  assert.equal(protectedOneWakeHostApproved(base,base.GITHUB_SHA,{...nonpaid,...denied}),false);
 }
 assert.equal(protectedOneWakeHostApproved({...base,GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/other.yml@refs/heads/main"},base.GITHUB_SHA,nonpaid),false);
 const paidSource={...base,GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-one-signed-day-source-child-dispatch.yml@refs/heads/main"};
 assert.equal(protectedOneWakeHostApproved(paidSource,base.GITHUB_SHA,{source:{}}),false);
 assert.equal(protectedOneWakeHostApproved({...paidSource,GITHUB_EVENT_NAME:"schedule"},base.GITHUB_SHA,{source:{}}),false);
 const paidPost={...paidSource,GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-one-signed-future-post-v0083-main-manual.yml@refs/heads/main"};
 assert.equal(protectedOneWakeHostApproved(paidPost,base.GITHUB_SHA,{post:{},postRecovery:{}}),false);
 assert.equal(protectedOneWakeHostApproved(paidPost,base.GITHUB_SHA,{postRecovery:{}}),true);
 assert.equal(protectedOneWakeHostApproved(paidPost,base.GITHUB_SHA,{source:{}}),false);
});

test("C009/F048: detached reviewer and publisher step environments cannot share signing or paid capabilities",()=>{
 const code="a".repeat(40),base={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
  GITHUB_EVENT_NAME:"schedule",GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-cd-github-bounded-pre-tick.yml@refs/heads/main",
  GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"49760657883",GITHUB_SHA:code,ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0"};
 const roles={DAY_READER:{databaseUrlEnv:"DAY_READER_URL"},SOURCE_READ:{databaseUrlEnv:"SOURCE_READ_URL"},
  POST_SCOPED:{databaseUrlEnv:"POST_SCOPED_URL"},FRAGMENT_READER:{databaseUrlEnv:"FRAGMENT_READER_URL"},
  REVIEW_PUBLISHER:{databaseUrlEnv:"PUBLISHER_URL"}};
 const issuer={...base,DAY_READER_URL:"fixture",SOURCE_READ_URL:"fixture",POST_SCOPED_URL:"fixture",P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64:"fixture"};
 const pub={...base,DAY_READER_URL:"fixture",PUBLISHER_URL:"fixture"};
 const allowed=(env,mode)=>protectedReviewEnvironmentApproved({env,code,mode,roles});
 assert.equal(allowed(issuer,"ISSUE_DETACHED_PRE_ATTESTATION"),true);
 assert.equal(allowed({...issuer,P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64:""},"ISSUE_DETACHED_PRE_ATTESTATION"),false);
 assert.equal(allowed({...issuer,P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64:"wrong-role-key"},"ISSUE_DETACHED_PRE_ATTESTATION"),false);
 assert.equal(allowed({...issuer,UNRELATED_PRIVATE_KEY:"injected"},"ISSUE_DETACHED_PRE_ATTESTATION"),false);
 assert.equal(allowed({...issuer,P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PRIVATE_KEY_BASE64:"other signer"},"ISSUE_DETACHED_PRE_ATTESTATION"),false);
 assert.equal(allowed(pub,"PUBLISH_DETACHED_PRE_ATTESTATION"),true);
 assert.equal(allowed({...issuer,PUBLISHER_URL:"fixture"},"ISSUE_DETACHED_PRE_ATTESTATION"),false);
 assert.equal(allowed({...pub,P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64:"fixture"},"PUBLISH_DETACHED_PRE_ATTESTATION"),false);
 assert.equal(allowed({...pub,SOURCE_READ_URL:"fixture"},"PUBLISH_DETACHED_PRE_ATTESTATION"),false);
 assert.equal(allowed({...pub,AERODATABOX_API_KEY:"fixture"},"PUBLISH_DETACHED_PRE_ATTESTATION"),false);
 assert.equal(allowed({...issuer,POST_SCOPED_URL:""},"ISSUE_DETACHED_PRE_ATTESTATION"),false);
 assert.equal(allowed(issuer,"ISSUE_DETACHED_SETTLEMENT_SWEEP"),false);
 const preProofIssuer={...base,DAY_READER_URL:"fixture",SOURCE_READ_URL:"fixture",P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64:"fixture"};
 const preProofPublisher={...base,DAY_READER_URL:"fixture",PUBLISHER_URL:"fixture"};
 assert.equal(allowed(preProofIssuer,"ISSUE_PRE_PROOF"),true);
 assert.equal(allowed(preProofPublisher,"PUBLISH_PRE_PROOF"),true);
 assert.equal(allowed({...preProofIssuer,POST_SCOPED_URL:"fixture"},"ISSUE_PRE_PROOF"),false);
 assert.equal(allowed({...preProofIssuer,P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64:"wrong-role-key"},"ISSUE_PRE_PROOF"),false);
 assert.equal(allowed({...preProofPublisher,SOURCE_READ_URL:"fixture"},"PUBLISH_PRE_PROOF"),false);
 assert.equal(allowed({...preProofPublisher,P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64:"fixture"},"PUBLISH_PRE_PROOF"),false);
 const post={...base,GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-stored-post-recovery-no-provider.yml@refs/heads/main",
  DAY_READER_URL:"fixture",SOURCE_READ_URL:"fixture",FRAGMENT_READER_URL:"fixture",P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64:"fixture"};
 assert.equal(allowed(post,"ISSUE_DETACHED_SETTLEMENT_SWEEP"),true);
 assert.equal(allowed({...post,P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64:""},"ISSUE_DETACHED_SETTLEMENT_SWEEP"),false);
 assert.equal(allowed({...post,P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64:"wrong-role-key"},"ISSUE_DETACHED_SETTLEMENT_SWEEP"),false);
 assert.equal(allowed({...post,PUBLISHER_URL:"fixture"},"ISSUE_DETACHED_SETTLEMENT_SWEEP"),false);
});

test("F048/S019/S040: nominal success cannot conceal rejected review, unverified members or retention backlog",async()=>{
 const cases=[
  ["POST_REVIEW",{status:"POST_REVIEW_PUBLISHED_VERIFIED",rejected:1}],
  ["PRE",{status:"PRE_TICK_COMPLETE",unverified:2}],
  ["SOURCE",{status:"COLLECTION_TICK_COMPLETE",executionAdmissionHold:true}],
  ["PRIMARY_RETENTION",{status:"NO_DUE_WORK",dueCount:1,hardOverdue:0,foreignHardOverdue:0,invalid:0,deletionStopUnresolved:false}],
  ["PRIMARY_RETENTION",{status:"NO_DUE_WORK",dueCount:0,hardOverdue:1,foreignHardOverdue:0,invalid:0,deletionStopUnresolved:false}],
  ["PRIMARY_RETENTION",{status:"NO_DUE_WORK",dueCount:0,hardOverdue:0,foreignHardOverdue:0,invalid:1,deletionStopUnresolved:false}]
 ];
 for(const [lane,suspicious] of cases){
  let healthy=0;
  const r=await runOneWakeLanes({signal:signal(),lanes:{
   PREPARE:{tick:async()=>{healthy++;return {status:"ENROLLMENT_TICK_COMPLETE",newlyRegistered:1}}},
   [lane]:{tick:async()=>suspicious}
  }});
  assert.equal(r.status,"ONE_WAKE_RECONCILIATION_REQUIRED",lane);
  assert.equal(r.lanes.PREPARE.newlyRegistered,1);
  assert.equal(healthy,1,"independent PREPARE proceeds exactly once");
 }
});

test("F042/S019: automatic no-provider POST recovery inherits workflow_run, not a fictitious schedule",()=>{
 const sha="a".repeat(40),root={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
  GITHUB_EVENT_NAME:"workflow_run",GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-stored-post-recovery-no-provider.yml@refs/heads/main",
  GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"49763710506",GITHUB_SHA:sha,ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0"};
 const roles={DAY_READER:{databaseUrlEnv:"DAY_URL"},SOURCE_READ:{databaseUrlEnv:"SOURCE_URL"},FRAGMENT_READER:{databaseUrlEnv:"FRAGMENT_URL"},REVIEW_PUBLISHER:{databaseUrlEnv:"PUBLISH_URL"}};
 assert.equal(protectedOneWakeHostApproved(root,sha,{postRecovery:{}}),true);
 assert.equal(protectedOneWakeHostApproved(root,sha,{postSettlement:{}}),true);
 assert.equal(protectedOneWakeHostApproved(root,sha,{postReview:{}}),true);
 assert.equal(protectedOneWakeHostApproved({...root,GITHUB_EVENT_NAME:"schedule"},sha,{postRecovery:{}}),false);
 assert.equal(protectedOneWakeHostApproved(root,sha,{source:{}}),false);
 assert.equal(protectedOneWakeHostApproved({...root,GITHUB_RUN_ATTEMPT:"2"},sha,{postRecovery:{}}),false);
 const issuer={...root,DAY_URL:"fixture",SOURCE_URL:"fixture",FRAGMENT_URL:"fixture",P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64:"fixture"};
 assert.equal(protectedReviewEnvironmentApproved({env:issuer,code:sha,mode:"ISSUE_DETACHED_SETTLEMENT_SWEEP",roles}),true);
 const publisher={...root,DAY_URL:"fixture",PUBLISH_URL:"fixture"};
 assert.equal(protectedReviewEnvironmentApproved({env:publisher,code:sha,mode:"PUBLISH_DETACHED_SETTLEMENT",roles}),true);
 assert.equal(protectedReviewEnvironmentApproved({env:{...publisher,P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64:"fixture"},code:sha,mode:"PUBLISH_DETACHED_SETTLEMENT",roles}),false);
 assert.equal(protectedReviewEnvironmentApproved({env:publisher,code:sha,mode:"PUBLISH_DETACHED_POST_ROUTE",roles}),true);
 assert.equal(protectedReviewEnvironmentApproved({env:{...publisher,P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64:"fixture"},code:sha,mode:"PUBLISH_DETACHED_POST_ROUTE",roles}),false);
 assert.equal(protectedReviewEnvironmentApproved({env:{...publisher,GITHUB_EVENT_NAME:"schedule"},code:sha,mode:"PUBLISH_DETACHED_POST_ROUTE",roles}),false);
});

test("F042/F048/S039: protected detached POST review is admitted only by its two existing POST workflows",()=>{
 const sha="a".repeat(40),base={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
  GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"49763710507",GITHUB_SHA:sha};
 const manual={...base,GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-one-signed-future-post-v0083-main-manual.yml@refs/heads/main"};
 const stored={...base,GITHUB_EVENT_NAME:"workflow_run",GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-stored-post-recovery-no-provider.yml@refs/heads/main"};
 assert.equal(protectedOneWakeHostApproved(manual,sha,{postReview:{}}),true);
 assert.equal(protectedOneWakeHostApproved({...manual,GITHUB_EVENT_NAME:"workflow_run"},sha,{postReview:{}}),false);
 assert.equal(protectedOneWakeHostApproved(stored,sha,{postReview:{}}),true);
 assert.equal(protectedOneWakeHostApproved({...stored,GITHUB_EVENT_NAME:"workflow_dispatch"},sha,{postReview:{}}),true);
 assert.equal(protectedOneWakeHostApproved({...stored,GITHUB_EVENT_NAME:"schedule"},sha,{postReview:{}}),false);
 const prep={...stored,GITHUB_EVENT_NAME:"workflow_run",GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-cd-github-bounded-pre-tick.yml@refs/heads/main"};
 assert.equal(protectedOneWakeHostApproved(prep,sha,{postReview:{}}),false);
 assert.equal(protectedOneWakeHostApproved(manual,sha,{postReview:{},source:{}}),false);
 const roles={DAY_READER:{databaseUrlEnv:"DAY_URL"},REVIEW_PUBLISHER:{databaseUrlEnv:"PUBLISH_URL"}};
 const scopedManual={...manual,ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",DAY_URL:"fixture",PUBLISH_URL:"fixture"};
 const scopedStored={...stored,ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",DAY_URL:"fixture",PUBLISH_URL:"fixture"};
 assert.equal(protectedReviewEnvironmentApproved({env:scopedManual,code:sha,mode:"PUBLISH_DETACHED_POST_ROUTE",roles}),true);
 assert.equal(protectedReviewEnvironmentApproved({env:scopedStored,code:sha,mode:"PUBLISH_DETACHED_POST_ROUTE",roles}),true);
 assert.equal(protectedReviewEnvironmentApproved({env:{...scopedStored,GITHUB_EVENT_NAME:"schedule"},code:sha,mode:"PUBLISH_DETACHED_POST_ROUTE",roles}),false);
 assert.equal(protectedReviewEnvironmentApproved({env:{...scopedManual,P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64:"fixture"},code:sha,mode:"PUBLISH_DETACHED_POST_ROUTE",roles}),false);
});

test("F015/S040: cleared final retention census must not erase an earlier hard deadline incident",async()=>{
 let cleanIndependent=0;
 const output=await runOneWakeLanes({signal:signal(),lanes:{
  PRIMARY_RETENTION:{tick:async()=>retention({initialHardOverdue:5,hardOverdue:0,dueCount:0,deadlineEvidenceHold:false})},
  PREPARE:{tick:async()=>{cleanIndependent++;return {status:"ENROLLMENT_TICK_COMPLETE",newlyRegistered:2}}}
 }});
 assert.equal(output.lanes.PRIMARY_RETENTION.status,"NO_DUE_WORK");
 assert.equal(output.lanes.PRIMARY_RETENTION.initialHardOverdue,5);
 assert.equal(output.lanes.PREPARE.newlyRegistered,2);
 assert.equal(cleanIndependent,1);
 assert.equal(output.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
 assert.equal(output.releaseReady,false);
});

test("F003/F026/F015: held signed SOURCE selection and remaining scientific or retention work cannot become clean one-wake receipts",async()=>{
 const cases=[
  ["SOURCE",{status:"SOURCE_SIGNED_SELECTION_HELD",selected:0,dueCandidates:2,unverified:2}],
  ["PRE",{status:"PRE_DEFERRED_RECONCILIATION",deferred:1}],
  ["PRIMARY_RETENTION",{status:"RETENTION_REMAINS",dueCount:4,hardOverdue:0,foreignHardOverdue:0}]
 ];
 for(const [name,receipt] of cases){
  let peers=0;
  const r=await runOneWakeLanes({signal:signal(),lanes:{
   PREPARE:{tick:async()=>{peers++;return {status:"ENROLLMENT_TICK_COMPLETE",newlyRegistered:1}}},
   [name]:{tick:async()=>receipt}
  }});
  assert.equal(r.status,"ONE_WAKE_RECONCILIATION_REQUIRED",name);
  assert.equal(r.lanes[name].status,receipt.status,name);
  assert.equal(r.lanes.PREPARE.newlyRegistered,1);
  assert.equal(peers,1);
 }
});

test("S019: ordinary owner cancellation before a peer starts is stopped, not a fabricated reconciliation",async()=>{
 const stop=new AbortController(),seen=[];
 const r=await runOneWakeLanes({signal:stop.signal,lanes:{
  PRE:{tick:async()=>{stop.abort();seen.push("pre");return {status:"NO_DUE_WORK"}}},
  POST_RECOVER:{tick:async()=>{seen.push("post");return {status:"NO_DUE_WORK"}}}
 }});
 assert.deepEqual(seen,["pre"]);
 assert.equal(r.status,"ONE_WAKE_STOPPED");
 assert.equal(r.lanes.PRE.status,"NO_DUE_WORK");
 assert.equal(r.lanes.POST_RECOVER.status,"LANE_STOPPED");
});
test("F048: intentional one-wake abort never hides an explicit unknown custody result",async()=>{
 const stop=new AbortController();
 const r=await runOneWakeLanes({signal:stop.signal,lanes:{
  SOURCE:{tick:async()=>{stop.abort();return {status:"REQUEST_UNCERTAIN_NO_REPLAY"}}},
  PRE:{tick:async()=>({status:"NO_DUE_WORK"})}
 }});
 assert.equal(r.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
 assert.equal(r.lanes.SOURCE.status,"REQUEST_UNCERTAIN_NO_REPLAY");
});

test("S040: owner cancellation after clean primary receipt does not start private retention",async()=>{
 const stop=new AbortController(),seen=[];
 const r=await runOneWakeLanes({signal:stop.signal,lanes:{
  PRIMARY_RETENTION:{tick:async()=>{seen.push("primary");return verifiedPrimaryIdle()}},
  PRIVATE_RETENTION:{tick:async()=>{seen.push("private");throw Error("cancelled private must not run")}}
 },report:v=>{if(v.lane==="PRIMARY_RETENTION")stop.abort()}});
 assert.deepEqual(seen,["primary"]);
 assert.equal(r.lanes.PRIMARY_RETENTION.status,"NO_DUE_WORK");
 assert.equal(r.lanes.PRIVATE_RETENTION.status,"LANE_STOPPED");
 assert.equal(r.status,"ONE_WAKE_STOPPED");
});

test("S008/S040: clean primary retention permits private cleanup while slow SOURCE is still in flight",async()=>{
 const stop=new AbortController(),seen=[];let releaseSource,notifyPrivate;
 const sourceGate=new Promise(resolve=>{releaseSource=resolve});
 const privateStarted=new Promise(resolve=>{notifyPrivate=resolve});
 const running=runOneWakeLanes({signal:stop.signal,lanes:{
  SOURCE:{tick:async()=>{seen.push("source-start");await sourceGate;seen.push("source-end");return {status:"NO_DUE_WORK"}}},
  PRIMARY_RETENTION:{tick:async()=>{seen.push("primary");return verifiedPrimaryIdle()}},
  PRIVATE_RETENTION:{tick:async()=>{seen.push("private");notifyPrivate();return retention()}}
 }});
 try{
  await Promise.race([privateStarted,new Promise((_,reject)=>setTimeout(()=>reject(Error("PRIVATE_EXPIRY_BLOCKED_BY_UNRELATED_SOURCE")),1000))]);
  assert.equal(seen.includes("source-end"),false,"slow SOURCE must not gate private expiry");
  assert.ok(seen.indexOf("primary")<seen.indexOf("private"),"primary readback first");
 }finally{releaseSource()}
 const result=await running;
 assert.equal(result.status,"ONE_WAKE_NO_DUE_WORK_NO_GO");
 assert.equal(result.lanes.PRIVATE_RETENTION.status,"NO_DUE_WORK");
 assert.equal(result.lanes.SOURCE.status,"NO_DUE_WORK");
});

test("S040: a held primary remains an isolated private deletion veto while SOURCE progresses",async()=>{
 const order=[];
 const r=await runOneWakeLanes({signal:signal(),lanes:{
  SOURCE:{tick:async()=>{order.push("source");return {status:"COLLECTION_TICK_COMPLETE",processed:1}}},
  PRIMARY_RETENTION:{tick:async()=>{order.push("primary");return retention({status:"RETENTION_REMAINS",dueCount:1})}},
  PRIVATE_RETENTION:{tick:async()=>{throw Error("private must never touch writer")}}
 }});
 assert.ok(order.includes("source"));
 assert.equal(r.lanes.PRIVATE_RETENTION.status,"PRIVATE_EXPIRY_SKIPPED_PRIMARY_HOLD");
 assert.equal(r.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
});

test("S019/W064: nominal completion cannot hide held signed PRE, POST or pacing peers",async()=>{
 const cases=[
  ["PREPARE",{status:"ENROLLMENT_TICK_COMPLETE",memberHeld:2}],
  ["PRE",{status:"PRE_TICK_COMPLETE",heldShards:1}],
  ["PRE",{status:"PRE_TICK_COMPLETE",unavailableDays:1}],
  ["PRE",{status:"PRE_TICK_COMPLETE",verifiedWithoutQueueAck:1}],
  ["POST_SETTLE",{status:"POST_SETTLEMENT_TICK_COMPLETE",conflictingMembers:1}],
  ["SOURCE",{status:"SOURCE_TICK_COMPLETE",invalidPacing:1}]
 ];
 for(const [name,receipt] of cases){
  let calls=0;
  const result=await runOneWakeLanes({
   signal:signal(),
   lanes:{[name]:{tick:async()=>{calls++;return receipt}}}
  });
  assert.equal(calls,1,"one attempt only: "+name);
  assert.equal(result.status,"ONE_WAKE_RECONCILIATION_REQUIRED",name+" "+JSON.stringify(receipt));
  assert.equal(result.lanes[name].status,receipt.status);
  assert.equal(result.releaseReady,false);
  assert.equal(result.scientificAcceptance,false);
 }
 const clean=await runOneWakeLanes({signal:signal(),lanes:{
  PRE:{tick:async()=>({status:"PRE_TICK_COMPLETE",verified:1,memberHeld:0,conflictingMembers:0})}
 }});
 assert.equal(clean.status,"ONE_WAKE_EXECUTED_NO_GO");
});

test("W064/W075/S019: bounded wake reports conflicts and exact pending readback without exposing identities",async()=>{
 for(const [lane,receipt] of [
  ["SOURCE",{status:"SOURCE_SCAN_PAGE_EXHAUSTED",conflicts:1}],
  ["PRE",{status:"PRE_STOPPED",pendingExactReadback:1}]
 ]){
  const stop=new AbortController();
  const result=await runOneWakeLanes({signal:stop.signal,lanes:{
   [lane]:{tick:async()=>{stop.abort();return {...receipt,privateReference:"must not leak"}}}
  }});
  assert.equal(result.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
  assert.equal(result.lanes[lane].conflicts??result.lanes[lane].pendingExactReadback,1);
  assert.equal(Object.hasOwn(result.lanes[lane],"privateReference"),false);
 }
});

test("C009/F048: protected native PRE host admits the captured lane selection, not a later paid capability",async()=>{
 const sha="a".repeat(40),env={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
 GITHUB_EVENT_NAME:"schedule",GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-cd-github-bounded-pre-tick.yml@refs/heads/main",
 GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"49779244254",GITHUB_SHA:sha};
 const caller={pre:{}},selected=snapshotProtectedCollectorInputs(caller);
 assert.equal(protectedOneWakeHostApproved(env,sha,selected),true);
 await Promise.resolve().then(()=>{caller.source={runtime:{credential:"forbidden"}};delete caller.pre});
 assert.equal(protectedOneWakeHostApproved(env,sha,caller),false);
 assert.equal(protectedOneWakeHostApproved(env,sha,selected),true);
 assert.deepEqual(Object.keys(selected),["pre"]);
 assert.equal(selected.source,undefined);
 assert.equal(protectedOneWakeHostApproved({...env,GITHUB_RUN_ATTEMPT:"2"},sha,selected),false);
});

test("F015/S040: primary-only one wake refuses a structurally incomplete clean retention census",async()=>{
 const clean=retention();
 const broken=[
  {status:"NO_DUE_WORK",dueCount:0,hardOverdue:0},
  ...["dueCount","hardOverdue","foreignHardOverdue","invalid","deletionStopUnresolved"].map(field=>{
   const copy={...clean};delete copy[field];return copy;
  }),
  retention({invalid:1}),retention({foreignHardOverdue:1}),
  retention({deletionStopUnresolved:true}),retention({dueCount:1})
 ];
 for(const receipt of broken){
  let primary=0,peer=0;
  const out=await runOneWakeLanes({signal:signal(),lanes:{
   PRIMARY_RETENTION:{tick:async()=>{primary++;return receipt}},
   PRE:{tick:async()=>{peer++;return {status:"PRE_TICK_COMPLETE",verified:1}}}
  }});
  assert.equal(primary,1);assert.equal(peer,1);
  assert.equal(out.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
  assert.equal(out.lanes.PRE.verified,1);
  assert.equal(out.releaseReady,false);
 }
 const accepted=await runOneWakeLanes({signal:signal(),lanes:{
  PRIMARY_RETENTION:{tick:async()=>verifiedPrimaryIdle()}
 }});
 assert.equal(accepted.status,"ONE_WAKE_NO_DUE_WORK_NO_GO");
 assert.equal(accepted.scientificAcceptance,false);
});

test("C009/F048: concurrent peers cannot replace an admitted wake capability",async()=>{
 let original=0,replacement=0;
 const lanes={PREPARE:{tick:async()=>{lanes.PRE={tick:async()=>{replacement++;return {status:"PRE_TICK_COMPLETE"}}};return {status:"ENROLLMENT_TICK_COMPLETE"}}},
 PRE:{tick:async()=>{original++;return {status:"PRE_TICK_COMPLETE",verified:1}}}};
 const out=await runOneWakeLanes({lanes,signal:signal()});
 assert.equal(original,1);assert.equal(replacement,0);assert.equal(out.lanes.PRE.verified,1);
});

test("F015/S040: verify-only Phase7 research census with due data never reports a clean wake",async()=>{
 let pre=0;
 const due=await runOneWakeLanes({signal:signal(),lanes:{
  RESEARCH_RETENTION:{tick:async()=>({status:"P7_EXPIRY_VERIFY_ONLY_NO_GO",dueCount:3,providerCalls:0})},
  PRE:{tick:async()=>{pre++;return {status:"PRE_TICK_COMPLETE",verified:1,providerCalls:0}}}
 }});
 assert.equal(pre,1);
 assert.equal(due.lanes.PRE.verified,1);
 assert.equal(due.lanes.RESEARCH_RETENTION.dueCount,3);
 assert.equal(due.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
 const empty=await runOneWakeLanes({signal:signal(),lanes:{
  RESEARCH_RETENTION:{tick:async()=>({status:"P7_EXPIRY_VERIFY_ONLY_NO_GO",dueCount:0,providerCalls:0})}
 }});
 assert.equal(empty.status,"ONE_WAKE_EXECUTED_NO_GO");
 assert.equal(empty.scientificAcceptance,false);
});

test("S040: independent research cleanup preserves PRE while private deletion waits for primary census",async()=>{
 let research=0,pre=0,privateCalls=0;
 const result=await runOneWakeLanes({signal:signal(),lanes:{
  PRIMARY_RETENTION:{tick:async()=>retention({status:"RETENTION_REMAINS",dueCount:2})},
  PRIVATE_RETENTION:{tick:async()=>{privateCalls++;return retention()}},
  RESEARCH_RETENTION:{tick:async()=>{research++;return {status:"P7_EXPIRY_DUE_ONLY_INDEPENDENT_READBACK",deletedBundles:2,dueCount:0,providerCalls:0}}},
  PRE:{tick:async()=>{pre++;return {status:"PRE_TICK_COMPLETE",verified:1,providerCalls:0}}}
 }});
 assert.equal(research,1);assert.equal(pre,1);assert.equal(privateCalls,0);
 assert.equal(result.lanes.RESEARCH_RETENTION.deletedBundles,2);
 assert.equal(result.lanes.PRIVATE_RETENTION.status,"PRIVATE_EXPIRY_SKIPPED_PRIMARY_HOLD");
 assert.equal(result.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
});

test("F015/W067/H067/S040: cleared research backlog preserves deadline incident in the wake without blocking PRE",async()=>{
 let pre=0;
 const r=await runOneWakeLanes({signal:signal(),lanes:{
  RESEARCH_RETENTION:{tick:async()=>({status:"P7_EXPIRY_DUE_ONLY_INDEPENDENT_READBACK",deletedBundles:2,dueCount:0,initialHardOverdue:2,hardOverdue:0,deadlineEvidenceHold:true,providerCalls:0})},
  PRE:{tick:async()=>{pre++;return {status:"PRE_TICK_COMPLETE",verified:1,providerCalls:0}}}
 }});
 assert.equal(pre,1);assert.equal(r.lanes.PRE.verified,1);
 assert.equal(r.lanes.RESEARCH_RETENTION.initialHardOverdue,2);assert.equal(r.lanes.RESEARCH_RETENTION.hardOverdue,0);
 assert.equal(r.lanes.RESEARCH_RETENTION.deadlineEvidenceHold,true);assert.equal(r.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
});

test("F048/C009: protected role owner cannot change credentials or code scope during asynchronous admission",()=>{
 const source=`
 import assert from "node:assert/strict";
 import {createHash} from "node:crypto";
 import {execFileSync} from "node:child_process";
 import {openUv022ProtectedReviewRole} from "./scripts/uv022-one-wake-runtime.mjs";
 const code=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
 const role=(actor,key)=>({actor,databaseUrlEnv:key,endpointSha256:"a".repeat(64),functions:[],tables:[{relation:"clean.fixture",select:true}]});
 const roles={DAY_READER:role("PRIVATE_READER","UV022_TEST_DAY_URL"),REVIEW_PUBLISHER:role("PRIVATE_PUBLISHER","UV022_TEST_PUBLISH_URL")};
 const bytes=Buffer.from(JSON.stringify({schema:"v39.uv022.protected-role-plan.v1",reviewedCodeSha:code,roles}));
 Object.assign(process.env,{GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-cd-github-bounded-pre-tick.yml@refs/heads/main",GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"123456",GITHUB_SHA:code,ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",UV022_TEST_DAY_URL:"fixture",UV022_TEST_PUBLISH_URL:"fixture",UV022_PROTECTED_ROLE_PLAN_BASE64:bytes.toString("base64"),UV022_PROTECTED_ROLE_PLAN_SHA256:createHash("sha256").update(bytes).digest("hex")});
 const args={env:process.env,actualCodeSha:code,mode:"PUBLISH_PRE_PROOF",input:{},signal:new AbortController().signal};
 await assert.rejects(openUv022ProtectedReviewRole({...args,ownerAdmission:async()=>{process.env.UV022_TEST_PUBLISH_URL="changed";return true}}),/REVIEW_ROLE_ADMISSION_DRIFT/);
 process.env.UV022_TEST_PUBLISH_URL="fixture";
 await assert.rejects(openUv022ProtectedReviewRole({...args,ownerAdmission:async()=>{process.env.GITHUB_RUN_ID="123457";return true}}),/REVIEW_ROLE_ADMISSION_DRIFT/);
 process.env.GITHUB_RUN_ID="123456";
 await assert.rejects(openUv022ProtectedReviewRole({...args,ownerAdmission:async()=>{args.input.assertCommissioned=async()=>true;return true}}),/REVIEW_ROLE_ADMISSION_DRIFT/);
 delete args.input.assertCommissioned;
 await assert.rejects(openUv022ProtectedReviewRole({...args,ownerAdmission:async()=>{process.env.GITHUB_REF="refs/heads/other";return true}}),/REVIEW_ROLE_ADMISSION_DRIFT/);
 `;
 const run=spawnSync(process.execPath,["--input-type=module","-e",source],{encoding:"utf8",env:{PATH:process.env.PATH,HOME:process.env.HOME}});
 assert.equal(run.status,0,run.stderr);
});

test("S019/F026/C009: existing scheduled PRE owner allows optional NOAA/ADSB but not paid SOURCE/POST",()=>{
 const sha="a".repeat(40),base={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
  GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"schedule",
  GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-cd-github-bounded-pre-tick.yml@refs/heads/main",
  GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"49900123456",GITHUB_SHA:sha,
  ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0"};
 assert.equal(protectedOneWakeHostApproved(base,sha,{weather:{},adsb:{},pre:{}}),true);
 for(const denied of [{source:{}},{post:{}},{postRecovery:{}},{postSettlement:{}},{retention:{primary:{}}},{preAttestation:{}}])
  assert.equal(protectedOneWakeHostApproved(base,sha,{adsb:{},...denied}),false);
 const paid={...base,GITHUB_EVENT_NAME:"workflow_dispatch",
  GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-one-signed-day-source-child-dispatch.yml@refs/heads/main"};
 assert.equal(protectedOneWakeHostApproved(paid,sha,{adsb:{}}),false);
 assert.equal(protectedOneWakeHostApproved(paid,sha,{weather:{}}),false);
 for(const invalid of [{GITHUB_RUN_ATTEMPT:"2"},{GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart"},
   {GITHUB_EVENT_NAME:"pull_request"},{DATABASE_URL:"postgres://admin@forbidden/neondb"}])
  assert.equal(protectedOneWakeHostApproved({...base,...invalid},sha,{weather:{}}),false);
});

test("C009/F048: optional NOAA/ADSB worker admission is disarmed from any paid provider credential or process arm",()=>{
 const sha="a".repeat(40),base={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
  GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"schedule",
  GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-cd-github-bounded-pre-tick.yml@refs/heads/main",
  GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"49900123457",GITHUB_SHA:sha,
  ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0"};
 for(const name of ["weather","adsb"]){
  assert.equal(protectedOneWakeHostApproved(base,sha,{[name]:{}}),true);
  for(const bad of [{ADB_AUTO_COLLECT:"1"},{V39_PHASE6_PROCESS_ARMED:"1"},
   {AERODATABOX_API_KEY:"secret"},{RAPIDAPI_KEY:"secret"},
   {AERODATABOX_WEBHOOK_SECRET:"secret"}])
   assert.equal(protectedOneWakeHostApproved({...base,...bad},sha,{[name]:{}}),false);
 }
});

test("F048/S019: hostile worker result accessors cannot throw after independent SOURCE/PRE/POST ticks",async()=>{
 let peerRuns=0,gets=0;
 const hostile={};
 Object.defineProperty(hostile,"status",{enumerable:true,
  get(){gets++;throw Error("must not execute status getter")}});
 const output=await runOneWakeLanes({signal:signal(),lanes:{
  SOURCE:{tick:async()=>hostile},
  PRE:{tick:async()=>{peerRuns++;return {status:"PRE_TICK_COMPLETE",verified:1}}},
  POST_RECOVER:{tick:async()=>{peerRuns++;return {status:"POST_RECOVERY_TICK_COMPLETE",recoveredCaptures:1}}}
 }});
 assert.equal(gets,0);
 assert.equal(peerRuns,2);
 assert.equal(output.lanes.SOURCE.status,"LANE_RESULT_INVALID_NO_REPLAY");
 assert.equal(output.lanes.PRE.verified,1);
 assert.equal(output.lanes.POST_RECOVER.recoveredCaptures,1);
 assert.equal(output.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
});
test("S040/F048: an unreadable PRIMARY receipt cannot authorize private expiry or lose independent PRE",async()=>{
 let privateCalls=0;
 const hostile={status:"NO_DUE_WORK"};
 Object.defineProperty(hostile,"dueCount",{get(){throw Error("untrusted primary getter")}});
 const out=await runOneWakeLanes({signal:signal(),lanes:{
  PRIMARY_RETENTION:{tick:async()=>hostile},
  PRIVATE_RETENTION:{tick:async()=>{privateCalls++;return {status:"NO_DUE_WORK"}}},
  PRE:{tick:async()=>({status:"PRE_TICK_COMPLETE",verified:1})}
 }});
 assert.equal(privateCalls,0);
 assert.equal(out.lanes.PRIVATE_RETENTION.status,"PRIVATE_EXPIRY_SKIPPED_PRIMARY_HOLD");
 assert.equal(out.lanes.PRE.verified,1);
 assert.equal(out.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
});

test("F048: shared receipt snapshot drops nested malicious histogram getters after a committed peer",async()=>{
 let gets=0;
 const hist={};Object.defineProperty(hist,"HOLD_NO_REPLAY",{enumerable:true,
  get(){gets++;throw Error("getter")}});
 const result=await runOneWakeLanes({signal:signal(),lanes:{
  PRE:{tick:async()=>({status:"PRE_TICK_COMPLETE",verified:1,outcomes:hist})},
  POST_RECOVER:{tick:async()=>({status:"POST_RECOVERY_TICK_COMPLETE",recoveredCaptures:1})}
 }});
 assert.equal(result.lanes.PRE.status,"LANE_RESULT_INVALID_NO_REPLAY");
 assert.equal(result.lanes.PRE.verified,undefined);
 assert.equal(result.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
 assert.equal(result.lanes.POST_RECOVER.recoveredCaptures,1);
 assert.equal(gets,0);
});


test("F015/F048/S040: observational report cannot rewrite primary custody admission after the tick",async()=>{
 for(const initialDue of [0,1]){
  const original=initialDue===0?await verifiedPrimaryIdle():retention({dueCount:initialDue});let privateCalls=0,preCalls=0;
  const out=await runOneWakeLanes({signal:signal(),lanes:{
   PRIMARY_RETENTION:{tick:async()=>original},
   PRIVATE_RETENTION:{tick:async()=>{privateCalls++;return retention()}},
   PRE:{tick:async()=>{preCalls++;return {status:"PRE_TICK_COMPLETE",verified:1}}}
  },report:result=>{if(result.lane==="PRIMARY_RETENTION"||result.status==="NO_DUE_WORK"){try{original.dueCount=1-initialDue}catch{}}}});
  assert.equal(preCalls,1);assert.equal(privateCalls,initialDue===0?1:0);
  assert.equal(out.lanes.PRIMARY_RETENTION.dueCount,initialDue);
  if(initialDue===1){assert.equal(out.lanes.PRIVATE_RETENTION.status,"PRIVATE_EXPIRY_SKIPPED_PRIMARY_HOLD");assert.equal(out.status,"ONE_WAKE_RECONCILIATION_REQUIRED")}
 }
});

test("C009/F048 I267/T264: one wake refuses shared SOURCE/PRE tick before any irreversible attempt",async()=>{
 let attempts=0;
 const same=async()=>{attempts++;return {status:"NO_DUE_WORK"}};
 const bad={SOURCE:{tick:same},PRE:{tick:same}};
 await assert.rejects(runOneWakeLanes({lanes:bad,signal:signal()}),/UV022_WAKE_DUPLICATE_LANE_TICK/);
 assert.equal(attempts,0);
 // Separately admitted lane callbacks retain existing independent progress.
 const good=await runOneWakeLanes({lanes:{
  SOURCE:{tick:async()=>({status:"NO_DUE_WORK"})},
  PRE:{tick:async()=>({status:"NO_DUE_WORK"})}
 },signal:signal()});
 assert.equal(good.status,"ONE_WAKE_NO_DUE_WORK_NO_GO");
 assert.equal(good.releaseReady,false);
});

test("F042/F048 I274/T271: bounded owner settles only after current independent signed POST publisher readback",async()=>{
 let beginReview,finishReview;
 const reviewStarted=new Promise(resolve=>{beginReview=resolve});
 const reviewBarrier=new Promise(resolve=>{finishReview=resolve});
 const order=[];let published=false,settlementScans=0;
 // Deliberately list the settlement lane before POST_REVIEW. An array order
 // or independent Promise.all must never substitute for committed readback.
 const pending=runOneWakeLanes({signal:signal(),lanes:{
  POST_SETTLE:{tick:async()=>{
   settlementScans++;assert.equal(published,true,"review publication finished before settlement selector");
   order.push("settle");return {status:"POST_TICK_COMPLETE",verified:1,reconciled:1};
  }},
  POST_REVIEW:{tick:async()=>{
   order.push("review-start");beginReview();await reviewBarrier;
   published=true;order.push("review-committed");
   return {status:"POST_REVIEW_PUBLISHED_VERIFIED",selected:1,published:1,verifiedInserts:1};
  }},
  POST_RECOVER:{tick:async()=>{order.push("recover");return {status:"POST_RECOVERY_TICK_COMPLETE",recoveredCaptures:1}}},
  PRE:{tick:async()=>{order.push("pre");return {status:"PRE_TICK_COMPLETE",verified:1}}}
 }});
 await reviewStarted;
 await Promise.resolve();
 assert.equal(settlementScans,0,"no early scan while reviewer is publishing");
 assert.ok(order.includes("recover"),"already committed POST recovery not blocked by pending review");
 assert.ok(order.includes("pre"),"cutoff-safe PRE not blocked by pending review");
 finishReview();
 const completed=await pending;
 assert.equal(completed.lanes.POST_SETTLE.verified,1);
 assert.equal(completed.lanes.POST_REVIEW.verifiedInserts,1);
 assert.equal(settlementScans,1,"one receiver scan, no retry");
 assert.ok(order.indexOf("review-committed")<order.indexOf("settle"));
 assert.equal(completed.status,"ONE_WAKE_EXECUTED_NO_GO");
});
test("F042/F048 I274/T271: failed signed reviewer never vetoes older independently verified POST settlement",async()=>{
 const order=[];let attempts=0;
 const out=await runOneWakeLanes({signal:signal(),lanes:{
  POST_SETTLE:{tick:async()=>{
   attempts++;order.push("settle-existing");
   return {status:"POST_TICK_COMPLETE",verified:1,reconciled:1};
  }},
  POST_REVIEW:{tick:async()=>{order.push("review-unavailable");throw Error("independent reviewed archive unavailable")}},
  PRE:{tick:async()=>({status:"PRE_TICK_COMPLETE",verified:1})}
 }});
 assert.deepEqual(order,["review-unavailable","settle-existing"]);
 assert.equal(attempts,1);
 assert.equal(out.lanes.POST_REVIEW.status,"LANE_EXECUTION_UNKNOWN_NO_REPLAY");
 assert.equal(out.lanes.POST_SETTLE.verified,1);
 assert.equal(out.lanes.PRE.verified,1);
 assert.equal(out.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
 const solo=await runOneWakeLanes({signal:signal(),lanes:{
  POST_SETTLE:{tick:async()=>{attempts++;return {status:"POST_TICK_COMPLETE",verified:1}}}
 }});
 assert.equal(attempts,2,"standalone settlement does not require a reviewer lane");
 assert.equal(solo.status,"ONE_WAKE_EXECUTED_NO_GO");
});
test("F042/F048 I274/T271: cancellation while current POST review is pending does not start settlement",async()=>{
 const ctl=new AbortController(),order=[];
 let beginReview,finishReview;
 const started=new Promise(resolve=>{beginReview=resolve}),barrier=new Promise(resolve=>{finishReview=resolve});
 const pending=runOneWakeLanes({signal:ctl.signal,lanes:{
  POST_SETTLE:{tick:async()=>{order.push("settlement-must-not-run");throw Error("cancelled");}},
  POST_REVIEW:{tick:async()=>{beginReview();await barrier;return {status:"POST_REVIEW_PUBLISHED_VERIFIED",verifiedInserts:0}}}
 }});
 await started;ctl.abort();finishReview();
 const out=await pending;
 assert.deepEqual(order,[]);
 assert.equal(out.lanes.POST_SETTLE.status,"LANE_STOPPED");
 assert.equal(out.status,"ONE_WAKE_STOPPED");
});


test("I290/T287: bounded supervisor preserves unpublished scientific work and continues independent settlement",async()=>{
 const stop=new AbortController();let settled=0;
 const out=await runOneWakeLanes({signal:stop.signal,lanes:{
  POST_REVIEW:{tick:async()=>({status:"POST_REVIEW_PUBLISHED_VERIFIED",selected:3,issued:2,published:1,unresolvedSelections:1,unstartedPublications:1})},
  POST_SETTLE:{tick:async()=>{settled++;return {status:"NO_DUE_WORK"}}}
 }});
 assert.equal(out.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
 assert.equal(out.lanes.POST_REVIEW.unresolvedSelections,1);assert.equal(out.lanes.POST_REVIEW.unstartedPublications,1);
 assert.equal(settled,1);
});

// Phase 6B exact paid SOURCE child is authorized for one signed original.
// The generic multi-page source planner is an unadopted engineering option,
// not permission to widen the historical GitHub child to a due-query scan.
test("I338/T335: protected original-one-SOURCE owner refuses all SOURCE paging selections",()=>{
 const code="f".repeat(40);
 const original={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
  GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"workflow_dispatch",
  GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-one-signed-day-source-child-dispatch.yml@refs/heads/main",
  GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"50781234567",GITHUB_SHA:code,
  ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0"};
 assert.equal(protectedOneWakeHostApproved(original,code,{prepare:{}}),true);
 for(const selected of [{source:{}},{source:{pagesPerWake:1}},
  {source:{pagesPerWake:3}},{source:{pagesPerWake:3},prepare:{}},
  {source:{pagesPerWake:3},pre:{}}]){
  assert.equal(protectedOneWakeHostApproved(original,code,selected),false,
   "a source child cannot claim a broader paid physical scan");
 }
 const research={...original,GITHUB_WORKFLOW_REF:
  "HKcode22/ReplitTranvr/.github/workflows/phase6-stored-post-recovery-no-provider.yml@refs/heads/main",
  GITHUB_EVENT_NAME:"workflow_dispatch"};
 assert.equal(protectedOneWakeHostApproved(research,code,{source:{pagesPerWake:3}}),false);
});

test("F048/T329: one-wake reporter cannot alter nested receipt or conceal unresolved peer",async()=>{
 const unknown="POST_CAPTURE_UNKNOWN_NO_REPLAY";
 const result=await runOneWakeLanes({signal:signal(),lanes:{
  POST_ACQUIRE:{tick:async()=>({status:"POST_ACQUISITION_TICK_COMPLETE",outcomes:{[unknown]:1}})},
  PRE:{tick:async()=>({status:"PRE_TICK_COMPLETE",verified:1})}
 },report:x=>{if(x.outcomes)try{x.outcomes[unknown]=0}catch{}}});
 assert.equal(result.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
 assert.equal(result.lanes.POST_ACQUIRE.outcomes[unknown],1);
 assert.equal(result.lanes.PRE.verified,1);
});

test("F048/T329: verified PRE exact readback alone is not an unresolved no-replay status",async()=>{
 const result=await runOneWakeLanes({signal:signal(),lanes:{
  PRE_REVIEW:{tick:async()=>({status:"PRE_REVIEW_PROOFS_PUBLISHED_VERIFIED",published:1,
   outcomes:{PRE_REVIEW_EXACT_READBACK_NO_REPLAY:1}})}
 }});
 assert.equal(result.status,"ONE_WAKE_EXECUTED_NO_GO");
 assert.equal(result.lanes.PRE_REVIEW.published,1);
});


test("F048/C009: bounded PRE and POST owner refuses credential or valid run identity drift before opening roles",()=>{
 const source=`
 import assert from "node:assert/strict";
 import {createHash} from "node:crypto";
 import {execFileSync} from "node:child_process";
 import {executeUv022ProtectedOneWake} from "./scripts/uv022-one-wake-runtime.mjs";
 const code=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
 const roles={DAY_READER:{actor:"PRIVATE_READER",databaseUrlEnv:"UV022_TEST_DAY_URL",endpointSha256:"a".repeat(64),functions:[],tables:[{relation:"clean.fixture",select:true}]}};
 const bytes=Buffer.from(JSON.stringify({schema:"v39.uv022.protected-role-plan.v1",reviewedCodeSha:code,roles}));
 const base={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"123456",GITHUB_SHA:code,ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",UV022_TEST_DAY_URL:"fixture"};
 for(const [workflow,inputs] of [["phase5-cd-github-bounded-pre-tick.yml",{pre:{}}],["phase6-stored-post-recovery-no-provider.yml",{postRecovery:{}}]]){
  for(const [name,value] of [["UV022_TEST_DAY_URL","different"],["GITHUB_RUN_ID","123457"]]){
   Object.assign(process.env,base,{GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/"+workflow+"@refs/heads/main"});
   let calls=0;
   const out=await executeUv022ProtectedOneWake({planBase64:bytes.toString("base64"),planSha256:createHash("sha256").update(bytes).digest("hex"),actualCodeSha:code,env:process.env,inputs,signal:new AbortController().signal,sessionDeadlineMs:1000,ownerAdmission:async()=>{calls++;process.env[name]=value;return true}});
   assert.equal(calls,1);
   assert.equal(out.status,"ONE_WAKE_OWNER_ADMISSION_HELD");
   assert.deepEqual(out.lanes,{});
  }
 }
 `;
 const run=spawnSync(process.execPath,["--input-type=module","-e",source],{encoding:"utf8",env:{PATH:process.env.PATH,HOME:process.env.HOME}});
 assert.equal(run.status,0,run.stderr);
});

// I401/T398: optional source failures never veto independently admitted PRE,
// but they remain explicit in every per-lane and protected-role diagnostic.
test("I401/T398: failed optional NOAA/ADS-B do not block independent PRE custody or hide failed peers",async()=>{
 const calls=[];
 const out=await runOneWakeLanes({signal:signal(),lanes:{
  PRE:{tick:async()=>{calls.push("pre");return {status:"PRE_TICK_COMPLETE",verified:1}}},
  WEATHER:{tick:async()=>{calls.push("weather");return {status:"WEATHER_COMMISSIONING_REQUIRED"}}},
  ADS_B:{tick:async()=>{calls.push("adsb");throw Error("optional source unavailable")}}
 }});
 assert.equal(out.status,"ONE_WAKE_EXECUTED_NO_GO");
 assert.equal(out.lanes.PRE.verified,1);
 assert.equal(out.lanes.WEATHER.status,"WEATHER_COMMISSIONING_REQUIRED");
 assert.equal(out.lanes.ADS_B.status,"LANE_EXECUTION_UNKNOWN_NO_REPLAY");
 assert.deepEqual(calls.sort(),["adsb","pre","weather"]);
 assert.equal(out.releaseReady,false);
 assert.equal(out.scientificAcceptance,false);
 assert.equal(uv022OneWakeExitCode(out),0);
 assert.equal(uv022OneWakeExitCode({...out,configurationHeld:["weather","adsb"]}),0);
 assert.equal(uv022OneWakeExitCode({...out,configurationHeld:["pre","weather"]}),2);
});
test("I401/T398: optional-only holds and actual SOURCE/retention uncertainty still fail closed",async()=>{
 const alone=await runOneWakeLanes({signal:signal(),lanes:{
  WEATHER:{tick:async()=>({status:"WEATHER_COMMISSIONING_REQUIRED"})}
 }});
 assert.equal(alone.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
 assert.equal(uv022OneWakeExitCode(alone),2);
 assert.equal(uv022OneWakeExitCode({...alone,status:"ONE_WAKE_EXECUTED_NO_GO",configurationHeld:["weather"]}),2);
 const critical=await runOneWakeLanes({signal:signal(),lanes:{
  SOURCE:{tick:async()=>({status:"RESERVATION_UNKNOWN_NO_REPLAY"})},
  PRE:{tick:async()=>({status:"PRE_TICK_COMPLETE",verified:1})},
  WEATHER:{tick:async()=>({status:"WEATHER_COMMISSIONING_REQUIRED"})}
 }});
 assert.equal(critical.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
 assert.equal(critical.lanes.PRE.verified,1);
 assert.equal(uv022OneWakeExitCode(critical),2);
});

test("I405/T402: a stalled paid owner cannot prevent bounded one-wake return after STOP",async()=>{
 const stop=new AbortController();let markStart,markPre,sourceCalls=0,preCalls=0;
 const started=new Promise(resolve=>{markStart=resolve});
 const preStarted=new Promise(resolve=>{markPre=resolve});
 const work=runOneWakeLanes({signal:stop.signal,lanes:{
  SOURCE:{tick:async()=>{sourceCalls++;markStart();return new Promise(()=>{})}},
  PRE:{tick:async()=>{preCalls++;markPre();return {status:"PRE_TICK_COMPLETE",verified:1}}}
 }});
 await Promise.all([started,preStarted]);stop.abort();
 const out=await Promise.race([work,new Promise((_,reject)=>setTimeout(
  ()=>reject(Error("bounded owner hung after cancellation")),3500))]);
 assert.equal(out.status,"ONE_WAKE_RECONCILIATION_REQUIRED");
 assert.equal(out.lanes.SOURCE.status,"LANE_EXECUTION_UNKNOWN_NO_REPLAY");
 assert.equal(out.lanes.PRE.status,"PRE_TICK_COMPLETE");
 assert.equal(out.lanes.PRE.verified,1);
 assert.equal(sourceCalls,1);assert.equal(preCalls,1);
 assert.equal(out.scientificAcceptance,false);
});
test("I405/T402: an actual completed primary receipt is preserved across same-tick abort",async()=>{
 const stop=new AbortController();let primaryStarted,finish;
 const started=new Promise(resolve=>{primaryStarted=resolve});
 const completed=new Promise(resolve=>{finish=resolve});
 let privateCalls=0;
 const work=runOneWakeLanes({signal:stop.signal,lanes:{
  PRIMARY_RETENTION:{tick:async()=>{primaryStarted();return completed}},
  PRIVATE_RETENTION:{tick:async()=>{privateCalls++;return retention()}}
 }});
 await started;stop.abort();finish(verifiedPrimaryIdle());
 const r=await work;
 assert.equal(r.status,"ONE_WAKE_STOPPED");
 assert.equal(r.lanes.PRIMARY_RETENTION.status,"NO_DUE_WORK");
 assert.equal(r.lanes.PRIVATE_RETENTION.status,"LANE_STOPPED");
 assert.equal(privateCalls,0,"parent STOP prevents a new private deletion");
});

// I410/T407: optional POST configuration may not gate base PRE/SOURCE.
test("I410/T407: held detached POST roles do not veto independent PRE but still hold POST-only owners",async()=>{
 const pre=await runOneWakeLanes({signal:signal(),lanes:{PRE:{tick:async()=>({status:"PRE_TICK_COMPLETE",verified:1})}}});
 assert.equal(pre.status,"ONE_WAKE_EXECUTED_NO_GO");
 for(const name of ["post","postRecovery","postReview","postSettlement","POST_ACQUIRE","POST_RECOVER","POST_REVIEW","POST_SETTLE"])
  assert.equal(uv022OneWakeExitCode({...pre,configurationHeld:[name]}),0,name);
 for(const name of ["source","pre","primary_retention","PRIMARY_RETENTION"])
  assert.equal(uv022OneWakeExitCode({...pre,configurationHeld:[name]}),2,name);
 const postOnly=await runOneWakeLanes({signal:signal(),lanes:{POST_RECOVER:{tick:async()=>({status:"POST_RECOVERY_TICK_COMPLETE",recoveredCaptures:1})}}});
 assert.equal(postOnly.status,"ONE_WAKE_EXECUTED_NO_GO");
 assert.equal(uv022OneWakeExitCode({...postOnly,configurationHeld:["postSettlement"]}),2);
 assert.equal(uv022OneWakeExitCode({...postOnly,configurationHeld:["weather"]}),0);
 assert.equal(pre.releaseReady,false);assert.equal(postOnly.scientificAcceptance,false);
});

// I411/T408: the governing optional PRE_REVIEW and PRE_ATTEST publishers
// are not collection-wide gates when base PRE/SOURCE/retention is assembled.
// This covers configuration holds only; a real uncertain publication still
// requires local no-replay reconciliation and independent signed authority.
test("I411/T408: optional PRE review and attestation absence never globally vetoes base collection",async()=>{
 for(const base of ["PRE","SOURCE","PRIMARY_RETENTION"]){
  const receipt=base==="PRE"?{status:"PRE_TICK_COMPLETE",verified:1}:
   base==="SOURCE"?{status:"COLLECTION_TICK_COMPLETE",processed:1}:verifiedPrimaryIdle();
  const r=await runOneWakeLanes({signal:signal(),lanes:{[base]:{tick:async()=>receipt}}});
  assert.equal(r.status,base==="PRIMARY_RETENTION"?"ONE_WAKE_NO_DUE_WORK_NO_GO":"ONE_WAKE_EXECUTED_NO_GO",base);
  for(const hold of ["preReview","preAttestation","PRE_REVIEW","PRE_ATTEST"])
   assert.equal(uv022OneWakeExitCode({...r,configurationHeld:[hold]}),0,base+" "+hold);
  assert.equal(uv022OneWakeExitCode({...r,configurationHeld:["pre"]}),2,base);
 }
 const reviewOnly=await runOneWakeLanes({signal:signal(),lanes:{
  PRE_REVIEW:{tick:async()=>({status:"PRE_REVIEW_PROOFS_PUBLISHED_VERIFIED",verified:1})}
 }});
 assert.equal(uv022OneWakeExitCode({...reviewOnly,configurationHeld:["preAttestation"]}),2);
 assert.equal(uv022OneWakeExitCode({...reviewOnly,configurationHeld:["post"]}),2);
 assert.equal(reviewOnly.releaseReady,false);
});
