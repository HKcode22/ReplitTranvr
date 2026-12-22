import test from "node:test";
import assert from "node:assert/strict";
import {collectCutoverSnapshot,summarizeCutoverSnapshot} from "../scripts/uv022-cutover-readiness.mjs";
const main="7".repeat(40),clean="a".repeat(40);
const fixture=()=>({targetMain:{object:{sha:main}},clean:{object:{sha:clean}},
 sourceWorkflow:{state:"disabled_manually"},postWorkflow:{state:"disabled_manually"},
 primaryRetention:{state:"active"},
 primaryRetentionRuns:{workflow_runs:[{id:30,status:"completed",conclusion:"failure",created_at:"2026-12-20T21:23:29Z"}]},
 branchRuns:{workflow_runs:[]},
 relayRuns:{workflow_runs:[{id:11,name:"TRAVNR EXTERNAL CLOCK ROLLING_ROOT",status:"completed",conclusion:"failure",created_at:"2026-12-20T10:30:00Z"},
 {id:12,name:"TRAVNR EXTERNAL CLOCK PRIMARY_BACKSTOP",status:"completed",conclusion:"success",created_at:"2026-12-20T10:40:00Z"}]},
 offlineRuns:{workflow_runs:[{id:20,head_sha:clean,status:"completed",conclusion:"success",created_at:"2026-12-20T10:20:00Z"}]}});
test("paid child pause preserves independent retention, never infers GO",()=>{
 const o=summarizeCutoverSnapshot(fixture());
 assert.equal(o.paidChildPauseObserved,true);assert.equal(o.primaryRetentionWorkflow,"ACTIVE");
 assert.equal(o.currentHeadOfflineCiGreen,true);assert.equal(o.protectedRoleCatalogVerified,false);
 assert.equal(o.productionCommissioned,false);assert.equal(o.providerCalls,0);
 assert.equal(o.primaryRetentionRunDisposition,"WORKFLOW_NON_SUCCESS_MAY_HAVE_COMMITTED_DELETION_REVIEW_RECEIPTS");
 assert(o.ownerReviewActions.includes("REVIEW_ACTUAL_PRIMARY_RETENTION_JOB_RECEIPTS_AND_DEADLINE_INCIDENT_WITHOUT_REPLAY"));
 assert.equal(o.inFlightOrUnknownOriginalsReconciled,false);
 assert.deepEqual(o.latestRelayRollingRoot,{id:11,status:"completed",conclusion:"failure",createdAt:"2026-12-20T10:30:00Z"});
 assert(o.ownerReviewActions.includes("REUSE_EXISTING_SOURCE_ACTOR_OR_MINIMIZE_SOURCE_PLAN_ONLY_AT_PAID_STAGE_B"));
});
test("relay backstop success does not mask failed rolling root",()=>{
 const x=fixture();x.relayRuns.workflow_runs[1]={id:14,name:"TRAVNR EXTERNAL CLOCK ROLLING_ROOT",status:"completed",conclusion:"success",created_at:"2026-12-20T10:00:00Z"};
 assert.equal(summarizeCutoverSnapshot(x).latestRelayRollingRoot.conclusion,"failure");
 assert(summarizeCutoverSnapshot(x).ownerReviewActions.includes("CHECK_RELAY_AUTH_AND_NEW_POST_ROTATION_WAKE_RECEIPTS"));
});
test("later rolling success still cannot certify SOURCE or PRE",()=>{
 const x=fixture();x.relayRuns.workflow_runs.unshift({id:15,name:"TRAVNR EXTERNAL CLOCK ROLLING_ROOT",status:"completed",conclusion:"success",created_at:"2026-12-20T11:30:00Z"});
 const o=summarizeCutoverSnapshot(x);
 assert.equal(o.latestRelayRollingRoot.conclusion,"success");
 assert.equal(o.latestRollingRootProvesSourceOrPreDelivery,false);
 assert.equal(o.actualSourcePrePostReceiptsVerified,false);
});
test("enabled old paid SOURCE or disabled expiry is visible",()=>{
 const x=fixture();x.sourceWorkflow.state="active";x.primaryRetention.state="disabled_manually";
 const o=summarizeCutoverSnapshot(x);assert.equal(o.paidChildPauseObserved,false);
 assert.equal(o.primaryRetentionWorkflow,"DISABLED_MANUALLY");
 assert(o.ownerReviewActions.includes("RESTORE_EXISTING_INDEPENDENT_RETENTION_OWNER_BEFORE_NEW_COLLECTION"));
});
test("plan configuration never certifies SQL catalog and never leaks bytes",()=>{
 const env={UV022_PROTECTED_ROLE_PLAN_BASE64:"SECRET_DO_NOT_OUTPUT",UV022_PROTECTED_ROLE_PLAN_SHA256:"unverified"};
 const output=JSON.stringify(summarizeCutoverSnapshot(fixture(),env));
 assert.equal(JSON.parse(output).rolePlanNamesConfigured,true);
 assert.equal(JSON.parse(output).protectedRoleCatalogVerified,false);
 assert(!output.includes("SECRET_DO_NOT_OUTPUT"));
});
test("unrecognized workflow states fail closed and stale CI SHA is not current-head green",()=>{
 const x=fixture();x.primaryRetention={state:"banana"};x.sourceWorkflow={};x.clean={};
 const o=summarizeCutoverSnapshot(x);assert.equal(o.primaryRetentionWorkflow,"UNVERIFIED");
 assert.equal(o.paidChildPauseObserved,false);assert.equal(o.currentHeadOfflineCiGreen,false);
});
test("retention success, cancelled, missing or in-progress are never deletion-timeliness proof",()=>{
 for(const [s,c,want] of [
  ["completed","success","WORKFLOW_SUCCESS_NOT_DELETION_RECEIPT"],
  ["completed","failure","WORKFLOW_NON_SUCCESS_MAY_HAVE_COMMITTED_DELETION_REVIEW_RECEIPTS"],
  ["in_progress",null,"RUN_ACTIVE_NOT_DELETION_EVIDENCE"]
 ]){
  const f=fixture();f.primaryRetentionRuns.workflow_runs[0]={id:31,status:s,conclusion:c,created_at:"2026-12-20T22:00:00Z"};
  const v=summarizeCutoverSnapshot(f);
  assert.equal(v.primaryRetentionRunDisposition,want);
  assert.equal(v.primaryDeletionDeadlineMetVerified,false);
  assert.equal(v.primaryBackupPitrVerified,false);
 }
 const f=fixture();f.primaryRetentionRuns={workflow_runs:"garbled"};
 assert.equal(summarizeCutoverSnapshot(f).primaryRetentionRunDisposition,"NO_RUN_OBSERVATION");
});
test("only nine allowlisted read-only GitHub endpoints are inspected",()=>{
 const calls=[];const snap=collectCutoverSnapshot(path=>{calls.push(path);return {ok:true}});
 assert.equal(calls.length,9);assert.equal(Object.keys(snap).length,9);
 assert(calls.every(x=>x.startsWith("repos/HKcode22/")&&!x.includes("/dispatches")&&!x.includes("/secrets/")&&!x.includes("/rerun")));
});
test("malformed input or CI cannot become green",()=>{
 assert.throws(()=>summarizeCutoverSnapshot(null),/CUTOVER_INPUT_INVALID/);
 const x=fixture();x.offlineRuns={workflow_runs:"not array"};
 assert.equal(summarizeCutoverSnapshot(x).currentHeadOfflineCiGreen,false);
});

test("S052/I437/T434: owner-selected clean release never demands main merge or new role-plan ceremony just for read-only checks",()=>{
 const o=summarizeCutoverSnapshot(fixture());
 assert.equal(o.uv022ReleaseSource,"phase6b/uv022-clean-restart");
 assert.equal(o.mainMergeRequired,false);
 assert(o.ownerReviewActions.includes("REVIEW_CLEAN_BRANCH_ONLY_PROTECTED_SOURCE_PRE_POST_ADOPTION_AND_ROLLBACK_NO_MAIN_MERGE"));
 assert(!o.ownerReviewActions.some(x=>x.includes("MAIN_INTEGRATION")||x.includes("OBTAIN_EXISTING_REVIEWED_EXACT_CODE_ROLE_PLAN_FROM_OWNER")));
 assert(o.ownerReviewActions.includes("REUSE_EXISTING_SOURCE_ACTOR_OR_MINIMIZE_SOURCE_PLAN_ONLY_AT_PAID_STAGE_B"));
 const configured=summarizeCutoverSnapshot(fixture(),{
  UV022_PROTECTED_ROLE_PLAN_BASE64:"REDACTED",UV022_PROTECTED_ROLE_PLAN_SHA256:"configured"});
 assert(configured.ownerReviewActions.includes("VERIFY_EXISTING_PAID_SOURCE_ACTOR_AT_ACTUAL_PROTECTED_ADMISSION"));
 assert.equal(configured.protectedRoleCatalogVerified,false);
 assert.equal(configured.productionCommissioned,false);
});

test("I449/T445: in-flight relay root does not mask fresh completed green",()=>{
 const x=fixture();x.relayRuns.workflow_runs=[
  {id:52,name:"TRAVNR EXTERNAL CLOCK ROLLING_ROOT",status:"in_progress",conclusion:null,created_at:"2026-12-21T11:18:00Z"},
  {id:51,name:"TRAVNR EXTERNAL CLOCK ROLLING_ROOT",status:"completed",conclusion:"success",created_at:"2026-12-21T11:08:00Z"}
 ];
 const o=summarizeCutoverSnapshot(x,{},Date.parse("2026-12-21T11:20:00Z"));
 assert.equal(o.latestRelayRollingRoot.id,52);
 assert.equal(o.lastCompletedRelayRollingRoot.id,51);
 assert.equal(o.rollingRelayWakeInProgress,true);
 assert.equal(o.rollingRelayLastCompletedRecentSuccess,true);
 assert(!o.ownerReviewActions.includes("CHECK_RELAY_AUTH_AND_NEW_POST_ROTATION_WAKE_RECEIPTS"));
 assert.equal(o.retentionDbDeletionVerified,false);
 assert.equal(o.primaryDeletionDeadlineMetVerified,false);
 assert.equal(o.productionCommissioned,false);
});
test("I449/T445: stale success and latest failed root remain diagnostic alerts",()=>{
 const x=fixture();x.relayRuns.workflow_runs=[
  {id:52,name:"TRAVNR EXTERNAL CLOCK ROLLING_ROOT",status:"completed",conclusion:"success",created_at:"2026-12-21T10:00:00Z"},
  {id:51,name:"TRAVNR EXTERNAL CLOCK PRIMARY_BACKSTOP",status:"completed",conclusion:"success",created_at:"2026-12-21T11:19:00Z"}
 ];
 let o=summarizeCutoverSnapshot(x,{},Date.parse("2026-12-21T11:20:00Z"));
 assert.equal(o.rollingRelayLastCompletedRecentSuccess,false);
 assert(o.ownerReviewActions.includes("CHECK_RELAY_AUTH_AND_NEW_POST_ROTATION_WAKE_RECEIPTS"));
 x.relayRuns.workflow_runs.unshift({id:53,name:"TRAVNR EXTERNAL CLOCK ROLLING_ROOT",status:"completed",conclusion:"failure",created_at:"2026-12-21T11:17:00Z"});
 o=summarizeCutoverSnapshot(x,{},Date.parse("2026-12-21T11:20:00Z"));
 assert.equal(o.lastCompletedRelayRollingRoot.id,53);
 assert.equal(o.rollingRelayLastCompletedRecentSuccess,false);
 assert(o.ownerReviewActions.includes("CHECK_RELAY_AUTH_AND_NEW_POST_ROTATION_WAKE_RECEIPTS"));
});
test("I449/T445: running primary retention cannot bury prior completed red job",()=>{
 const x=fixture();x.primaryRetentionRuns.workflow_runs.unshift({id:31,status:"in_progress",conclusion:null,created_at:"2026-12-21T11:19:00Z"});
 const o=summarizeCutoverSnapshot(x,{},Date.parse("2026-12-21T11:20:00Z"));
 assert.equal(o.latestPrimaryRetentionWorkflowRun.id,31);
 assert.equal(o.lastCompletedPrimaryRetentionWorkflowRun.id,30);
 assert.equal(o.primaryRetentionRunDisposition,"RUN_ACTIVE_NOT_DELETION_EVIDENCE");
 assert(o.ownerReviewActions.includes("REVIEW_ACTUAL_PRIMARY_RETENTION_JOB_RECEIPTS_AND_DEADLINE_INCIDENT_WITHOUT_REPLAY"));
 assert.equal(o.retentionDbDeletionVerified,false);
});
test("I449/T445: invalid observation clocks fail closed",()=>{
 assert.throws(()=>summarizeCutoverSnapshot(fixture(),{},NaN),/CUTOVER_OBSERVATION_CLOCK_INVALID/);
});

test("S073: relay green never hides failing current-head protected branch",()=>{
 const x=fixture();x.relayRuns.workflow_runs.unshift({id:71,name:"TRAVNR EXTERNAL CLOCK ROLLING_ROOT",status:"completed",conclusion:"success",created_at:"2026-12-21T12:00:00Z"});
 x.branchRuns.workflow_runs=[{id:84,head_sha:clean,event:"workflow_dispatch",status:"completed",conclusion:"failure",created_at:"2026-12-21T12:01:00Z"},{id:83,head_sha:"b".repeat(40),event:"workflow_dispatch",status:"completed",conclusion:"success",created_at:"2026-12-21T12:00:00Z"}];
 const o=summarizeCutoverSnapshot(x,{},Date.parse("2026-12-21T12:05:00Z"));
 assert.equal(o.rollingRelayLastCompletedRecentSuccess,true);
 assert.equal(o.currentHeadBranchRuntimeFailed,true);
 assert.equal(o.latestBranchRuntimeRun.id,84);
 assert.equal(o.branchRuntimeExecutionVerified,false);
 assert.equal(o.actualSourcePrePostReceiptsVerified,false);
 assert(o.ownerReviewActions.includes("INVESTIGATE_PROTECTED_BRANCH_EXECUTION_FAILURE_BEFORE_CLAIMING_WORKER_ADMISSION"));
});
test("S073: queued, stale and malformed branch run evidence cannot certify worker",()=>{
 const x=fixture();x.branchRuns.workflow_runs=[{id:87,head_sha:clean,event:"workflow_dispatch",status:"queued",conclusion:null,created_at:"2026-12-21T12:07:00Z"},{id:86,head_sha:clean,event:"workflow_dispatch",status:"completed",conclusion:"success",created_at:"2026-12-21T12:00:00Z"},{id:85,head_sha:"b".repeat(40),event:"workflow_dispatch",status:"completed",conclusion:"failure",created_at:"2026-12-21T12:08:00Z"}];
 let o=summarizeCutoverSnapshot(x);assert.equal(o.latestBranchRuntimeRun.id,87);assert.equal(o.lastCompletedBranchRuntimeRun.id,86);assert.equal(o.currentHeadBranchRuntimeFailed,false);assert.equal(o.branchRuntimeExecutionVerified,false);
 x.branchRuns={workflow_runs:"garbled"};o=summarizeCutoverSnapshot(x);assert.equal(o.latestBranchRuntimeRun,null);assert(o.ownerReviewActions.includes("VERIFY_PROTECTED_BRANCH_DISPATCH_AND_ACTOR_JOB_READBACK"));
});
