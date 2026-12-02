#!/usr/bin/env node
/** Read-only integrity check for the reviewed Day8 schedule.
 * This validates only frozen planning bytes. It is not a signed draw, a
 * commissioned identity check, SOURCE admission, PRE/Packet B proof, or paid GO.
 */
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";

export const DAY8_PLAN_PATH="data-collection/phase5/planning/phase6-source-day-08.json";
export const DAY8_PLAN_SHA256="5827f74d34db031728ad29b2ea1a98dd548affc82aeb234a4b2993ace5a16dfb";
const HORIZONS=Object.freeze(["T-24h","T-6h","T-90m"]);
const SLOTS=Object.freeze(["HUB","MID_A","MID_B","REGIONAL"]);
const OFFSETS_MS=Object.freeze({"T-24h":24*60*60_000,"T-6h":6*60*60_000,"T-90m":90*60_000});
const hold=reason=>{throw Error("HOLD_DAY8_PREFLIGHT_"+reason);};
const sha256=bytes=>createHash("sha256").update(bytes).digest("hex");
function utc(value){
 const n=Date.parse(value);
 if(typeof value!=="string"||!Number.isFinite(n)||new Date(n).toISOString()!==value)hold("UTC_TIMESTAMP");
 return n;
}

/** Validate byte identity, scope, every 15-minute cutoff, and the bounded
 * original first window. The result deliberately grants no runtime authority.
 */
export function inspectDay8Plan(bytes=readFileSync(DAY8_PLAN_PATH)){
 if(!Buffer.isBuffer(bytes)||bytes.length<100||bytes.length>500_000||sha256(bytes)!==DAY8_PLAN_SHA256)hold("EXACT_REVIEWED_PLAN_BYTES");
 let plan;try{plan=JSON.parse(bytes.toString("utf8"));}catch{hold("PLAN_JSON");}
 const start="2026-12-03T04:00:00.000Z",startMs=utc(start);
 if(plan?.schema!=="v39.phase6.reviewed-future-day-source-plan.v1"||plan.runDayIndex!==8||
    plan.expectedServiceStartUtc!==start||plan.expectedDrawType!=="PAIR_REPLAY"||
    !Array.isArray(plan.templates)||plan.templates.length!==192)hold("DAY8_SCOPE");

 const schedule=[],windowStarts=[startMs,startMs+3*60*60_000];
 for(const horizon of HORIZONS){
  const rows=plan.templates.filter(row=>row.horizon===horizon);
  if(rows.length!==64)hold("HORIZON_DENOMINATOR_"+horizon);
  const byWindow=new Map();
  for(const row of rows){
   if(row.runDayIndex!==8||!SLOTS.includes(row.slot)||row.providerQueryDirection!=="Departure"||
      !windowStarts.includes(utc(row.serviceWindowStartUtc))||utc(row.serviceWindowEndUtc)!==utc(row.serviceWindowStartUtc)+2*60*60_000||
      row.maxAttempts!==1||row.apiUnitsPerAttempt!==2||row.maxResponseAndPersistSeconds!==180||
      row.physicalChargeDayUtc!==row.scheduledRequestUtc.slice(0,10)||
      row.budgetDayUtc!==row.serviceWindowStartUtc.slice(0,10))hold("QUERY_SCOPE_"+horizon);
   const windowStart=utc(row.serviceWindowStartUtc),dispatch=utc(row.scheduledRequestUtc),cutoff=utc(row.earliestPlannedCutoffUtc);
   const byDispatch=byWindow.get(windowStart)??new Map();
   const slots=byDispatch.get(dispatch)??[];slots.push(row);byDispatch.set(dispatch,slots);byWindow.set(windowStart,byDispatch);
  }
  if(byWindow.size!==2||windowStarts.some(value=>!byWindow.has(value)))hold("PAIRED_SERVICE_WINDOWS_"+horizon);
  for(const [windowIndex,windowStart] of windowStarts.entries()){
   const dispatches=byWindow.get(windowStart);
   if(dispatches.size!==8)hold("SCHEDULE_GRID_"+horizon);
   for(let sequence=0;sequence<8;sequence++){
    const cutoff=windowStart-OFFSETS_MS[horizon]+sequence*15*60_000,dispatch=cutoff-15*60_000;
    const scheduled=dispatches.get(dispatch);
    if(!scheduled||scheduled.length!==4)hold("SCHEDULE_GRID_"+horizon);
    const ordered=scheduled.slice().sort((a,b)=>SLOTS.indexOf(a.slot)-SLOTS.indexOf(b.slot));
    if(ordered.some((row,index)=>row.slot!==SLOTS[index]||row.scheduledRequestUtc!==new Date(dispatch).toISOString()||
      row.earliestPlannedCutoffUtc!==new Date(cutoff).toISOString()||
      row.queryKey!==`p6.d8.${row.slot}.${horizon}.s${windowIndex+1}.p1.r${sequence+1}`))hold("SCHEDULE_GRID_"+horizon);
   }
  }
  const first=(startMs-OFFSETS_MS[horizon])-15*60_000;
  const firstRows=byWindow.get(startMs).get(first).slice().sort((a,b)=>SLOTS.indexOf(a.slot)-SLOTS.indexOf(b.slot));
  const firstCutoff=new Date(startMs-OFFSETS_MS[horizon]).toISOString();
  schedule.push({horizon,templateCount:rows.length,firstDispatchUtc:new Date(first).toISOString(),firstCutoffUtc:firstCutoff,
   firstPhysicalChargeDayUtc:new Date(first).toISOString().slice(0,10),firstWindowRestCategory:"FIDS_BASE_UNITS",
   originalFirstPartitionLastPossibleCutoffUtc:new Date(startMs+2*60*60_000-OFFSETS_MS[horizon]).toISOString(),
   firstQueryKeys:firstRows.map(row=>row.queryKey),serviceWindows:windowStarts.map(value=>new Date(value).toISOString()),
   prearmOpensUtc:new Date(first-90*60_000).toISOString(),prearmClosesUtc:new Date(first-15*60_000).toISOString(),
   maximumFirstWindowChildDispatches:4,maximumFirstWindowApiUnits:8});
 }
 return Object.freeze({schema:"v39.phase6.day08-plan-preflight.v1",status:"EXACT_DAY8_SCHEDULE_PREFLIGHT_ONLY_NO_SOURCE_NO_PAID_GO",
  planSha256:DAY8_PLAN_SHA256,runDayIndex:8,expectedServiceStartUtc:start,expectedDrawType:plan.expectedDrawType,
  templateCount:plan.templates.length,horizons:schedule,maximumFirstWindowSourceQueries:12,maximumFirstWindowSourceApiUnits:24,
  boundedPostApiUnits:8,maximumCombinedApiUnits:32,signedDrawVerified:false,identityEligibilityVerified:false,
  sourceAdmissions:0,packetBRowsVerified:0,phase6PaidGo:false});
}

// Shared admission for hosted Day8 NONPAID/read-only stages only. Does not
// create or adopt a claim, approve a paid child, or certify the owner fence.
export const DAY8_HOSTED_MANIFEST="a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e";
export const DAY8_HOSTED_CALENDAR="55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b";
/** Read-only budget prearm evidence for ONE original horizon. Actual
 * prepared partitions, fresh provider account/STOP, independent signed
 * inputs, one-use custody and the child's atomic reservation are separate.
 * An aggregate date/category cell never grants a new paid admission. */
export function assessDay8OriginalSourceBudget(ledger,horizon,observedNowUtc,bytes){
 const f=inspectDay8Plan(bytes).horizons.find(x=>x.horizon===horizon);
 if(!f)hold("BUDGET_HORIZON");
 const now=utc(observedNowUtc),at=utc(ledger?.observedAtUtc),started=utc(ledger?.snapshotObservedAtUtc);
 const counts=x=>Number.isSafeInteger(x)&&x>=0;
 const cells=ledger?.day8SourceBaseBudgetCells,days=new Set(["2026-12-02","2026-12-03"]);
 if(ledger?.status!=="REST_LEDGER_RECONCILED_NOT_BILLING_OR_PAID_GO"||
  ledger.manifestSha256!==DAY8_HOSTED_MANIFEST||ledger.calendarSha256!==DAY8_HOSTED_CALENDAR||
  ledger.mismatchCount!==0||ledger.providerCalls!==0||ledger.databaseWrites!==0||
  ledger.phase6PaidGo!==false||ledger.providerBillingVerified!==false||ledger.elapsedWindowsReusable!==false||
  ledger.readOnlyRepeatableRead!==true||ledger.protectedFloor!==1000||!counts(ledger.unresolvedDatabaseStops)||
  started>at||at>now||now-started>120000||
  !Array.isArray(cells)||cells.length!==2||new Set(cells.map(x=>x?.day)).size!==2||
  cells.some(x=>!x||!days.has(x.day)||x.category!=="FIDS_BASE_UNITS"||
   !counts(x.plannedUnits)||!counts(x.reservedUnits)||x.reservedUnits>x.plannedUnits))
  hold("BUDGET_FRESH_EXACT_AGGREGATE_REQUIRED");
 const cell=cells.find(x=>x.day===f.firstPhysicalChargeDayUtc);
 if(!cell||cell.category!==f.firstWindowRestCategory)hold("BUDGET_ORIGINAL_CHARGE_CELL");
 const remaining=cell.plannedUnits-cell.reservedUnits;
 const elapsed=f.firstPhysicalChargeDayUtc<observedNowUtc.slice(0,10);
 const prearmWindowOpen=now>=utc(f.prearmOpensUtc)&&now<=utc(f.prearmClosesUtc);
 const categoryCellFits=!elapsed&&remaining>=f.maximumFirstWindowApiUnits;
 const databaseStopsClear=ledger.unresolvedDatabaseStops===0;
 return Object.freeze({horizon,physicalChargeDayUtc:cell.day,restCategory:cell.category,
  plannedUnits:cell.plannedUnits,reservedUnits:cell.reservedUnits,unreservedUnits:remaining,
  requiredFirstWindowUnits:f.maximumFirstWindowApiUnits,prearmWindowOpen,
  categoryCellFits,databaseStopsClear,unresolvedDatabaseStops:ledger.unresolvedDatabaseStops,
  elapsedChargeDayReusable:false,exactPreparedPartitionVerified:false,
  providerBillingVerified:false,paidAdmissionGranted:false,phase6PaidGo:false,
  status:!databaseStopsClear?"HOLD_UNRESOLVED_DATABASE_STOP":!categoryCellFits?"HOLD_ORIGINAL_SOURCE_CATEGORY_BUDGET":prearmWindowOpen?
   "ORIGINAL_SOURCE_CATEGORY_BUDGET_FITS_ADMISSION_STILL_REQUIRED":"ORIGINAL_SOURCE_CATEGORY_BUDGET_FITS_OUTSIDE_PREARM"});
}
/** The caller must independently authenticate the signed publication;
 * this only checks its original geometry and remaining category allocation.
 * Reuse the reconciled aggregate, not a new query or provider request. */
export function assessDay8OriginalPostBudget(ledger,publication,observedNowUtc){
 const now=utc(observedNowUtc),at=utc(ledger?.observedAtUtc),started=utc(ledger?.snapshotObservedAtUtc);
 const n=x=>Number.isSafeInteger(x)&&x>=0,cell=ledger?.day8OutcomeBudgetCell;
 const W=utc(publication?.assessmentWatermarkUtc),open=utc(publication?.childDispatchEarliestUtc),
  first=utc(publication?.postDispatchEarliestUtc),last=utc(publication?.postDispatchHardLatestUtc);
 if(publication?.runDayIndex!==8||W<Date.parse("2026-12-03T06:00:00.000Z")||W>=Date.parse("2026-12-03T08:00:00.000Z")||
  open!==W-900000||first!==W-300000||last!==W-60000||publication.postDispatchEarliestUtc.slice(0,10)!=="2026-12-03")
  hold("POST_ORIGINAL_CLOCK");
 if(ledger?.status!=="REST_LEDGER_RECONCILED_NOT_BILLING_OR_PAID_GO"||ledger.manifestSha256!==DAY8_HOSTED_MANIFEST||
  ledger.calendarSha256!==DAY8_HOSTED_CALENDAR||ledger.mismatchCount!==0||ledger.providerCalls!==0||ledger.databaseWrites!==0||
  ledger.phase6PaidGo!==false||ledger.providerBillingVerified!==false||ledger.elapsedWindowsReusable!==false||
  ledger.readOnlyRepeatableRead!==true||ledger.protectedFloor!==1000||!n(ledger.unresolvedDatabaseStops)||
  started>at||at>now||now-started>120000||cell?.day!=="2026-12-03"||cell.category!=="OUTCOME_REST_UNIT_BUDGET"||
  !n(cell.plannedUnits)||!n(cell.reservedUnits)||cell.reservedUnits>cell.plannedUnits)
  hold("POST_FRESH_EXACT_AGGREGATE_REQUIRED");
 const remaining=cell.plannedUnits-cell.reservedUnits,categoryCellFits=observedNowUtc.slice(0,10)<=cell.day&&remaining>=2;
 return {physicalChargeDayUtc:cell.day,restCategory:cell.category,unreservedUnits:remaining,requiredUnits:2,
  categoryCellFits,admissionWindowOpen:now>=open&&now<last,databaseStopsClear:ledger.unresolvedDatabaseStops===0,
  paidAdmissionGranted:false,phase6PaidGo:false};
}
const DAY8_HOSTED_PREDECESSOR="c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027:f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86";

// A replacement authority is staged with the original claim and prepare
// pin intact. No new claim or paid enable is permitted in this readback.
const DAY8_ORIGINAL_STAGED_MAIN="3984639013b4672e0fa4690c8e5b0eb78f91a453";
const DAY8_ORIGINAL_STAGED_REVIEW="0f6b1171d35123dabd87978a4cfe297895ff60b590a8935de4f734fbc6a1d087";
export function requireHostedDay8StagedClaimScope(e,now=Date.now()){
 const head=e?.GITHUB_SHA,review=e?.P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256;
 if(!/^[a-f0-9]{40}$/.test(head??"")||e.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA!==head||
 e.P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA!==head||!/^[a-f0-9]{64}$/.test(review??"")||
 e.P6_PHASE5B_DAY8_SAME_CALENDAR_OWNER_CLAIM)hold("HOSTED_DAY8_STAGED_CLAIM_SCOPE");
 if(!e.P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED&&!e.P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA&&
 !e.P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM)return "original";
 const old=DAY8_ORIGINAL_STAGED_MAIN;
 if(head!==old&&review!==DAY8_ORIGINAL_STAGED_REVIEW&&
 e.P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED==="0"&&e.P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA===old&&
 e.P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM===old+":"+old&&
 e.P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM===DAY8_HOSTED_PREDECESSOR&&
 e.P6_PRIVATE_SOURCE_PARENT_RO_ENABLED==="false"&&Number.isSafeInteger(now)&&
 now>=Date.parse("2026-12-01T16:00:00.000Z")&&now<Date.parse("2026-12-02T02:05:00.000Z"))return "prospective";
 hold("HOSTED_DAY8_STAGED_CLAIM_SCOPE");
}

// The new claim preserves both historical pins. No clock, budget, identity,
// signed-input, custody or child authority is established by this predicate.
export function matchesHostedDay8SameCalendarClaim(e){
 const h=e?.GITHUB_SHA;
 return /^[a-f0-9]{40}$/.test(h??"")&&h!==DAY8_ORIGINAL_STAGED_MAIN&&
  e.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA===h&&e.P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA===h&&
  e.P6_PHASE5B_DAY8_SAME_CALENDAR_OWNER_CLAIM===h+":"+h&&
  /^[a-f0-9]{64}$/.test(e.P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256??"")&&
  e.P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256!==DAY8_ORIGINAL_STAGED_REVIEW&&
  e.P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA===DAY8_ORIGINAL_STAGED_MAIN&&
  e.P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM===DAY8_ORIGINAL_STAGED_MAIN+":"+DAY8_ORIGINAL_STAGED_MAIN&&
  e.P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM===DAY8_HOSTED_PREDECESSOR;
}
export const DAY8_PREPARE_WAKE_CONFIRM="PREPARE_PUBLISH_NEXT_DUE_SIGNED_SOURCE_DAY_NO_PROVIDER";
export const DAY8_SOURCE_REVIEW_WAKE_CONFIRM="RUN_CURRENT_SIGNED_SOURCE_POST_CYCLE";
export function requireHostedDay8PausedScope(env,{allowPrepareWake=false,allowSourceReviewWake=false}={}){
 const head=env?.GITHUB_SHA;
 const scheduled=env?.GITHUB_EVENT_NAME==="schedule"&&!env.P6_NONPAID_SOURCE_CONFIRM;
 // Existing relay uses the exact current-calendar preparation confirmation
 // with the owner credential. Preparation and read-only SOURCE review
 // have distinct opt-in wake contracts; neither authorizes a paid child.
 const prepareWake=allowPrepareWake===true&&env?.GITHUB_EVENT_NAME==="workflow_dispatch"&&
  env.GITHUB_ACTOR==="HKcode22"&&env.GITHUB_TRIGGERING_ACTOR==="HKcode22"&&
  env.P6_NONPAID_SOURCE_CONFIRM===DAY8_PREPARE_WAKE_CONFIRM;
 // Existing relay's grouped wake may also service the independently enabled
 // read-only reviewer while broad SOURCE/POST routes remain paused.
 const sourceReviewWake=allowSourceReviewWake===true&&env?.GITHUB_EVENT_NAME==="workflow_dispatch"&&
  env.GITHUB_ACTOR==="HKcode22"&&env.GITHUB_TRIGGERING_ACTOR==="HKcode22"&&
  env.P6_PRIVATE_SOURCE_PARENT_RO_ENABLED==="true"&&env.P6_PRIVATE_SOURCE_REVIEW_MODE==="stored"&&
  env.P6_PRIVATE_SOURCE_PARENT_RO_CONFIRM===DAY8_SOURCE_REVIEW_WAKE_CONFIRM&&!env.P6_NONPAID_SOURCE_CONFIRM;
 // The prospective claim authorizes only an explicit nonpaid signing wake
 // while the pilot and shared reviewer are disabled; historical pins remain.
 const sameCalendarClaim=env?.P6_PHASE5B_DAY8_SAME_CALENDAR_OWNER_CLAIM;
 const originalRoute=!sameCalendarClaim&&env?.P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA===head&&
  env?.P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM===head+":"+head;
 const successor=matchesHostedDay8SameCalendarClaim(env);
 const successorPrepare=prepareWake&&!sourceReviewWake&&successor&&
  env.P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED==="0"&&env.P6_PRIVATE_SOURCE_PARENT_RO_ENABLED==="false";
 const successorSource=sourceReviewWake&&successor&&env.P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED==="1";
 if(env?.GITHUB_ACTIONS!=="true"||env.GITHUB_REPOSITORY!=="HKcode22/ReplitTranvr"||env.GITHUB_REF!=="refs/heads/main"||
  (!scheduled&&!prepareWake&&!sourceReviewWake)||env.GITHUB_RUN_ATTEMPT!=="1"||typeof head!=="string"||!/^[a-f0-9]{40}$/.test(head)||
  (!originalRoute&&!successorPrepare&&!successorSource)||env.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA!==head||
  env.P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM!==DAY8_HOSTED_PREDECESSOR||
  env.P6_NONPAID_SOURCE_SCHEDULE_ENABLED!=="false"||env.P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED!=="false"||env.P6_PRIVATE_POST_PARENT_ENABLED!=="false"||
  env.V39_P5_MANIFEST_SHA256!==DAY8_HOSTED_MANIFEST||env.V39_P5_CALENDAR_HASH!==DAY8_HOSTED_CALENDAR||
  env.P6_NONPAID_SOURCE_REQUESTED_DAY||env.P6_PHASE5B_CONDITIONAL_INSTALL_ACTION||
  (!sourceReviewWake&&env.P6_PRIVATE_SOURCE_PARENT_RO_CONFIRM)||env.P6_CONDITIONAL_COMMITMENT_REVIEW_SHA256||
  env.P6_CONDITIONAL_COMMITMENT_REVIEW_BASE64||env.P6_PHASE5B_DERIVATION_STAGED_APPROVAL_BASE64||
  env.P6_PHASE5B_CONDITIONAL_EXPECTED_CANDIDATE_SHA256||env.P6_PHASE5B_CONDITIONAL_REVIEW_PROTOCOL_SHA256||
  env.P6_PHASE5B_CONDITIONAL_INSTALL_TOKEN)
  hold("HOSTED_DAY8_PAUSED_SCOPE");
 return 8;
}

/** Reuse exact frozen four first-query identities BEFORE selecting
 * private days. No other day, refresh or partition can enter the pilot.
 * These are READ-ONLY observations, not independent witnessed admission. */
function scopeHostedDay8OriginalSourceObservation(scan,f){
 if(!scan||scan.schema!=="v39.phase5.github-upcoming-source-queue-observer.v1"||
  scan.manifestSha256!==DAY8_HOSTED_MANIFEST||scan.providerCalls!==0||scan.databaseWrites!==0||
  scan.externalGithubDispatches!==0||scan.signedDaySourceBatch!==null||scan.signedPacketHandoff!==null||
  !Array.isArray(scan.candidates)||scan.candidates.length>700||scan.observedQueries!==scan.candidates.length)
  hold("HOSTED_DAY8_QUEUE_SHAPE");
 const at=utc(scan.checkedAtDatabaseUtc),keys=new Set(f?.firstQueryKeys??[]),seen=new Set(),digests=new Set(),rows=[];
 for(const r of scan.candidates){
  if(!keys.has(r?.queryKey))continue;
  if(r.runDayIndex!==8||r.horizon!==f.horizon||!SLOTS.includes(r.slot)||r.queryKey!==`p6.d8.${r.slot}.${f.horizon}.s1.p1.r1`||
   r.plannedDispatchUtc!==f.firstDispatchUtc||typeof r.queryDigestSha256!=="string"||!/^[a-f0-9]{64}$/.test(r.queryDigestSha256)||
   seen.has(r.queryKey)||digests.has(r.queryDigestSha256))hold("HOSTED_DAY8_ORIGINAL_QUERY_DRIFT");
  seen.add(r.queryKey);digests.add(r.queryDigestSha256);rows.push(r);
 }
 const inWindow=Boolean(f&&at>=utc(f.prearmOpensUtc)&&at<=utc(f.prearmClosesUtc));
 if(inWindow&&rows.length!==4)hold("HOSTED_DAY8_INCOMPLETE_FIRST_WINDOW");
 // Do not offer any new proposal when any member already entered an attempt
 // or has an uncertain/not-due state. No partial-cohort replacement.
 const eligible=inWindow&&rows.length===4&&rows.every(r=>r.status==="DUE_SOON_REVIEW_REQUIRED_NO_PAID_DISPATCH");
 const candidates=eligible?rows:[];
 return {scan:{...scan,observedQueries:candidates.length,candidates},evidence:{
  hostedDay8ReadOnly:true,hostedDay8Horizon:f?.horizon??null,originalFirstWindowExpectedQueries:f?4:0,
  originalFirstWindowObservedQueries:rows.length,fullQueueObservedQueries:scan.observedQueries,
  originalPrearmWindowOpen:inWindow,allFourUnreservedDue:eligible,
  requiresIndependentFreshT24Witness:Boolean(f&&f.horizon!=="T-24h"),
  independentFreshT24WitnessVerified:false,paidAuthorizationGranted:false}};
}
export function scopeHostedDay8T24SourceObservation(scan,bytes){
 return scopeHostedDay8OriginalSourceObservation(scan,inspectDay8Plan(bytes).horizons[0]);
}
/** Select only the one active original first-window horizon by actual DB
 * clock, not a caller argument, local time, scheduler time or retry. No
 * later private routing proposals may leave the read-only runtime. */
export function scopeHostedDay8SourceObservation(scan,bytes){
 const at=utc(scan?.checkedAtDatabaseUtc),plan=inspectDay8Plan(bytes);
 const matches=plan.horizons.filter(f=>at>=utc(f.prearmOpensUtc)&&at<=utc(f.prearmClosesUtc));
 if(matches.length>1)hold("HOSTED_DAY8_AMBIGUOUS_ORIGINAL_HORIZON");
 return scopeHostedDay8OriginalSourceObservation(scan,matches[0]);
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{console.log(JSON.stringify(inspectDay8Plan(),null,2));}
 catch(error){console.error(error instanceof Error?error.message:"HOLD_DAY8_PREFLIGHT_UNKNOWN");process.exitCode=2;}
}
