/** Read-only owner diagnostic for the existing paid-child pause and UV022 adoption.
 * SOURCE, PRE, POST, restricted actors and retention retain their own authority.
 * No provider, SQL, workflow dispatch, secret access or GitHub mutation. */
import {RELEASE_BRANCH} from "./uv022-release-branch.mjs";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
const TARGET="HKcode22/ReplitTranvr",RELAY="HKcode22/TravnrClockRelay";
const sources=Object.freeze({
 targetMain:`repos/${TARGET}/git/ref/heads/main`,
 clean:`repos/${TARGET}/git/ref/heads/${RELEASE_BRANCH}`,
 sourceWorkflow:`repos/${TARGET}/actions/workflows/phase5-one-signed-day-source-child-dispatch.yml`,
 postWorkflow:`repos/${TARGET}/actions/workflows/phase5-one-signed-future-post-v0083-main-manual.yml`,
 primaryRetention:`repos/${TARGET}/actions/workflows/phase5-primary-fids-expiry-no-provider.yml`,
 primaryRetentionRuns:`repos/${TARGET}/actions/workflows/phase5-primary-fids-expiry-no-provider.yml/runs?branch=main&per_page=10`,
 relayRuns:`repos/${RELAY}/actions/workflows/external-clock.yml/runs?branch=main&per_page=25`,
 offlineRuns:`repos/${TARGET}/actions/workflows/uv022-offline.yml/runs?branch=${RELEASE_BRANCH}&per_page=10`,
 branchRuns:`repos/${TARGET}/actions/workflows/phase6-private-transport-two-login-readonly-manual.yml/runs?branch=${RELEASE_BRANCH}&per_page=25`
});
const sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const obj=x=>x&&typeof x==="object"&&!Array.isArray(x);
const safeState=x=>x==="active"?"ACTIVE":x==="disabled_manually"?"DISABLED_MANUALLY":x==="disabled_inactivity"?"DISABLED_INACTIVITY":"UNVERIFIED";
const safeRun=x=>({id:Number.isSafeInteger(x?.id)&&x.id>0?x.id:null,
 status:["completed","queued","in_progress","pending","waiting","requested"].includes(x?.status)?x.status:"unknown",
 conclusion:["success","failure","cancelled","skipped","timed_out","neutral","action_required"].includes(x?.conclusion)?x.conclusion:null,
 createdAt:typeof x?.created_at==="string"&&/^20\d\d-\d\d-\d\dT/.test(x.created_at)?x.created_at:null});
const validRuns=x=>obj(x)&&Array.isArray(x.workflow_runs)&&x.workflow_runs.length<=100;
export function summarizeCutoverSnapshot(data,env={},nowMs=Date.now()){
 if(!Number.isSafeInteger(nowMs)||nowMs<=0)throw Error("CUTOVER_OBSERVATION_CLOCK_INVALID");
 if(!obj(data))throw Error("CUTOVER_INPUT_INVALID");
 const main=sha(data.targetMain?.object?.sha)?data.targetMain.object.sha:null;
 const clean=sha(data.clean?.object?.sha)?data.clean.object.sha:null;
 const source=safeState(data.sourceWorkflow?.state),post=safeState(data.postWorkflow?.state);
 const retention=safeState(data.primaryRetention?.state);
 const relayList=validRuns(data.relayRuns)?data.relayRuns.workflow_runs:[];
 const ciList=validRuns(data.offlineRuns)?data.offlineRuns.workflow_runs:[];
 const retentionRuns=validRuns(data.primaryRetentionRuns)?data.primaryRetentionRuns.workflow_runs:[];
 // A successful relay does not prove the protected branch reached any runner.
 const branchRuns=validRuns(data.branchRuns)?data.branchRuns.workflow_runs:[];
 const branchHistory=branchRuns.filter(x=>typeof x?.created_at==="string"&&x?.head_sha===clean&&x?.event==="workflow_dispatch").sort((a,b)=>b.created_at.localeCompare(a.created_at));
 const branchLatest=branchHistory[0],branchCompleted=branchHistory.find(x=>x.status==="completed");
 const branchHeadFailed=!!branchCompleted&&["failure","timed_out","cancelled","action_required"].includes(branchCompleted.conclusion);
 const retentionHistory=retentionRuns.filter(x=>typeof x.created_at==="string")
  .sort((a,b)=>b.created_at.localeCompare(a.created_at));
 const retentionLatest=retentionHistory[0],retentionCompleted=retentionHistory.find(x=>x.status==="completed");
 const retained=safeRun(retentionLatest);
 // A running root is not a failure of the last completed root. Equally, a
 // stale completed green root is not evidence of a live rolling clock.
 const rollingRoots=relayList.filter(x=>typeof x?.name==="string"&&x.name.includes("ROLLING_ROOT"))
  .filter(x=>typeof x.created_at==="string").sort((a,b)=>b.created_at.localeCompare(a.created_at));
 const rolling=rollingRoots[0],completedRolling=rollingRoots.find(x=>x.status==="completed");
 const relay=rolling?safeRun(rolling):null;
 const lastCompletedRelay=completedRolling?safeRun(completedRolling):null;
 // Diagnostic-only 30m freshness for the existing ~10m relay. Never use
 // this as a source-expiry deadline, rights approval or SQL deletion proof.
 const ageMs=completedRolling?nowMs-Date.parse(completedRolling.created_at):NaN;
 const recentCompletedHealthy=completedRolling?.conclusion==="success"&&
  Number.isFinite(ageMs)&&ageMs>=-120000&&ageMs<=1800000;
 const exact=clean?ciList.find(x=>x?.head_sha===clean&&x.status==="completed"&&x.conclusion==="success"):undefined;
 const recent=ciList.filter(x=>x.status==="completed"&&x.conclusion==="success"&&sha(x.head_sha))
  .sort((a,b)=>b.created_at.localeCompare(a.created_at))[0];
 // Presence of names is not role plan validity or installed SQL proof.
 const configured=Boolean(env.UV022_REVIEWED_ROLE_PLAN_PATH&&env.UV022_REVIEWED_ROLE_PLAN_SHA256)||
  Boolean(env.UV022_PROTECTED_ROLE_PLAN_BASE64&&env.UV022_PROTECTED_ROLE_PLAN_SHA256);
 const actions=[];
 if(source!=="DISABLED_MANUALLY"||post!=="DISABLED_MANUALLY")actions.push("CHECK_OVERLAPPING_PAID_CHILD_PAUSE_AND_IN_FLIGHT_RECONCILIATION");
 if(retention!=="ACTIVE")actions.push("RESTORE_EXISTING_INDEPENDENT_RETENTION_OWNER_BEFORE_NEW_COLLECTION");
 if(["failure","cancelled","timed_out"].includes(retentionCompleted?.conclusion))
  actions.push("REVIEW_ACTUAL_PRIMARY_RETENTION_JOB_RECEIPTS_AND_DEADLINE_INCIDENT_WITHOUT_REPLAY");
 if(!retentionLatest)actions.push("VERIFY_RECENT_PRIMARY_RETENTION_RUN_AND_DB_READBACK");
 actions.push(configured?"VERIFY_EXISTING_PAID_SOURCE_ACTOR_AT_ACTUAL_PROTECTED_ADMISSION":"REUSE_EXISTING_SOURCE_ACTOR_OR_MINIMIZE_SOURCE_PLAN_ONLY_AT_PAID_STAGE_B");
 if(!recentCompletedHealthy)actions.push("CHECK_RELAY_AUTH_AND_NEW_POST_ROTATION_WAKE_RECEIPTS");
 if(!main||!clean)actions.push("VERIFY_GITHUB_MAIN_AND_SOURCE_PIN");
 if(!exact)actions.push("CHECK_FULL_MAIN_RELEASE_CI_AND_ARTIFACT_FOR_REVIEWED_CODE_SHA");
 if(branchHeadFailed)actions.push("INVESTIGATE_PROTECTED_BRANCH_EXECUTION_FAILURE_BEFORE_CLAIMING_WORKER_ADMISSION");
 else if(!branchCompleted)actions.push("VERIFY_PROTECTED_BRANCH_DISPATCH_AND_ACTOR_JOB_READBACK");
 actions.push("REVIEW_CLEAN_BRANCH_ONLY_PROTECTED_SOURCE_PRE_POST_ADOPTION_AND_ROLLBACK_NO_MAIN_MERGE");
 return Object.freeze({status:"UV022_CUTOVER_READONLY_EVIDENCE_NOT_PRODUCTION_GO",
  targetMainSha:main,cleanBranchSha:clean,
  uv022ReleaseSource:RELEASE_BRANCH,mainMergeRequired:false,
  legacyPaidSourceWorkflow:source,legacyPaidPostWorkflow:post,
  paidChildPauseObserved:source==="DISABLED_MANUALLY"&&post==="DISABLED_MANUALLY",
  inFlightOrUnknownOriginalsReconciled:false,
  primaryRetentionWorkflow:retention,independentRetentionRequired:true,
  latestPrimaryRetentionWorkflowRun:retentionLatest?retained:null,
  lastCompletedPrimaryRetentionWorkflowRun:retentionCompleted?safeRun(retentionCompleted):null,
  primaryRetentionRunDisposition:!retentionLatest?"NO_RUN_OBSERVATION":
   retentionLatest.status!=="completed"?"RUN_ACTIVE_NOT_DELETION_EVIDENCE":
   retentionLatest.conclusion==="success"?"WORKFLOW_SUCCESS_NOT_DELETION_RECEIPT":
   "WORKFLOW_NON_SUCCESS_MAY_HAVE_COMMITTED_DELETION_REVIEW_RECEIPTS",
  primaryDeletionDeadlineMetVerified:false,
  primaryBackupPitrVerified:false,
  latestBranchRuntimeRun:branchLatest?safeRun(branchLatest):null,
  lastCompletedBranchRuntimeRun:branchCompleted?safeRun(branchCompleted):null,
  currentHeadBranchRuntimeFailed:branchHeadFailed,
  branchRuntimeExecutionVerified:false,
  relaySuccessDoesNotVerifyBranchAdmission:true,
  latestRelayRollingRoot:relay,
  lastCompletedRelayRollingRoot:lastCompletedRelay,
  rollingRelayWakeInProgress:!!rolling&&["queued","in_progress","pending","waiting","requested"].includes(rolling.status),
  rollingRelayLastCompletedRecentSuccess:recentCompletedHealthy,
  latestSuccessfulOfflineCandidate:recent?{...safeRun(recent),headSha:recent.head_sha}:null,
  currentHeadOfflineCiGreen:!!exact,rolePlanNamesConfigured:configured,
  protectedRoleCatalogVerified:false,productionCommissioned:false,
  sourceRightsBudgetStopReadbackVerified:false,retentionDbDeletionVerified:false,
  latestRollingRootProvesSourceOrPreDelivery:false,actualSourcePrePostReceiptsVerified:false,
  ownerReviewActions:actions,providerCalls:0,databaseWrites:0,workflowDispatches:0,workflowStateMutations:0});
}
function liveApi(route){
 try{
  const raw=execFileSync("gh",["api",route],{encoding:"utf8",timeout:15000,maxBuffer:1048576,stdio:["ignore","pipe","ignore"]});
  return JSON.parse(raw);
 }catch{throw Error("UV022_READONLY_GITHUB_API_UNAVAILABLE")}
}
export function collectCutoverSnapshot(fetcher=liveApi){
 return Object.fromEntries(Object.entries(sources).map(([key,url])=>[key,fetcher(url)]));
}
function main(){
 const [mode,path]=process.argv.slice(2);
 if(mode==="--live"&&process.argv.length===3){
  console.log(JSON.stringify(summarizeCutoverSnapshot(collectCutoverSnapshot(),process.env)));return;
 }
 if(mode==="--input"&&process.argv.length===4&&typeof path==="string"&&path){
  const s=readFileSync(path);if(s.length>262144)throw Error("UV022_READONLY_INPUT_TOO_LARGE");
  console.log(JSON.stringify(summarizeCutoverSnapshot(JSON.parse(s.toString("utf8")))));return;
 }
 throw Error("UV022_READONLY_USAGE");
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 try{main()}catch(e){console.error(["UV022_READONLY_USAGE","UV022_READONLY_INPUT_TOO_LARGE","UV022_READONLY_GITHUB_API_UNAVAILABLE"].includes(e?.message)?e.message:"UV022_READONLY_REFUSED");process.exitCode=2}
}
