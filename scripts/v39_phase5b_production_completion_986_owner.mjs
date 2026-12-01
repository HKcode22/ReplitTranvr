#!/usr/bin/env node
/** One owner-operated release, audit and bounded original Day5 pilot.
 * Downloads exact reviewed bytes into private scratch, preserves the Replit
 * checkout, and delegates every mutation to its independently guarded helper.
 * It never treats a workflow ACK or a green engineering test as study data.
 */
import {createHash,randomBytes} from "node:crypto";
import {spawn,spawnSync} from "node:child_process";
import {createRequire} from "node:module";
import {existsSync,realpathSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,writeFileSync,openSync,closeSync,fsyncSync,renameSync,rmSync,symlinkSync} from "node:fs";
import {tmpdir,homedir} from "node:os";
import {dirname,join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
// Kept local to make the single downloaded bootstrap self-contained. Each
// child receives the equivalent independently tested scope projection.
export function completionChildEnvironment(scope,source){
 if(!["GH_ONLY","DB_AND_GH","FREE_ACCOUNT_ONLY"].includes(scope))throw Error("HOLD_P5B_COMPLETION_ENV_SCOPE");
 const out={};
 for(const key of ["PATH","HOME","LANG","LC_ALL","TMPDIR","GH_CONFIG_DIR","XDG_CONFIG_HOME","HTTPS_PROXY","HTTP_PROXY","NO_PROXY","SSL_CERT_FILE"])
  if(typeof source[key]==="string")out[key]=source[key];
 if(scope!=="FREE_ACCOUNT_ONLY")for(const key of ["GH_TOKEN","GITHUB_TOKEN"])if(typeof source[key]==="string")out[key]=source[key];
 if(scope==="DB_AND_GH"&&typeof source.DATABASE_URL==="string")out.DATABASE_URL=source.DATABASE_URL;
 if(scope==="FREE_ACCOUNT_ONLY"&&typeof source.AERODATABOX_API_KEY==="string")out.AERODATABOX_API_KEY=source.AERODATABOX_API_KEY;
 return {...out,GH_HOST:"github.com",GH_PROMPT_DISABLED:"1",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0"};
}
export const COMPLETION_REPO="HKcode22/ReplitTranvr";
export const COMPLETION_BASE="86fac97f769c8fb3f4cc59ba0c0cca0c617b4269";
export const COMPLETION_RELAY_HEAD="c1fe9bd517bf7227b1408acb641368a497128c76";
export const COMPLETION_DEPLOYED_HEAD="0f6d691ade52793c88b37b5217795c5bc7516da8";
export const COMPLETION_DEPLOYED_MAIN="b7ca27f81d85525a0f473b25859748b5b68ab854";
export const COMPLETION_DEPLOYED_RELAY="4a061e1521c786d579dec1ccfa32ed0adec83a34"; // historical #32 release
export const COMPLETION_DAY8_RELAY="f66fc6294c16f86fb14aa2f202535992c3701373"; // exact observed #33 successor
export const COMPLETION_VALIDATION_MODE="VALIDATE_DEPLOYED_DAY5_WHILE_PHASE6_PAUSED";
export const COMPLETION_DAY8_MODE="VALIDATE_DEPLOYED_DAY8_WHILE_PHASE6_PAUSED";
export const COMPLETION_FENCED_DAY8_MODE="VALIDATE_FENCED_DEPLOYED_DAY8_WHILE_PHASE6_PAUSED";
export const COMPLETION_FENCED_CLAIM="P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM";
export const COMPLETION_SUCCESSOR_DAY8_MODE="VALIDATE_FENCED_DAY8_SUCCESSOR_WHILE_PHASE6_PAUSED";
export const COMPLETION_SUCCESSOR_CLAIM="P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM";
export const COMPLETION_SUCCESSOR_PR=989;
export const COMPLETION_FENCED_WORKER_MAIN="c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027";
export const COMPLETION_FENCED_RELEASE_HEAD="f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86";
export const COMPLETION_FENCED_PREDECESSOR_CLAIM_VALUE=COMPLETION_FENCED_WORKER_MAIN+":"+COMPLETION_FENCED_RELEASE_HEAD;
// Exact same current release proof at initial and final successor observation.
export function completionSuccessorPauseReceiptOk(receipt,current){
 return typeof current==="string"&&/^[a-f0-9]{40}$/.test(current)&&receipt?.schema==="v39.phase5b.day8-successor-paused-bindings.v1"&&receipt.status==="PAUSED_DAY8_SUCCESSOR_BINDINGS_VERIFIED_READONLY"&&receipt.reviewedHeadSha===current&&receipt.targetMainSha===current&&receipt.relayMainSha===COMPLETION_DAY8_RELAY&&receipt.exactCandidatePullRequest===COMPLETION_SUCCESSOR_PR&&["exactCandidateCi","exactMergedTree","exactRuntimeAndRetentionPins","existingProtectedOverridesVerified","retentionAndRuntimePinsPreserved","routePauseVerified"].every(k=>receipt[k]===true)&&receipt.drainState==="QUIESCENT"&&["githubVariableWritesAttempted","githubVariableWritesConfirmed","githubDispatches","cancelledRuns","providerCalls","databaseWrites"].every(k=>receipt[k]===0)&&receipt.phase6PaidGo===false&&receipt.automaticResume===false;
}
export function completionSuccessorReleaseFields(candidateHead){
 if(typeof candidateHead!=="string"||! /^[a-f0-9]{40}$/.test(candidateHead))throw Error("HOLD_P5B_COMPLETION_SUCCESSOR_RELEASE_IDENTITY");
 return {targetRelease:COMPLETION_SUCCESSOR_PR,reviewedReleaseHeadSha:candidateHead,historicalPolicyRelease:987,historicalPolicyReleaseHeadSha:COMPLETION_FENCED_RELEASE_HEAD,historicalRuntimeMainSha:COMPLETION_FENCED_WORKER_MAIN};
}
export function completionPrewindowFenceTime(at){
 return Number.isSafeInteger(at)&&(at>=Date.parse("2026-11-29T20:05:00Z")&&at<Date.parse("2026-11-30T08:10:00Z")||at>=Date.parse("2026-11-30T22:25:00Z")&&at<Date.parse("2026-12-01T15:50:00Z"));
}
export const COMPLETION_MODES=["REPAIR_AUDIT","REPAIR_AUDIT_WAIT_FIRST_T24","REPAIR_AUDIT_AND_DAY5_FIRST_WINDOWS",COMPLETION_VALIDATION_MODE,COMPLETION_DAY8_MODE,COMPLETION_FENCED_DAY8_MODE,COMPLETION_SUCCESSOR_DAY8_MODE];
/** Preserve fixed diagnostic tokens from the immutable pause shell without
 * forwarding raw API payloads or arbitrary child stderr to the operator. */
export function completionSafeChildDiagnostics(stderr){
 if(typeof stderr!=="string")return "";
 const lines=stderr.trim().split("\n"),states="(?:queued|in_progress|waiting|requested|pending)",
  reasons="(?:INVALID_JSON|JSON_DOCUMENT_COUNT|RESPONSE_OBJECT|COUNT_TYPE|COUNT_BOUND|RUNS_ARRAY|INCOMPLETE_PAGE|RUN_OBJECT|RUN_ID|DUPLICATE_RUN_ID|RUN_STATUS|RUN_BRANCH|RUN_PATH|RUN_CREATED_AT|RUN_IDENTITY_DRIFT)";
 const recheck=new RegExp("^ACTIVE_SNAPSHOT_RECHECK status=(?:"+states+"|all) attempt=[123] reason="+reasons+" \\(read-only snapshot retry\\)$"),
  failure=new RegExp("^ACTIVE_SNAPSHOT_FAILURE status="+states+" reason=API_READ_FAILED$"),
  transition=new RegExp("^ACTIVE_SNAPSHOT_TRANSITION status="+states+" count=(?:[1-9][0-9]?|100) relevant_rows_retained_conservatively=true$");
 const pauseStages=new Set(["ADMISSION","FINAL_READBACK","PAUSE_READBACK","POST_PAUSE_ACTIVE_SNAPSHOT","READ_ONLY_PRECHECK",
  "PAUSE_P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED_repo","PAUSE_P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED_phase6-protected-runtime",
  "PAUSE_P6_PRIVATE_POST_PARENT_ENABLED_repo","PAUSE_P6_PRIVATE_POST_PARENT_ENABLED_phase6-protected-runtime",
  "PAUSE_P6_NONPAID_SOURCE_SCHEDULE_ENABLED_repo","PAUSE_P6_NONPAID_SOURCE_SCHEDULE_ENABLED_phase6-protected-runtime"]),
  pauseReasons=new Set(["ACTIVE_METADATA_MALFORMED","ACTIVE_METADATA_UNVERIFIED","ENVIRONMENT_OVERRIDE_DRIFT","EXACT_MAIN_DRIFT","EXACT_SCOPE",
   "LEGACY_PAID_ROUTE_ACTIVE","OWNER_UNVERIFIED","RELAY_MAIN_UNVERIFIED","REQUIRED_VARIABLE_DRIFT","TARGET_BINDING_DRIFT","TARGET_MAIN_UNVERIFIED",
   "UNEXPECTED_COMMAND_FAILURE","UNEXPECTED_ENV_ROUTE_VALUE","UNEXPECTED_ROUTE_VALUE","VARIABLE_METADATA_MALFORMED","VARIABLE_METADATA_UNVERIFIED",
   "VARIABLE_PRESENCE_UNVERIFIED","VARIABLE_WRITE_OUTCOME_UNKNOWN"]),
  sourceStages=new Set(["ADMISSION","EXACT_CI","EXACT_MERGED_980_RECOVERY","EXACT_MERGED_986_READONLY_PINS","EXACT_SOURCE_ONLY_OWNER_READBACK",
   "FINAL_READBACK","FINAL_TARGET_ONLY_READBACK","NEW_TARGET_RETENTION","PREMERGE_RETENTION","QUIET_AND_GAP","RELAY_EXECUTABLE_PIN","RELAY_MERGE",
   "TARGET_MERGE","TARGET_RUNTIME_AND_RETENTION_PINS","VERIFY_COMPLETED_EXACT_RELAY_32"]),
  sourceReasons=new Set(["ACTIVE_NO_CANCEL","ACTIVE_STATUS_UNVERIFIED","BASE_DRIFT","BLOB_MISMATCH","CALLBACK_REFUSAL_NOT_VERIFIED","CENSUS_CLOCK",
   "CHECK_ROLLUP","CONDITIONAL_POST_OFFLINE_SCOPE_NOT_VERIFIED","EXACT_CI_NOT_ALL_GREEN","EXACT_MERGED_PAUSED_PINS_UNVERIFIED","EXACT_MODE",
   "EXACT_RELAY_32_CI","EXACT_RELAY_32_NOT_MERGED","EXACT_RELAY_32_TREE_OR_PARENTS","EXACT_RELAY_33_CI","EXACT_RELAY_33_NOT_MERGED","EXACT_RELAY_33_TREE_OR_PARENTS","FINAL_MERGE_EVIDENCE_STALE_OR_GAP",
   "FINAL_PAUSED_EVIDENCE_STALE_OR_ACTIVE","FINAL_PIN_READBACK","INVALID_QUIET_SCOPE","MANDATORY_980_CI_MISSING","MANDATORY_981_CI_MISSING",
   "MANDATORY_985_PRESERVATION_AND_BUDGET_CI_MISSING","MANDATORY_986_CONDITIONAL_POST_CI_MISSING","MANDATORY_CI_MISSING","MERGED_TREE_DRIFT",
   "MERGE_NOT_PROVEN","NEW_TARGET_PIN_READBACK","NO_BLIND_REPLAY","NO_REVIEWED_MERGE_METHOD","NO_SAFE_PROSPECTIVE_GAP","OLD_PIN_READBACK",
   "OWNER","PAUSED_EVIDENCE_STALE_OR_ACTIVE","PAUSED_READBACK_UNVERIFIED","PAUSED_RECOVERY_INVARIANTS_UNVERIFIED","PAUSED_ROUTE_SCOPE_UNVERIFIED",
   "PIN_SCOPE_DRIFT","PR_HEAD_DRIFT","PR_STATE","READONLY_FINAL_TREE_DRIFT","READONLY_VERIFICATION_UNACKNOWLEDGED","RECOVERY_REQUIRES_EXACT_MERGED_TREE",
   "RECOVERY_TREE_DRIFT","RELAY_BASE_DRIFT","RELAY_NO_SAFE_PROSPECTIVE_GAP","STOP_OR_UNSETTLED_PRE_TASKS","TASK_CENSUS_CLOCK","UNEXPECTED_ENV_PIN",
   "UNEXPECTED_REPO_PIN","V0116_ACTUAL_PG16_NOT_VERIFIED","VARIABLE_LIST_UNVERIFIED","VARIABLE_VALUE_UNVERIFIED"]);
 const safeHold=line=>{
  let match=/^HOLD_SCIENTIFIC_PAUSE stage=([^ ]+) reason=([^ ]+) variable_writes_attempted=([0-6]) variable_writes_confirmed=([0-6]) routes_verified=(true|false); inspect current state; no automatic resume$/.exec(line);
  if(match)return pauseStages.has(match[1])&&pauseReasons.has(match[2]);
  match=/^HOLD_SCIENTIFIC_PAUSE reason=([^ ]+)$/.exec(line);
  if(match)return pauseReasons.has(match[1]);
  match=/^HOLD_SOURCE_ONLY_CUTOVER stage=([^ ]+) reason=([^ ]+)$/.exec(line);
  if(match)return sourceStages.has(match[1])&&sourceReasons.has(match[2]);
  match=/^HOLD_SOURCE_ONLY_CUTOVER reason=([^ ]+)$/.exec(line);
  if(match)return sourceReasons.has(match[1]);
  match=/^SOURCE_ONLY_CUTOVER_INTERRUPTED stage=([^ ]+); inspect actual main and pins; never blindly replay$/.exec(line);
  return !!match&&sourceStages.has(match[1]);
 };
 const metadata=lines.filter(x=>recheck.test(x)||failure.test(x)||transition.test(x)).slice(-4),
  // Child errors are untrusted text. Keep only the exact fixed diagnostic
  // formats; broad prefix acceptance could echo a credential or private path.
  holds=lines.filter(safeHold).slice(-3);
 return [...metadata,...holds].join("\n");
}
const POST_PILOT_FILE="scripts/v39_phase5b_conditional_post_pilot_owner.mjs";
const isPostObservationMode=mode=>["INSPECT_ORIGINAL_POSTS","DISPATCH_AND_OBSERVE_ORIGINAL_POSTS"].includes(mode);
/** Only this fixed marker from the exact scoped child enables a read-only
 * reconciliation, never a new paid admission or an unknown-ACK replay. */
export function completionIsOriginalPostTerminalNonSuccess(file,args,code,stderr,json){
 return file===POST_PILOT_FILE&&Array.isArray(args)&&isPostObservationMode(args[0])&&code===2&&json===undefined&&
  typeof stderr==="string"&&stderr.trim()==="HOLD_P5B_CONDITIONAL_POST_OWNER_POST_CHILD_TERMINAL_NON_SUCCESS_NO_REPLAY";
}
const SELF="scripts/v39_phase5b_production_completion_986_owner.mjs";
const PAUSE_BLOB="c47c4d688d746f3e7c8f3119d3eb9068c3840c30";
export const COMPLETION_VALIDATION_PAUSE_BLOB="4a29c7bb9ae3286d86fb7101ddbbf3a7b32b54a0";
export const COMPLETION_FILES=Object.freeze([
 "scripts/v39_phase5b_source_only_successor_owner.sh",
 "scripts/v39_phase5b_pre_actor_diagnostic_owner.mjs",
 "scripts/v39_phase5b_source_diagnostics_v39.mjs",
 "scripts/v39_phase5b_budget_reconcile_owner.mjs",
 "server/lib/disruption/phase6RollingRestSettlementReadback_v39.mjs",
 "scripts/v39_phase5b_retention_p7_inventory_owner.mjs",
 "review-tools/p6_launch_free_account_audit_v39.mjs",
 "scripts/v39_phase5b_prospective_source_pilot_owner.mjs",
 "server/lib/disruption/phase6DayEpochSignedIndexOnce_v39.mjs",
 "server/lib/disruption/phase6ReviewedRuntimeCode_v39.mjs",
 "data-collection/phase5/planning/phase6-source-day-05.json",
 "data-collection/phase5/planning/phase6-source-day-08.json",
 "scripts/v39_phase6_day08_plan_preflight.mjs",
 "scripts/v39_phase5b_day8_nonpaid_prepare_owner.mjs",
 "scripts/v39_phase5b_day5_nonpaid_prepare_owner.mjs",
 "scripts/v39_phase5b_v0116_owner_once_v39.mjs",
 "migrations/staged/V0116__phase7_conditional_schedule_settlement_v39.sql",
 "data-collection/phase5b/reviews/v0116_expected_catalog.json",
 "data-collection/phase5b/reviews/2026-11-28_CONDITIONAL_POST_TECHNICAL_SCOPE.json",
 "scripts/v39_phase5b_conditional_post_commission_owner.mjs",
 "scripts/v39_phase5b_conditional_post_pilot_owner.mjs"
]);
const SHA=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const need=(x,reason)=>{if(!x)throw Error("HOLD_P5B_COMPLETION_"+reason);};
const blob=bytes=>createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
const timestamp=x=>{const n=Date.parse(x);need(typeof x==="string"&&Number.isFinite(n)&&new Date(n).toISOString()===x,"CLOCK_SHAPE");return n;};
const horizons=["T-24h","T-6h","T-90m"];
const horizonOffsets={"T-24h":24*3600000,"T-6h":6*3600000,"T-90m":90*60000};
const root="repos/"+COMPLETION_REPO;
const claimInventoryEndpoint=root+"/actions/variables?per_page=100";
/** Self-contained owner transport: use authentic GH pagination only for the
 * exact claim inventory GET. Keep the original bound, complete page counts,
 * distinct names, and fixed redacted failures. No PATH shim is needed for a
 * future coordinated release; the active historical #989 bytes stay frozen. */
export function completionCombineClaimPages(pages){
 need(Array.isArray(pages)&&pages.length>=1&&pages.length<=100,"CLAIM_INVENTORY_PAGINATION");
 const total=pages[0]?.total_count;
 need(Number.isSafeInteger(total)&&total>=0&&total<=100,"CLAIM_INVENTORY_PAGINATION");
 const rows=[];
 for(const p of pages){
  need(p&&p.total_count===total&&Array.isArray(p.variables)&&p.variables.length<=100&&
   (total===0?p.variables.length===0&&pages.length===1:p.variables.length>0),"CLAIM_INVENTORY_PAGINATION");
  for(const v of p.variables){
   need(v&&typeof v.name==="string"&&v.name.length>0&&typeof v.value==="string","CLAIM_INVENTORY_PAGINATION");
   rows.push(v);
  }
 }
 need(rows.length===total&&new Set(rows.map(v=>v.name)).size===total,"CLAIM_INVENTORY_PAGINATION");
 return {total_count:total,variables:rows};
}
export function completionGithubRead(path,childEnv,execute=spawnSync){
 const paginate=path===claimInventoryEndpoint;
 const args=["api","--method","GET",path,"--hostname","github.com","-H","Accept: application/vnd.github+json","-H","X-GitHub-Api-Version: 2022-11-28"];
 if(paginate)args.push("--paginate","--slurp");
 const r=execute("gh",args,{env:childEnv,encoding:"utf8",timeout:30000,maxBuffer:4*1024*1024,stdio:["ignore","pipe","pipe"]});
 need(r.status===0&&!r.error&&!r.signal,"GITHUB_READ_FAILED");
 let json;try{json=JSON.parse(r.stdout);}catch{need(false,"GITHUB_JSON");}
 return paginate?completionCombineClaimPages(json):json;
}

/** Atomic repository variable creation is the one-use remote launch claim.
 * No update, deletion, retry, or adoption of a pre-existing claim. */
export async function claimFencedDay8Once(scope,{get,save,createVariable,now=Date.now}){
 const {current,head,observedAtUtc,databaseObservedAtUtc}=scope??{};
 need(SHA(current)&&SHA(head)&&current!==COMPLETION_DEPLOYED_MAIN&&typeof get==="function"&&typeof save==="function"&&typeof createVariable==="function","FENCED_CLAIM_SCOPE");
 const fresh=()=>{const at=now();return completionPrewindowFenceTime(at)&&timestamp(databaseObservedAtUtc)<=timestamp(observedAtUtc)&&timestamp(observedAtUtc)<=at&&at-timestamp(databaseObservedAtUtc)<=60000;};
 need(fresh()&&(await get(root+"/git/ref/heads/main"))?.object?.sha===current,"FENCED_CLAIM_STALE_OR_MAIN");
 await save("FENCED_DAY8_LAUNCH_INTENT",{...scope,claimName:COMPLETION_FENCED_CLAIM,automaticRetry:false});
 need(fresh(),"FENCED_CLAIM_INTENT_STALE");
 const value=current+":"+head;
 let ok=false;try{ok=await createVariable(COMPLETION_FENCED_CLAIM,value);}catch{}
 need(ok===true,"FENCED_CLAIM_EXISTS_OR_ACK_UNKNOWN_NO_REPLAY");
 const v=await get(root+"/actions/variables/"+COMPLETION_FENCED_CLAIM);
 need(v?.name===COMPLETION_FENCED_CLAIM&&v.value===value&&(await get(root+"/git/ref/heads/main"))?.object?.sha===current&&completionPrewindowFenceTime(now()),"FENCED_CLAIM_READBACK_HOLD_NO_REPLAY");
 return {status:"FENCED_DAY8_ONE_USE_CLAIM_ACKNOWLEDGED",current,head,automaticRetry:false,repositoryVariableCreates:1,providerCalls:0,databaseWrites:0};
}
/** A new one-use claim is allowed only after the original fenced claim is
 * independently read back unchanged. This never adopts, edits or removes it. */
export function completionFencedSuccessorClaimState(snapshot,expectedSuccessorValue){
 need(Number.isSafeInteger(snapshot?.total_count)&&snapshot.total_count>=0&&snapshot.total_count<=100&&
  Array.isArray(snapshot.variables)&&snapshot.variables.length===snapshot.total_count&&
  snapshot.variables.every(v=>typeof v?.name==="string"&&typeof v?.value==="string")&&
  new Set(snapshot.variables.map(v=>v.name)).size===snapshot.variables.length,"SUCCESSOR_CLAIM_LIST_INCOMPLETE");
 const old=snapshot.variables.filter(v=>v.name===COMPLETION_FENCED_CLAIM),next=snapshot.variables.filter(v=>v.name===COMPLETION_SUCCESSOR_CLAIM);
 need(old.length===1&&old[0].value===COMPLETION_FENCED_PREDECESSOR_CLAIM_VALUE&&
  (expectedSuccessorValue===undefined?next.length===0:next.length===1&&next[0].value===expectedSuccessorValue),"SUCCESSOR_CLAIM_PREDECESSOR_OR_ABSENCE");
 return true;
}
export async function claimFencedDay8SuccessorOnce(scope,{get,save,createVariable,now=Date.now}){
 const {current,head,observedAtUtc,databaseObservedAtUtc}=scope??{};
 need(SHA(current)&&SHA(head)&&current===head&&typeof get==="function"&&typeof save==="function"&&typeof createVariable==="function","SUCCESSOR_CLAIM_SCOPE");
 const fresh=()=>{const at=now();return completionPrewindowFenceTime(at)&&timestamp(databaseObservedAtUtc)<=timestamp(observedAtUtc)&&timestamp(observedAtUtc)<=at&&at-timestamp(databaseObservedAtUtc)<=60000;};
 const verify=async(expectedSuccessorValue)=>{
  const snapshot=await get(claimInventoryEndpoint);completionFencedSuccessorClaimState(snapshot,expectedSuccessorValue);
  // An inventory at the existing bound cannot accommodate a new claim and
  // its complete post-create readback. Refuse before intent or mutation.
  if(expectedSuccessorValue===undefined)need(snapshot.total_count<100,"SUCCESSOR_CLAIM_CAPACITY");
  return (await get(root+"/git/ref/heads/main"))?.object?.sha===current;
 };
 need(fresh()&&await verify(),"SUCCESSOR_CLAIM_STALE_OR_MAIN");
 await save("DAY8_SUCCESSOR_FENCED_LAUNCH_INTENT",{...scope,claimName:COMPLETION_SUCCESSOR_CLAIM,
  predecessorClaimName:COMPLETION_FENCED_CLAIM,predecessorClaimValue:COMPLETION_FENCED_PREDECESSOR_CLAIM_VALUE,automaticRetry:false});
 need(fresh(),"SUCCESSOR_CLAIM_INTENT_STALE");
 const value=current+":"+head;let ok=false;try{ok=await createVariable(COMPLETION_SUCCESSOR_CLAIM,value);}catch{}
 need(ok===true,"SUCCESSOR_CLAIM_EXISTS_OR_ACK_UNKNOWN_NO_REPLAY");
 const v=await get(root+"/actions/variables/"+COMPLETION_SUCCESSOR_CLAIM);
 need(v?.name===COMPLETION_SUCCESSOR_CLAIM&&v.value===value&&await verify(value)&&fresh(),"SUCCESSOR_CLAIM_READBACK_HOLD_NO_REPLAY");
 return {status:"DAY8_SUCCESSOR_ONE_USE_CLAIM_ACKNOWLEDGED",current,head,predecessorClaimPreserved:true,automaticRetry:false,
  repositoryVariableCreates:1,providerCalls:0,databaseWrites:0};
}
/** Main and PR identities select recovery; a prior mutation is never replayed. */
export function selectCompletionCutover(head,targetMain,targetPr,relayPr){
 need(SHA(head)&&SHA(targetMain)&&targetPr?.number===986&&targetPr.head?.sha===head&&
  targetPr.head?.repo?.full_name===COMPLETION_REPO&&targetPr.base?.ref==="main"&&targetPr.base?.repo?.full_name===COMPLETION_REPO,"EXACT_TARGET_986");
 need(relayPr?.number===32&&relayPr.head?.sha===COMPLETION_RELAY_HEAD&&relayPr.base?.ref==="main"&&
  relayPr.head?.repo?.full_name==="HKcode22/TravnrClockRelay"&&relayPr.base?.repo?.full_name==="HKcode22/TravnrClockRelay","EXACT_RELAY_32");
 if(targetPr.merged===true){
  need(targetPr.state==="closed"&&targetPr.merge_commit_sha===targetMain&&relayPr.merged===true&&relayPr.state==="closed","MERGED_ORDER");
  return {relayMode:null,targetMode:"RECOVER_EXACT_MERGED_PAUSED_TARGET_986"};
 }
 need(targetPr.merged===false&&targetPr.state==="open"&&targetMain===COMPLETION_BASE,"TARGET_BASE_DRIFT");
 need(relayPr.merged===true&&relayPr.state==="closed"||relayPr.merged===false&&relayPr.state==="open","RELAY_STATE");
 return {relayMode:relayPr.merged?"RECOVER_EXACT_MERGED_RETENTION_RELAY_SUCCESSOR":"APPLY_EXACT_RETENTION_RELAY_SUCCESSOR",targetMode:"DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_986"};
}
export function verifyCompletionBudget(budget,account,at){
 need(Number.isSafeInteger(at)&&budget?.status==="REST_LEDGER_RECONCILED_NOT_BILLING_OR_PAID_GO"&&budget.mismatchCount===0&&budget.providerCalls===0&&budget.databaseWrites===0,"REST_BUDGET");
 need(account?.status==="FREE_ACCOUNT_PREARM_STABLE_ZERO_ACTIVE_SUBSCRIPTIONS_NO_PAID_PROVIDER"&&account.balancesStable===true&&
  account.activeBillableSubscriptions===0&&account.providerFreeReads===3&&account.providerPaidGets===0&&account.providerMutations===0&&
  Array.isArray(account.holdReasons)&&account.holdReasons.length===0,"FREE_ACCOUNT_HOLD");
 const values=[budget.currentAndFutureDateUnreservedUpperBound,budget.protectedFloor,account.apiUnitsRemaining];
 need(values.every(x=>Number.isSafeInteger(x)&&x>=0)&&budget.protectedFloor===1000&&
  account.apiUnitsRemaining>=budget.currentAndFutureDateUnreservedUpperBound+budget.protectedFloor,"PROTECTED_FLOOR_AND_ORIGINAL_REMAINING_ENVELOPE");
 for(const r of [budget,account])need(at-timestamp(r.observedAtUtc)>=0&&at-timestamp(r.observedAtUtc)<=120000,"AUDIT_FRESHNESS");
 return {status:"FRESH_FREE_BALANCE_COVERS_ORIGINAL_REMAINING_ENVELOPE_AND_PROTECTED_FLOOR",providerBillingVerified:false,phase6PaidGo:false};
}
export function verifyCompletionSourceRun(run,id,head,at){
 const states=["queued","in_progress","waiting","requested","pending","completed"];
 need(Number.isSafeInteger(id)&&id>0&&run?.id===id&&run.head_sha===head&&run.head_branch==="main"&&
  run.path===".github/workflows/phase5-one-signed-day-source-child-dispatch.yml"&&run.event==="workflow_dispatch"&&
  run.actor?.login==="HKcode22"&&run.triggering_actor?.login==="HKcode22"&&run.run_attempt===1&&states.includes(run.status),"SOURCE_RUN_IDENTITY");
 const created=Date.parse(run.created_at);
 need(typeof run.created_at==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(run.created_at)&&Number.isFinite(created)&&created<=at,"SOURCE_RUN_CLOCK");
 need(run.status!=="completed"||["success","failure","cancelled","timed_out","action_required","neutral","skipped","startup_failure","stale"].includes(run.conclusion),"SOURCE_RUN_CONCLUSION");
 return {runId:id,status:run.status,conclusion:run.conclusion??null,createdAtUtc:new Date(created).toISOString(),collectionCertified:false};
}
const KNOWN_NONPAID_OPERATIONS=Object.freeze({
 CONDITIONAL_POST_FRESH_COMMISSION:{status:"WORKFLOW_PENDING_NO_REPLAY",schema:"v39.phase5b.conditional-post-commission-owner.v1",workflow:"phase5b-conditional-post-commission.yml",directory:"commission-fresh-46193071338",key:"conditional-post-commission",headKey:"headSha",intentSchema:"v39.phase5b.conditional-owner-intent.v1",ackSchema:"v39.phase5b.conditional-owner-ack.v1"},
 DAY5_NONPAID_PREPARATION:{status:"PREPARATION_PENDING_NO_REPLAY",schema:"v39.phase5b.day5-nonpaid-prepare-owner.v1",workflow:"phase6-nonpaid-source-day-prepare-publish.yml",directory:"day5-prepare",key:"phase5b-day5-nonpaid-prepare",headKey:"reviewedMainSha",intentSchema:"v39.phase5b.day5-nonpaid-prepare-intent.v1",ackSchema:"v39.phase5b.day5-nonpaid-prepare-ack.v1"},
 DAY8_NONPAID_PREPARATION:{status:"PREPARATION_PENDING_NO_REPLAY",schema:"v39.phase5b.day8-nonpaid-prepare-owner.v1",workflow:"phase6-nonpaid-source-day-prepare-publish.yml",directory:"day8-prepare",key:"phase5b-day8-nonpaid-prepare",headKey:"reviewedMainSha",intentSchema:"v39.phase5b.day8-nonpaid-prepare-intent.v1",ackSchema:"v39.phase5b.day8-nonpaid-prepare-ack.v1"},
 PRE_ACTORS:{status:"PRE_ACTOR_DIAGNOSTIC_PENDING_NO_REPLAY",schema:"v39.phase5b.pre-actor-diagnostic-readback.v1",workflow:"phase5-one-signed-day-source-child-dispatch.yml",directory:"actors",actorOnly:true}
});
const completionActorDigest=(head,runDayIndex=5)=>createHash("sha256").update("phase5b-day"+runDayIndex+"-actor-only-"+head).digest("hex");
const completionActorOnlyReceipt=(value,head,runDayIndex=5)=>value?.schema===KNOWN_NONPAID_OPERATIONS.PRE_ACTORS.schema&&value.status===KNOWN_NONPAID_OPERATIONS.PRE_ACTORS.status&&
 value.reviewedMainSha===head&&value.queryDigest===completionActorDigest(head,runDayIndex)&&value.runDayIndex===runDayIndex&&
 ["providerCalls","databaseWrites","variableWrites","secretChanges"].every(key=>value[key]===0)&&value.actualSourcePrePostEvidence===false&&value.phase6PaidGo===false;
/** Read only the existing acknowledgement before its helper is re-entered.
 * Missing journals must never turn known-ACK observation into a new dispatch. */
export function verifyCompletionKnownNonpaidJournal(name,receiptDirectory,head,runId,runDayIndex=5){
 const operation=KNOWN_NONPAID_OPERATIONS[name];
 need(operation&&resolve(receiptDirectory)===receiptDirectory&&SHA(head)&&Number.isSafeInteger(runId)&&runId>0,"KNOWN_NONPAID_JOURNAL_SCOPE");
 const directory=join(receiptDirectory,operation.directory),read=kind=>{
  const path=operation.actorOnly?(kind==="intent"?join(directory,"phase5b-pre-actor-intent-"+head+"-"+completionActorDigest(head,runDayIndex)+".json"):join(receiptDirectory,"PRE_ACTORS.json")):
   join(directory,operation.key+"-"+kind+".json");let s,value;
  try{s=lstatSync(path);need(s.isFile()&&!s.isSymbolicLink()&&s.uid===process.getuid()&&(s.mode&0o077)===0&&s.size>0&&s.size<=8192,"KNOWN_NONPAID_JOURNAL_FILE");value=JSON.parse(readFileSync(path,"utf8"));}
  catch{need(false,"KNOWN_NONPAID_JOURNAL_MISSING_OR_INVALID_NO_REPLAY");}
  return value;
 };
 let d;try{d=lstatSync(directory);}catch{need(false,"KNOWN_NONPAID_JOURNAL_MISSING_OR_INVALID_NO_REPLAY");}
 need(d.isDirectory()&&!d.isSymbolicLink()&&d.uid===process.getuid()&&(d.mode&0o077)===0,"KNOWN_NONPAID_JOURNAL_DIRECTORY");
 const intent=read("intent"),ack=read("ack");
 if(operation.actorOnly){
  // This workflow also supports paid SOURCE. Its actor-only confirmation is
  // in the original intent; the parent's saved pending result binds the ID.
  need(intent?.schema==="v39.phase5b.pre-actor-dispatch-intent.v1"&&intent.reviewedMainSha===head&&intent.queryDigest===completionActorDigest(head,runDayIndex)&&
   intent.runDayIndex===runDayIndex&&intent.confirm==="ONLY_PRE_INDEPENDENT_ACTOR_PREFLIGHT_NO_PROVIDER"&&intent.dispatchAttempted===true&&intent.automaticRetry===false&&
   completionActorOnlyReceipt(ack,head,runDayIndex)&&ack.runId===runId&&Number.isSafeInteger(ack.workflowDispatches)&&ack.workflowDispatches>=0&&ack.workflowDispatches<=1,"KNOWN_NONPAID_ACTOR_CUSTODY_NO_REPLAY");
  timestamp(intent.createdAtUtc);return {runId,readOnly:true,workflowDispatches:0};
 }
 need(intent?.schema===operation.intentSchema&&ack?.schema===operation.ackSchema&&intent[operation.headKey]===head&&ack[operation.headKey]===head&&
  intent.dispatchAttempted===true&&intent.automaticRetry===false&&ack.runId===runId,"KNOWN_NONPAID_ACK_CHANGED_NO_REPLAY");
 need(name==="CONDITIONAL_POST_FRESH_COMMISSION"?typeof intent.scopeSha256==="string"&&/^[a-f0-9]{64}$/.test(intent.scopeSha256)&&ack.scopeSha256===intent.scopeSha256:
  intent.runDayIndex===runDayIndex&&intent.confirm==="ONE_APPROVED_PROSPECTIVE_SOURCE_DAY_NONPAID_PREPARE_PUBLISH"&&ack.intentCreatedAtUtc===intent.createdAtUtc,"KNOWN_NONPAID_INTENT_CHANGED_NO_REPLAY");
 return {runId,readOnly:true,workflowDispatches:0};
}
export function verifyCompletionPostAccounting(value){
 const counts=[value?.publicationCount,value?.noEligibleGroupCount,value?.sourceSkippedCount];
 need(value?.schema==="v39.phase5b.conditional-post-pilot-owner.v1"&&counts.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=4),"POST_ORIGINAL_SCOPE_ACCOUNTING");
 const accounted=counts.reduce((a,b)=>a+b,0);
 const missed=Object.hasOwn(value,"missedOriginalPostCount")?value.missedOriginalPostCount:0;
 // A terminal missed admission is not an executed child, not a zero
 // scientific label, and never permits replacement spending.
 const validCount=n=>Number.isSafeInteger(n)&&n>=0;
 need(validCount(missed)&&missed<=value.publicationCount&&
  (!Object.hasOwn(value,"missedOriginalPostCount")||validCount(value.acknowledgedChildren)&&validCount(value.terminalChildren)&&validCount(value.verifiedConditionalGroups)&&
   value.verifiedConditionalGroups<=value.terminalChildren&&value.terminalChildren<=value.acknowledgedChildren&&
   value.acknowledgedChildren+missed<=value.publicationCount&&
   (!value.allTerminal||value.terminalChildren+missed===value.publicationCount))&&
  accounted<=4&&Number.isSafeInteger(value.pendingPublicationCount)&&value.pendingPublicationCount>=0&&value.pendingPublicationCount<=4-accounted&&
  Number.isSafeInteger(value.dueUnsubmittedCount)&&value.dueUnsubmittedCount>=0&&value.dueUnsubmittedCount<=value.publicationCount-missed&&
  value.newDispatchesNeeded===(value.dueUnsubmittedCount>0)&&typeof value.allTerminal==="boolean"&&
  (!value.allTerminal||accounted===4&&value.dueUnsubmittedCount===0&&value.pendingPublicationCount===0),"POST_ORIGINAL_SCOPE_ACCOUNTING");
 return accounted;
}

/** Day8 is a bounded witnessed-preservation experiment, not permission to
 * spend every later query after a zero or unverified T24 result. The DB clock
 * is authoritative; a terminal early zero is not a complete-window result. */
export function assessDay8T24LaterAdmission(w){
 // The self-contained owner bootstrap binds this immutable Day8 plan
 // cutoff rather than trusting a caller-supplied shortened window.
 // inspectDay8Plan independently computes the same first-partition end.
 const last="2026-12-02T06:00:00.000Z";
 const e=w?.evidence,count=x=>Number.isSafeInteger(x)&&x>=0;
 const clock=x=>typeof x==="string"&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x?Date.parse(x):NaN;
 const cutoff=clock(w?.originalLastPossibleCutoffUtc),observed=clock(e?.observedAtUtc),expiry=clock(e?.minimumEvidenceExpiryUtc),through=clock(w?.observedThroughUtc);
 const keys=new Set(["HUB","MID_A","MID_B","REGIONAL"].map(s=>"p6.d8."+s+".T-24h.s1.p1.r1"));
 const counts=["witnessed_packet_b_rows","witnessed_conditional_packet_b_rows","durable_packet_b_rows","uncertain_rows"];
 const per=e?.perQuery;
 const denominator=Array.isArray(per)&&per.length===4&&new Set(per.map(x=>x?.queryKey)).size===4&&per.every(x=>x&&keys.has(x.queryKey)&&counts.every(k=>count(x[k]))&&
   x.witnessed_conditional_packet_b_rows<=x.witnessed_packet_b_rows&&x.witnessed_packet_b_rows<=x.durable_packet_b_rows)&&
   counts.every(k=>count(e[k])&&per.reduce((a,x)=>a+x[k],0)===e[k]);
 const complete=w?.horizon==="T-24h"&&w.includesAllOriginalCutoffs===true&&w.originalLastPossibleCutoffUtc===last&&
  Array.isArray(w.runs)&&w.runs.length===4&&new Set(w.runs.map(x=>x?.runId)).size===4&&w.runs.every(x=>x&&Number.isSafeInteger(x.runId)&&x.runId>0&&x.status==="completed"&&["success","failure","cancelled","timed_out","action_required","neutral","skipped","startup_failure","stale"].includes(x.conclusion))&&
  e?.independentOwnerReadback===true&&e.providerCalls===0&&e.databaseWrites===0&&e.existingVerifiedTaskReceiptRequired===true&&e.packetBytesHashVerifiedInDatabase===true&&
  e.runDayIndex===8&&e.horizon==="T-24h"&&e.source_opportunities===4&&denominator&&
  Number.isFinite(cutoff)&&Number.isFinite(observed)&&Number.isFinite(through)&&observed>=cutoff&&through>=observed&&through-observed<=120000;
 const allowed=Boolean(complete&&e.uncertain_rows===0&&e.witnessed_packet_b_rows>0&&Number.isFinite(expiry)&&expiry>observed&&expiry>through);
 const status=allowed?"WITNESSED_T24_PRESERVATION_OBSERVED_LATER_ADMISSION_STILL_REQUIRED":
  complete&&e.uncertain_rows===0&&e.witnessed_packet_b_rows===0?"HOLD_NO_WITNESSED_T24_PACKET_B":"HOLD_T24_PRESERVATION_UNCERTAIN";
 return {status,allowNewLaterSourceAdmission:allowed,completeOriginalCutoffObservation:Boolean(complete),
  witnessedPacketBRows:complete?e.witnessed_packet_b_rows:null,witnessedConditionalPacketBRows:complete?e.witnessed_conditional_packet_b_rows:null,
  observedAtUtc:Number.isFinite(observed)?e.observedAtUtc:null,standaloneLaterAuthorityInferred:false,phase6PaidGo:false};
}

/** Ports allow tests to exercise ordering, failure and restart behavior without
 * a production token, owner database, workflow or provider call. */
export async function runProductionCompletion({head,mode,receiptDirectory,pauseFile,pausedAuditReceiptFile},{api,invoke,save,claimFencedOwner,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms)),progress=()=>{}}){
 need(SHA(head)&&COMPLETION_MODES.includes(mode)&&resolve(receiptDirectory)===receiptDirectory,"ARGUMENTS");
 const fenced=mode===COMPLETION_FENCED_DAY8_MODE,successor=mode===COMPLETION_SUCCESSOR_DAY8_MODE,fencedDay8=fenced||successor,
  day8=fencedDay8||mode===COMPLETION_DAY8_MODE,deployedValidation=day8||mode===COMPLETION_VALIDATION_MODE;
 const releaseHead=successor?COMPLETION_FENCED_RELEASE_HEAD:deployedValidation&&!fenced?COMPLETION_DEPLOYED_HEAD:head,
  releaseNumber=fencedDay8?987:986;
 const activeReleaseNumber=successor?COMPLETION_SUCCESSOR_PR:releaseNumber;
 let successorCandidateHead;
 const pauseMode="VERIFY_EXACT_MERGED_PAUSED_TARGET_"+releaseNumber+"_READONLY",pauseStatus="EXACT_MERGED_TARGET_"+releaseNumber+"_PAUSED_PINS_VERIFIED_READONLY";
 const expectedCurrentRelay=day8?COMPLETION_DAY8_RELAY:COMPLETION_DEPLOYED_RELAY;
 const fullDay5=deployedValidation||mode==="REPAIR_AUDIT_AND_DAY5_FIRST_WINDOWS";
 need(!deployedValidation||day8||typeof pausedAuditReceiptFile==="string"&&resolve(pausedAuditReceiptFile)===pausedAuditReceiptFile,"PAUSED_AUDIT_RECEIPT_REQUIRED");
 let last=-Infinity;
 const clock=()=>{const at=now();need(Number.isSafeInteger(at)&&at>=last,"NONMONOTONIC_CLOCK");last=at;return at;};
 const began=clock(),postDeadline=Date.parse(day8?"2026-12-03T08:20:00.000Z":"2026-11-30T22:20:00.000Z");
 const waitUntil=async until=>{
  need(Number.isSafeInteger(until)&&until-began<=(day8?96:54)*3600000,"WAIT_BOUND");
  while(clock()<until){progress("WAIT_ORIGINAL_SIGNED_WINDOW "+new Date(until).toISOString());await sleep(Math.min(60000,until-clock()));}
 };
 const call=async(name,scope,file,args=[],accept=[],expectedKnownRunId)=>{
  progress("BEGIN "+name);
  const result=await invoke({name,scope,file,args,...(expectedKnownRunId===undefined?{}:{expectedKnownRunId})});
  if(result.json)await save(name,result.json);
  if(result.terminalOriginalPostFailure===true&&result.code===2&&result.json===undefined&&scope==="GH_ONLY"&&
   file===POST_PILOT_FILE&&isPostObservationMode(args[0]))need(false,"ORIGINAL_POST_TERMINAL_NON_SUCCESS_READBACK_ONLY");
  need(result.code===0||accept.includes(result.json?.status),"STEP_"+name+"_FAILED_NO_AUTOMATIC_RETRY");
  return result.json;
 };
 need((await api("user"))?.login==="HKcode22","OWNER_LOGIN");
 const initialMain=(await api(root+"/git/ref/heads/main"))?.object?.sha;
 const targetPr=await api(root+"/pulls/"+releaseNumber),relayPr=await api("repos/HKcode22/TravnrClockRelay/pulls/"+(fencedDay8?33:32));
 if(fenced){
  need(typeof claimFencedOwner==="function"&&completionPrewindowFenceTime(began)&&SHA(initialMain)&&initialMain!==COMPLETION_DEPLOYED_MAIN&&
   targetPr?.number===987&&targetPr.state==="closed"&&targetPr.merged===true&&targetPr.head?.sha===head&&targetPr.head?.repo?.full_name===COMPLETION_REPO&&
   targetPr.base?.ref==="main"&&targetPr.base?.repo?.full_name===COMPLETION_REPO&&targetPr.merge_commit_sha===initialMain&&
   typeof targetPr.merged_at==="string"&&completionPrewindowFenceTime(Date.parse(targetPr.merged_at))&&Date.parse(targetPr.merged_at)<=began&&
   relayPr?.number===33&&relayPr.merged===true&&relayPr.merge_commit_sha===COMPLETION_DAY8_RELAY,"FENCED_RELEASE_OR_CLOCK");
 }else if(successor){
  const successorPr=await api(root+"/pulls/"+COMPLETION_SUCCESSOR_PR);
  successorCandidateHead=successorPr?.head?.sha;
  // The reviewed release may be merged before the original prewindow opens;
  // only the one-use claim and fresh remote fence are time-windowed. Current
  // main and the exact merged PR still bind this release at launch time.
  need(typeof claimFencedOwner==="function"&&completionPrewindowFenceTime(began)&&SHA(initialMain)&&initialMain===head&&
   SHA(successorCandidateHead)&&successorPr?.number===COMPLETION_SUCCESSOR_PR&&successorPr.state==="closed"&&successorPr.merged===true&&
   successorPr.head?.repo?.full_name===COMPLETION_REPO&&successorPr.base?.ref==="main"&&successorPr.base?.repo?.full_name===COMPLETION_REPO&&
   successorPr.merge_commit_sha===initialMain&&typeof successorPr.merged_at==="string"&&Number.isFinite(Date.parse(successorPr.merged_at))&&Date.parse(successorPr.merged_at)<=began&&
   targetPr?.number===987&&targetPr.state==="closed"&&targetPr.merged===true&&targetPr.head?.sha===COMPLETION_FENCED_RELEASE_HEAD&&
   targetPr.head?.repo?.full_name===COMPLETION_REPO&&targetPr.base?.ref==="main"&&targetPr.base?.repo?.full_name===COMPLETION_REPO&&
   targetPr.merge_commit_sha===COMPLETION_FENCED_WORKER_MAIN&&relayPr?.number===33&&relayPr.merged===true&&relayPr.state==="closed"&&
   relayPr.merge_commit_sha===COMPLETION_DAY8_RELAY,"SUCCESSOR_RELEASE_OR_CLOCK");
 }else need(!deployedValidation||initialMain===COMPLETION_DEPLOYED_MAIN&&targetPr?.merged===true&&relayPr?.merged===true&&relayPr.merge_commit_sha===COMPLETION_DEPLOYED_RELAY,"DEPLOYED_RELEASE_DRIFT");
 const order=fenced?{relayMode:null,targetMode:"RECOVER_EXACT_MERGED_PAUSED_TARGET_987"}:
  successor?{relayMode:null,targetMode:"RECOVER_EXACT_MERGED_PAUSED_DAY8_SUCCESSOR"}:
  selectCompletionCutover(releaseHead,initialMain,targetPr,relayPr);
 if(order.relayMode){
  const r=await call("RELAY_32","GH_ONLY","relay-owner.mjs",[order.relayMode,COMPLETION_BASE,COMPLETION_RELAY_HEAD,"32","46187894878"]);
  need(r?.status==="EXACT_RELAY_RETENTION_RECOVERY_DEPLOYED_WITH_PAID_ROUTES_PAUSED"&&r.targetMainSha===COMPLETION_BASE,"RELAY_READBACK");
 }
 let exactReleaseAlreadyVerified=false;
 if(fenced||successor||order.targetMode==="RECOVER_EXACT_MERGED_PAUSED_TARGET_986"){
  // Current exact pins can be inspected while our own already-admitted
  // children run. A full pin recovery retains every original quiet gate.
  const probe=await invoke({name:"TARGET_"+activeReleaseNumber+"_READONLY",scope:"GH_ONLY",file:"scripts/v39_phase5b_source_only_successor_owner.sh",
   args:[successor?"VERIFY_PAUSED_DAY8_SUCCESSOR_BINDINGS_READONLY":pauseMode,successor?head:releaseHead]});
  if(probe.json)await save("TARGET_"+activeReleaseNumber+"_READONLY",probe.json);
  if(probe.code===0){need(probe.json?.status===(successor?"PAUSED_DAY8_SUCCESSOR_BINDINGS_VERIFIED_READONLY":pauseStatus),"READONLY_RELEASE_PROOF");
   need(!deployedValidation||(successor?
    completionSuccessorPauseReceiptOk(probe.json,head):
    probe.json.reviewedHeadSha===releaseHead&&probe.json.targetMainSha===(fenced?initialMain:COMPLETION_DEPLOYED_MAIN)&&probe.json.relayMainSha===expectedCurrentRelay&&probe.json.phase6PaidGo===false),"DEPLOYED_PAUSE_READBACK");
   exactReleaseAlreadyVerified=true;}
  else need(probe.code===2,"READONLY_RELEASE_INTERRUPTED_NO_REPLAY");
 }
 // This continuation has no cutover, migration or pin-convergence fallback.
 // Its completed release and existing pause must already verify read-only.
 need(!deployedValidation||exactReleaseAlreadyVerified,"DEPLOYED_READONLY_REQUIRED_NO_RELEASE_REPLAY");
 if(!exactReleaseAlreadyVerified)await call("TARGET_986","DB_AND_GH","scripts/v39_phase5b_source_only_successor_owner.sh",[order.targetMode,releaseHead]);
 const current=(await api(root+"/git/ref/heads/main"))?.object?.sha,pr=await api(root+"/pulls/"+releaseNumber);
 const verifiedOwnerPr=successor?await api(root+"/pulls/"+COMPLETION_SUCCESSOR_PR):pr;
 need(SHA(current)&&verifiedOwnerPr.merged===true&&verifiedOwnerPr.state==="closed"&&
  (successor?verifiedOwnerPr.number===activeReleaseNumber&&verifiedOwnerPr.merge_commit_sha===current&&verifiedOwnerPr.head?.sha===successorCandidateHead&&verifiedOwnerPr.head?.repo?.full_name===COMPLETION_REPO:
   pr.head?.sha===releaseHead&&pr.merge_commit_sha===current)&&
  (!deployedValidation||current===(fenced?initialMain:successor?head:COMPLETION_DEPLOYED_MAIN)),fencedDay8?"ACTUAL_MERGED_RELEASE":"ACTUAL_MERGED_986");
 const originalFirstPrearmCloses=Date.parse(day8?"2026-12-02T03:30:00.000Z":"2026-11-29T15:30:00.000Z");
 const nonpaidCall=async(name,file,args,accept=[])=>{
  const operation=KNOWN_NONPAID_OPERATIONS[name],first=await call(name,"GH_ONLY",file,args,[...accept,...(deployedValidation&&operation?[operation.status]:[])]);
  if(!deployedValidation||!operation||first?.status!==operation.status)return first;
  need(first.schema===operation.schema&&first.reviewedMainSha===current&&Number.isSafeInteger(first.runId)&&first.runId>0&&
   Number.isSafeInteger(first.workflowDispatches)&&first.workflowDispatches>=0&&first.workflowDispatches<=1,"KNOWN_NONPAID_ACK_REQUIRED");
  need(!operation.actorOnly||completionActorOnlyReceipt(first,current,day8?8:5),"KNOWN_NONPAID_ACTOR_ONLY_SCOPE");
  const id=first.runId;let createdAt;
  // The helpers have already acknowledged this one run. Queue time beyond
  // their bounded initial poll is observation, never a new dispatch.
  for(;;){
   need(clock()<originalFirstPrearmCloses,"KNOWN_NONPAID_ORIGINAL_PREARM_EXPIRED_NO_REPLAY");
   const run=await api(root+"/actions/runs/"+id),at=clock(),created=Date.parse(run?.created_at);
   need(run?.id===id&&run.head_sha===current&&run.head_branch==="main"&&run.path===".github/workflows/"+operation.workflow&&
    run.event==="workflow_dispatch"&&run.actor?.login==="HKcode22"&&run.triggering_actor?.login==="HKcode22"&&run.run_attempt===1&&
    ["queued","in_progress","waiting","requested","pending","completed"].includes(run.status)&&typeof run.created_at==="string"&&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(run.created_at)&&Number.isFinite(created)&&created<=at&&
    (createdAt===undefined||createdAt===created),"KNOWN_NONPAID_RUN_IDENTITY");
   need(!operation.actorOnly||run.display_title==="P5 SOURCE "+completionActorDigest(current,day8?8:5),"KNOWN_NONPAID_ACTOR_ONLY_RUN_TITLE");
   createdAt=created;
   await save(name+"_KNOWN_RUN_OBSERVATION",{runId:id,reviewedMainSha:current,workflow:operation.workflow,status:run.status,
    conclusion:run.conclusion??null,createdAtUtc:new Date(created).toISOString(),observedAtUtc:new Date(at).toISOString(),
    readOnly:true,workflowDispatches:0,providerCalls:0,databaseWrites:0,originalPrearmClosesUtc:new Date(originalFirstPrearmCloses).toISOString()});
   need(at<originalFirstPrearmCloses,"KNOWN_NONPAID_ORIGINAL_PREARM_EXPIRED_NO_REPLAY");
   if(run.status==="completed"){need(run.conclusion==="success","KNOWN_NONPAID_EXECUTION_FAILED_NO_REPLAY");break;}
   need(run.conclusion===null,"KNOWN_NONPAID_RUN_IDENTITY");
   await waitUntil(Math.min(at+60000,originalFirstPrearmCloses));
  }
  // One re-entry only, with unchanged args and existing private custody. The
  // CLI independently checks intent+ACK before the helper can be invoked.
  const verified=await call(name,"GH_ONLY",file,args,accept,id);
  need(verified?.runId===id,"KNOWN_NONPAID_RECONCILIATION_RUN_CHANGED_NO_REPLAY");return verified;
 };
 if(!deployedValidation){
  const sql=await call("V0116","DB_AND_GH","scripts/v39_phase5b_v0116_owner_once_v39.mjs",["INSTALL_V0116_ONCE",current,releaseHead,pauseFile,receiptDirectory]);
  need(sql?.status==="V0116_INSTALLED_EXACT_NO_GO"&&sql.schemaInstalled===true&&sql.providerCalls===0&&sql.studyDataWrites===0,"V0116_READBACK");
 }
 const commission=day8?await call("DAY8_EXISTING_ACTIVE_POLICY","GH_ONLY","scripts/v39_phase5b_conditional_post_commission_owner.mjs",
  [fencedDay8?"--verify-fenced-active-read-only":"--verify-active-read-only",current,join(receiptDirectory,"commission"),"46200740736",
   ...(fencedDay8?[releaseHead,...(successor?[COMPLETION_FENCED_WORKER_MAIN]:[])]:[])]):await nonpaidCall(deployedValidation?"CONDITIONAL_POST_FRESH_COMMISSION":"CONDITIONAL_POST_COMMISSION","scripts/v39_phase5b_conditional_post_commission_owner.mjs",
  deployedValidation?["--fresh-after-paused-audit",current,join(receiptDirectory,"commission"),pausedAuditReceiptFile]:[current,join(receiptDirectory,"commission")]);
 need(commission?.status===(day8?"ACTIVE_CONDITIONAL_POLICY_VERIFIED_READONLY_NO_PAID_GO":"CONDITIONAL_POST_COMMISSIONED_PUBLIC_PINS_VERIFIED_NO_PAID_GO"),"CONDITIONAL_COMMISSION_READBACK");
 if(day8){
  need(commission.reviewedMainSha===current&&commission.runId===46200740736&&commission.phase6PaidGo===false&&
   commission.readinessReverified===false&&["workflowDispatches","variableWrites","providerCalls","databaseWrites"].every(key=>commission[key]===0),"DAY8_ACTIVE_POLICY_SCOPE");
  if(fencedDay8)need(commission.historicalMainSha===COMPLETION_DEPLOYED_MAIN&&commission.reviewedReleaseHeadSha===releaseHead&&
   (!successor||commission.historicalRuntimeMainSha===COMPLETION_FENCED_WORKER_MAIN),"FENCED_HISTORICAL_POLICY");
  const observed=timestamp(commission.observedAtUtc),at=clock();
  need(at>=observed&&at-observed<=120000&&timestamp(commission.policyEffectiveUtc)<=at&&timestamp(commission.policyExpiresUtc)>at,"DAY8_ACTIVE_POLICY_CLOCK");
 }
 if(fencedDay8){
  // Independent exclusion is repeated after the actual release. A single
  // atomic repository variable creation is a remote one-use launch claim,
  // not a paid entitlement. Existing/unknown acknowledgements never resume.
  const fence=await call("FENCED_DAY8_REMOTE_EXCLUSION","DB_AND_GH","scripts/v39_phase5b_prewindow_fence_owner.mjs",[current]);
  const keys=["originals","other_attempts","prearms","prepared","private_indexes","private_packets","source_attempts","unresolved_stops"];
  const at=clock();
  need(fence?.schema==="v39.phase5b.prewindow-fence-readback.v1"&&fence.status==="NO_PRIOR_PILOT_CONSUMPTION_OBSERVED_PREWINDOW_FENCE_REQUIRED"&&fence.reviewedMainSha===current&&
   fence.databaseReadOnly===true&&fence.oldProcessTerminationProven===false&&fence.oldCustodyRestored===false&&fence.phase6PaidGo===false&&
   ["providerCalls","databaseWrites","workflowDispatches","variableWrites"].every(k=>fence[k]===0)&&
   JSON.stringify(Object.keys(fence.counts??{}).sort())===JSON.stringify(keys)&&keys.every(k=>fence.counts[k]===0)&&
   completionPrewindowFenceTime(at)&&at>=timestamp(fence.observedAtUtc)&&at-timestamp(fence.databaseObservedAtUtc)<=60000&&timestamp(fence.databaseObservedAtUtc)<=timestamp(fence.observedAtUtc),"FENCED_REMOTE_EXCLUSION");
  const claim=await claimFencedOwner({current,head,observedAtUtc:fence.observedAtUtc,databaseObservedAtUtc:fence.databaseObservedAtUtc});
  need(claim?.status===(successor?"DAY8_SUCCESSOR_ONE_USE_CLAIM_ACKNOWLEDGED":"FENCED_DAY8_ONE_USE_CLAIM_ACKNOWLEDGED")&&
   claim.current===current&&claim.head===head&&claim.automaticRetry===false&&(!successor||claim.predecessorClaimPreserved===true),"FENCED_CLAIM_UNACKNOWLEDGED_NO_REPLAY");
  await save(successor?"DAY8_SUCCESSOR_LAUNCH_CLAIM":"FENCED_DAY8_LAUNCH_CLAIM",claim);
 }
 const actor=await nonpaidCall("PRE_ACTORS","scripts/v39_phase5b_pre_actor_diagnostic_owner.mjs",[current,join(receiptDirectory,"actors")],["PRE_ACTOR_DIAGNOSTIC_STALE_EXISTING_SUCCESS_NO_REPLAY"]);
 need(["PRE_ACTOR_DIAGNOSTIC_VERIFIED_NO_PROVIDER_NO_WRITES","PRE_ACTOR_DIAGNOSTIC_STALE_EXISTING_SUCCESS_NO_REPLAY"].includes(actor?.status),"ACTOR_READBACK");
 if(day8)need(actor.schema==="v39.phase5b.pre-actor-diagnostic-readback.v1"&&actor.reviewedMainSha===current&&actor.runDayIndex===8&&
  actor.queryDigest===completionActorDigest(current,8)&&actor.phase6PaidGo===false&&actor.actualSourcePrePostEvidence===false&&
  ["providerCalls","databaseWrites","variableWrites","secretChanges"].every(key=>actor[key]===0),"DAY8_ACTOR_RECEIPT_SCOPE");
 // An existing historical success is preserved with its old clock. Each
 // actual SOURCE child still performs its own fresh independent actor checks.
 const audits=async suffix=>{
  const budget=await call("REST_BUDGET_"+suffix,"DB_AND_GH","scripts/v39_phase5b_budget_reconcile_owner.mjs");
  const account=await call("FREE_ACCOUNT_"+suffix,"FREE_ACCOUNT_ONLY","review-tools/p6_launch_free_account_audit_v39.mjs");
  const fit=verifyCompletionBudget(budget,account,clock());await save("FRESH_BUDGET_FIT_"+suffix,fit);return {budget,account};
 };
 await audits("INITIAL");
 const preservation=await call("PRESERVATION_INITIAL","DB_AND_GH","scripts/v39_phase5b_retention_p7_inventory_owner.mjs");
 need(preservation?.status==="P5B_RETENTION_AND_P7_STORAGE_METADATA_READONLY","PRESERVATION_INVENTORY");
 const out={schema:"v39.phase5b.production-completion-owner.v1",status:"REPAIRED_AND_AUDITED_PRODUCTION_EVIDENCE_NOT_YET_COLLECTED",
  reviewedHeadSha:head,actualMainSha:current,relayRelease:day8?33:32,mode,runDayIndex:day8?8:5,actorReadbackStatus:actor.status,
  ...(successor?completionSuccessorReleaseFields(successorCandidateHead):{targetRelease:releaseNumber,reviewedReleaseHeadSha:releaseHead}),
  alreadyDeployedValidation:deployedValidation,migrationInstallationInvoked:!deployedValidation,phase6PaidGo:false,automaticResume:false,
  maximumPaidSourceGets:12,maximumPaidPostGets:4,maximumPilotApiUnits:32,
  sourceWindows:[],finalSourceReadbacks:[],conditionalPost:null,conditionalPostOwnerReadbacks:[],conditionalPostOwnerReadback:null,scientificFamiliesClosed:[],physicalGateOutCertified:false,automaticReplay:false};
 // This is a workflow observation watermark, not independent scientific proof.
 let postWorkflowGroupsReadbackAttempted=0;
 const observePostSettlements=async(status,{final=false}={})=>{
  if(!deployedValidation)return;
  const n=status?.verifiedConditionalGroups;
  need(Number.isSafeInteger(n)&&n>=0&&n<=status.publicationCount,"POST_VERIFIED_GROUP_COUNT");
  if(!final&&n<=postWorkflowGroupsReadbackAttempted)return;
  const name=final?"DAY5_CONDITIONAL_POST_OWNER_READBACK":"DAY5_CONDITIONAL_POST_OWNER_PROGRESS_"+n;
  const inspect=async(suffix,reason)=>{
   const readback=await call(name+suffix,"DB_AND_GH","scripts/v39_phase5b_conditional_post_pilot_owner.mjs",
    ["READBACK_ORIGINAL_SETTLEMENTS",current,join(receiptDirectory,"source"),join(receiptDirectory,"conditional-post")]);
   need(readback?.status==="READONLY_ACTUAL_ORIGINAL_POST_SETTLEMENTS"&&readback.independentOwnerReadback===true,"ACTUAL_POST_OWNER_READBACK");
   out.conditionalPostOwnerReadbacks.push({reason,readback});
   return readback;
  };
  let readback=await inspect("",final?"FINAL_CURRENT_OBSERVATION":"PROMPT_NEW_VERIFIED_EXECUTION_READBACK");
  const livePending=r=>{
   const d=r.settlementReadback;
   if(d===undefined||!Object.hasOwn(d,"liveUnverifiedExecutedGroups"))return 0; // historical receipt compatibility; no extra proof inferred
   const valid=x=>Number.isSafeInteger(x)&&x>=0&&x<=4;
   need(d.databaseReadOnly===true&&d.providerCalls===0&&d.databaseWrites===0&&valid(d.independentlyVerifiedGroups)&&valid(d.liveUnverifiedExecutedGroups)&&
    valid(r.verifiedConditionalGroups)&&d.independentlyVerifiedGroups+d.liveUnverifiedExecutedGroups<=r.verifiedConditionalGroups&&
    r.actualDurableConditionalEvidenceVerified===(d.independentlyVerifiedGroups>0),"ACTUAL_POST_OWNER_LIVE_PENDING_ACCOUNTING");
   if(d.liveUnverifiedExecutedGroups===0)return 0;
   const expires=timestamp(d.minimumEvidenceExpiryUtc);
   return expires>clock()&&clock()<postDeadline?d.liveUnverifiedExecutedGroups:0;
  };
  // A live but unconfirmed exact settlement must get its one prompt
  // independent follow-up before unrelated work or the final T90 wait.
  // Never repeat paid work, recreate links, or poll expired custody.
  if(livePending(readback)>0){
   readback=await inspect("_LIVE_RECHECK","PROMPT_LIVE_UNVERIFIED_SETTLEMENT_RECHECK");
   livePending(readback); // validate the second receipt, do not loop.
  }
  postWorkflowGroupsReadbackAttempted=Math.max(postWorkflowGroupsReadbackAttempted,n);
  if(final)out.conditionalPostOwnerReadback=readback;
 };
 // Existing read-only original-identity reconciliation, shared by both
 // the T24 admission HOLD and exact original terminal non-success.
 const reconcileAdmittedPostReadOnly=async(prefix,reason,requireTerminalNonSuccess=false)=>{
  let originalPostIdentities;
  for(let polls=0;polls<1000;polls++){
   const readback=await call(prefix+"_OWNER_READBACK","DB_AND_GH","scripts/v39_phase5b_conditional_post_pilot_owner.mjs",
    ["READBACK_ORIGINAL_SETTLEMENTS",current,join(receiptDirectory,"source"),join(receiptDirectory,"conditional-post")]);
   const settlement=readback?.settlementReadback,counts=[readback?.publicationCount,readback?.acknowledgedChildren,readback?.terminalChildren,readback?.verifiedConditionalGroups];
   need(readback?.schema==="v39.phase5b.conditional-post-pilot-owner.v1"&&readback.status==="READONLY_ACTUAL_ORIGINAL_POST_SETTLEMENTS"&&
    readback.reviewedMainSha===current&&readback.runDayIndex===(day8?8:5)&&readback.independentOwnerReadback===true&&readback.databaseReadOnly===true&&
    ["workflowDispatches","providerCallsByOwner","variableWrites","secretReads"].every(k=>readback[k]===0)&&
    readback.paidParentEnabled===false&&readback.automaticRetry===false&&readback.phase6PaidGo===false&&
    settlement?.databaseReadOnly===true&&settlement.providerCalls===0&&settlement.databaseWrites===0,
    prefix+"_RECONCILIATION_ONLY_NO_REPLAY");
   need(counts.every((n,i)=>Number.isSafeInteger(n)&&n>=0&&n<=4&&(i===0||n<=counts[i-1]))&&
    Array.isArray(settlement.operations)&&settlement.operations.length===readback.publicationCount&&
    settlement.operations.every(o=>/^[a-f0-9]{64}$/.test(o?.queryDigest??"")&&/^[a-f0-9]{64}$/.test(o?.postPacketSha256??"")&&
     [o.sourceRunId,o.publicationRunId].every(n=>Number.isSafeInteger(n)&&n>0)&&
     (o.postRunId===null||Number.isSafeInteger(o.postRunId)&&o.postRunId>0))&&
    new Set(settlement.operations.map(o=>o.queryDigest)).size===settlement.operations.length,
    prefix+"_ORIGINAL_IDENTITY_REQUIRED");
   const admitted=settlement.operations.filter(o=>o.postRunId!==null),identities=JSON.stringify(admitted.map(o=>
    [o.queryDigest,o.sourceRunId,o.publicationRunId,o.postRunId,o.postPacketSha256]).sort((a,b)=>a[0].localeCompare(b[0])));
   need(admitted.length===readback.acknowledgedChildren&&settlement.admittedGroups===admitted.length&&
    new Set(admitted.map(o=>o.postRunId)).size===admitted.length&&
    (originalPostIdentities===undefined||identities===originalPostIdentities),prefix+"_ORIGINAL_IDENTITY_CHANGED_NO_REPLAY");
   if(requireTerminalNonSuccess)need(readback.terminalChildren>readback.verifiedConditionalGroups&&
    settlement.operations.every(o=>typeof o.workflowExecutionVerified==="boolean")&&
    settlement.operations.filter(o=>o.workflowExecutionVerified).length===readback.verifiedConditionalGroups,
    prefix+"_TERMINAL_NON_SUCCESS_NOT_RECONCILED");
   originalPostIdentities=identities;
   const pending=readback.acknowledgedChildren-readback.terminalChildren;
   out.conditionalPostOwnerReadbacks.push({reason,readback});
   out.conditionalPostOwnerReadback=readback;
   const reconciliation={readOnly:true,workflowDispatches:0,automaticReplay:false,newPostAdmissionAllowed:false,
    pendingOriginalPostChildren:pending,originalObservationDeadlineUtc:new Date(postDeadline).toISOString(),
    originalObservationDeadlineReached:clock()>=postDeadline,readback};
   await save(prefix+"_RECONCILIATION",reconciliation);
   await save("COMPLETION_PROGRESS",out);
   if(pending===0||clock()>=postDeadline)break;
   await waitUntil(Math.min(clock()+60000,postDeadline));
  }
 };
 const postObservation=async(name,mode)=>{
  try{return await call(name,"GH_ONLY",POST_PILOT_FILE,[mode,current,join(receiptDirectory,"source"),join(receiptDirectory,"conditional-post")]);}
  catch(error){
   if(!deployedValidation||error?.message!=="HOLD_P5B_COMPLETION_ORIGINAL_POST_TERMINAL_NON_SUCCESS_READBACK_ONLY")throw error;
   await save("POST_TERMINAL_FAILURE_HOLD",{reason:"TERMINAL_ORIGINAL_POST_NON_SUCCESS_READ_ONLY",readOnly:true,automaticReplay:false,newPostAdmissionAllowed:false});
   await reconcileAdmittedPostReadOnly("POST_TERMINAL_FAILURE","TERMINAL_ORIGINAL_POST_NON_SUCCESS_READ_ONLY",true);
   need(false,"POST_TERMINAL_NON_SUCCESS_EVIDENCE_RETAINED_NO_REPLAY");
  }
 };
 if(mode==="REPAIR_AUDIT"){await save("COMPLETION",out);return out;}
 const selected=mode==="REPAIR_AUDIT_WAIT_FIRST_T24"?[horizons[0]]:horizons;
 for(const horizon of selected){
  const key=horizon.replace(/[^A-Za-z0-9]/g,"");let inspected;
  for(let polls=0;polls<3000;polls++){
   inspected=await call("PILOT_INSPECT_"+key,"DB_AND_GH","scripts/v39_phase5b_prospective_source_pilot_owner.mjs",["INSPECT",current,horizon,join(receiptDirectory,"source")]);
   need(inspected?.status==="READONLY_ORIGINAL_PROSPECTIVE_WINDOW"&&inspected.scope?.runDayIndex===(day8?8:5)&&inspected.scope?.horizon===horizon,"PILOT_INSPECTION");
   const ready=inspected.readiness,status=ready?.status;
   if(day8&&horizon!=="T-24h"&&out.day8T24LaterAdmission?.allowNewLaterSourceAdmission!==true&&status!=="PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY"){
    await save("DAY8_LATER_ADMISSION_HOLD",{...out.day8T24LaterAdmission,horizon,priorIntentPresent:false,automaticReplay:false});
    need(false,"DAY8_T24_WITNESSED_PACKET_B_REQUIRED_FOR_NEW_LATER_SOURCE");
   }
   if(status==="READY_FIRST_WINDOW_CHILD_ADMISSION_REQUIRED"||status==="PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY")break;
   need(clock()<=timestamp(inspected.scope.prearmClosesUtc),"ORIGINAL_PREARM_MISSED_NO_REPLAY");
   if(day8&&status==="WAIT_ORIGINAL_DAY_PREPARATION"&&clock()<Date.parse("2026-12-01T16:00:00.000Z")){
    await waitUntil(Date.parse("2026-12-01T16:00:00.000Z"));continue;
   }
   if(status==="WAIT_ORIGINAL_DAY_PREPARATION"&&clock()>=timestamp(inspected.scope.preparationOpensUtc)){
    need(ready.drawCount===4&&ready.preparedCount===0,"DAY5_PREPARATION_DENOMINATOR");
    const p=await nonpaidCall(day8?"DAY8_NONPAID_PREPARATION":"DAY5_NONPAID_PREPARATION",day8?"scripts/v39_phase5b_day8_nonpaid_prepare_owner.mjs":"scripts/v39_phase5b_day5_nonpaid_prepare_owner.mjs",[current,join(receiptDirectory,day8?"day8-prepare":"day5-prepare")]);
    need(p?.status===(day8?"DAY8_NONPAID_PREPARATION_EXECUTION_VERIFIED_DB_READBACK_REQUIRED":"DAY5_NONPAID_PREPARATION_EXECUTION_VERIFIED_DB_READBACK_REQUIRED"),"DAY5_PREPARATION_EXECUTION");
    // The next actual DB inspection must prove all 288 rows. A green
    // nonpaid workflow alone never authorizes a paid child.
    const db=await call("DAY5_PREPARATION_DB_READBACK","DB_AND_GH","scripts/v39_phase5b_prospective_source_pilot_owner.mjs",["INSPECT",current,horizon,join(receiptDirectory,"source")]);
    need(db?.readiness?.preparedCount===(day8?192:288)&&db.readiness.drawCount===4,"DAY5_PREPARATION_DB_NOT_PROVEN");
    continue;
   }
   need(["WAIT_ORIGINAL_EARLY_DRAW","WAIT_ORIGINAL_DAY_PREPARATION","WAIT_ORIGINAL_PREARM_WINDOW"].includes(status),"PILOT_READINESS_"+(status??"UNKNOWN"));
   if(status==="WAIT_ORIGINAL_EARLY_DRAW")await waitUntil(Math.max(clock()+60000,timestamp(inspected.scope.preparationOpensUtc)));
   else await waitUntil(timestamp(ready.nextEligibleAtUtc));
  }
  need(inspected&&["READY_FIRST_WINDOW_CHILD_ADMISSION_REQUIRED","PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY"].includes(inspected.readiness?.status),"PILOT_WAIT_LIMIT");
  const prior=inspected.readiness.status==="PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY";
  // The original complete T24 observation may be many hours old when
  // T6/T90 prearms open. Refresh exactly that four-query evidence ONLY for
  // a fresh later admission. Historical positive evidence stays immutable;
  // an existing later intent remains read-only even if T24 links expired.
  let refreshedT24=null;
  if(day8&&horizon!=="T-24h"&&!prior){
   const original=out.sourceWindows.find(x=>x.horizon==="T-24h");
   need(original&&out.day8T24LaterAdmission?.allowNewLaterSourceAdmission===true,"DAY8_ORIGINAL_T24_REQUIRED");
   const refresh=await call("PILOT_T24_REFRESH_BEFORE_"+key,"DB_AND_GH",
    "scripts/v39_phase5b_prospective_source_pilot_owner.mjs",["READBACK",current,"T-24h",join(receiptDirectory,"source")]);
   need(refresh?.status==="READONLY_ACTUAL_FIRST_WINDOW_EVIDENCE","DAY8_LATER_T24_REFRESH_READBACK");
   const gate=assessDay8T24LaterAdmission({...original,evidence:refresh.readback,observedThroughUtc:new Date(clock()).toISOString()});
   await save("DAY8_T24_REFRESH_"+key,{...gate,horizon,originalRunIds:original.runs.map(x=>x.runId),readback:refresh.readback,
    automaticReplay:false,phase6PaidGo:false});
   need(gate.allowNewLaterSourceAdmission===true&&timestamp(refresh.readback.observedAtUtc)>=timestamp(original.evidence.observedAtUtc),
    "DAY8_FRESH_WITNESSED_T24_REQUIRED_FOR_NEW_LATER_SOURCE");
   refreshedT24=refresh.readback;
  }
  if(!prior)await audits(key+"_PRE_DISPATCH");
  if(refreshedT24){
   const at=clock(),observed=timestamp(refreshedT24.observedAtUtc);
   need(observed<=at&&at-observed<=120000&&timestamp(refreshedT24.minimumEvidenceExpiryUtc)>at,
    "DAY8_T24_REFRESH_EXPIRED_OR_STALE_BEFORE_DISPATCH");
  }
  const sourceFile="scripts/v39_phase5b_prospective_source_pilot_owner.mjs",sourceDirectory=join(receiptDirectory,"source");
  const dispatch=await call("PILOT_SUBMISSION_"+key,"DB_AND_GH",sourceFile,[prior?"RECONCILE_PRIOR_INTENT_READONLY":"DISPATCH_FIRST_WINDOW_ONCE",current,horizon,sourceDirectory],
   prior?["PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY"]:["DISPATCH_ACK_UNKNOWN_NO_REPLAY"]);
  need(!prior||dispatch?.status==="PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY"&&dispatch.workflowDispatches===0,"PRIOR_SOURCE_RECONCILIATION_ONLY_NO_REPLAY");
  if(dispatch?.status==="DISPATCH_ACK_UNKNOWN_NO_REPLAY"||dispatch?.status==="PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY"&&dispatch.dispatchIdentityReconciled!==true){
   const sameScope=r=>r?.schema==="v39.phase5b.prospective-source-pilot-owner.v1"&&r.reviewedMainSha===current&&
    ["runDayIndex","horizon","plannedDispatchUtc","serviceWindowEndUtc"].every(k=>r.scope?.[k]===inspected.scope[k])&&
    r.providerCallsByOwner===0&&r.databaseWritesByOwner===0&&r.variableWrites===0&&r.githubSecretReads===0&&
    r.paidGetsCertified===false&&r.scientificFamilyClosureGranted===false;
   const validIds=a=>Array.isArray(a)&&a.length<=4&&new Set(a).size===a.length&&a.every(x=>Number.isSafeInteger(x)&&x>0);
   need(sameScope(dispatch),"AMBIGUOUS_SOURCE_RECEIPT_SCOPE");
   if(!prior)need(Number.isSafeInteger(dispatch.workflowDispatches)&&dispatch.workflowDispatches>=1&&dispatch.workflowDispatches<=4&&
    validIds(dispatch.acknowledgedRunIds)&&dispatch.acknowledgedRunIds.length<dispatch.workflowDispatches,"AMBIGUOUS_SOURCE_ACK_SCOPE");
   // The exact local intent is mandatory in this mode. It cannot fall
   // through to fresh admission even if a local receipt disappears.
   const reconciled=prior?dispatch:await call("PILOT_SOURCE_AMBIGUOUS_RECONCILE_"+key,"DB_AND_GH",sourceFile,
    ["RECONCILE_PRIOR_INTENT_READONLY",current,horizon,sourceDirectory],["PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY"]);
   const ids=reconciled?.verifiedMatchingRunIds;
   need(sameScope(reconciled)&&reconciled.status==="PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY"&&reconciled.workflowDispatches===0&&
    validIds(ids)&&Array.isArray(reconciled.matchingRunIds)&&ids.every(id=>reconciled.matchingRunIds.includes(id))&&
    reconciled.unresolvedOriginalQueryCount===4-ids.length&&typeof reconciled.dispatchIdentityReconciled==="boolean"&&
    (!reconciled.dispatchIdentityReconciled||ids.length===4),"AMBIGUOUS_SOURCE_RECONCILIATION_ONLY");
   const verifyReadback=e=>need(e?.independentOwnerReadback===true&&e.runDayIndex===inspected.scope.runDayIndex&&e.horizon===horizon&&
    e.source_opportunities===4&&e.providerCalls===0&&e.databaseWrites===0&&e.scientificFamilyClosureGranted===false,"AMBIGUOUS_SOURCE_ACTUAL_READBACK");
   if(reconciled.readback!==null)verifyReadback(reconciled.readback);
   const cutoff=timestamp(inspected.scope.serviceWindowEndUtc)-horizonOffsets[horizon],end=cutoff+5*60000;
   const partial={horizon,sourceOpportunities:4,verifiedOriginalRunIds:ids,unresolvedOriginalQueryCount:4-ids.length,
    originalLastPossibleCutoffUtc:new Date(cutoff).toISOString(),observationDeadlineUtc:new Date(end).toISOString(),
    readOnly:true,newDispatches:0,automaticReplay:false,newLaterAdmissionAllowed:false,evidence:reconciled.readback,runs:[]};
   await save("PILOT_AMBIGUOUS_SOURCE_"+key,partial);
   // Keep the selected query denominator and observe known originals only.
   // If there is no exact prepared-window evidence or no attributable run,
   // retain the receipt and HOLD rather than poll an unsupported scope.
   if(ids.length&&reconciled.readback!==null&&clock()<end){
    await waitUntil(timestamp(inspected.scope.plannedDispatchUtc));
    for(let polls=0;polls<=300;polls++){
     const runs=[];for(const id of ids)runs.push(verifyCompletionSourceRun(await api(root+"/actions/runs/"+id),id,current,clock()));
     const receipt=await call("PILOT_AMBIGUOUS_SOURCE_READBACK_"+key,"DB_AND_GH",sourceFile,["READBACK",current,horizon,sourceDirectory]);
     need(receipt?.status==="READONLY_ACTUAL_FIRST_WINDOW_EVIDENCE","AMBIGUOUS_SOURCE_ACTUAL_READBACK");verifyReadback(receipt.readback);
     partial.evidence=receipt.readback;partial.runs=runs;
     partial.observedThroughUtc=new Date(clock()).toISOString();partial.includesAllOriginalCutoffs=clock()>=cutoff;
     await save("PILOT_AMBIGUOUS_SOURCE_"+key,partial);
     if(clock()>=end)break;
     if(polls===300)break;
     await waitUntil(Math.min(end,clock()+60000));
    }
   }
   out.partialSourceReconciliation=partial;
   await save("COMPLETION_PROGRESS",out);
   need(false,"SOURCE_ADMISSION_UNCERTAIN_EVIDENCE_RETAINED_NO_REPLAY");
  }
  need(dispatch?.status==="FOUR_ORIGINAL_FIRST_WINDOW_CHILD_ACKS_NOT_COLLECTION_PROOF"||
   dispatch?.status==="PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY"&&dispatch.dispatchIdentityReconciled===true,"PILOT_ACK_UNKNOWN_NO_REPLAY");
  const runIds=dispatch.acknowledgedRunIds??dispatch.matchingRunIds;
  need(Array.isArray(runIds)&&runIds.length===4&&new Set(runIds).size===4&&runIds.every(x=>Number.isSafeInteger(x)&&x>0),"FOUR_ACTUAL_SOURCE_RUN_IDS");
  // SOURCE completion only publishes the private registries. Separate
  // existing Stage14 workers commit near each member's original cutoff.
  // Keep observing after all four SOURCE jobs end. T6/T90 interim windows
  // yield to the next original admission; their final readbacks follow below.
  await waitUntil(timestamp(inspected.scope.plannedDispatchUtc));
  const lastOriginalCutoff=timestamp(inspected.scope.serviceWindowEndUtc)-horizonOffsets[horizon];
  const readbackEnd=horizon==="T-24h"?lastOriginalCutoff+5*60000:timestamp(inspected.scope.plannedDispatchUtc)+150*60000;
  let evidence,observedRuns;
  for(let polls=0;polls<=300;polls++){
   observedRuns=[];
   for(const id of runIds)observedRuns.push(verifyCompletionSourceRun(await api(root+"/actions/runs/"+id),id,current,clock()));
   evidence=await call("PILOT_ACTUAL_READBACK_"+key,"DB_AND_GH","scripts/v39_phase5b_prospective_source_pilot_owner.mjs",["READBACK",current,horizon,join(receiptDirectory,"source")]);
   need(evidence?.status==="READONLY_ACTUAL_FIRST_WINDOW_EVIDENCE"&&evidence.readback?.independentOwnerReadback===true,"ACTUAL_PILOT_READBACK");
   await save("PILOT_RUN_OBSERVATION_"+key,{runs:observedRuns,evidence:evidence.readback});
   if(observedRuns.every(run=>run.status==="completed")&&clock()>=readbackEnd)break;
   need(clock()<readbackEnd,"SOURCE_EXECUTION_STILL_UNCERTAIN_NO_REPLAY");
   await waitUntil(Math.min(clock()+60000,readbackEnd));
  }
  need(observedRuns.every(run=>run.status==="completed"),"SOURCE_EXECUTION_NOT_TERMINAL_NO_REPLAY");
  out.sourceWindows.push({horizon,dispatchStatus:dispatch.status,runs:observedRuns,evidence:evidence.readback,
   originalLastPossibleCutoffUtc:new Date(lastOriginalCutoff).toISOString(),
   observedThroughUtc:new Date(clock()).toISOString(),includesAllOriginalCutoffs:clock()>=lastOriginalCutoff});
  if(day8&&horizon==="T-24h"){
   out.day8T24LaterAdmission=assessDay8T24LaterAdmission(out.sourceWindows.at(-1));
   await save("DAY8_T24_LATER_ADMISSION",out.day8T24LaterAdmission);
  }
  await save("COMPLETION_PROGRESS",out);
 }
 if(day8&&out.day8T24LaterAdmission?.allowNewLaterSourceAdmission!==true){
  // Prior SOURCE intents may have been reconciled read-only; do not infer
  // permission for a new publication or paid POST from that history.
  await save("DAY8_LATER_ADMISSION_HOLD",{...out.day8T24LaterAdmission,horizon:"POST",automaticReplay:false});
  // Current T24 links may have lawfully expired after an original POST was
  // admitted. Recover only its existing intent+ACK through the capability-
  // restricted reader before retaining HOLD; never publish or dispatch here.
  await reconcileAdmittedPostReadOnly("DAY8_PRIOR_POST","DAY8_T24_HOLD_PRIOR_POST_READONLY");
  need(false,"DAY8_T24_WITNESSED_PACKET_B_REQUIRED_FOR_NEW_POST");
 }
 if(fullDay5){
  // All original T6 cutoffs have elapsed by this point, and T90 has already
  // been admitted. This avoids calling an early empty PRE page final or
  // blocking T90 while four nonpaid publications complete. The protected
  // publisher independently enforces the same DB-clock fence for zero yield.
  const t6=out.sourceWindows.find(x=>x.horizon==="T-6h");
  need(t6&&clock()>=timestamp(t6.originalLastPossibleCutoffUtc),"ORIGINAL_T6_PRE_WINDOW_STILL_OPEN");
  const t6Final=await call("PILOT_T6_AFTER_ORIGINAL_CUTOFFS","DB_AND_GH","scripts/v39_phase5b_prospective_source_pilot_owner.mjs",["READBACK",current,"T-6h",join(receiptDirectory,"source")]);
  need(t6Final?.status==="READONLY_ACTUAL_FIRST_WINDOW_EVIDENCE"&&t6Final.readback?.independentOwnerReadback===true,"ACTUAL_T6_FINAL_READBACK");
  await save("T6_FINAL_BEFORE_POST",t6Final.readback);
  const known=await postObservation("DAY5_CONDITIONAL_POST_PRIOR_READONLY","INSPECT_ORIGINAL_POSTS");
  verifyCompletionPostAccounting(known);
  // A publication pass does not carry completed execution evidence. Capture
  // the exact known settlement before that pass can consume W+120s custody;
  // already due paid admissions instead proceed directly to the loop below.
  if(!known.newDispatchesNeeded)await observePostSettlements(known);
  out.conditionalPost=known.allTerminal===true||known.newDispatchesNeeded?known:await call("DAY5_CONDITIONAL_POST_PUBLICATION","GH_ONLY","scripts/v39_phase5b_conditional_post_pilot_owner.mjs",["PUBLISH_ORIGINAL_T6_GROUPS",current,join(receiptDirectory,"source"),join(receiptDirectory,"conditional-post")]);
  verifyCompletionPostAccounting(out.conditionalPost);
  if(!out.conditionalPost.newDispatchesNeeded)await observePostSettlements(out.conditionalPost);
 }
 if(out.conditionalPost&&out.conditionalPost.allTerminal!==true){
  // Every due paid POST admission receives a new free-account/ledger audit.
  // Known publications and physical requests are never repeated.
  for(let polls=0;polls<1000;polls++){
   let status=await postObservation("DAY5_CONDITIONAL_POST_INSPECT","INSPECT_ORIGINAL_POSTS");
   verifyCompletionPostAccounting(status);
   if(status.newDispatchesNeeded){
    await audits("POST_PRE_DISPATCH_"+polls);
    status=await postObservation("DAY5_CONDITIONAL_POST_DISPATCH_"+polls,"DISPATCH_AND_OBSERVE_ORIGINAL_POSTS");
    verifyCompletionPostAccounting(status);
   }
   out.conditionalPost=status;
   // Private routing custody is only guaranteed through the individual W+2m.
   // After due admissions, capture new execution evidence before optional
   // publication/artifact inspection can consume that remaining lifetime.
   await observePostSettlements(status);
   if(verifyCompletionPostAccounting(status)<4){
    // A nonblocking pass can admit a never-attempted original publication or
    // inspect a known ACK. Due paid children above always take precedence;
    // never wait twelve minutes on publication while their window closes.
    const published=await call("DAY5_CONDITIONAL_POST_PUBLICATION_PROGRESS_"+polls,"GH_ONLY","scripts/v39_phase5b_conditional_post_pilot_owner.mjs",["PUBLISH_ORIGINAL_T6_GROUPS",current,join(receiptDirectory,"source"),join(receiptDirectory,"conditional-post")]);
    verifyCompletionPostAccounting(published);
   }
   await save("COMPLETION_PROGRESS",out);
   if(status.allTerminal===true)break;
   need(clock()<postDeadline,"POST_ORIGINAL_EXECUTION_STILL_UNCERTAIN_NO_REPLAY");
   const next=status.nextEligibleAtUtc===null?clock()+60000:timestamp(status.nextEligibleAtUtc);
   // Observe known ACKs at most once a minute. A new admission always goes
   // through INSPECT and a fresh audit in the next iteration.
   await waitUntil(Math.min(postDeadline,next>clock()?Math.min(clock()+60000,next):clock()+60000));
  }
  need(out.conditionalPost.allTerminal===true,"POST_OBSERVATION_LIMIT_NO_REPLAY");
 }
 if(fullDay5){
  const t90=out.sourceWindows.find(x=>x.horizon==="T-90m");
  await waitUntil(timestamp(t90.originalLastPossibleCutoffUtc)+5*60000);
  for(const horizon of horizons){
   const final=await call("PILOT_FINAL_READBACK_"+horizon.replace(/[^A-Za-z0-9]/g,""),"DB_AND_GH","scripts/v39_phase5b_prospective_source_pilot_owner.mjs",["READBACK",current,horizon,join(receiptDirectory,"source")]);
   need(final?.status==="READONLY_ACTUAL_FIRST_WINDOW_EVIDENCE"&&final.readback?.independentOwnerReadback===true,"ACTUAL_FINAL_READBACK");
   // These dated current readbacks do not replace the preserved earlier
   // observations when a raw link has since lawfully expired.
   out.finalSourceReadbacks.push({horizon,evidence:final.readback});
  }
 }
 if(deployedValidation){
  await observePostSettlements(out.conditionalPost,{final:true});
  // Keep broad admission paused after the bounded test. A Tuesday date or
  // positive conditional result never enables a parent or physical label.
  const paused=await call("TARGET_"+activeReleaseNumber+"_FINAL_PAUSE_READONLY","GH_ONLY","scripts/v39_phase5b_source_only_successor_owner.sh",
   successor?["VERIFY_PAUSED_DAY8_SUCCESSOR_BINDINGS_READONLY",current]:[pauseMode,releaseHead]);
  need(successor?completionSuccessorPauseReceiptOk(paused,current):paused?.status===pauseStatus&&paused.reviewedHeadSha===releaseHead&&
   paused.targetMainSha===current&&paused.relayMainSha===expectedCurrentRelay&&paused.phase6PaidGo===false,"FINAL_PAUSE_READBACK");
  out.finalPauseReadback=paused;
  out.boundedConditionalRecoveryDemonstrated=out.conditionalPostOwnerReadbacks.some(x=>x.readback.actualDurableConditionalEvidenceVerified===true)&&
   out.conditionalPost.actualDurableConditionalEvidenceVerified===true&&horizons.every(h=>
    [...out.sourceWindows,...out.finalSourceReadbacks].some(x=>x.horizon===h&&x.evidence?.status==="ACTUAL_CONDITIONAL_PRE_PACKET_B_OWNER_READBACK_CORROBORATED"));
  out.historicalReadbacksPreservedInAppendOnlyAuditHistory=true;
 }
 out.status=day8?"BOUNDED_ORIGINAL_DAY8_EXECUTION_AND_ACTUAL_READBACK_RECORDED_NO_FAMILY_CLOSURE":"BOUNDED_ORIGINAL_DAY5_EXECUTION_AND_ACTUAL_READBACK_RECORDED_NO_FAMILY_CLOSURE";
 await save("COMPLETION",out);return out;
}

function privateDirectory(path){mkdirSync(path,{recursive:true,mode:0o700});const s=lstatSync(path);need(s.isDirectory()&&!s.isSymbolicLink()&&(s.mode&0o077)===0&&s.uid===process.getuid(),"PRIVATE_RECEIPT_DIRECTORY");}
/** Fenced custody lives on the observed workspace mount, under the existing
 * ignored private tree. A different/aliased workspace is a HOLD before claim. */
export function completionFencedReceiptDirectory(work,head){
 need(SHA(head)&&typeof work==="string"&&resolve(work)===work&&realpathSync(work)===work,"FENCED_WORKSPACE_IDENTITY");
 return join(work,".private","phase5b-day8-fenced-production-evidence",head);
}
/** Reconcile known old local custody locations and exact owner-helper process
 * names before creating any successor receipt. This is read-only and ignores
 * only this process; an unreadable Linux process table is a HOLD. */
export function assertFencedDay8CustodyClear(work,head,{procRoot="/proc",uid=process.getuid(),pid=process.pid,home=homedir()}={}){
 need(SHA(head)&&typeof work==="string"&&resolve(work)===work,"SUCCESSOR_CUSTODY_SCOPE");
 const candidates=new Set();
 for(const base of new Set([home,process.env.HOME,work,"/home/runner","/home/runner/workspace"].filter(x=>typeof x==="string"&&x.startsWith("/")))){
  for(const sha of new Set([COMPLETION_DEPLOYED_MAIN,COMPLETION_FENCED_WORKER_MAIN,COMPLETION_FENCED_RELEASE_HEAD,head]))
   for(const name of [".phase5b-day8-fenced-production-evidence",".phase5b-day8-fenced-launches",".phase5b-day8-production-evidence"])
    candidates.add(join(base,name,sha));
 }
 candidates.add(join(work,".private","phase5b-day8-fenced-production-evidence"));
 candidates.add(join(work,".private","phase5b-day8-fenced-production-evidence",head));
 for(const path of candidates){try{lstatSync(path);need(false,"SUCCESSOR_PRIOR_CUSTODY_PRESENT_NO_REPLAY");}catch(error){if(error?.message?.startsWith("HOLD_P5B_COMPLETION_"))throw error;need(error?.code==="ENOENT","SUCCESSOR_CUSTODY_READ_FAILED");}}
 let ids;try{ids=readdirSync(procRoot);}catch{need(false,"SUCCESSOR_PROCESS_CENSUS_UNAVAILABLE");}
 need(Array.isArray(ids)&&ids.length<=10000,"SUCCESSOR_PROCESS_CENSUS_BOUND");
 for(const id of ids){if(!/^[1-9][0-9]*$/.test(id)||Number(id)===pid)continue;let raw;
  try{raw=readFileSync(join(procRoot,id,"cmdline"));}catch(error){if(["ENOENT","ESRCH"].includes(error?.code))continue;need(false,"SUCCESSOR_PROCESS_CENSUS_UNAVAILABLE");}
  const argv=raw.toString("utf8").split("\0").filter(Boolean);
  // The previous owner launcher downloads its reviewed helper as runner.mjs,
  // so matching only the source filename misses the exact predecessor. The
  // immutable old release SHA plus runner basename identifies that process
  // without treating an unrelated helper invocation as this predecessor.
  const predecessorArg=argv.includes(COMPLETION_FENCED_RELEASE_HEAD),downloadedRunner=argv.some(x=>/(?:^|\/)runner\.mjs$/.test(x));
  const namedOwner=argv.some(x=>x.includes("v39_phase5b_production_completion_986_owner.mjs")||x.includes("phase5b-day8-owner-adoption"));
  if(predecessorArg&&(downloadedRunner||namedOwner))need(false,"SUCCESSOR_PRIOR_PROCESS_PRESENT_NO_REPLAY");
 }
 return {readOnly:true,knownCustodyRootsAbsent:true,matchingProcesses:0,workflowDispatches:0,providerCalls:0,databaseWrites:0};
}
/** This preliminary read prevents a moved receipt root from making an old
 * one-use claim look like a fresh local attempt. Atomic create remains the
 * final exclusion check if another owner races this read. */
export function completionFencedClaimAbsent(snapshot){
 need(Number.isSafeInteger(snapshot?.total_count)&&snapshot.total_count>=0&&snapshot.total_count<=100&&
  Array.isArray(snapshot.variables)&&snapshot.variables.length===snapshot.total_count&&
  snapshot.variables.every(v=>typeof v?.name==="string"),"FENCED_CLAIM_LIST_INCOMPLETE");
 need(!snapshot.variables.some(v=>v.name===COMPLETION_FENCED_CLAIM),"FENCED_CLAIM_ALREADY_EXISTS_NO_REPLAY");
 return true;
}
/** A crashed owner retains this lock for explicit process-state reconciliation.
 * Never guess that an old lock or missing process makes dispatch replay safe. */
export function acquireCompletionDay8Lock(directory){
 privateDirectory(directory);const path=join(directory,"day8-validation.lock");let fd;
 try{fd=openSync(path,"wx",0o600);}catch{need(false,"DAY8_OWNER_LOCK_EXISTS_OR_UNAVAILABLE_NO_REPLAY");}
 const identity=lstatSync(path);
 try{writeFileSync(fd,JSON.stringify({schema:"v39.phase5b.day8-owner-lock.v1",pid:process.pid})+"\n");fsyncSync(fd);}
 catch{closeSync(fd);need(false,"DAY8_OWNER_LOCK_DURABILITY_HOLD");}
 let released=false;
 return ()=>{
  if(released)return;
  const current=lstatSync(path);need(current.ino===identity.ino&&current.dev===identity.dev&&!current.isSymbolicLink(),"DAY8_OWNER_LOCK_CHANGED");
  closeSync(fd);rmSync(path);released=true;
 };
}

async function cli(){
 const [head,mode,...extra]=process.argv.slice(2),fenced=mode===COMPLETION_FENCED_DAY8_MODE,successor=mode===COMPLETION_SUCCESSOR_DAY8_MODE,
  fencedDay8=fenced||successor,day8=fencedDay8||mode===COMPLETION_DAY8_MODE,deployedValidation=day8||mode===COMPLETION_VALIDATION_MODE;
 need(SHA(head)&&COMPLETION_MODES.includes(mode)&&extra.length===(deployedValidation&&!day8?1:0),"ARGUMENTS");
 const pausedAuditReceiptFile=deployedValidation&&!day8?extra[0]:undefined;
 if(deployedValidation&&!day8){
  need(typeof pausedAuditReceiptFile==="string"&&resolve(pausedAuditReceiptFile)===pausedAuditReceiptFile,"PAUSED_AUDIT_RECEIPT_REQUIRED");
  const s=lstatSync(pausedAuditReceiptFile);
  need(s.isFile()&&!s.isSymbolicLink()&&s.uid===process.getuid()&&(s.mode&0o077)===0&&s.size>0&&s.size<128*1024,"PRIVATE_PAUSED_AUDIT_RECEIPT");
 }
 need(process.env.GITHUB_ACTIONS!=="true"&&process.env.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&process.env.DATABASE_URL,"OWNER_REPLIT_DATABASE");
 need(!deployedValidation||typeof process.env.AERODATABOX_API_KEY==="string"&&process.env.AERODATABOX_API_KEY.trim().length>0,"EXISTING_FREE_ACCOUNT_CREDENTIAL_REQUIRED");
 const work=process.cwd();createRequire(resolve(work,"package.json"))("pg");
 need(existsSync(join(work,"node_modules"))&&existsSync(join(work,"package.json")),"EXISTING_PROJECT_DEPENDENCIES");
 const childEnv=completionChildEnvironment("GH_ONLY",process.env);
 const gh=path=>completionGithubRead(path,childEnv);
 const contents=(repo,ref,path)=>{
  const r=gh("repos/"+repo+"/contents/"+path+"?ref="+ref);
  need(r?.type==="file"&&r.encoding==="base64"&&r.path===path&&typeof r.content==="string"&&Number.isSafeInteger(r.size)&&r.size>0&&r.size<=1024*1024,"REVIEWED_FILE");
  const bytes=Buffer.from(r.content,"base64");need(bytes.length===r.size&&blob(bytes)===r.sha,"REVIEWED_FILE_DIGEST");return bytes;
 };
 need(blob(contents(COMPLETION_REPO,head,SELF))===blob(readFileSync(fileURLToPath(import.meta.url))),"BOOTSTRAP_SELF_BLOB");
 if(fenced)completionFencedClaimAbsent(gh(root+"/actions/variables?per_page=100"));
 if(successor)completionFencedSuccessorClaimState(gh(root+"/actions/variables?per_page=100"));
 // The reviewed helper commit is distinct from the original deployed release.
 // Reuse every existing per-operation intent instead of creating a new pilot.
 const receiptDirectory=fencedDay8?completionFencedReceiptDirectory(work,head):join(homedir(),day8?".phase5b-day8-production-evidence":".phase5b-production-evidence-986",deployedValidation?COMPLETION_DEPLOYED_HEAD:head);
 const reentryMain=fencedDay8?gh(root+"/git/ref/heads/main")?.object?.sha:COMPLETION_DEPLOYED_MAIN;
 if(successor){
  need(SHA(reentryMain)&&reentryMain===head&&completionPrewindowFenceTime(Date.now()),"SUCCESSOR_LOCAL_MAIN_OR_CLOCK");
  assertFencedDay8CustodyClear(work,head);
  need(!existsSync(receiptDirectory),"SUCCESSOR_RECEIPT_ALREADY_EXISTS_NO_REPLAY");
  privateDirectory(join(work,".private"));
 }else if(fenced){
  need(SHA(reentryMain)&&!existsSync(receiptDirectory)&&completionPrewindowFenceTime(Date.now()),"FENCED_LOCAL_ATTEMPT_OR_CLOCK_NO_REPLAY");
  privateDirectory(join(work,".private"));privateDirectory(join(work,".private","phase5b-day8-fenced-production-evidence"));
 }
 if(deployedValidation&&!day8)need(existsSync(join(receiptDirectory,"commission")),"ORIGINAL_COMMISSION_DIRECTORY_REQUIRED");
 privateDirectory(receiptDirectory);
 for(const dir of ["commission","actors",day8?"day8-prepare":"day5-prepare","source","conditional-post"])privateDirectory(join(receiptDirectory,dir));
 const releaseDay8Lock=day8?acquireCompletionDay8Lock(receiptDirectory):()=>{};
 const temp=mkdtempSync(join(tmpdir(),"p5b-production986-"));
 try{
  for(const path of [...COMPLETION_FILES,...(fencedDay8?["scripts/v39_phase5b_prewindow_fence_owner.mjs"]:[])]){const dest=join(temp,path);mkdirSync(dirname(dest),{recursive:true,mode:0o700});writeFileSync(dest,contents(COMPLETION_REPO,head,path),{mode:0o600,flag:"wx"});}
  if(!deployedValidation)writeFileSync(join(temp,"relay-owner.mjs"),contents("HKcode22/TravnrClockRelay",COMPLETION_RELAY_HEAD,"owner-retention-relay-cutover.mjs"),{mode:0o600,flag:"wx"});
  // Historical installers retain their original immutable pause contract.
  // Only this already-deployed continuation uses the reviewed parser repair.
  const selectedPauseBlob=deployedValidation?COMPLETION_VALIDATION_PAUSE_BLOB:PAUSE_BLOB;
  const pause=gh(root+"/git/blobs/"+selectedPauseBlob);need(pause.encoding==="base64","PAUSE_BLOB_ENCODING");
  const pauseBytes=Buffer.from(pause.content,"base64");need(blob(pauseBytes)===selectedPauseBlob,"PAUSE_BLOB");
  const pauseFile=join(temp,"pause.sh");writeFileSync(pauseFile,pauseBytes,{mode:0o600,flag:"wx"});
  symlinkSync(join(work,"node_modules"),join(temp,"node_modules"),"dir");symlinkSync(join(work,"package.json"),join(temp,"package.json"));
  const save=async(name,value)=>{
   const path=join(receiptDirectory,name+".json"),scratch=path+"."+randomBytes(8).toString("hex")+".tmp";
   const fd=openSync(scratch,"wx",0o600);try{writeFileSync(fd,JSON.stringify(value,null,2)+"\n");fsyncSync(fd);}finally{closeSync(fd);}
   // Append-only audit history preserves earlier positive readbacks when a
   // later lawful read correctly reports expired source custody.
   const history=join(receiptDirectory,"audit-history");privateDirectory(history);
   const archive=join(history,name+"-"+Date.now()+"-"+randomBytes(8).toString("hex")+".json"),a=openSync(archive,"wx",0o600);
   try{writeFileSync(a,JSON.stringify(value,null,2)+"\n");fsyncSync(a);}finally{closeSync(a);}
   const h=openSync(history,"r");try{fsyncSync(h);}finally{closeSync(h);}
   renameSync(scratch,path);const d=openSync(receiptDirectory,"r");try{fsyncSync(d);}finally{closeSync(d);}
  };
  const invoke=({name,scope,file,args,expectedKnownRunId})=>new Promise((fulfil,reject)=>{
   if(expectedKnownRunId!==undefined){
    need(deployedValidation&&scope==="GH_ONLY"&&((name==="CONDITIONAL_POST_FRESH_COMMISSION"&&file==="scripts/v39_phase5b_conditional_post_commission_owner.mjs"&&
     JSON.stringify(args)===JSON.stringify(["--fresh-after-paused-audit",COMPLETION_DEPLOYED_MAIN,join(receiptDirectory,"commission"),pausedAuditReceiptFile]))||
     (day8&&name==="DAY8_NONPAID_PREPARATION"&&file==="scripts/v39_phase5b_day8_nonpaid_prepare_owner.mjs"&&JSON.stringify(args)===JSON.stringify([reentryMain,join(receiptDirectory,"day8-prepare")]))||
     (name==="DAY5_NONPAID_PREPARATION"&&file==="scripts/v39_phase5b_day5_nonpaid_prepare_owner.mjs"&&JSON.stringify(args)===JSON.stringify([COMPLETION_DEPLOYED_MAIN,join(receiptDirectory,"day5-prepare")]))||
     (name==="PRE_ACTORS"&&file==="scripts/v39_phase5b_pre_actor_diagnostic_owner.mjs"&&JSON.stringify(args)===JSON.stringify([reentryMain,join(receiptDirectory,"actors")]))),"KNOWN_NONPAID_REENTRY_SCOPE");
    verifyCompletionKnownNonpaidJournal(name,receiptDirectory,reentryMain,expectedKnownRunId,day8?8:5);
   }
   const command=file.endsWith(".sh")?"bash":"node",output=join(receiptDirectory,name+".log");
   const fd=openSync(output,"a",0o600);let stdout="",stderr="",overflow=false;
   const p=spawn(command,[join(temp,file),...args],{cwd:temp,env:{...completionChildEnvironment(scope,process.env),...(day8&&["scripts/v39_phase5b_pre_actor_diagnostic_owner.mjs","scripts/v39_phase5b_prospective_source_pilot_owner.mjs","scripts/v39_phase5b_conditional_post_pilot_owner.mjs"].includes(file)?{P5B_PROSPECTIVE_PILOT_DAY:"8"}:{})},stdio:["ignore","pipe","pipe"]});
   const timer=setInterval(()=>console.log("PHASE5B_WAITING "+name+" (no automatic retry)"),30000);
   p.stdout.on("data",b=>{writeFileSync(fd,b);stdout+=b.toString();if(stdout.length>4*1024*1024){overflow=true;p.kill("SIGTERM");}});
   p.stderr.on("data",b=>{writeFileSync(fd,b);stderr+=b.toString();if(stderr.length>1024*1024){overflow=true;p.kill("SIGTERM");}});
   p.on("error",()=>{clearInterval(timer);closeSync(fd);reject(Error("HOLD_P5B_COMPLETION_CHILD_UNACKNOWLEDGED_NO_REPLAY"));});
   p.on("close",code=>{clearInterval(timer);try{fsyncSync(fd);closeSync(fd);}catch{}
    if(overflow)return reject(Error("HOLD_P5B_COMPLETION_CHILD_OUTPUT_BOUND_NO_REPLAY"));
    let json;try{json=JSON.parse(stdout.trim());}catch{}
    console.log("PHASE5B_STEP "+name+" "+(json?.status??("exit="+code)));
    if(code!==0&&stderr.trim())console.error(completionSafeChildDiagnostics(stderr));
    fulfil({code,json,terminalOriginalPostFailure:completionIsOriginalPostTerminalNonSuccess(file,args,code,stderr,json)});
   });
  });
  const claimFencedOwner=scope=>(successor?claimFencedDay8SuccessorOnce:claimFencedDay8Once)(scope,{get:async path=>gh(path),save,createVariable:async(name,value)=>{
   need(fencedDay8&&scope.head===head&&scope.current===reentryMain,"FENCED_CLAIM_CLI_SCOPE");
   const p=spawnSync("gh",["api","--method","POST",root+"/actions/variables","--input","-"],
    {env:childEnv,input:JSON.stringify({name,value}),encoding:"utf8",timeout:30000,stdio:["pipe","ignore","ignore"]});
   return p.status===0;
  }});
  const result=await runProductionCompletion({head,mode,receiptDirectory,pauseFile,pausedAuditReceiptFile},{api:async path=>gh(path),invoke,save,...(fencedDay8?{claimFencedOwner}:{}),progress:message=>console.log("PHASE5B_"+message)});
  console.log(JSON.stringify(result,null,2));console.log("PRIVATE_AUDIT_RECEIPTS="+receiptDirectory);
 }finally{rmSync(temp,{recursive:true,force:true});releaseDay8Lock();}
}
if(process.argv[1]&&realpathSync(resolve(process.argv[1]))===realpathSync(fileURLToPath(import.meta.url)))cli().catch(error=>{
 console.error(/^HOLD_P5B_COMPLETION_[A-Z0-9_]+$/.test(error?.message??"")?error.message:"HOLD_P5B_COMPLETION_REDACTED_NO_REPLAY");
 console.error("Keep the private receipt directory. Restart performs exact recovery or read-only reconciliation; never delete dispatch intent to retry.");process.exitCode=2;
});
