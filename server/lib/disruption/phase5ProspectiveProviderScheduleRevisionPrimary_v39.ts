/**
 * Prospective Phase5 first-cycle provider-observable schedule revision endpoint.
 * A narrow future scientific claim; NOT actual delay, wheels-off, gate-out,
 * confirmed commercial coverage, legal Content-use approval or Phase6 GO.
 *
 * Uses pre-authenticated SOURCE original envelopes supplied by a different
 * reviewer; a 64-hex digest and boolean alone cannot authenticate that source.
 * No provider HTTP, database, clocks, retained payloads or random values.
 */
import {verifyP5Stage24WitnessedFrozenT,type P5Stage24ReviewedT24Receipt,type P5Stage24WitnessExpectation} from "./phase5T24WitnessedLaterHorizonGuard_v39";
const SHA=/^[a-f0-9]{64}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// These envelopes also enter through the reusable unsigned/witnessed
// evaluators. Apply the signed-pair boundary here as well: runtime JSON
// must not coerce arrays, or accept a trailing newline, as an evidence ID.
const exactMatch=(pattern:RegExp,value:unknown):value is string=>
 typeof value==="string"&&pattern.exec(value)?.[0]===value;
const UTC=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const MS_H=3600000;
const LAG={"T-24h":24*MS_H,"T-6h":6*MS_H,"T-90m":90*60000} as const;
export type P5ScheduleHorizon=keyof typeof LAG;
export const P5_SCHEDULE_REVISION_FIRST_CYCLE_SCHEMA=
 "v39.phase5.prospective-provider-schedule-revision-first-cycle.v1" as const;
export type P5ServiceEvidenceTier=
 "PROVIDER_NATIVE_OPERATING_LEG"|
 "CONDITIONAL_QUERY_FILTERED_SERVICE";
export type P5ScheduleRevisionState=
 "OBSERVED_REVISION_GE_15_MIN"|"OBSERVED_REVISION_LT_15_MIN"|
 "UNKNOWN_MISSING_FIRST_SCHEDULE"|"UNKNOWN_ASOF_SOURCE"|
 "UNKNOWN_POST_WATERMARK_SOURCE"|"UNKNOWN_SOURCE_INVALID_OR_EXPIRED"|
 "UNKNOWN_OPERATING_IDENTITY_CONFLICT"|"UNKNOWN_SCHEDULE_VALUE";
const deny=(code:string):never=>{throw Error("REFUSED_P5_SCHEDULE_REVISION_"+code);};
function time(v:unknown):number{
 if(typeof v!=="string"||!UTC.test(v))deny("INVALID_TIME");
 const ms=Date.parse(v as string);
 if(!Number.isFinite(ms)||new Date(ms).toISOString()!==v)deny("INVALID_TIME");
 return ms;
}
function allowedId(s:unknown):s is string{
 return exactMatch(/^[A-Z0-9]{3,12}$/,s);
}
export interface P5SourceScheduleObservation{
 originalSha256:string;
 /** Upstream attested immutable V0077 original query; SHA alone is not proof. */
 sourceQueryId:string;
 /** actual persisted-available timestamp, never provider event/estimated clock */
 availableAtUtc:string;
 /** recorded technical expiry only, not a claim of account legal permission */
 technicalExpiryAtUtc:string;
 scheduledDepartureUtc:string|null;
 reviewedStableServiceKeySha256:string;
 reviewerScope:"PROVIDER_NATIVE_OPERATING_LEG"|
  "QUERY_FILTERED_SCOPE_UNVERIFIED"|"MARKETING"|"UNKNOWN";
 /** One matching source-service key in this original or fewer = source HOLD */
 matchingServiceCount:number;
 nativeOperatingFlightId:string|null;
 operatorFlightNumber:string;
 originIcao:string;
 destinationIcao:string;
 /** True only for the same requested-airport direction and query as reviewed */
 inRequestedDepartureQuery:boolean;
}
export interface P5FirstCycleScheduleInput {
 reviewedManifestSha256:string;
 firstObservedNativeScheduledDepartureUtc:string|null;
 horizon:P5ScheduleHorizon;
 assessmentWatermarkUtc:string;
 /** Reviewed before outcome; independent immutable carrier + route + service date. */
 reviewedStableServiceKeySha256:string;
 evidenceTier:P5ServiceEvidenceTier;
 nativeOperatingFlightId:string|null;
 operatorFlightNumber:string;
 originIcao:string;destinationIcao:string;
 observations:readonly P5SourceScheduleObservation[];
}
function response(status:P5ScheduleRevisionState, input:P5FirstCycleScheduleInput,
 extra:Record<string,unknown>={}){
 return {
  schema:P5_SCHEDULE_REVISION_FIRST_CYCLE_SCHEMA,
  status,sourcePopulation:"PROVIDER_OBSERVABLE_SCHEDULED_SERVICE",
  identityEvidenceTier:input.evidenceTier,
  actualWheelsOffTimeMeasured:false as const,
  physicalDepartureDelayLabel:false as const,
  confirmedCommercialFlightInConditionalTier:false as const,
  nativeProviderLegIdVerifiedByThisFunction:false as const,
  licensedContentsUseCertifiedByThisFunction:false as const,
  noPostObservationMeansNoChange:false as const,
  providerCalls:0 as const,databaseWrites:0 as const,
  phase5FreezePassed:false as const,phase6PaidGo:false as const,
  ...extra
 };
}
/**
 * Comparability uses latest <= cutoff provider schedule vs latest later
 * provider schedule available by fixed W=T+2h. We do not infer a 0 from
 * no source POST, unknown status, ambiguously matched source or silence.
 * A COND_SERVICE row is a prediction of a provider *service record*, not
 * a confirmed physical leg. Its cohort and denominators remain separate.
 */
export interface P5WitnessedFrozenReference {
 witnessRow:Record<string,unknown>;
 receipt:P5Stage24ReviewedT24Receipt;
 expected:P5Stage24WitnessExpectation;
}
/** Reuse existing reviewed, immutable witness metadata; the original T24
 * raw payload may already have expired. The caller must authenticate the
 * actual database row and independent receipt. Never invent a T24
 * observation from a frozen timestamp. Candidate evaluation only. */
export function measureP5FirstCycleScheduleRevisionWithWitnessedReference(
 input:P5FirstCycleScheduleInput,witness:P5WitnessedFrozenReference){
 if(!input||input.evidenceTier!=="CONDITIONAL_QUERY_FILTERED_SERVICE"||
    input.horizon!=="T-6h"||!exactMatch(SHA,input.reviewedStableServiceKeySha256)||!witness||!witness.expected||
    !witness.receipt||!witness.witnessRow||!Array.isArray(input.observations))
  deny("WITNESSED_REFERENCE_SCOPE");
 const T=time(input.firstObservedNativeScheduledDepartureUtc),e=witness.expected;
 if(e.horizon!=="T-6h"||e.flightInstanceId!=="leg:g5a:"+input.reviewedStableServiceKeySha256||
    e.selectedTNativeUtc!==input.firstObservedNativeScheduledDepartureUtc||
    e.cutoffUtc!==new Date(T-LAG["T-6h"]).toISOString())
  deny("WITNESSED_REFERENCE_SCOPE");
 const proof=verifyP5Stage24WitnessedFrozenT(witness.witnessRow,witness.receipt,e);
 const q=witness.witnessRow.source_t24_population_query_id,readback=time(proof.stage17ReadbackUtc);
 if(!exactMatch(UUID,q)||
    input.observations.some(o=>!o||!exactMatch(UUID,o.sourceQueryId)||!exactMatch(SHA,o.originalSha256)||
      o.sourceQueryId.toLowerCase()===q.toLowerCase()||
      o.originalSha256===witness.receipt.t24OriginalFidsSha256||time(o.availableAtUtc)<=readback))
  deny("WITNESSED_REFERENCE_NOT_DISTINCT_FROM_LATER_SOURCE");
 return measureP5FirstCycleScheduleRevisionCore(input,true);
}
export function measureP5FirstCycleScheduleRevision(input:P5FirstCycleScheduleInput){
 return measureP5FirstCycleScheduleRevisionCore(input,false);
}
function measureP5FirstCycleScheduleRevisionCore(input:P5FirstCycleScheduleInput,witnessedFrozenReference:boolean){
 if(!input||!exactMatch(SHA,input.reviewedManifestSha256)||
    !exactMatch(SHA,input.reviewedStableServiceKeySha256)||
    !Object.hasOwn(LAG,input.horizon)||
    !allowedId(input.operatorFlightNumber)||
    !exactMatch(/^[A-Z]{4}$/,input.originIcao)||
    !exactMatch(/^[A-Z]{4}$/,input.destinationIcao)||
    input.originIcao===input.destinationIcao||
    !["PROVIDER_NATIVE_OPERATING_LEG",
      "CONDITIONAL_QUERY_FILTERED_SERVICE"].includes(input.evidenceTier)||
    !Array.isArray(input.observations)||input.observations.length>128)
  deny("INVALID_REVIEWED_SCOPE");
 const W=time(input.assessmentWatermarkUtc);
 if(input.firstObservedNativeScheduledDepartureUtc===null)
  return response("UNKNOWN_MISSING_FIRST_SCHEDULE",input);
 const T=time(input.firstObservedNativeScheduledDepartureUtc);
 const C=T-LAG[input.horizon];
 if(W!==T+2*MS_H)deny("ASSESSMENT_WATERMARK_NOT_PREDECLARED_T_PLUS_2H");
 if(input.evidenceTier==="PROVIDER_NATIVE_OPERATING_LEG"&&
    !exactMatch(/^[A-Za-z0-9:_-]{3,160}$/,input.nativeOperatingFlightId))
  return response("UNKNOWN_OPERATING_IDENTITY_CONFLICT",input);
 if(input.evidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE"&&
    input.nativeOperatingFlightId!==null)
  deny("CONDITIONAL_CANNOT_SELF_CERTIFY_NATIVE_OPERATING_LEG");
 if(input.observations.length===0)
  return response("UNKNOWN_ASOF_SOURCE",input);
 const rows:{at:number,sched:number,queryId:string}[]=[];
 const seen=new Set<string>(),originals=new Set<string>();
 let invalidSources=0,missingSchedule=0;
 for(const o of input.observations){
  if(!o||!exactMatch(SHA,o.originalSha256)||
    !exactMatch(UUID,o.sourceQueryId)||
    !exactMatch(SHA,o.reviewedStableServiceKeySha256))
   deny("MALFORMED_SOURCE_ORIGINAL_ENVELOPE");
  const queryId=o.sourceQueryId.toLowerCase();
  if(seen.has(queryId))deny("DUPLICATE_SOURCE_QUERY");
  seen.add(queryId);
  // A second query ID cannot make one immutable original into a later
  // observation. Equal decoded bodies from two distinct source envelopes
  // remain valid; this is the response-original digest, not the body hash.
  if(originals.has(o.originalSha256))deny("DUPLICATE_SOURCE_ORIGINAL");
  originals.add(o.originalSha256);
  const a=time(o.availableAtUtc),expiry=time(o.technicalExpiryAtUtc);
  if(expiry<=a||expiry>a+24*MS_H){invalidSources++;continue;}
  if(o.reviewedStableServiceKeySha256!==input.reviewedStableServiceKeySha256||
     o.matchingServiceCount!==1||
     o.inRequestedDepartureQuery!==true||
     o.operatorFlightNumber!==input.operatorFlightNumber||
     o.originIcao!==input.originIcao||
     o.destinationIcao!==input.destinationIcao||
     (input.evidenceTier==="PROVIDER_NATIVE_OPERATING_LEG"&&
       (o.reviewerScope!=="PROVIDER_NATIVE_OPERATING_LEG"||
        o.nativeOperatingFlightId!==input.nativeOperatingFlightId))||
     (input.evidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE"&&
       (o.reviewerScope!=="QUERY_FILTERED_SCOPE_UNVERIFIED"||
        o.nativeOperatingFlightId!==null)))
   return response("UNKNOWN_OPERATING_IDENTITY_CONFLICT",input);
  if(a>W)continue;
  if(o.scheduledDepartureUtc===null){missingSchedule++;continue;}
  const scheduled=time(o.scheduledDepartureUtc);
  rows.push({at:a,sched:scheduled,queryId});
 }
 if(!rows.length)
  return response(invalidSources?
    "UNKNOWN_SOURCE_INVALID_OR_EXPIRED":"UNKNOWN_SCHEDULE_VALUE",input,
    {invalidSourceCount:invalidSources,missingScheduleCount:missingSchedule});
 rows.sort((a,b)=>a.at-b.at||a.queryId.localeCompare(b.queryId));
 // Conflicting versions at the identical source availability timestamp
 // cannot be sorted into a favorable negative label.
 for(let i=1;i<rows.length;i++)
  if(rows[i].at===rows[i-1].at&&rows[i].sched!==rows[i-1].sched)
   return response("UNKNOWN_SCHEDULE_VALUE",input);
 if((!witnessedFrozenReference&&rows[0].sched!==T)||rows[0].at>C)
  return response("UNKNOWN_ASOF_SOURCE",input);
 const before=rows.filter(x=>x.at<=C);
 if(!before.length)return response("UNKNOWN_ASOF_SOURCE",input);
 const after=rows.filter(x=>x.at>C&&x.at<=W);
 if(!after.length)
  return response("UNKNOWN_POST_WATERMARK_SOURCE",input,
   {asofSourceCount:before.length,postCutoffSourceCount:0});
 const baseline=before.at(-1)!,last=after.at(-1)!;
 const revisionMinutes=(last.sched-baseline.sched)/60000;
 if(!Number.isFinite(revisionMinutes))deny("INVALID_REVISION_ARITHMETIC");
 return response(Math.abs(revisionMinutes)>=15?
  "OBSERVED_REVISION_GE_15_MIN":"OBSERVED_REVISION_LT_15_MIN",
  input,{
   scheduledRevisionMinutes:revisionMinutes,
   revisionMagnitudeMinutes:Math.abs(revisionMinutes),
   primaryBinaryOutcome:Math.abs(revisionMinutes)>=15?1:0,
   predictionCutoffUtc:new Date(C).toISOString(),
   fixedAssessmentWatermarkUtc:new Date(W).toISOString(),
   asofSourceCount:before.length,postCutoffSourceCount:after.length,
   sourceObservationCount:rows.length,
   outcomeIsProviderReportedScheduleRevisionNotPhysicalDelay:true
  });
}
export interface P5FirstCycleMetricPlan{
 schema:"v39.phase5.first-cycle-model-outcome-metric-plan.v1";
 endpoint:"PROVIDER_SCHEDULE_REVISION_ABS_GE_15_MIN";
 horizon:"T-6h";
 assessment:"FIRST_T_PLUS_2H";
 metric:"BRIER_SCORE";
 comparator:"TRAIN_ONLY_HISTORICAL_PREVALENCE";
 split:"CHRONOLOGICAL_BATCH_DAY_1_20_TRAIN_21_25_VALID_26_31_TEST";
 secondaryMetrics:readonly string[];
}
export function auditP5FirstCycleMetricPlan(p:P5FirstCycleMetricPlan){
 if(!p||p.schema!=="v39.phase5.first-cycle-model-outcome-metric-plan.v1"||
    p.endpoint!=="PROVIDER_SCHEDULE_REVISION_ABS_GE_15_MIN"||
    p.horizon!=="T-6h"||p.assessment!=="FIRST_T_PLUS_2H"||
    p.metric!=="BRIER_SCORE"||
    p.comparator!=="TRAIN_ONLY_HISTORICAL_PREVALENCE"||
    p.split!=="CHRONOLOGICAL_BATCH_DAY_1_20_TRAIN_21_25_VALID_26_31_TEST"||
    !Array.isArray(p.secondaryMetrics)||
    p.secondaryMetrics.some(s=>!["LOG_LOSS","ECE_15_BINS","AUROC_WHEN_BOTH_CLASSES_PRESENT",
      "PROVIDER_STATUS_REPORTED","REVISION_SIGNED_MINUTES_EXPLORATORY"].includes(s))||
    p.secondaryMetrics.includes("ACTUAL_WHEELS_OFF_MAE"))
  deny("METRIC_TARGET_INCOMPATIBLE_OR_UNFROZEN");
 return {
  status:"PROSPECTIVE_METRIC_CONTRACT_STRUCTURALLY_VALID_NOT_FREEZE",
  headlineMetric:"BRIER_SCORE",primaryHorizon:"T-6h",
  primaryIsPhysicalDepartureDelay:false,
  original2MinuteMaeImprovementThresholdApplicable:false,
  trainingBaselineUsesHeldoutTestLabels:false,
  futureTestRowsObserved:false,phase5FreezePassed:false,phase6PaidGo:false
 };
}
