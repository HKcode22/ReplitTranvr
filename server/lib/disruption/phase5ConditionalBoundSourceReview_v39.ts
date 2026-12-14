/** Separate prospective schedule-service review from the actual bound SOURCE.
 * No native PRE permit, production writer, signer, provider GET or policy change.
 * The caller must supply independently authenticated prospective policy/scope;
 * this reader does not authenticate a signature merely from a digest.
 */
import {prepareP5ConditionalFidsServiceRecoveryV39,P5_CURRENT_CONDITIONAL_REVIEW_LEAD_SECONDS,type P5ConditionalRecoveryTiming} from "./phase5ConditionalFidsServiceRecovery_v39";
import type {P5Stage24ReviewedT24Receipt} from "./phase5T24WitnessedLaterHorizonGuard_v39";
import {buildP5EAlreadyMatchedMovementSupplement} from "./phase5AmendmentEFidsOriginalFeatureCompiler_v39";
import {P5_STAGE28_GROUPS} from "./phase5Stage28DedicatedRolePool_v39";
import {P5_STAGE14_BOUND_SOURCE_SQL,verifyP5Stage14SourceBindingForIndependentRead,type P5Stage14SingleFlightPrePermit} from "./phase5V0079SingleBoundFlightPreWriter_v39";
import {P5_E_BATCH_ORIGINAL_SQL,P5_E_V0079_SOURCE_READONLY_LOGIN_V39,type P5EReadOnlyPgPool} from "./phase5AmendmentEOriginalFidsReadonlyCompiler_v39";
import {P5_ACTUAL_SOURCE_ALL_MEMBERS_READONLY_SQL,type P5ActualSourceCandidateScope} from "./phase5ActualSourceNativeFlightCandidateAudit_v39";
type ReviewScope={
 source:P5ActualSourceCandidateScope;protocolSha256:string;ownerProspectiveSeparateTierApproved:true;
 frozenStudyStartUtc:string;policyEffectiveUtc:string;minimumReviewLeadSeconds:number;
 expectedPopulationQueryId:string;expectedResponseSha256:string;expectedDecodedBodySha256:string;
 expectedLocalFrom:string;expectedLocalTo:string;
 expectedServiceWindowStartUtc?:string;expectedServiceWindowEndUtc?:string;
 /** From the exact protected review of this conditional protocol, never
  * inferred from a SOURCE packet, native feature policy, or rights hash. */
 externalContentUseReviewSha256?:string;
};
// Bind the review lead to the actual immutable read, not a later caller
// argument. Identity-only inventories never confer a timed review.
const authenticConditionalReads=new WeakMap<object,number|null>();
export function requireP5ActualConditionalSourceReview(value:object){if(!authenticConditionalReads.has(value))throw Error("HOLD_P5_CONDITIONAL_BOUND_ACTUAL_READ_REQUIRED");}
export function readP5ActualConditionalReviewLeadSeconds(value:object):number{
 requireP5ActualConditionalSourceReview(value);
 const lead=authenticConditionalReads.get(value);
 if(typeof lead!=="number"||!Number.isSafeInteger(lead)||lead<120||lead>3600)throw Error("HOLD_P5_CONDITIONAL_BOUND_ACTUAL_TIMED_READ_REQUIRED");
 return lead;
}
const SHA=/^[a-f0-9]{64}$/;
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const hold=(why:string):never=>{throw Error("HOLD_P5_CONDITIONAL_BOUND_"+why);};
const stamp=(x:unknown)=>{
 const n=x instanceof Date?x.getTime():typeof x==="string"?Date.parse(x):NaN;
 if(!Number.isFinite(n))hold("CLOCK");
 return new Date(n).toISOString();
};
const ms=(x:unknown)=>Date.parse(stamp(x));
const maybeMs=(x:unknown)=>x instanceof Date?x.getTime():typeof x==="string"?Date.parse(x):NaN;
export function prepareP5BoundConditionalServiceReview(s:ReviewScope,rows:readonly Record<string,unknown>[],originals:readonly Record<string,unknown>[],clock:Date|string,timing?:P5ConditionalRecoveryTiming){
 const q=s?.source;
 if(!q||s.ownerProspectiveSeparateTierApproved!==true||![q.manifestSha256,q.queryDigestSha256,q.reviewedReleaseSha256,q.rightsReviewSha256,q.providerContractSha256,q.earlyDrawSha256,s.protocolSha256,s.expectedResponseSha256,s.expectedDecodedBodySha256].every(x=>SHA.test(x??""))||
 !UUID.test(s.expectedPopulationQueryId??"")||!q.plannedRequestUtc||!Number.isSafeInteger(q.runDayIndex)||q.runDayIndex<1||q.runDayIndex>31||
 !["HUB","MID_A","MID_B","REGIONAL"].includes(q.slot)||!["T-24h","T-6h","T-90m"].includes(q.horizon)||
 !/^[A-Z]{4}$/.test(q.airportIcao??"")||!/^\d{1,20}$/.test(q.expectedSourceGithubRunId??"")||
 !s.expectedLocalFrom||!s.expectedLocalTo||rows.length!==1||originals.length!==1)hold("EXACT_SCOPE");
 const o=rows[0],r=originals[0],p=r.raw_payload as Record<string,any>|null;
 if(o.manifest_sha256!==q.manifestSha256||Number(o.run_day_index)!==q.runDayIndex||o.slot_id!==q.slot||o.horizon!==q.horizon||
 o.airport_icao!==q.airportIcao||o.fids_airport_icao!==q.airportIcao||o.state!=="ACTIVE"||
 o.github_run_id!==q.expectedSourceGithubRunId||o.attempt_run_id!==q.expectedSourceGithubRunId||
 o.early_draw_sha256!==q.earlyDrawSha256||o.reviewed_release_sha256!==q.reviewedReleaseSha256||
 o.rights_review_sha256!==q.rightsReviewSha256||o.bound_rights!==q.rightsReviewSha256||r.binding_rights!==q.rightsReviewSha256||
 o.provider_contract_sha256!==q.providerContractSha256||o.original_current!==true||r.raw_expired_at_utc!==null||
 o.population_query_id!==s.expectedPopulationQueryId||r.population_query_id!==s.expectedPopulationQueryId||
 o.original_response_hash!==s.expectedResponseSha256||o.fids_response_hash!==s.expectedResponseSha256||r.stored_response_hash!==s.expectedResponseSha256||
 r.decoded_original_body_sha256!==s.expectedDecodedBodySha256||p?.originalDecodedEntityBodyEvidence?.bodySha256!==s.expectedDecodedBodySha256||
 p?.fidsRequestContract?.openapiSha256!==q.providerContractSha256||p?.fidsRequestContract?.fromLocal!==s.expectedLocalFrom||
 p?.fidsRequestContract?.toLocal!==s.expectedLocalTo)hold("ORIGINAL_BINDING");
 const n=ms(clock),res=ms(o.reserved_at),ret=ms(o.fids_retrieval_utc),persist=ms(o.raw_persisted_at_utc),avail=ms(o.source_available),bound=ms(o.bound_at_utc),exp=ms(o.source_expires_at_utc);
 if((s.expectedServiceWindowStartUtc!==undefined&&ms(o.service_window_start_utc)!==ms(s.expectedServiceWindowStartUtc))||
    (s.expectedServiceWindowEndUtc!==undefined&&ms(o.service_window_end_utc)!==ms(s.expectedServiceWindowEndUtc)))hold("SIGNED_SOURCE_WINDOW_DRIFT");
 if(ms(q.plannedRequestUtc)>res||res>ret||ret>persist||persist>avail||avail>bound||bound>n||n>=exp||
 exp>avail+23*3600000||ms(r.raw_persisted_at_utc)!==persist||ms(r.source_expires_at_utc)!==exp)hold("SOURCE_CLOCK");
 // Bound-at (not merely retrieval/available-at) is the earliest possible
 // source eligibility; no historical forecast timestamp is reconstructed.
 return prepareP5ConditionalFidsServiceRecoveryV39(p,{
  protocolSha256:s.protocolSha256,ownerProspectiveSeparateTierApproved:true,
  manifestSha256:q.manifestSha256,runDayIndex:q.runDayIndex,sourceResponseSha256:s.expectedResponseSha256,sourceQueryId:s.expectedPopulationQueryId,
  airportIcao:q.airportIcao,frozenStudyStartUtc:s.frozenStudyStartUtc,policyEffectiveUtc:s.policyEffectiveUtc,
  plannedSourceUtc:stamp(q.plannedRequestUtc),sourceAvailableUtc:stamp(o.bound_at_utc),originalSourceAvailableUtc:stamp(o.source_available),sourceExpiresUtc:stamp(o.source_expires_at_utc),dbObservedUtc:stamp(clock),
  serviceWindowStartUtc:stamp(o.service_window_start_utc),serviceWindowEndUtc:stamp(o.service_window_end_utc),horizon:q.horizon,
  maximumStalenessSeconds:q.maxPopulationStalenessSeconds,minimumReviewLeadSeconds:s.minimumReviewLeadSeconds
 },timing);
}
/** Within one authenticated repeatable-read snapshot a later monotonic
 * clock can only remove eligible candidates. Reuse the original verified
 * decoded body and identity conflict screen; never decode it a second time
 * merely to advance the review clock. No source data crosses snapshots. */
function retainLiveConditionalCandidates(report:ReturnType<typeof prepareP5BoundConditionalServiceReview>,now:number,minimumReviewLeadSeconds:number){
 if(!report.predictionTimingReviewed)return report;
 const live=report.privateCandidates.filter(x=>ms(x.ownCutoffUtc)-now>minimumReviewLeadSeconds*1000);
 const dropped=report.privateCandidates.length-live.length;
 if(!dropped)return report;
 return Object.freeze(Object.defineProperty({...report,counts:{...report.counts,conditionalCandidates:live.length,
  identityReviewCandidates:0,lateOrStale:report.counts.lateOrStale+dropped}},
  "privateCandidates",{value:Object.freeze(live),enumerable:false})) as typeof report;
}
/** Existing Stage14 writer accepts exactly these G5A fields. This
 * does not fabricate a signed permit or an issued PRE. */
function indexConditionalStage14Members(s:ReviewScope,members:readonly Record<string,unknown>[],expectedCount:number){
 if(!Number.isSafeInteger(expectedCount)||expectedCount<0||expectedCount>2500||members.length!==expectedCount)hold("MEMBER_COUNT");
 // Only a unique identity can match. Null records permanent ambiguity; do
 // not allocate/copy arrays of repeated identities or index the same
 // immutable membership snapshot again for an elapsed reviewed subset.
 const by=new Map<string,Record<string,unknown>|null>(),memberIds=new Set<string>();
 for(const m of members){
  if(m.population_query_id!==s.expectedPopulationQueryId||m.response_hash!==s.expectedResponseSha256||m.provider_content_expired_at_utc!==null||
   typeof m.population_member_id!=="string"||!m.population_member_id)hold("MEMBER_CUSTODY");
  const memberId=String(m.population_member_id);
  if(memberIds.has(memberId))hold("DUPLICATE_POPULATION_MEMBER_ID");
  memberIds.add(memberId);
  const key=String(m.analytic_identity_id??"");
  by.set(key,by.has(key)?null:m);
 }
 return by;
}
export function matchP5ConditionalStage14Members(
 s:ReviewScope,report:ReturnType<typeof prepareP5BoundConditionalServiceReview>,
 members:readonly Record<string,unknown>[],expectedCount:number,dbClock:string,originalSourceAvailableUtc?:string){
 return matchIndexedConditionalStage14Members(s,report,indexConditionalStage14Members(s,members,expectedCount),dbClock,originalSourceAvailableUtc);
}
function matchIndexedConditionalStage14Members(
 s:ReviewScope,report:ReturnType<typeof prepareP5BoundConditionalServiceReview>,
 by:ReadonlyMap<string,Record<string,unknown>|null>,dbClock:string,originalSourceAvailableUtc?:string){
 const observed=ms(dbClock),originalAvailable=originalSourceAvailableUtc===undefined?null:ms(originalSourceAvailableUtc);
 const identityOnly=report.predictionTimingReviewed===false;
 if(originalAvailable!==null&&originalAvailable>observed)hold("MEMBER_SOURCE_CLOCK");
 const matched=[];
 let missingOrAmbiguous=0;
 for(const candidate of report.privateCandidates){
  const id=candidate.stage14ConditionalFlightInstanceId;
  if(id===null){missingOrAmbiguous++;continue;}
  const m=by.get(id);
  if(!m){missingOrAmbiguous++;continue;}
  const scheduled=maybeMs(m.dep_scheduled_utc),available=maybeMs(m.available_at);
  if(m.canonical_flight_instance_id!==id||m.source_airport_icao!==s.source.airportIcao||
    m.dep_airport_icao!==s.source.airportIcao||m.arr_airport_icao!==candidate.destinationIcao||
    m.flight_number!==candidate.operatorFlightNumber||m.scope_classification!=="unknown"||
    m.codeshare_resolution_status!=="g5a_conditional_operator_composite_no_native_id"||
    m.source_type!=="fids"||m.population_role!=="requested_airport_primary"||m.query_direction!=="Departure"||
    !Number.isFinite(scheduled)||!Number.isFinite(available)||scheduled!==ms(candidate.selectedReportedDepartureUtc)||
    (originalAvailable!==null&&available<originalAvailable)||available>observed||
    (!identityOnly&&(available>ms(candidate.ownCutoffUtc)||ms(candidate.ownCutoffUtc)-observed<=s.minimumReviewLeadSeconds*1000))){
   missingOrAmbiguous++;continue;
  }
  matched.push(Object.freeze({flightInstanceId:id,populationMemberId:String(m.population_member_id),
   expectedSourcePopulationQueryId:s.expectedPopulationQueryId,expectedSourceResponseSha256:s.expectedResponseSha256,
   identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE" as const,reviewedProtocolAmendmentSha256:s.protocolSha256,
   requireProspectiveConditionalSourceMarker:true as const,
   reviewedStableServiceKeySha256:id.slice("leg:g5a:".length),expectedOperatorFlightNumber:candidate.operatorFlightNumber,
    expectedDestinationIcao:candidate.destinationIcao,currentReportedScheduleUtc:candidate.selectedReportedDepartureUtc,
    selectedTNativeUtc:candidate.selectedForecastReferenceUtc,forecastReferenceEvidence:candidate.forecastReferenceEvidence,
    referenceT24ReceiptSha256:candidate.referenceT24ReceiptSha256,
   predictionCutoffUtc:candidate.ownCutoffUtc,sourceMemberAvailableUtc:new Date(available).toISOString(),
   observedDbClockUtc:new Date(observed).toISOString(),sourceBodySha256:s.expectedDecodedBodySha256,
   queryDigestSha256:s.source.queryDigestSha256,expectedGithubSourceRunId:s.source.expectedSourceGithubRunId,
   manifestSha256:s.source.manifestSha256,runDayIndex:s.source.runDayIndex,horizon:s.source.horizon,airportIcao:s.source.airportIcao}));
 }
 const summary={stage14MatchedMembershipCount:matched.length,missingOrAmbiguous,predictionTimingReviewed:!identityOnly,actualPreIssued:false,providerCalls:0,databaseWrites:0};
 return Object.freeze(Object.defineProperty(summary,"privateReviewProposals",{value:Object.freeze(matched),enumerable:false})) as typeof summary&{readonly privateReviewProposals:readonly (typeof matched)[number][]};
}
export async function readP5BoundConditionalServiceReview(pool:P5EReadOnlyPgPool,s:ReviewScope){
 return readBound(pool,s,false);
}
/** Bounded exact feature-page compilation only. Both identity inventory
 * and signed review retain whole-original integrity, member/ambiguity,
 * source clock and reference screens. A selected ID grants no authority. */
function exactRequestedFeatureIds(s:Pick<ReviewScope,"externalContentUseReviewSha256">,ids?:readonly string[]):ReadonlySet<string>|undefined{
 if(ids===undefined)return undefined;
 if(!Array.isArray(ids)||ids.length<1||ids.length>96||
  !SHA.test(s.externalContentUseReviewSha256??"")||
  [...ids].some(id=>typeof id!=="string"||!/^leg:g5a:[a-f0-9]{64}$/.test(id))||
  new Set(ids).size!==ids.length)hold("EXACT_FEATURE_PAGE_SCOPE");
 return new Set(ids);
}
/** Runtime-only entry: the caller has verified signed SOURCE packet bytes and
 * an actual committed-query audit. Derive decoded-body digest from the exact
 * existing immutable binding, not from the body to be verified. */
export async function readP5SignedConditionalServiceReview(pool:P5EReadOnlyPgPool,s:Omit<ReviewScope,"expectedDecodedBodySha256">&{expectedServiceWindowStartUtc:string;expectedServiceWindowEndUtc:string},reviewedT24Receipts?:readonly P5Stage24ReviewedT24Receipt[],requestedFeatureFlightIds?:readonly string[]){
 if(!s.expectedServiceWindowStartUtc||!s.expectedServiceWindowEndUtc||ms(s.expectedServiceWindowStartUtc)>=ms(s.expectedServiceWindowEndUtc))hold("SIGNED_SOURCE_WINDOW_REQUIRED");
 return readBound(pool,s,true,undefined,reviewedT24Receipts===undefined?undefined:{mode:"REVIEWED_T24_REFERENCES",receipts:reviewedT24Receipts},exactRequestedFeatureIds(s,requestedFeatureFlightIds));
}
/** Bounded unsigned discovery only. A changed current schedule cannot erase
 * the service before actual original T24 custody/witness lookup. Source
 * integrity, original signed frame, identity and retention remain required;
 * no cutoff/staleness eligibility or PRE permit follows from this result. */
export async function readP5ConditionalLaterIdentityInventory(pool:P5EReadOnlyPgPool,s:Omit<ReviewScope,"expectedDecodedBodySha256">&{expectedServiceWindowStartUtc:string;expectedServiceWindowEndUtc:string},requestedFeatureFlightIds?:readonly string[]){
 if(!["T-6h","T-90m"].includes(s?.source?.horizon)||!s.expectedServiceWindowStartUtc||!s.expectedServiceWindowEndUtc||ms(s.expectedServiceWindowStartUtc)>=ms(s.expectedServiceWindowEndUtc))hold("LATER_IDENTITY_INVENTORY_SCOPE");
 return readBound(pool,s,true,undefined,{mode:"IDENTITY_ONLY"},exactRequestedFeatureIds(s,requestedFeatureFlightIds));
}
/** Custody lookup needs exact independently matched identities, not movement
 * supplements. Keep the full original, clock, role, normalized membership
 * and ambiguity checks; leave feature extraction to the later authenticated
 * timing/permit read. This result cannot supply a feature draft or permit. */
export async function readP5ConditionalLaterCustodyIdentityPage(pool:P5EReadOnlyPgPool,s:P5SignedConditionalFeatureReadScope,requestedFlightIds:readonly string[]){
 if(!["T-6h","T-90m"].includes(s?.source?.horizon)||!s.expectedServiceWindowStartUtc||!s.expectedServiceWindowEndUtc||
    ms(s.expectedServiceWindowStartUtc)>=ms(s.expectedServiceWindowEndUtc)||!Array.isArray(requestedFlightIds))hold("LATER_IDENTITY_INVENTORY_SCOPE");
 const requested=exactRequestedFeatureIds(s,requestedFlightIds);
 if(!requested)hold("EXACT_FEATURE_PAGE_SCOPE");
 return readBound(pool,s,true,undefined,{mode:"IDENTITY_ONLY"},requested,"CUSTODY_PAGE");
}
/** Initial later-PRE planning needs the authenticated normalized member
 * identities only. The independent actual T24/standalone review will
 * reconstruct exact feature inputs after establishing its reference clock.
 * No signed review, movement draft, or permit can come from this inventory. */
export async function readP5ConditionalLaterPlanningInventory(pool:P5EReadOnlyPgPool,s:P5SignedConditionalFeatureReadScope){
 if(!["T-6h","T-90m"].includes(s?.source?.horizon)||!s.expectedServiceWindowStartUtc||!s.expectedServiceWindowEndUtc||
    ms(s.expectedServiceWindowStartUtc)>=ms(s.expectedServiceWindowEndUtc)||!SHA.test(s.externalContentUseReviewSha256??""))hold("LATER_IDENTITY_INVENTORY_SCOPE");
 return readBound(pool,s,true,undefined,{mode:"IDENTITY_ONLY"},undefined,"PLANNING_INVENTORY");
}
/** T24 discovery uses the same authenticated, timed original/member screen
 * as a full review, without compiling preliminary movement features.
 * Actual signed review still reconstructs every selected feature. */
export async function readP5ConditionalT24PlanningInventory(pool:P5EReadOnlyPgPool,s:P5SignedConditionalFeatureReadScope){
 if(s?.source?.horizon!=="T-24h"||!s.expectedServiceWindowStartUtc||!s.expectedServiceWindowEndUtc||
    ms(s.expectedServiceWindowStartUtc)>=ms(s.expectedServiceWindowEndUtc)||!SHA.test(s.externalContentUseReviewSha256??""))hold("T24_PLANNING_INVENTORY_SCOPE");
 return readBound(pool,s,true,undefined,undefined,undefined,"T24_PLANNING_INVENTORY");
}
export type P5SignedConditionalFeatureReadScope=Omit<ReviewScope,"expectedDecodedBodySha256"|"externalContentUseReviewSha256">&{
 expectedServiceWindowStartUtc:string;expectedServiceWindowEndUtc:string;externalContentUseReviewSha256:string;
};
type P5ConditionalPermitReadback={flightInstanceId:string;bundle:ReturnType<typeof buildP5EAlreadyMatchedMovementSupplement>["bundle"];
 normalizedMember:Readonly<Record<string,unknown>>;observedDbClockUtc:string;sourceExpiresAtUtc:string};
/** Offline/staged proof-reader seam. Caller must independently authenticate
 * the separate prospective SOURCE/feature policy and the exact signed
 * query packet; permit hashes or metadata alone are not that authority.
 * No new role, publisher, signing capability or retention release. */
export async function readP5ExactConditionalPermitPage(pool:P5EReadOnlyPgPool,s:P5SignedConditionalFeatureReadScope,permits:readonly P5Stage14SingleFlightPrePermit[]){
 const q=s?.source;
 if(!q||s.ownerProspectiveSeparateTierApproved!==true||!SHA.test(s.externalContentUseReviewSha256??"")||
   !s.expectedServiceWindowStartUtc||!s.expectedServiceWindowEndUtc||
   ms(s.expectedServiceWindowStartUtc)>=ms(s.expectedServiceWindowEndUtc)||
   !Number.isSafeInteger(s.minimumReviewLeadSeconds)||s.minimumReviewLeadSeconds<P5_CURRENT_CONDITIONAL_REVIEW_LEAD_SECONDS||s.minimumReviewLeadSeconds>3600||
   !Array.isArray(permits)||permits.length<1||permits.length>96)hold("EXACT_CONDITIONAL_PERMIT_PAGE_SCOPE");
 const ids=new Set<string>();
 for(const p of permits){
  if(!p||p.identityEvidenceTier!=="CONDITIONAL_QUERY_FILTERED_SERVICE"||p.requireProspectiveConditionalSourceMarker!==true||
    p.externalConditionalScheduleSourceAndUseReviewed!==true||p.externalNativeTPhysicalLegAndSourceUseReviewed!==undefined||
    p.reviewedProtocolAmendmentSha256!==s.protocolSha256||!SHA.test(p.reviewedStableServiceKeySha256??"")||
    p.flightInstanceId!=="leg:g5a:"+p.reviewedStableServiceKeySha256||ids.has(p.flightInstanceId)||
    p.manifestSha256!==q.manifestSha256||p.queryDigestSha256!==q.queryDigestSha256||
    p.expectedSourcePopulationQueryId!==s.expectedPopulationQueryId||p.expectedSourceResponseSha256!==s.expectedResponseSha256||
    p.expectedReviewedSourceRightsSha256!==q.rightsReviewSha256||p.expectedProviderContractSha256!==q.providerContractSha256||
    p.expectedReviewedReleaseSha256!==q.reviewedReleaseSha256||p.expectedEarlyDrawSha256!==q.earlyDrawSha256||
    p.expectedGithubSourceRunId!==q.expectedSourceGithubRunId||p.runDayIndex!==q.runDayIndex||p.slot!==q.slot||
    p.horizon!==q.horizon||p.airportIcao!==q.airportIcao||p.maxPopulationStalenessSeconds!==q.maxPopulationStalenessSeconds||
    p.reviewedSupplementalFeatureBundle?.externalSourceAndContentsReviewReceiptSha256!==s.externalContentUseReviewSha256)
   hold("EXACT_CONDITIONAL_PERMIT_PAGE_BINDING");
  ids.add(p.flightInstanceId);
 }
 const receipts=permits.flatMap(p=>p.reviewedT24WitnessReceipt?[p.reviewedT24WitnessReceipt]:[]);
 return readBound(pool,s,true,permits,receipts.length?{mode:"REVIEWED_T24_REFERENCES",receipts}:undefined);
}
async function readBound(pool:P5EReadOnlyPgPool,input:Omit<ReviewScope,"expectedDecodedBodySha256">&{expectedDecodedBodySha256?:string},signed:boolean,
 permits?:readonly P5Stage14SingleFlightPrePermit[],timing?:P5ConditionalRecoveryTiming,requestedFeatureIds?:ReadonlySet<string>,identityOnly?:"CUSTODY_PAGE"|"PLANNING_INVENTORY"|"T24_PLANNING_INVENTORY"){
 const custodyIdentityOnly=identityOnly==="CUSTODY_PAGE",planningIdentityOnly=identityOnly==="PLANNING_INVENTORY",
  t24PlanningOnly=identityOnly==="T24_PLANNING_INVENTORY";
 if(identityOnly&&(!signed||permits!==undefined||
  (t24PlanningOnly?(input.source.horizon!=="T-24h"||timing!==undefined||requestedFeatureIds!==undefined||!SHA.test(input.externalContentUseReviewSha256??"")):
   (timing?.mode!=="IDENTITY_ONLY"||(custodyIdentityOnly&&!requestedFeatureIds)||
    (planningIdentityOnly&&(requestedFeatureIds!==undefined||!SHA.test(input.externalContentUseReviewSha256??"")))))))hold(t24PlanningOnly?"T24_PLANNING_INVENTORY_SCOPE":"LATER_IDENTITY_INVENTORY_SCOPE");
 if(input.externalContentUseReviewSha256!==undefined&&(!signed||!SHA.test(input.externalContentUseReviewSha256)))hold("CONDITIONAL_FEATURE_REVIEW_SCOPE");
 const c=await pool.connect();let beginAttempted=false,closed=false,commitAttempted=false,discard=false;
 try{
  beginAttempted=true;await c.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='15s'; SET LOCAL lock_timeout='2000ms'");
  const g=(await c.query("SELECT session_user::text AS login,current_user::text AS actor,current_database() AS db,current_setting('server_version_num')::integer AS version,current_setting('transaction_read_only') AS ro,NOT pg_is_in_recovery() AS primary")).rows;
  // The commissioned Stage28 pool authenticates the dedicated login, then
  // SET ROLEs to the existing restricted SOURCE group, not to the login.
  if(g.length!==1||g[0].login!==P5_E_V0079_SOURCE_READONLY_LOGIN_V39||g[0].actor!==P5_STAGE28_GROUPS.source||
    g[0].db!=="neondb"||Number(g[0].version)<160000||Number(g[0].version)>=170000||!Number.isFinite(Number(g[0].version))||
    g[0].ro!=="on"||g[0].primary!==true)hold("ROLE");
  const q=input.source,params=[q.manifestSha256,q.queryDigestSha256];
  const boundSql=signed?P5_STAGE14_BOUND_SOURCE_SQL.replace("b.normalized_members_count,b.bound_at_utc,","b.normalized_members_count,b.bound_at_utc,b.decoded_original_body_sha256,"):P5_STAGE14_BOUND_SOURCE_SQL;
  if(signed&&boundSql===P5_STAGE14_BOUND_SOURCE_SQL)hold("BINDING_QUERY_CONTRACT");
  const rows=(await c.query(boundSql,params)).rows;
  const o=rows[0];
  const bodyHash=signed?o?.decoded_original_body_sha256:input.expectedDecodedBodySha256;
  if(typeof bodyHash!=="string"||!SHA.test(bodyHash)||
    (signed&&o?.conditional_source_protocol_sha256!==input.protocolSha256))return hold("SIGNED_SOURCE_MARKER_OR_BODY_BINDING");
  const s:ReviewScope={...input,expectedDecodedBodySha256:bodyHash};
  if(rows.length!==1||!o||s.ownerProspectiveSeparateTierApproved!==true||!SHA.test(s.protocolSha256??"")||
    !q.plannedRequestUtc||ms(s.policyEffectiveUtc)>ms(q.plannedRequestUtc)||o.manifest_sha256!==q.manifestSha256||
    Number(o.run_day_index)!==q.runDayIndex||o.slot_id!==q.slot||o.horizon!==q.horizon||o.airport_icao!==q.airportIcao||
    o.state!=="ACTIVE"||o.github_run_id!==q.expectedSourceGithubRunId||o.attempt_run_id!==q.expectedSourceGithubRunId||
    o.rights_review_sha256!==q.rightsReviewSha256||o.bound_rights!==q.rightsReviewSha256||o.reviewed_release_sha256!==q.reviewedReleaseSha256||
    o.provider_contract_sha256!==q.providerContractSha256||o.early_draw_sha256!==q.earlyDrawSha256||o.original_current!==true||
    o.population_query_id!==s.expectedPopulationQueryId||o.original_response_hash!==s.expectedResponseSha256||o.fids_response_hash!==s.expectedResponseSha256)hold("ORIGINAL_SCOPE_OR_EXPIRY");
  const initial=(await c.query("SELECT clock_timestamp() AS at")).rows;
  if(initial.length!==1||ms(o.source_expires_at_utc)<=ms(initial[0].at)+30000)hold("ORIGINAL_SCOPE_OR_EXPIRY");
  const initialMs=ms(initial[0].at);
  if(signed&&(ms(o.service_window_start_utc)!==ms(s.expectedServiceWindowStartUtc)||ms(o.service_window_end_utc)!==ms(s.expectedServiceWindowEndUtc)))hold("SIGNED_SOURCE_WINDOW_DRIFT");
  // Existing reader SQL plus a fresh retention fence before retrieving raw.
  const sql=P5_E_BATCH_ORIGINAL_SQL.replace("AND r.raw_payload IS NOT NULL","AND b.source_expires_at_utc>clock_timestamp()+interval '30 seconds' AND r.raw_payload IS NOT NULL");
  if(sql===P5_E_BATCH_ORIGINAL_SQL)hold("QUERY_CONTRACT");
  const originals=(await c.query(sql,[...params,s.expectedPopulationQueryId])).rows;
  if(signed){
   const raw=originals[0]?.raw_payload as Record<string,any>|undefined;
   const marker=raw?.fidsRequestContract?.phase5ConditionalService;
   if(originals.length!==1||marker?.protocolSha256!==s.protocolSha256||marker?.cohortStartUtc!==s.frozenStudyStartUtc)
    hold("SIGNED_ORIGINAL_COHORT_MARKER_DRIFT");
  }
  const z=(await c.query("SELECT clock_timestamp() AS at")).rows;
  if(z.length!==1||ms(z[0].at)<initialMs)hold("ORIGINAL_READ_CLOCK_MOVED_BACKWARD");
  const originalReport=prepareP5BoundConditionalServiceReview(s,rows,originals,stamp(z[0].at),timing);
  const members=(await c.query(P5_ACTUAL_SOURCE_ALL_MEMBERS_READONLY_SQL,[s.expectedPopulationQueryId])).rows;
  const fresh=(await c.query("SELECT clock_timestamp() AS at")).rows;
  if(fresh.length!==1||ms(fresh[0].at)<ms(z[0].at)||ms(fresh[0].at)>=ms(o.source_expires_at_utc))hold("FRESH_MEMBER_CLOCK");
  // The immutable SOURCE and reference checks were performed once. Clock
  // advance can only remove candidates, including at the exact lead edge.
  const finalReport=retainLiveConditionalCandidates(originalReport,ms(fresh[0].at),s.minimumReviewLeadSeconds);
  const memberIndex=indexConditionalStage14Members(s,members,Number(o.normalized_members_count));
  const memberReview=matchIndexedConditionalStage14Members(s,finalReport,memberIndex,stamp(fresh[0].at),stamp(o.source_available));
  // A requested member may cross its lead edge during the membership query,
  // before the later feature-clock partition. Only inspect such members in
  // the same immutable snapshot, using the original-read clock to prove
  // that their stored availability and lead could support the already
  // signed review. This is omission evidence, never a live proposal.
  const earlierElapsedProposals: (typeof memberReview.privateReviewProposals)[number][]=[];
  const earlierElapsedIds=new Set<string>();
  const originalReadClock=stamp(z[0].at);
  if(requestedFeatureIds&&originalReport.predictionTimingReviewed&&originalReport!==finalReport){
   const elapsedCandidates=originalReport.privateCandidates.filter(x=>
    x.stage14ConditionalFlightInstanceId!==null&&requestedFeatureIds.has(x.stage14ConditionalFlightInstanceId)&&
    ms(x.ownCutoffUtc)-ms(fresh[0].at)<=s.minimumReviewLeadSeconds*1000);
   if(elapsedCandidates.length){
    const elapsedReport=Object.freeze(Object.defineProperty({...originalReport},"privateCandidates",
     {value:Object.freeze(elapsedCandidates),enumerable:false})) as typeof originalReport;
    const earlier=matchIndexedConditionalStage14Members(s,elapsedReport,memberIndex,originalReadClock,stamp(o.source_available));
    for(const m of earlier.privateReviewProposals){
     earlierElapsedIds.add(m.flightInstanceId);
     // Report the actual member observation, not the earlier validation
     // bound. No permit can be emitted from this private omitted subset.
     earlierElapsedProposals.push(Object.freeze({...m,observedDbClockUtc:stamp(fresh[0].at)}));
    }
   }
  }
  // F027/C002: reuse the existing feature dictionary, but only from the
  // actual decoded original index independently matched to its stored G5A
  // member. No native claim, new field, network request, or permanent copy.
  const featureDrafts=[];
  if(s.externalContentUseReviewSha256&&!identityOnly){
   const p=originals[0].raw_payload as Record<string,any>;
   const byId=new Map(originalReport.privateCandidates.map(x=>[x.stage14ConditionalFlightInstanceId,x]));
   const selectedIds=permits?new Set(permits.map(x=>x.flightInstanceId)):requestedFeatureIds??null;
   for(const m of [...memberReview.privateReviewProposals,...earlierElapsedProposals]){
    if(selectedIds&&!selectedIds.has(m.flightInstanceId))continue;
    const candidate=byId.get(m.flightInstanceId);
    if(!candidate||!Number.isSafeInteger(candidate.sourceIndex)||candidate.sourceIndex<0||candidate.sourceIndex>=p.departures.length)return hold("CONDITIONAL_FEATURE_MATCH_DRIFT");
    const compiled=buildP5EAlreadyMatchedMovementSupplement({flightInstanceId:m.flightInstanceId,populationQueryId:m.expectedSourcePopulationQueryId,
     expectedBoundV0079ResponseHash:m.expectedSourceResponseSha256,externallyReviewedSourceAndContentsSha256:s.externalContentUseReviewSha256},
     p.departures[candidate.sourceIndex],stamp(p.fetchedAtUtc),m.sourceMemberAvailableUtc);
    featureDrafts.push(Object.freeze({flightInstanceId:m.flightInstanceId,identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE" as const,
     reviewedProtocolSha256:s.protocolSha256,compiled,physicalGateOutCertified:false as const,sourceBodyAndCanonicalEnvelopeIntegrityVerified:true as const}));
   }
  }
  // Feature extraction also consumes time; do not return late drafts.
  const end=featureDrafts.length?(await c.query("SELECT clock_timestamp() AS at")).rows:fresh;
  if(end.length!==1||ms(end[0].at)<ms(fresh[0].at)||ms(end[0].at)>=ms(o.source_expires_at_utc))hold("FRESH_FEATURE_CLOCK");
  // F033: candidate summaries, member proposals and feature drafts must
  // describe the same final database clock. The earlier authenticated raw
  // match remains valid; time can only remove candidates, never add any.
  const endClock=stamp(end[0].at),endMs=ms(endClock);
  const liveReport=retainLiveConditionalCandidates(finalReport,endMs,s.minimumReviewLeadSeconds);
  let liveMemberReview=memberReview;
  if(endClock!==stamp(fresh[0].at)){
   // All custody, identity and availability checks already succeeded at
   // the earlier member clock in this same immutable snapshot. Advancing
   // the clock may remove an expiring proposal, never admit a member
   // rejected earlier (which has no independently matched feature draft).
   const liveProposals=memberReview.privateReviewProposals
    .filter(m=>!liveReport.predictionTimingReviewed||ms(m.predictionCutoffUtc)-endMs>s.minimumReviewLeadSeconds*1000)
    .map(m=>Object.freeze({...m,observedDbClockUtc:endClock}));
   liveMemberReview=Object.freeze(Object.defineProperty({...memberReview,
    stage14MatchedMembershipCount:liveProposals.length,
    missingOrAmbiguous:liveReport.privateCandidates.length-liveProposals.length},
    "privateReviewProposals",{value:Object.freeze(liveProposals),enumerable:false})) as typeof memberReview;
  }
  const liveIds=new Set(liveMemberReview.privateReviewProposals.map(m=>m.flightInstanceId));
  const liveDrafts=featureDrafts.filter(x=>liveIds.has(x.flightInstanceId));
  // Retain only requested matches lost at a proven lead edge within this
  // actual read. Earlier member-query losses must also prove availability
  // at the original-read clock in the same snapshot. Neither subset is a
  // live candidate or a way to reconstruct missing or corrupt membership.
  const elapsedFeaturePairs=[];
  if(requestedFeatureIds&&featureDrafts.length!==liveDrafts.length){
   const earlier=new Map([...memberReview.privateReviewProposals,...earlierElapsedProposals].map(m=>[m.flightInstanceId,m]));
   for(const draft of featureDrafts){
    if(liveIds.has(draft.flightInstanceId))continue;
    const proposal=earlier.get(draft.flightInstanceId);
    if(!proposal)return hold("CONDITIONAL_FEATURE_MATCH_DRIFT");
    const validationClockUtc=earlierElapsedIds.has(draft.flightInstanceId)?originalReadClock:proposal.observedDbClockUtc;
    if(!finalReport.predictionTimingReviewed||
       ms(validationClockUtc)>ms(proposal.observedDbClockUtc)||
       ms(proposal.predictionCutoffUtc)-ms(validationClockUtc)<=s.minimumReviewLeadSeconds*1000||
       ms(proposal.predictionCutoffUtc)-endMs>s.minimumReviewLeadSeconds*1000)return hold("CONDITIONAL_FEATURE_MATCH_DRIFT");
    elapsedFeaturePairs.push(Object.freeze({proposal,draft,validationClockUtc}));
   }
  }
  let privatePermitReadbacks:readonly P5ConditionalPermitReadback[]|null=null;
  if(permits){
   const byDraft=new Map(liveDrafts.map(x=>[x.flightInstanceId,x]));
   const byProposal=new Map(liveMemberReview.privateReviewProposals.map(x=>[x.flightInstanceId,x]));
   const byMember=new Map(members.map(x=>[String(x.population_member_id),x]));
   privatePermitReadbacks=Object.freeze(permits.map(p=>{
    const proposal=byProposal.get(p.flightInstanceId),draft=byDraft.get(p.flightInstanceId);
    if(!proposal||!draft||proposal.expectedOperatorFlightNumber!==p.expectedOperatorFlightNumber||
     proposal.expectedDestinationIcao!==p.expectedDestinationIcao||proposal.selectedTNativeUtc!==p.selectedTNativeUtc)
     return hold("EXACT_CONDITIONAL_PERMIT_MEMBER_NO_LONGER_ELIGIBLE");
    const member=byMember.get(proposal.populationMemberId);
    if(!member)return hold("EXACT_CONDITIONAL_PERMIT_MEMBER_NO_LONGER_ELIGIBLE");
    const v=verifyP5Stage14SourceBindingForIndependentRead(p,o,[member],new Date(endMs));
    if(v.cutoffUtc!==proposal.predictionCutoffUtc||ms(v.sourceExpiresAtUtc)!==ms(o.source_expires_at_utc))
     return hold("EXACT_CONDITIONAL_PERMIT_CLOCK_DRIFT");
    return Object.freeze({flightInstanceId:p.flightInstanceId,bundle:draft.compiled.bundle,
     normalizedMember:Object.freeze({...member}),observedDbClockUtc:endClock,sourceExpiresAtUtc:v.sourceExpiresAtUtc});
   }));
  }
  commitAttempted=true;await c.query("COMMIT");closed=true;
  const out={report:liveReport,memberReview:liveMemberReview,observedDbClockUtc:endClock,
    conditionalFeatureReview:{status:t24PlanningOnly?"CONDITIONAL_T24_PLANNING_IDENTITIES_NO_FEATURE_DRAFTS":planningIdentityOnly?"CONDITIONAL_PLANNING_IDENTITIES_NO_FEATURE_DRAFTS":custodyIdentityOnly?"CONDITIONAL_CUSTODY_IDENTITY_ONLY_NO_FEATURE_DRAFTS":!finalReport.predictionTimingReviewed?"CONDITIONAL_IDENTITY_FEATURE_DRAFTS_NOT_PRE_ELIGIBLE":s.externalContentUseReviewSha256?"CONDITIONAL_FEATURE_DRAFTS_NOT_SIGNED":"NO_CONDITIONAL_FEATURE_USE_SCOPE",
     predictionTimingReviewed:finalReport.predictionTimingReviewed,
    featureDraftCount:liveDrafts.length,lateDraftCount:featureDrafts.length-liveDrafts.length,
    ...((planningIdentityOnly||t24PlanningOnly)?{planningIdentityCount:liveMemberReview.privateReviewProposals.length,featureCompilationScope:"PLANNING_IDENTITY_ONLY_FULL_ORIGINAL_SCREEN" as const}:{}),
    ...(requestedFeatureIds?{featureCompilationScope:custodyIdentityOnly?"CUSTODY_IDENTITY_ONLY_FULL_ORIGINAL_SCREEN" as const:"EXACT_REQUESTED_PAGE_FULL_ORIGINAL_SCREEN" as const,requestedFeatureCount:requestedFeatureIds.size,compiledBeforeFinalClockCount:featureDrafts.length}:{}),
    evidencedFidsFields:liveDrafts.reduce((n,x)=>n+x.compiled.evidencedFidsFields,0),
    missingFidsFields:liveDrafts.reduce((n,x)=>n+x.compiled.missingFidsFields.length,0),actualPreIssued:false,providerCalls:0,databaseWrites:0}};
  const result=Object.freeze(Object.defineProperties(out,{privateFeatureDrafts:{value:Object.freeze(liveDrafts),enumerable:false},
   privateElapsedFeaturePairs:{value:Object.freeze(elapsedFeaturePairs),enumerable:false},
   // A requested normalized identity that exists but did not match the
   // authenticated original is not a clean absent-from-SOURCE page.
   privateRequestedStoredMemberCount:{value:requestedFeatureIds?[...requestedFeatureIds].filter(id=>memberIndex.has(id)).length:null,enumerable:false},
   privatePermitReadbacks:{value:privatePermitReadbacks,enumerable:false},
   privateSourceExpiresAtUtc:{value:stamp(o.source_expires_at_utc),enumerable:false},privateOriginalSourceAvailableAtUtc:{value:stamp(o.source_available),enumerable:false},privateSourceBoundAtUtc:{value:stamp(o.bound_at_utc),enumerable:false}})) as typeof out&{
   readonly privateFeatureDrafts:readonly (typeof featureDrafts)[number][];readonly privateElapsedFeaturePairs:readonly (typeof elapsedFeaturePairs)[number][];readonly privatePermitReadbacks:readonly P5ConditionalPermitReadback[]|null;
   readonly privateRequestedStoredMemberCount:number|null;
   readonly privateSourceBoundAtUtc:string;readonly privateSourceExpiresAtUtc:string;readonly privateOriginalSourceAvailableAtUtc:string};
  authenticConditionalReads.set(result,liveReport.predictionTimingReviewed?s.minimumReviewLeadSeconds:null);return result;
 }finally{
  try{if(beginAttempted&&!closed){discard=commitAttempted;try{await c.query("ROLLBACK")}catch{discard=true;hold("TRANSACTION_CLEANUP_UNACKNOWLEDGED")}}}
  finally{(c as typeof c&{release(destroy?:boolean):void}).release(discard)}
 }
}
