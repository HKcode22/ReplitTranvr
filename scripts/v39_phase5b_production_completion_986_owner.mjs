#!/usr/bin/env node
/** One owner-operated release, audit and bounded original Day5 pilot.
 * Downloads exact reviewed bytes into private scratch, preserves the Replit
 * checkout, and delegates every mutation to its independently guarded helper.
 * It never treats a workflow ACK or a green engineering test as study data.
 */
import {createHash,randomBytes} from "node:crypto";
import {spawn,spawnSync} from "node:child_process";
import {createRequire} from "node:module";
import {existsSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,openSync,closeSync,fsyncSync,renameSync,rmSync,symlinkSync} from "node:fs";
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
export const COMPLETION_DEPLOYED_RELAY="4a061e1521c786d579dec1ccfa32ed0adec83a34";
export const COMPLETION_VALIDATION_MODE="VALIDATE_DEPLOYED_DAY5_WHILE_PHASE6_PAUSED";
export const COMPLETION_MODES=["REPAIR_AUDIT","REPAIR_AUDIT_WAIT_FIRST_T24","REPAIR_AUDIT_AND_DAY5_FIRST_WINDOWS",COMPLETION_VALIDATION_MODE];
const SELF="scripts/v39_phase5b_production_completion_986_owner.mjs";
const PAUSE_BLOB="c47c4d688d746f3e7c8f3119d3eb9068c3840c30";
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
export function verifyCompletionPostAccounting(value){
 const counts=[value?.publicationCount,value?.noEligibleGroupCount,value?.sourceSkippedCount];
 need(value?.schema==="v39.phase5b.conditional-post-pilot-owner.v1"&&counts.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=4),"POST_ORIGINAL_SCOPE_ACCOUNTING");
 const accounted=counts.reduce((a,b)=>a+b,0);
 need(accounted<=4&&Number.isSafeInteger(value.pendingPublicationCount)&&value.pendingPublicationCount>=0&&value.pendingPublicationCount<=4-accounted&&
  Number.isSafeInteger(value.dueUnsubmittedCount)&&value.dueUnsubmittedCount>=0&&value.dueUnsubmittedCount<=value.publicationCount&&
  value.newDispatchesNeeded===(value.dueUnsubmittedCount>0)&&typeof value.allTerminal==="boolean"&&
  (!value.allTerminal||accounted===4&&value.dueUnsubmittedCount===0&&value.pendingPublicationCount===0),"POST_ORIGINAL_SCOPE_ACCOUNTING");
 return accounted;
}

/** Ports allow tests to exercise ordering, failure and restart behavior without
 * a production token, owner database, workflow or provider call. */
export async function runProductionCompletion({head,mode,receiptDirectory,pauseFile,pausedAuditReceiptFile},{api,invoke,save,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms)),progress=()=>{}}){
 need(SHA(head)&&COMPLETION_MODES.includes(mode)&&resolve(receiptDirectory)===receiptDirectory,"ARGUMENTS");
 const deployedValidation=mode===COMPLETION_VALIDATION_MODE;
 const releaseHead=deployedValidation?COMPLETION_DEPLOYED_HEAD:head;
 const fullDay5=deployedValidation||mode==="REPAIR_AUDIT_AND_DAY5_FIRST_WINDOWS";
 need(!deployedValidation||typeof pausedAuditReceiptFile==="string"&&resolve(pausedAuditReceiptFile)===pausedAuditReceiptFile,"PAUSED_AUDIT_RECEIPT_REQUIRED");
 let last=-Infinity;
 const clock=()=>{const at=now();need(Number.isSafeInteger(at)&&at>=last,"NONMONOTONIC_CLOCK");last=at;return at;};
 const began=clock(),postDeadline=Date.parse("2026-11-30T22:20:00.000Z");
 const waitUntil=async until=>{
  need(Number.isSafeInteger(until)&&until-began<=54*3600000,"WAIT_BOUND");
  while(clock()<until){progress("WAIT_ORIGINAL_SIGNED_WINDOW "+new Date(until).toISOString());await sleep(Math.min(60000,until-clock()));}
 };
 const call=async(name,scope,file,args=[],accept=[])=>{
  progress("BEGIN "+name);
  const result=await invoke({name,scope,file,args});
  if(result.json)await save(name,result.json);
  need(result.code===0||accept.includes(result.json?.status),"STEP_"+name+"_FAILED_NO_AUTOMATIC_RETRY");
  return result.json;
 };
 need((await api("user"))?.login==="HKcode22","OWNER_LOGIN");
 const initialMain=(await api(root+"/git/ref/heads/main"))?.object?.sha;
 const targetPr=await api(root+"/pulls/986"),relayPr=await api("repos/HKcode22/TravnrClockRelay/pulls/32");
 need(!deployedValidation||initialMain===COMPLETION_DEPLOYED_MAIN&&targetPr?.merged===true&&relayPr?.merged===true&&relayPr.merge_commit_sha===COMPLETION_DEPLOYED_RELAY,"DEPLOYED_RELEASE_DRIFT");
 const order=selectCompletionCutover(releaseHead,initialMain,targetPr,relayPr);
 if(order.relayMode){
  const r=await call("RELAY_32","GH_ONLY","relay-owner.mjs",[order.relayMode,COMPLETION_BASE,COMPLETION_RELAY_HEAD,"32","46187894878"]);
  need(r?.status==="EXACT_RELAY_RETENTION_RECOVERY_DEPLOYED_WITH_PAID_ROUTES_PAUSED"&&r.targetMainSha===COMPLETION_BASE,"RELAY_READBACK");
 }
 let exactReleaseAlreadyVerified=false;
 if(order.targetMode==="RECOVER_EXACT_MERGED_PAUSED_TARGET_986"){
  // Current exact pins can be inspected while our own already-admitted
  // children run. A full pin recovery retains every original quiet gate.
  const probe=await invoke({name:"TARGET_986_READONLY",scope:"GH_ONLY",file:"scripts/v39_phase5b_source_only_successor_owner.sh",args:["VERIFY_EXACT_MERGED_PAUSED_TARGET_986_READONLY",releaseHead]});
  if(probe.json)await save("TARGET_986_READONLY",probe.json);
  if(probe.code===0){need(probe.json?.status==="EXACT_MERGED_TARGET_986_PAUSED_PINS_VERIFIED_READONLY","READONLY_RELEASE_PROOF");
   need(!deployedValidation||probe.json.reviewedHeadSha===releaseHead&&probe.json.targetMainSha===COMPLETION_DEPLOYED_MAIN&&probe.json.relayMainSha===COMPLETION_DEPLOYED_RELAY&&probe.json.phase6PaidGo===false,"DEPLOYED_PAUSE_READBACK");
   exactReleaseAlreadyVerified=true;}
  else need(probe.code===2,"READONLY_RELEASE_INTERRUPTED_NO_REPLAY");
 }
 // This continuation has no cutover, migration or pin-convergence fallback.
 // Its completed release and existing pause must already verify read-only.
 need(!deployedValidation||exactReleaseAlreadyVerified,"DEPLOYED_READONLY_REQUIRED_NO_RELEASE_REPLAY");
 if(!exactReleaseAlreadyVerified)await call("TARGET_986","DB_AND_GH","scripts/v39_phase5b_source_only_successor_owner.sh",[order.targetMode,releaseHead]);
 const current=(await api(root+"/git/ref/heads/main"))?.object?.sha,pr=await api(root+"/pulls/986");
 need(SHA(current)&&pr.merged===true&&pr.state==="closed"&&pr.head?.sha===releaseHead&&pr.merge_commit_sha===current&&(!deployedValidation||current===COMPLETION_DEPLOYED_MAIN),"ACTUAL_MERGED_986");
 if(!deployedValidation){
  const sql=await call("V0116","DB_AND_GH","scripts/v39_phase5b_v0116_owner_once_v39.mjs",["INSTALL_V0116_ONCE",current,releaseHead,pauseFile,receiptDirectory]);
  need(sql?.status==="V0116_INSTALLED_EXACT_NO_GO"&&sql.schemaInstalled===true&&sql.providerCalls===0&&sql.studyDataWrites===0,"V0116_READBACK");
 }
 const commission=await call(deployedValidation?"CONDITIONAL_POST_FRESH_COMMISSION":"CONDITIONAL_POST_COMMISSION","GH_ONLY","scripts/v39_phase5b_conditional_post_commission_owner.mjs",
  deployedValidation?["--fresh-after-paused-audit",current,join(receiptDirectory,"commission"),pausedAuditReceiptFile]:[current,join(receiptDirectory,"commission")]);
 need(commission?.status==="CONDITIONAL_POST_COMMISSIONED_PUBLIC_PINS_VERIFIED_NO_PAID_GO","CONDITIONAL_COMMISSION_READBACK");
 const actor=await call("PRE_ACTORS","GH_ONLY","scripts/v39_phase5b_pre_actor_diagnostic_owner.mjs",[current,join(receiptDirectory,"actors")],["PRE_ACTOR_DIAGNOSTIC_STALE_EXISTING_SUCCESS_NO_REPLAY"]);
 need(["PRE_ACTOR_DIAGNOSTIC_VERIFIED_NO_PROVIDER_NO_WRITES","PRE_ACTOR_DIAGNOSTIC_STALE_EXISTING_SUCCESS_NO_REPLAY"].includes(actor?.status),"ACTOR_READBACK");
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
  reviewedHeadSha:head,reviewedReleaseHeadSha:releaseHead,actualMainSha:current,relayRelease:32,targetRelease:986,mode,actorReadbackStatus:actor.status,
  alreadyDeployedValidation:deployedValidation,migrationInstallationInvoked:!deployedValidation,phase6PaidGo:false,automaticResume:false,
  maximumPaidSourceGets:12,maximumPaidPostGets:4,maximumPilotApiUnits:32,
  sourceWindows:[],finalSourceReadbacks:[],conditionalPost:null,conditionalPostOwnerReadbacks:[],conditionalPostOwnerReadback:null,scientificFamiliesClosed:[],physicalGateOutCertified:false,automaticReplay:false};
 let postOwnerObservedGroups=0;
 const observePostSettlements=async(status,{final=false}={})=>{
  if(!deployedValidation)return;
  const n=status?.verifiedConditionalGroups;
  need(Number.isSafeInteger(n)&&n>=0&&n<=status.publicationCount,"POST_VERIFIED_GROUP_COUNT");
  if(!final&&n<=postOwnerObservedGroups)return;
  const name=final?"DAY5_CONDITIONAL_POST_OWNER_READBACK":"DAY5_CONDITIONAL_POST_OWNER_PROGRESS_"+n;
  const readback=await call(name,"DB_AND_GH","scripts/v39_phase5b_conditional_post_pilot_owner.mjs",
   ["READBACK_ORIGINAL_SETTLEMENTS",current,join(receiptDirectory,"source"),join(receiptDirectory,"conditional-post")]);
  need(readback?.status==="READONLY_ACTUAL_ORIGINAL_POST_SETTLEMENTS"&&readback.independentOwnerReadback===true,"ACTUAL_POST_OWNER_READBACK");
  out.conditionalPostOwnerReadbacks.push({reason:final?"FINAL_CURRENT_OBSERVATION":"PROMPT_NEW_VERIFIED_EXECUTION_READBACK",readback});
  postOwnerObservedGroups=Math.max(postOwnerObservedGroups,n);
  if(final)out.conditionalPostOwnerReadback=readback;
 };
 if(mode==="REPAIR_AUDIT"){await save("COMPLETION",out);return out;}
 const selected=mode==="REPAIR_AUDIT_WAIT_FIRST_T24"?[horizons[0]]:horizons;
 for(const horizon of selected){
  const key=horizon.replace(/[^A-Za-z0-9]/g,"");let inspected;
  for(let polls=0;polls<3000;polls++){
   inspected=await call("PILOT_INSPECT_"+key,"DB_AND_GH","scripts/v39_phase5b_prospective_source_pilot_owner.mjs",["INSPECT",current,horizon,join(receiptDirectory,"source")]);
   need(inspected?.status==="READONLY_ORIGINAL_PROSPECTIVE_WINDOW"&&inspected.scope?.runDayIndex===5&&inspected.scope?.horizon===horizon,"PILOT_INSPECTION");
   const ready=inspected.readiness,status=ready?.status;
   if(status==="READY_FIRST_WINDOW_CHILD_ADMISSION_REQUIRED"||status==="PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY")break;
   need(clock()<=timestamp(inspected.scope.prearmClosesUtc),"ORIGINAL_PREARM_MISSED_NO_REPLAY");
   if(status==="WAIT_ORIGINAL_DAY_PREPARATION"&&clock()>=timestamp(inspected.scope.preparationOpensUtc)){
    need(ready.drawCount===4&&ready.preparedCount===0,"DAY5_PREPARATION_DENOMINATOR");
    const p=await call("DAY5_NONPAID_PREPARATION","GH_ONLY","scripts/v39_phase5b_day5_nonpaid_prepare_owner.mjs",[current,join(receiptDirectory,"day5-prepare")]);
    need(p?.status==="DAY5_NONPAID_PREPARATION_EXECUTION_VERIFIED_DB_READBACK_REQUIRED","DAY5_PREPARATION_EXECUTION");
    // The next actual DB inspection must prove all 288 rows. A green
    // nonpaid workflow alone never authorizes a paid child.
    const db=await call("DAY5_PREPARATION_DB_READBACK","DB_AND_GH","scripts/v39_phase5b_prospective_source_pilot_owner.mjs",["INSPECT",current,horizon,join(receiptDirectory,"source")]);
    need(db?.readiness?.preparedCount===288&&db.readiness.drawCount===4,"DAY5_PREPARATION_DB_NOT_PROVEN");
    continue;
   }
   need(["WAIT_ORIGINAL_EARLY_DRAW","WAIT_ORIGINAL_DAY_PREPARATION","WAIT_ORIGINAL_PREARM_WINDOW"].includes(status),"PILOT_READINESS_"+(status??"UNKNOWN"));
   if(status==="WAIT_ORIGINAL_EARLY_DRAW")await waitUntil(Math.max(clock()+60000,timestamp(inspected.scope.preparationOpensUtc)));
   else await waitUntil(timestamp(ready.nextEligibleAtUtc));
  }
  need(inspected&&["READY_FIRST_WINDOW_CHILD_ADMISSION_REQUIRED","PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY"].includes(inspected.readiness?.status),"PILOT_WAIT_LIMIT");
  const prior=inspected.readiness.status==="PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY";
  if(!prior)await audits(key+"_PRE_DISPATCH");
  const dispatch=await call("PILOT_SUBMISSION_"+key,"DB_AND_GH","scripts/v39_phase5b_prospective_source_pilot_owner.mjs",["DISPATCH_FIRST_WINDOW_ONCE",current,horizon,join(receiptDirectory,"source")]);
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
  await save("COMPLETION_PROGRESS",out);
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
  const known=await call("DAY5_CONDITIONAL_POST_PRIOR_READONLY","GH_ONLY","scripts/v39_phase5b_conditional_post_pilot_owner.mjs",["INSPECT_ORIGINAL_POSTS",current,join(receiptDirectory,"source"),join(receiptDirectory,"conditional-post")]);
  verifyCompletionPostAccounting(known);
  out.conditionalPost=known.allTerminal===true?known:await call("DAY5_CONDITIONAL_POST_PUBLICATION","GH_ONLY","scripts/v39_phase5b_conditional_post_pilot_owner.mjs",["PUBLISH_ORIGINAL_T6_GROUPS",current,join(receiptDirectory,"source"),join(receiptDirectory,"conditional-post")]);
  verifyCompletionPostAccounting(out.conditionalPost);
  if(!out.conditionalPost.newDispatchesNeeded)await observePostSettlements(out.conditionalPost);
 }
 if(out.conditionalPost&&out.conditionalPost.allTerminal!==true){
  // Every due paid POST admission receives a new free-account/ledger audit.
  // Known publications and physical requests are never repeated.
  for(let polls=0;polls<1000;polls++){
   let status=await call("DAY5_CONDITIONAL_POST_INSPECT","GH_ONLY","scripts/v39_phase5b_conditional_post_pilot_owner.mjs",["INSPECT_ORIGINAL_POSTS",current,join(receiptDirectory,"source"),join(receiptDirectory,"conditional-post")]);
   verifyCompletionPostAccounting(status);
   if(status.newDispatchesNeeded){
    await audits("POST_PRE_DISPATCH_"+polls);
    status=await call("DAY5_CONDITIONAL_POST_DISPATCH_"+polls,"GH_ONLY","scripts/v39_phase5b_conditional_post_pilot_owner.mjs",["DISPATCH_AND_OBSERVE_ORIGINAL_POSTS",current,join(receiptDirectory,"source"),join(receiptDirectory,"conditional-post")]);
    verifyCompletionPostAccounting(status);
   }
   if(verifyCompletionPostAccounting(status)<4){
    // A nonblocking pass can admit a never-attempted original publication or
    // inspect a known ACK. Due paid children above always take precedence;
    // never wait twelve minutes on publication while their window closes.
    const published=await call("DAY5_CONDITIONAL_POST_PUBLICATION_PROGRESS_"+polls,"GH_ONLY","scripts/v39_phase5b_conditional_post_pilot_owner.mjs",["PUBLISH_ORIGINAL_T6_GROUPS",current,join(receiptDirectory,"source"),join(receiptDirectory,"conditional-post")]);
    verifyCompletionPostAccounting(published);
   }
   out.conditionalPost=status;
   // Private routing custody is only guaranteed past the individual W+2m.
   // Capture exact settlement while it is still lawful, after due admissions
   // have taken priority, instead of waiting until every group has finished.
   await observePostSettlements(status);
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
  const paused=await call("TARGET_986_FINAL_PAUSE_READONLY","GH_ONLY","scripts/v39_phase5b_source_only_successor_owner.sh",
   ["VERIFY_EXACT_MERGED_PAUSED_TARGET_986_READONLY",releaseHead]);
  need(paused?.status==="EXACT_MERGED_TARGET_986_PAUSED_PINS_VERIFIED_READONLY"&&paused.reviewedHeadSha===releaseHead&&
   paused.targetMainSha===current&&paused.relayMainSha===COMPLETION_DEPLOYED_RELAY&&paused.phase6PaidGo===false,"FINAL_PAUSE_READBACK");
  out.finalPauseReadback=paused;
  out.boundedConditionalRecoveryDemonstrated=out.conditionalPostOwnerReadbacks.some(x=>x.readback.actualDurableConditionalEvidenceVerified===true)&&
   out.conditionalPost.actualDurableConditionalEvidenceVerified===true&&horizons.every(h=>
    [...out.sourceWindows,...out.finalSourceReadbacks].some(x=>x.horizon===h&&x.evidence?.status==="ACTUAL_CONDITIONAL_PRE_PACKET_B_OWNER_READBACK_CORROBORATED"));
  out.historicalReadbacksPreservedInAppendOnlyAuditHistory=true;
 }
 out.status="BOUNDED_ORIGINAL_DAY5_EXECUTION_AND_ACTUAL_READBACK_RECORDED_NO_FAMILY_CLOSURE";
 await save("COMPLETION",out);return out;
}

function privateDirectory(path){mkdirSync(path,{recursive:true,mode:0o700});const s=lstatSync(path);need(s.isDirectory()&&!s.isSymbolicLink()&&(s.mode&0o077)===0&&s.uid===process.getuid(),"PRIVATE_RECEIPT_DIRECTORY");}
async function cli(){
 const [head,mode,...extra]=process.argv.slice(2),deployedValidation=mode===COMPLETION_VALIDATION_MODE;
 need(SHA(head)&&COMPLETION_MODES.includes(mode)&&extra.length===(deployedValidation?1:0),"ARGUMENTS");
 const pausedAuditReceiptFile=deployedValidation?extra[0]:undefined;
 if(deployedValidation){
  need(typeof pausedAuditReceiptFile==="string"&&resolve(pausedAuditReceiptFile)===pausedAuditReceiptFile,"PAUSED_AUDIT_RECEIPT_REQUIRED");
  const s=lstatSync(pausedAuditReceiptFile);
  need(s.isFile()&&!s.isSymbolicLink()&&s.uid===process.getuid()&&(s.mode&0o077)===0&&s.size>0&&s.size<128*1024,"PRIVATE_PAUSED_AUDIT_RECEIPT");
 }
 need(process.env.GITHUB_ACTIONS!=="true"&&process.env.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&process.env.DATABASE_URL,"OWNER_REPLIT_DATABASE");
 need(!deployedValidation||typeof process.env.AERODATABOX_API_KEY==="string"&&process.env.AERODATABOX_API_KEY.trim().length>0,"EXISTING_FREE_ACCOUNT_CREDENTIAL_REQUIRED");
 const work=process.cwd();createRequire(resolve(work,"package.json"))("pg");
 need(existsSync(join(work,"node_modules"))&&existsSync(join(work,"package.json")),"EXISTING_PROJECT_DEPENDENCIES");
 const childEnv=completionChildEnvironment("GH_ONLY",process.env);
 const gh=path=>{
  const r=spawnSync("gh",["api","--method","GET",path,"--hostname","github.com","-H","Accept: application/vnd.github+json","-H","X-GitHub-Api-Version: 2022-11-28"],
   {env:childEnv,encoding:"utf8",timeout:30000,maxBuffer:4*1024*1024,stdio:["ignore","pipe","pipe"]});
  need(r.status===0,"GITHUB_READ_FAILED");try{return JSON.parse(r.stdout);}catch{need(false,"GITHUB_JSON");}
 };
 const contents=(repo,ref,path)=>{
  const r=gh("repos/"+repo+"/contents/"+path+"?ref="+ref);
  need(r?.type==="file"&&r.encoding==="base64"&&r.path===path&&typeof r.content==="string"&&Number.isSafeInteger(r.size)&&r.size>0&&r.size<=1024*1024,"REVIEWED_FILE");
  const bytes=Buffer.from(r.content,"base64");need(bytes.length===r.size&&blob(bytes)===r.sha,"REVIEWED_FILE_DIGEST");return bytes;
 };
 need(blob(contents(COMPLETION_REPO,head,SELF))===blob(readFileSync(fileURLToPath(import.meta.url))),"BOOTSTRAP_SELF_BLOB");
 // The reviewed helper commit is distinct from the original deployed release.
 // Reuse every existing per-operation intent instead of creating a new pilot.
 const receiptDirectory=join(homedir(),".phase5b-production-evidence-986",deployedValidation?COMPLETION_DEPLOYED_HEAD:head);
 if(deployedValidation)need(existsSync(join(receiptDirectory,"commission")),"ORIGINAL_COMMISSION_DIRECTORY_REQUIRED");
 privateDirectory(receiptDirectory);
 for(const dir of ["commission","actors","day5-prepare","source","conditional-post"])privateDirectory(join(receiptDirectory,dir));
 const temp=mkdtempSync(join(tmpdir(),"p5b-production986-"));
 try{
  for(const path of COMPLETION_FILES){const dest=join(temp,path);mkdirSync(dirname(dest),{recursive:true,mode:0o700});writeFileSync(dest,contents(COMPLETION_REPO,head,path),{mode:0o600,flag:"wx"});}
  if(!deployedValidation)writeFileSync(join(temp,"relay-owner.mjs"),contents("HKcode22/TravnrClockRelay",COMPLETION_RELAY_HEAD,"owner-retention-relay-cutover.mjs"),{mode:0o600,flag:"wx"});
  const pause=gh(root+"/git/blobs/"+PAUSE_BLOB);need(pause.encoding==="base64","PAUSE_BLOB_ENCODING");
  const pauseBytes=Buffer.from(pause.content,"base64");need(blob(pauseBytes)===PAUSE_BLOB,"PAUSE_BLOB");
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
  const invoke=({name,scope,file,args})=>new Promise((fulfil,reject)=>{
   const command=file.endsWith(".sh")?"bash":"node",output=join(receiptDirectory,name+".log");
   const fd=openSync(output,"a",0o600);let stdout="",stderr="",overflow=false;
   const p=spawn(command,[join(temp,file),...args],{cwd:temp,env:completionChildEnvironment(scope,process.env),stdio:["ignore","pipe","pipe"]});
   const timer=setInterval(()=>console.log("PHASE5B_WAITING "+name+" (no automatic retry)"),30000);
   p.stdout.on("data",b=>{writeFileSync(fd,b);stdout+=b.toString();if(stdout.length>4*1024*1024){overflow=true;p.kill("SIGTERM");}});
   p.stderr.on("data",b=>{writeFileSync(fd,b);stderr+=b.toString();if(stderr.length>1024*1024){overflow=true;p.kill("SIGTERM");}});
   p.on("error",()=>{clearInterval(timer);closeSync(fd);reject(Error("HOLD_P5B_COMPLETION_CHILD_UNACKNOWLEDGED_NO_REPLAY"));});
   p.on("close",code=>{clearInterval(timer);try{fsyncSync(fd);closeSync(fd);}catch{}
    if(overflow)return reject(Error("HOLD_P5B_COMPLETION_CHILD_OUTPUT_BOUND_NO_REPLAY"));
    let json;try{json=JSON.parse(stdout.trim());}catch{}
    console.log("PHASE5B_STEP "+name+" "+(json?.status??("exit="+code)));
    if(code!==0&&stderr.trim())console.error(stderr.trim().split("\n").filter(x=>/^(?:HOLD_|SOURCE_ONLY_|PHASE5B_|P5B_)/.test(x)).slice(-3).join("\n"));
    fulfil({code,json});
   });
  });
  const result=await runProductionCompletion({head,mode,receiptDirectory,pauseFile,pausedAuditReceiptFile},{api:async path=>gh(path),invoke,save,progress:message=>console.log("PHASE5B_"+message)});
  console.log(JSON.stringify(result,null,2));console.log("PRIVATE_AUDIT_RECEIPTS="+receiptDirectory);
 }finally{rmSync(temp,{recursive:true,force:true});}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))cli().catch(error=>{
 console.error(/^HOLD_P5B_COMPLETION_[A-Z0-9_]+$/.test(error?.message??"")?error.message:"HOLD_P5B_COMPLETION_REDACTED_NO_REPLAY");
 console.error("Keep the private receipt directory. Restart performs exact recovery or read-only reconciliation; never delete dispatch intent to retry.");process.exitCode=2;
});
