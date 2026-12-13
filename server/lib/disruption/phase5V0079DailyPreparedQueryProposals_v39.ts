/**
 * Phase5 Stage8: convert one independently read Stage7 committed-day grid into
 * the exact 12 V0079 PREPARED row *PROPOSALS*. This is a pure deterministic
 * packet, not a producer, provider GET, DB INSERT, signed legal permission,
 * or Phase6 activation. It must never make up an adaptive airport, fake
 * Github run ID or convert a planned source query into actual flight-level PRE.
 */
import {createHash} from "node:crypto";
import {
  materializeP5DynamicDaySourceGrid,materializeP6Day1LateDynamicGrid,
  P5_DYNAMIC_DAY_GRID_SCHEMA,P5_DYNAMIC_DAY_MULTI_GRID_SCHEMA,
  P5_DYNAMIC_DAY_SEGMENTED_MULTI_GRID_SCHEMA,
  type P5DynamicDayGridInput,type P5DaySourcePartitionPin,
  type P5DayReviewedSegmentedSource
} from "./phase5DynamicDaySourceGrid_v39";
import type {P5CommittedDayReadonlyResult,P6Day1LateReadbackResult}
 from "./phase5CommittedDayGridReadonly_v39";
import {verifyPreparedDailyDraw,verifyP6Day1LateFixedDraw,
 type PreparedDayForReadback,type PreparedDrawRow}
 from "./phase5EarlyPreselectionReadback_v39";

import {isVerifiedP6Day1LateScope,readVerifiedP6Day1Projection,type P6Day1LateScope} from "./phase6Day1LateRegistrationScope_v39.mjs";
const HASH=/^[a-f0-9]{64}$/,ISO=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const SLOTS=["HUB","MID_A","MID_B","REGIONAL"] as const;
const sha=(x:unknown)=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
function refuse(x:string):never{throw Error("REFUSED_P5_STAGE8_PREPARED_PROPOSAL_"+x);}
const stamp=(s:string):number=>{
 if(typeof s!=="string"||!ISO.test(s)||!Number.isFinite(Date.parse(s))||
   new Date(Date.parse(s)).toISOString()!==s)refuse("INVALID_UTC_INSTANT");
 return Date.parse(s);
};
function local(utc:string,zone:string):string{
 if(typeof zone!=="string"||!/^[-_A-Za-z0-9/]{3,80}$/.test(zone))
   refuse("INVALID_IANA_TIMEZONE");
 let parts:Intl.DateTimeFormatPart[];
 try{parts=new Intl.DateTimeFormat("en-US",{
   timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",
   hour:"2-digit",minute:"2-digit",hourCycle:"h23"
 }).formatToParts(new Date(stamp(utc)));}
 catch{refuse("UNRECOGNIZED_IANA_TIMEZONE");}
 const part=(type:string)=>{
  const v=parts.find(p=>p.type===type)?.value;
  if(!v||!/^\d{2,4}$/.test(v))refuse("LOCAL_TIME_CONVERSION");
  return v;
 };
 return part("year")+"-"+part("month")+"-"+part("day")+"T"+
   part("hour")+":"+part("minute");
}

/** Paid owner reuses the exact Stage8 conversion before durable prearm.
 * Never purchase or rewrite an internally inconsistent signed local frame. */
export function requireP5ExactSourceLocalGeometry(p:{
 localFrom:string;localTo:string;ianaTimezone:string;
 acquisition:{serviceWindowStartUtc:string;serviceWindowEndUtc:string};
}):{minuteAligned:boolean}{
 const a=p.acquisition,start=stamp(a.serviceWindowStartUtc),end=stamp(a.serviceWindowEndUtc);
 // The local endpoint is minute-granular. Keep existing signed UTC
 // cutoffs and minute projection (including sub-minute legacy frames);
 // expose precision loss as evidence, not another admission restriction.
 // An empty/reversed wall-clock range is not a usable local request.
 if(start>=end||p.localFrom>=p.localTo||
    p.localFrom!==local(a.serviceWindowStartUtc,p.ianaTimezone)||
    p.localTo!==local(a.serviceWindowEndUtc,p.ianaTimezone))
  refuse("SIGNED_SOURCE_LOCAL_GEOMETRY_DRIFT");
 return {minuteAligned:start%60000===0&&end%60000===0};
}

/** W063 offline comparison of the documented provider-local-now endpoint.
 * The actual provider clock and DST arithmetic are unverified. No change
 * to signed originals, no wider request, no dispatch/retry permission. */
export function previewP5RelativeSourceGeometry(p:{
 airportIcao:string;ianaTimezone:string;assumedProviderClockUtc:string;
 maximumClockErrorSeconds:number;
 acquisition:{serviceWindowStartUtc:string;serviceWindowEndUtc:string};
}){
 const a=p.acquisition,start=stamp(a.serviceWindowStartUtc),end=stamp(a.serviceWindowEndUtc),clock=stamp(p.assumedProviderClockUtc);
 if(!/^[A-Z]{4}$/.test(p.airportIcao)||start>=end||
    !Number.isSafeInteger(p.maximumClockErrorSeconds)||p.maximumClockErrorSeconds<0||p.maximumClockErrorSeconds>3600)
  refuse("RELATIVE_SOURCE_PREVIEW_SCOPE");
 const wall=(utc:string)=>Date.parse(local(utc,p.ianaTimezone)+":00.000Z");
 const wallStart=wall(a.serviceWindowStartUtc),wallEnd=wall(a.serviceWindowEndUtc),wallClock=wall(p.assumedProviderClockUtc);
 const offset=(start-clock)/60000,duration=(end-start)/60000,
  wallOffset=(wallStart-wallClock)/60000,wallDuration=(wallEnd-wallStart)/60000;
 const minuteAligned=[start,end,clock].every(x=>x%60000===0);
 const sameGeometry=offset===wallOffset&&duration===wallDuration;
 // Existing study comparison only: never widen the four-hour frame.
 const nominal=minuteAligned&&sameGeometry&&duration>=1&&duration<=240;
 return Object.freeze({status:nominal?"RELATIVE_NOMINAL_PARAMETERS_PREVIEW_ONLY":"RELATIVE_GEOMETRY_NOT_EQUIVALENT_PREVIEW_ONLY",
  elapsedOffsetMinutes:offset,elapsedDurationMinutes:duration,wallOffsetMinutes:wallOffset,wallDurationMinutes:wallDuration,
  minuteAligned,sameGeometry,maximumClockErrorSeconds:p.maximumClockErrorSeconds,
  nominalParameters:nominal?Object.freeze({path:"/flights/airports/icao/"+p.airportIcao,
   offsetMinutes:offset,durationMinutes:duration,direction:"Departure",withLeg:true,withCancelled:true,
   withCodeshared:true,withCargo:false,withPrivate:false,withLocation:false}):null,
  actualProviderClockVerified:false,exactUtcWindowCertified:false,liveRequestAuthorized:false,providerCalls:0});
}

export interface Stage8UtcChargeBudget {
 chargeDayUtc:string;
 dailyApiCeiling:number;
 otherCategoriesReserved:number;
 existingSourceReserved:number;
}
export interface Stage8LocalFrame {
 slot:typeof SLOTS[number];
 icao:string;
 ianaTimezone:string;
 providerApiVersion:string;
 fidsProtocolVersion:string;
}
export interface Stage8DayProposalInput {
 stage7:P5CommittedDayReadonlyResult;
 /** Rechecked against the canonical hash Stage7 returned. */
 day:PreparedDayForReadback;
 savedEarlyDrawRows:PreparedDrawRow[];
 manifestSha256:string;
 calendarSha256:string;
 configSha256:string;
 frameSha256:string;
 providerContractSha256:string;
 reviewedReleaseSha256:string;
 rightsReviewSha256:string;
 localFrames:Stage8LocalFrame[];
 chargeDayBudgets:Stage8UtcChargeBudget[];
 /** Independently frozen cycle remaining units available for this day. */
 cycleUnitsAvailable:number;
}
export interface Stage8V0079PreparedProposal {
 query_digest:string;
 manifest_sha256:string;run_day_index:number;query_key:string;
 slot_id:string;horizon:string;airport_icao:string;early_draw_sha256:string;
 reviewed_release_sha256:string;rights_review_sha256:string;
 provider_contract_sha256:string;github_run_id:"00000";
 service_window_start_utc:string;service_window_end_utc:string;
 from_local:string;to_local:string;airport_iana_timezone:string;
 provider_api_version:string;fids_protocol_version:string;
 planned_dispatch_utc:string;planned_charge_utc_date:string;
 hard_latest_dispatch_utc:string;prediction_cutoff_utc:string;
 api_units_per_attempt:2;max_physical_attempts:1;state:"PREPARED";
}
export interface Stage8DayProposalResult {
 schema:"v39.phase5.stage8.v0079-day-prepared-proposals.v1";
 status:"EXACT_DAY_QUERY_PROPOSALS_NOT_DATABASE_PREPARED_OR_SIGNED";
 manifestSha256:string;runDayIndex:number;earlyDrawSha256:string;
 dayProposalSha256:string;
 sourceQueryCount:number;maximumCandidateGetUnits:number;
 actualUtcChargeBudgets:{day:string;queries:number;candidateUnits:number;
     otherReserved:number;alreadyReserved:number;remainingAfterProposal:number}[];
 queries:Stage8V0079PreparedProposal[];
 /** Exact Amendment C query+partition proof for a later separate V0082 writer. */
 reviewedSegmentedSource?:P5DayReviewedSegmentedSource;
 sourcePartitionPins?:Array<P5DaySourcePartitionPin&{
   queryDigest:string;restCategory:"FIDS_BASE_UNITS"|"FIDS_SPLIT_UNITS";
 }>;
 databaseReadbackClaimOnly:true;
 databaseWrites:0;providerCalls:0;
 installedV0079:false;actualGitHubPrearmVerified:false;
 independentlyReviewedSourceRights:false;providerOriginalCommitted:false;
 flightLevelPreCertified:false;phase5FreezePassed:false;phase6Go:false;
}
export type P6Day1LateProposalResult=Omit<Stage8DayProposalResult,"schema"|"status">&{
 schema:"v39.phase6.day1-remaining-stage8-proposals.v1";status:"EXACT_REMAINING_DAY1_PROPOSALS_NOT_PREPARED_OR_SIGNED";
 plannedQueryDenominator:number;excludedQueryCount:number;remainingPreparationProjectionSha256:string;
};
type AnyStage8Input=Omit<Stage8DayProposalInput,"stage7">&{stage7:P5CommittedDayReadonlyResult|P6Day1LateReadbackResult};
function planStage8(p:AnyStage8Input,late?:P6Day1LateScope):Stage8DayProposalResult|P6Day1LateProposalResult{
 if(!p||!p.stage7||(late?(!isVerifiedP6Day1LateScope(late)||p.stage7.schema!=="v39.phase6.day1-remaining-readback.v1"||
   p.stage7.status!=="SAVED_DAY1_REMAINING_CANDIDATES_NOT_RELEASED"||p.stage7.remainingPreparationProjectionSha256!==late.remainingPreparationProjectionSha256||p.manifestSha256!==late.manifestSha256):
   (p.stage7.schema!=="v39.phase5.db-readback-day-grid.v1"||p.stage7.status!=="SAVED_SOURCE_DAY_READ_ONLY_CANDIDATES_NOT_RELEASED"))||
   p.stage7.restrictedReaderRoleVerified!==true||
   p.stage7.databaseReadOnlySnapshot!==true||
   p.stage7.databaseWrites!==0||p.stage7.providerCalls!==0)
   refuse("STAGE7_READBACK_NOT_PROVEN");
 if(![p.manifestSha256,p.calendarSha256,p.configSha256,p.frameSha256,
   p.providerContractSha256,p.reviewedReleaseSha256,p.rightsReviewSha256]
    .every(x=>typeof x==="string"&&HASH.test(x)))
   refuse("MISSING_FROZEN_SHA_CHAIN");
 const candidate=p.stage7.selectedDayCandidateGrid;
 const segmented=candidate?.schema===
   "v39.phase5.early-draw-to-segmented-multirefresh-source-candidates-result.v3"||
   (late!==undefined&&candidate?.schema==="v39.phase6.day1-remaining-source-grid.v1");
 const multi=segmented||candidate?.schema===
   "v39.phase5.early-draw-to-multirefresh-source-candidates-result.v2";
 const candidateCount=candidate?.acquisitionCount;
 if(!(multi?(segmented?(late?candidate?.status==="DAY1_REMAINING_SOURCE_CANDIDATES_NOT_RELEASED":candidate?.status===
     "DYNAMIC_SEGMENTED_MULTI_REFRESH_CANDIDATES_NOT_RELEASED"):
     candidate?.status===
     "DYNAMIC_MULTI_REFRESH_CANDIDATES_COVER_CUTOFFS_NOT_RELEASED"):
     candidate?.schema==="v39.phase5.early-draw-to-12-source-candidates-result.v1"&&
     candidate.status==="DYNAMIC_DAY_CANDIDATES_MATCH_COMMITTED_DRAW_NOT_RELEASED")||
    !Number.isSafeInteger(candidateCount)||
    (multi?candidateCount<=(late?0:12)||candidateCount>384:candidateCount!==12)||
    candidate.plannedPhysicalGetCount!==candidateCount||
    candidate.candidateFidsApiUnits!==candidateCount*2||
    (multi?!candidate.reviewedRefreshTiming:
      candidate.reviewedRefreshTiming!==undefined)||
    candidate.authorizesPaidGet!==false||candidate.phase6Go!==false||
    !Array.isArray(candidate.acquisitions)||
    candidate.acquisitions.length!==candidateCount||
    candidate.runDayIndex!==p.day?.runDayIndex)
    refuse("UNTRUSTWORTHY_SOURCE_CANDIDATES");
 if(stamp(p.stage7.dbClockAtReadUtc)>=Math.min(
    ...candidate.acquisitions.map(a=>stamp(a.scheduledRequestUtc))))
    refuse("SAVED_DAY_READBACK_AFTER_FIRST_GET");
 const templates:P5DynamicDayGridInput["templates"]=late?readVerifiedP6Day1Projection(late).templates:
   candidate.acquisitions.map(q=>{
     const {icao,plannedAirportSelectionUtc,...rest}=q;
     void icao;void plannedAirportSelectionUtc;
     return rest;
   });
 const gridInput:P5DynamicDayGridInput={
   schema:segmented?P5_DYNAMIC_DAY_SEGMENTED_MULTI_GRID_SCHEMA:
      multi?P5_DYNAMIC_DAY_MULTI_GRID_SCHEMA:P5_DYNAMIC_DAY_GRID_SCHEMA,
   ...(multi?{reviewedRefreshTiming:candidate.reviewedRefreshTiming}:{}),
   ...(segmented?{reviewedSegmentedSource:candidate.reviewedSegmentedSource}:{}),
   reviewedCalendarSha256:p.calendarSha256,
   reviewedConfigSha256:p.configSha256,
   reviewedFrameSha256:p.frameSha256,
   providerContractSha256:p.providerContractSha256,
   day:p.day,committedEarlyDrawRows:p.savedEarlyDrawRows,
   expectedCommittedEarlyDrawSha256:candidate.committedDrawSha256,
   templates
 };
 const verified=late?materializeP6Day1LateDynamicGrid(gridInput,late):materializeP5DynamicDaySourceGrid(gridInput);
 if(verified.sourceCandidateDigestSha256!==candidate.sourceCandidateDigestSha256||
   verified.dynamicTemplateSha256!==candidate.dynamicTemplateSha256||
   verified.committedDrawSha256!==candidate.committedDrawSha256)
   refuse("TAMPERED_COMMITTED_DAY_OR_PROVIDER_CONTRACT");
 // Stage7's digest can remain unchanged if a caller mutates just one
 // acquisition in-memory. Compare *every actual candidate field* against
 // independently reconstructed immutable draw and source template values.
 const observedByKey=new Map(candidate.acquisitions.map(q=>[q.queryKey,q]));
 if(observedByKey.size!==candidateCount||verified.acquisitions.some(q=>
   !observedByKey.has(q.queryKey)||
   JSON.stringify(observedByKey.get(q.queryKey))!==JSON.stringify(q)))
   refuse("TAMPERED_IN_MEMORY_SOURCE_QUERY");
 if(!Number.isInteger(p.cycleUnitsAvailable)||
    p.cycleUnitsAvailable<candidateCount*2||
    p.cycleUnitsAvailable>50000)refuse("CYCLE_BUDGET_NOT_AVAILABLE");
 if(!Array.isArray(p.localFrames)||p.localFrames.length!==4||
    !Array.isArray(p.chargeDayBudgets))refuse("FOUR_LOCAL_FRAMES_AND_CHARGE_DAY");
 const frames=new Map(p.localFrames.map(x=>[x.slot,x]));
 if(frames.size!==4||SLOTS.some(slot=>!frames.has(slot)))
   refuse("MISSING_OR_DUPLICATE_LOCAL_FRAMES");
 const proposals:Stage8V0079PreparedProposal[]=[];
 for(const a of verified.acquisitions){
   const f=frames.get(a.slot);
   if(!f||f.icao!==a.icao||
      !/^[a-zA-Z0-9._-]{2,50}$/.test(f.providerApiVersion)||
      !/^[a-zA-Z0-9._-]{2,50}$/.test(f.fidsProtocolVersion))
     refuse("UNREVIEWED_SOURCE_FRAME_FOR_SELECTED_AIRPORT");
   const planned=stamp(a.scheduledRequestUtc),
      cutoff=stamp(a.earliestPlannedCutoffUtc);
   const hardLatest=Math.min(planned+60_000,
     cutoff-a.maxResponseAndPersistSeconds*1000-120_000);
   if(hardLatest<=planned||hardLatest>cutoff-120_000||
      stamp(a.serviceWindowStartUtc)>=stamp(a.serviceWindowEndUtc))
     refuse("INFEASIBLE_LATEST_DISPATCH_FOR_PRE_CUTOFF_SOURCE");
   const localFrom=local(a.serviceWindowStartUtc,f.ianaTimezone),localTo=local(a.serviceWindowEndUtc,f.ianaTimezone);
   if(localFrom>=localTo)
     refuse("SIGNED_SOURCE_LOCAL_GEOMETRY_DRIFT");
   const rowWithoutDigest={
      manifest_sha256:p.manifestSha256,run_day_index:a.runDayIndex,
      query_key:a.queryKey,slot_id:a.slot,horizon:a.horizon,
      airport_icao:a.icao,early_draw_sha256:verified.committedDrawSha256,
      reviewed_release_sha256:p.reviewedReleaseSha256,
      rights_review_sha256:p.rightsReviewSha256,
      provider_contract_sha256:p.providerContractSha256,
      github_run_id:"00000" as const,
      service_window_start_utc:a.serviceWindowStartUtc,
      service_window_end_utc:a.serviceWindowEndUtc,
      from_local:localFrom,
      to_local:localTo,
      airport_iana_timezone:f.ianaTimezone,
      provider_api_version:f.providerApiVersion,
      fids_protocol_version:f.fidsProtocolVersion,
      planned_dispatch_utc:a.scheduledRequestUtc,
      planned_charge_utc_date:a.physicalChargeDayUtc,
      hard_latest_dispatch_utc:new Date(hardLatest).toISOString(),
      prediction_cutoff_utc:a.earliestPlannedCutoffUtc,
      api_units_per_attempt:2 as const,max_physical_attempts:1 as const,
      state:"PREPARED" as const
   };
   proposals.push({query_digest:sha({
     schema:"v39.phase5.v0079.query-prepared-proposal.v1",...rowWithoutDigest
   }),...rowWithoutDigest});
 }
 if(new Set(proposals.map(q=>q.query_digest)).size!==candidateCount||
    new Set(proposals.map(q=>q.query_key)).size!==candidateCount)
   refuse("DUPLICATE_V0079_QUERY_PROPOSAL");
 const pins=segmented?verified.sourcePartitionPins?.map(pin=>{
   const q=proposals.find(r=>r.query_key===pin.queryKey);
   if(!q)refuse("MISSING_SEGMENTED_V0079_SOURCE_QUERY");
   return {...pin,queryDigest:q.query_digest,
     restCategory:pin.partitionIndex===1?
       "FIDS_BASE_UNITS" as const:"FIDS_SPLIT_UNITS" as const};
 }):undefined;
 if(segmented&&(!pins||pins.length!==candidateCount||
    new Set(pins.map(pin=>pin.queryDigest)).size!==candidateCount))
    refuse("INCOMPLETE_REVIEWED_SEGMENTED_PARTITION_PINS");
 const actual=verified.actualChargeDayUtcCounts;
 const budgets=new Map(p.chargeDayBudgets.map(x=>[x.chargeDayUtc,x]));
 if(budgets.size!==actual.length||p.chargeDayBudgets.length!==actual.length)
   refuse("MISSING_OR_EXTRA_UTC_CHARGE_DAY_BUDGET");
 const checked=actual.map(t=>{
   const b=budgets.get(t.day);
   if(!b||b.chargeDayUtc!==t.day||
      ![b.dailyApiCeiling,b.otherCategoriesReserved,b.existingSourceReserved]
       .every(x=>Number.isSafeInteger(x)&&x>=0)||
       b.dailyApiCeiling>1900||b.dailyApiCeiling<2||
       b.otherCategoriesReserved+b.existingSourceReserved+
        t.candidateApiUnits>b.dailyApiCeiling)
     refuse("INSUFFICIENT_FROZEN_UTC_CHARGE_BUDGET");
   return {day:t.day,queries:t.physicalRequests,
     candidateUnits:t.candidateApiUnits,
     otherReserved:b.otherCategoriesReserved,
     alreadyReserved:b.existingSourceReserved,
     remainingAfterProposal:b.dailyApiCeiling-
       b.otherCategoriesReserved-b.existingSourceReserved-
       t.candidateApiUnits};
 });
 const common:Stage8DayProposalResult={
   schema:"v39.phase5.stage8.v0079-day-prepared-proposals.v1",
   status:"EXACT_DAY_QUERY_PROPOSALS_NOT_DATABASE_PREPARED_OR_SIGNED",
   manifestSha256:p.manifestSha256,runDayIndex:p.day.runDayIndex,
   earlyDrawSha256:verified.committedDrawSha256,
   dayProposalSha256:sha({manifest:p.manifestSha256,
     source:verified.sourceCandidateDigestSha256,proposals,checked,
      ...(segmented?{reviewedSegmentedSource:verified.reviewedSegmentedSource,
        sourcePartitionPins:pins}:{})}),
   sourceQueryCount:candidateCount,
   maximumCandidateGetUnits:candidateCount*2,
   actualUtcChargeBudgets:checked,queries:proposals,
   ...(segmented?{reviewedSegmentedSource:verified.reviewedSegmentedSource,
     sourcePartitionPins:pins}:{}),
   databaseReadbackClaimOnly:true,databaseWrites:0,providerCalls:0,
   installedV0079:false,actualGitHubPrearmVerified:false,
   independentlyReviewedSourceRights:false,providerOriginalCommitted:false,
   flightLevelPreCertified:false,phase5FreezePassed:false,phase6Go:false
 };
 if(verified.status==="DAY1_REMAINING_SOURCE_CANDIDATES_NOT_RELEASED")return {...common,
  schema:"v39.phase6.day1-remaining-stage8-proposals.v1",status:"EXACT_REMAINING_DAY1_PROPOSALS_NOT_PREPARED_OR_SIGNED",
  plannedQueryDenominator:verified.plannedQueryDenominator,excludedQueryCount:verified.excludedQueryCount,
  remainingPreparationProjectionSha256:verified.remainingPreparationProjectionSha256};
 return common;
}
export function planStage8P5DayV0079Proposals(p:Stage8DayProposalInput):Stage8DayProposalResult{
 const r=planStage8(p);if(r.status!=="EXACT_DAY_QUERY_PROPOSALS_NOT_DATABASE_PREPARED_OR_SIGNED")return refuse("UNEXPECTED_LATE_PROPOSAL");return r;
}


/**
 * Genuine Stage7 -> Stage8 pipeline connector. Stage7 supplies the *same*
 * calendar and 4 saved early-draw rows it read from a single authenticated
 * PG REPEATABLE READ snapshot. A caller cannot replace either with an
 * unrelated 4-airport fixture while keeping a valid Stage7 candidate hash.
 *
 * The independent reviewed source-range, timezones, physical UTC day/cycle
 * budgets, exact Stage9 writer review and rights are still required. This
 * is an unsigned proposal only; Stage9 rechecks real SQL under SERIALIZABLE.
 */
export type P5Stage8SourceReviewWithoutCopiedDraw=
 Omit<Stage8DayProposalInput,"stage7"|"day"|"savedEarlyDrawRows">;

export function planP5Stage8FromCommittedDayReadback(
 stage7:P5CommittedDayReadonlyResult,
 review:P5Stage8SourceReviewWithoutCopiedDraw
):Stage8DayProposalResult{
 const proof=stage7?.committedDayAndDrawProof;
 if(!proof||proof.verifiedInsideSameReadOnlyTransaction!==true||
    !proof.day||!Array.isArray(proof.drawRows)||
    proof.drawRows.length!==4||
    stage7.restrictedReaderRoleVerified!==true||
    stage7.databaseReadOnlySnapshot!==true||
    stage7.databaseWrites!==0||stage7.providerCalls!==0)
  refuse("NO_SAME_DB_SNAPSHOT_DAY_DRAW_PROOF");
 const actual=verifyPreparedDailyDraw(proof.day,proof.drawRows);
 if(actual.stateHash!==proof.drawStateSha256||
    actual.stateHash!==stage7.selectedDayCandidateGrid?.committedDrawSha256||
    stage7.selectedDayCandidateGrid?.runDayIndex!==proof.day.runDayIndex||
    proof.day.calendarHash!==review.calendarSha256||
    proof.day.configHash!==review.configSha256||
    proof.day.frameHash!==review.frameSha256)
  refuse("SAVED_DAY_DRAW_OR_FROZEN_SCOPE_CHANGED");
 return planStage8P5DayV0079Proposals({
  ...review,stage7,
  day:proof.day,savedEarlyDrawRows:proof.drawRows
 });
}

/** Reuses the exact normal proposal arithmetic, independently reconstructing the late draw and grid. */
export function planP6Stage8FromLateCommittedDayReadback(stage7:P6Day1LateReadbackResult,review:P5Stage8SourceReviewWithoutCopiedDraw,scope:unknown):P6Day1LateProposalResult{
 if(!isVerifiedP6Day1LateScope(scope))return refuse("LATE_SCOPE_NOT_VERIFIED");
 const proof=stage7?.committedDayAndDrawProof;
 if(!proof||proof.verifiedInsideSameReadOnlyTransaction!==true||proof.drawRows.length!==4)
  return refuse("NO_SAME_DB_SNAPSHOT_DAY_DRAW_PROOF");
 const actual=verifyP6Day1LateFixedDraw(proof.day,proof.drawRows,scope);
 if(actual.stateHash!==proof.drawStateSha256||actual.stateHash!==stage7.selectedDayCandidateGrid.committedDrawSha256||
   proof.day.calendarHash!==review.calendarSha256||proof.day.configHash!==review.configSha256||proof.day.frameHash!==review.frameSha256)
  return refuse("SAVED_DAY_DRAW_OR_FROZEN_SCOPE_CHANGED");
 const result=planStage8({...review,stage7,day:proof.day,savedEarlyDrawRows:proof.drawRows},scope);
 if(result.status!=="EXACT_REMAINING_DAY1_PROPOSALS_NOT_PREPARED_OR_SIGNED")return refuse("UNEXPECTED_NORMAL_PROPOSAL");
 return result;
}
