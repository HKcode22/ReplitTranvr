/** Actual conditional receipt producers. PRE uses the existing independent
 * SOURCE read; POST rereads a committed V0083 original and V0115 Packet B.
 * No provider call, reservation, raw reconstruction, or native target write. */
import {createHash,type KeyObject} from "node:crypto";
import type {Pool} from "pg";
import {readP5SignedConditionalServiceReview,requireP5ActualConditionalSourceReview,type P5SignedConditionalFeatureReadScope} from "./phase5ConditionalBoundSourceReview_v39";
import {readP6ConditionalSchedulePolicyFromEnv,readP6ConditionalSchedulePolicy,signP6ProspectiveConditionalPreReceiptIfRetained,verifyP6ProspectiveConditionalPreReceipt,assertP6ConditionalPreReceiptMatchesPermit,signP6CommittedConditionalPostReceipt,conditionalScheduleReceiptSha256,conditionalScheduleClock,type P6ConditionalScheduleReceiptTrust,type P6ConditionalPostReceipt} from "./phase6ConditionalScheduleReceipts_v39";
import type {P5ConditionalScheduleWire} from "./phase5ConditionalSignedSchedulePair_v39";
import {auditP5ConditionalPostActualT6Batch,verifyP5FuturePostReviewedFrame} from "./phase5V0083FuturePostOriginalDb_v39";
import {auditP6ActualPostOutcomeObservability,type P6PostCommittedScope,type P6PostPreservationAnchor,type P6PostOriginalReadback} from "./phase6ActualPostOutcomeObservability_v39";
import {readP6ConditionalPostT24WitnessPage} from "./phase6LaterT24EvidenceBatchReadOnly_v39";
import {readPhase7ConditionalT6ScopedGroup} from "./phase7PostScopedGroup_v39";
import type {Phase7DerivedReleaseContract} from "./phase6DerivedTrainingReleaseContract_v39";
import type {Phase7ReviewedTransformationProfile} from "./phase7ReviewedSourceTransformation_v39";
import type {P5Stage14SingleFlightPrePermit} from "./phase5V0079SingleBoundFlightPreWriter_v39";
import type {P5WitnessedFrozenReference} from "./phase5ProspectiveProviderScheduleRevisionPrimary_v39";
import {hashPhase7DurableCandidate as hash} from "./phase7DurableDerivedBundleCandidate_v39";
import {readP7RestrictedSourceClock} from "./phase7ExactSourcePreProofProducer_v39";
import {inspectP5ConditionalRoute,p5ConditionalPositiveOperator,p5ConditionalPositiveServiceCounts,p5ConditionalProviderIdAbsent,p5ConditionalServiceRouteKey,p5ConditionalStage14Id,p5ExplicitProviderUtcInstant} from "./phase5ConditionalServiceIdentity_v39";
const hold=(s:string):never=>{throw Error("HOLD_P6_CONDITIONAL_PRODUCER_"+s)};
const at=conditionalScheduleClock,sha=(x:Buffer)=>createHash("sha256").update(x).digest("hex");
type ActualPre=Awaited<ReturnType<typeof readP5SignedConditionalServiceReview>>;
/** Called in the existing independent lane before the signed PRE packet is
 * constructed. Missing commissioning or lawful retention that covers PRE
 * but not the optional paired outcome leaves ordinary eligible PRE intact. */
export function issueP6ConditionalPreReceiptFromActualRead(env:NodeJS.ProcessEnv,signer:KeyObject,scope:P5SignedConditionalFeatureReadScope,
 actual:ActualPre,flightInstanceId:string,permit:P5Stage14SingleFlightPrePermit):P5ConditionalScheduleWire|undefined{
 if(env.P6_CONDITIONAL_POST_RECEIPTS_APPROVED!=="1"){
  if(env.P6_CONDITIONAL_POST_POLICY_BASE64||env.P6_CONDITIONAL_POST_POLICY_SHA256)hold("PARTIAL_COMMISSIONING");
  return undefined;
 }
 if(scope.source.horizon!=="T-6h"||!permit.reviewedT24WitnessReceipt)return undefined;
 requireP5ActualConditionalSourceReview(actual);
 const {policy,policySha256}=readP6ConditionalSchedulePolicyFromEnv(env),m=actual.memberReview.privateReviewProposals.filter(v=>v.flightInstanceId===flightInstanceId);
 if(m.length!==1||policy.reviewedCodeSha!==env.V39_P5_APPROVED_CODE_SHA||permit.reviewedStandaloneLaterNoT24||
  env.AERODATABOX_API_KEY||env.RAPIDAPI_KEY||env.DATABASE_URL||env.P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64||
  env.P6_PRIVATE_PUBLISHER_DATABASE_URL||env.P5_V39_PRE_DATABASE_URL||env.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_APPROVED!=="1")hold("INDEPENDENT_PRE_SCOPE");
 const v=m[0],q=scope.source;
 return signP6ProspectiveConditionalPreReceiptIfRetained(policy,policySha256,{schema:"v39.phase6.conditional-schedule-pre-review.v2",policySha256,
  observation:{schema:"v39.phase5.conditional-schedule-receipt.v1",lane:"PRE",manifestSha256:q.manifestSha256,protocolSha256:scope.protocolSha256,
   rightsSha256:q.rightsReviewSha256,runDayIndex:q.runDayIndex,serviceKey:flightInstanceId,operatorFlightNumber:v.expectedOperatorFlightNumber,
   originIcao:q.airportIcao,destinationIcao:v.expectedDestinationIcao,sourceQueryId:scope.expectedPopulationQueryId,sourceResponseSha256:scope.expectedResponseSha256,
   sourceBodySha256:v.sourceBodySha256,sourceAvailableUtc:actual.privateOriginalSourceAvailableAtUtc,sourceExpiresUtc:actual.privateSourceExpiresAtUtc,
   sourcePlannedUtc:q.plannedRequestUtc!,reviewedAtUtc:actual.observedDbClockUtc,scheduledDepartureUtc:v.currentReportedScheduleUtc,
   firstScheduledDepartureUtc:v.selectedTNativeUtc,horizon:"T-6h",preIssueReceiptSha256:null,preIssuedUtc:null,postReservationSha256:null,
   positiveOperatorUnique:true,nativeOperatingLegCertified:false,t24WitnessReceiptSha256:permit.reviewedT24WitnessReceipt.receiptSha256},
  sourceScope:{queryDigestSha256:q.queryDigestSha256,frameSha256:permit.reviewedFrameSha256,configSha256:permit.reviewedConfigSha256,
   selectedTVersion:permit.selectedTConfig.milestone+":"+permit.selectedTConfig.version+":"+permit.selectedTConfig.artifactHash,
   releaseSha256:q.reviewedReleaseSha256,providerContractSha256:q.providerContractSha256,slot:q.slot as "HUB"|"MID_A"|"MID_B"|"REGIONAL",cohortStartUtc:scope.frozenStudyStartUtc,
   serviceWindowStartUtc:scope.expectedServiceWindowStartUtc,serviceWindowEndUtc:scope.expectedServiceWindowEndUtc}},signer,actual.observedDbClockUtc,permit);
}
const actualPostReads=new WeakSet<object>();
const issuedConditionalPostReceipts=new WeakSet<object>();
export function requireP6ActualConditionalPostIssue(result:object){if(!issuedConditionalPostReceipts.has(result))hold("ACTUAL_POST_ISSUER_REQUIRED");}
/** Isolated restricted read. BEGIN/ROLLBACK ACK uncertainty destroys the
 * session; all evidence is evaluated again at the completed database clock. */
export async function readP6ActualConditionalPostOriginal(pool:Pick<Pool,"connect">,scope:P6PostCommittedScope){
 const f=verifyP5FuturePostReviewedFrame(scope.packet);
 if(scope.reservationSha256!==f.reservedSha256)hold("POST_RESERVATION");
 const c=await pool.connect();let attempted=false,discard=false;
 try{
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");await c.query("SET LOCAL statement_timeout='12000ms'");
  const who=await c.query("SELECT current_user AS actor,session_user AS login,current_database() AS db,current_setting('transaction_read_only') AS ro,current_setting('server_version_num')::int AS version,pg_is_in_recovery() AS replica,clock_timestamp() AS at");
  const w=who.rows[0];
  if(who.rowCount!==1||w?.actor!=="phase5_fids_source_prod_20261107"||w.login!=="phase5_p5_source_login_20261108"||w.db!=="neondb"||w.ro!=="on"||w.version<160000||w.version>=170000||w.replica!==false||!(w.at instanceof Date))hold("POST_SOURCE_ROLE");
  const q=await c.query("SELECT r.population_query_id::text,r.response_hash,r.source_airport_icao,r.query_direction,r.service_window_start_utc,r.service_window_end_utc,r.from_local,r.to_local,r.airport_iana_timezone,r.openapi_sha256,r.fids_retrieval_utc,r.available_at,r.raw_persisted_at_utc,r.raw_expired_at_utc,r.raw_payload,(SELECT count(*)::int FROM clean.flight_population fp WHERE fp.population_query_id=r.population_query_id AND fp.batch_id=$2) AS members FROM clean.fids_query_response r WHERE r.population_query_id=$1::uuid AND r.response_hash=$3 AND r.raw_expired_at_utc IS NULL AND r.raw_payload IS NOT NULL AND r.available_at>clock_timestamp()-interval '10 minutes' AND r.raw_payload->>'phase5PostReservationSha256'=$2 LIMIT 2",[scope.populationQueryId,scope.reservationSha256,scope.responseSha256]);
  const end=await c.query("SELECT clock_timestamp() AS at"),now=end.rows[0]?.at;
  if(q.rowCount!==1||q.rows.length!==1||end.rowCount!==1||!(now instanceof Date)||now.getTime()<w.at.getTime()||now.getTime()-w.at.getTime()>120000)hold("POST_SOURCE_CLOCK_OR_COUNT");
  auditP6ActualPostOutcomeObservability(scope,q.rows[0] as P6PostOriginalReadback,[],now.toISOString());
  attempted=true;try{await c.query("ROLLBACK")}catch{discard=true;hold("ROLLBACK_UNACKNOWLEDGED")}
  const result=Object.freeze(Object.defineProperty({observedDbClockUtc:now.toISOString()},"row",{value:q.rows[0] as P6PostOriginalReadback,enumerable:false})) as {readonly observedDbClockUtc:string;readonly row:P6PostOriginalReadback};actualPostReads.add(result);return result;
 }catch(e){if(!attempted){attempted=true;try{await c.query("ROLLBACK")}catch{discard=true;hold("ROLLBACK_UNACKNOWLEDGED")}}throw e}
 finally{c.release(discard)}
}
function matchActualPost(actual:Awaited<ReturnType<typeof readP6ActualConditionalPostOriginal>>,pre:ReturnType<typeof verifyP6ProspectiveConditionalPreReceipt>["receipt"]){
 if(!actualPostReads.has(actual))hold("ACTUAL_POST_READ_REQUIRED");
 const raw=actual.row.raw_payload as Record<string,any>,q=raw.fidsRequestContract,o=pre.observation;
 if(q?.schema!=="v39.fids-request-frame.application-intent.v1"||q.endpointKind!=="airport_local_fids"||q.direction!=="Departure"||q.airportIcao!==o.originIcao||
  q.withLeg!==true||q.withCargo!==false||q.withPrivate!==false||q.withCancelled!==true||q.withCodeshared!==true||q.withLocation!==false)hold("FILTERED_POST_REQUEST");
 const all=raw.departures as Record<string,any>[],counts=p5ConditionalPositiveServiceCounts(all,o.originIcao);
 const matches=all.filter(m=>{
  if(!p5ConditionalPositiveOperator(m))return false;const r=inspectP5ConditionalRoute(m,o.originIcao);
  return r.status==="ok"&&p5ConditionalStage14Id(r.route,pre.sourceScope.cohortStartUtc)===o.serviceKey;
 });
 if(matches.length!==1)hold("POST_MISSING_OR_AMBIGUOUS_SERVICE");
 const m=matches[0],r=inspectP5ConditionalRoute(m,o.originIcao);
 if(r.status!=="ok"||counts.get(p5ConditionalServiceRouteKey(r.route))!==1||!p5ConditionalProviderIdAbsent(m)||
  m.isCargo===true||m.isPrivate===true||m.isGeneralAviation===true||m.isCharter===true||
  r.route.carrier+r.route.number!==o.operatorFlightNumber||r.route.destination!==o.destinationIcao)hold("POST_SERVICE_EVIDENCE");
 const schedule=p5ExplicitProviderUtcInstant(m.departure?.scheduledTime?.utc);
 if(!Number.isFinite(schedule))hold("POST_SCHEDULE_MISSING");
 return {scheduledDepartureUtc:new Date(schedule).toISOString(),sourceBodySha256:String(raw.originalDecodedEntityBodyEvidence.bodySha256)};
}
export type P6ConditionalPostProducerInput={trust:P6ConditionalScheduleReceiptTrust;sourcePool:Pick<Pool,"connect">;scopedReader:Pick<Pool,"connect">;scopedReaderRole:string;
 contract:Phase7DerivedReleaseContract;profile:Phase7ReviewedTransformationProfile;prePacketBytes:Buffer;committedPost:P6PostCommittedScope;postSigner:KeyObject;
 witnessMetadataPool:Pick<Pool,"connect">;witnessCustody:Parameters<typeof readP6ConditionalPostT24WitnessPage>[3]};
export type P6ConditionalPreGroupInput=Omit<P6ConditionalPostProducerInput,"committedPost"|"postSigner">;
const actualPreGroups=new WeakSet<object>();
export function requireP6ActualConditionalPreGroup(v:object){if(!actualPreGroups.has(v))hold("ACTUAL_PRE_GROUP_REQUIRED")}
/** Actual pre-spend and publication admission. Same original signed PRE,
 * committed V0087 task, retained Packet B and authenticated T24 witness.
 * The returned clocks and group are private and cannot be caller asserted. */
export async function readP6ActualConditionalPreGroup(input:P6ConditionalPreGroupInput){
 const p=readP6ConditionalSchedulePolicy(input.trust.policyBytes,input.trust.expectedPolicySha256);
 if(input.sourcePool===input.scopedReader||input.scopedReaderRole!=="phase7_post_scoped_prod20261120"||hash(input.contract)!==p.contractSha256||hash(input.profile)!==p.profileSha256||
  !Buffer.isBuffer(input.prePacketBytes)||input.prePacketBytes.length>70000||input.prePacketBytes.length<300)hold("PREFLIGHT_SCOPE");
 const packet=JSON.parse(input.prePacketBytes.toString("utf8")),permit=packet.prePermit as P5Stage14SingleFlightPrePermit,wire=packet.conditionalSchedulePreReceipt as P5ConditionalScheduleWire;
 if(packet.schema!=="v39.phase5.github-conditional-witnessed-later-pre-reviewed.v1"||packet.reviewedCodeSha!==p.reviewedCodeSha)hold("EXACT_PRE_PACKET");
 assertP6ConditionalPreReceiptMatchesPermit(wire,permit);
 const clock=await readP7RestrictedSourceClock(input.sourcePool),{receipt:pre}=verifyP6ProspectiveConditionalPreReceipt(input.trust,wire,clock),o=pre.observation,s=pre.sourceScope;
 const actual=await auditP5ConditionalPostActualT6Batch(input.sourcePool,{manifestSha256:o.manifestSha256,runDayIndex:o.runDayIndex,airportIcao:o.originIcao,
  reviewedFrameSha256:s.frameSha256,queryDigestSha256:s.queryDigestSha256,rightsSha256:o.rightsSha256,protocolSha256:o.protocolSha256,
  releaseSha256:s.releaseSha256,providerContractSha256:s.providerContractSha256,slot:s.slot,serviceWindowStartUtc:s.serviceWindowStartUtc,serviceWindowEndUtc:s.serviceWindowEndUtc,
  cohortStartUtc:s.cohortStartUtc,candidates:[{flightInstanceId:o.serviceKey,expectedSelectedTNativeUtc:o.firstScheduledDepartureUtc,expectedPacketSha256:sha(input.prePacketBytes),boundSourceQueryDigests:[s.queryDigestSha256]}]});
 const d=actual.privateDecisions[0];
 if(actual.eligibleCount!==1||d?.status!=="ACTUAL_RETAINED_CONDITIONAL_T6_FOR_POST_REVIEW")return hold("ACTUAL_T6_UNAVAILABLE");
 if(d.originalPopulationQueryId.toLowerCase()!==o.sourceQueryId.toLowerCase()||d.originalSourceResponseSha256!==o.sourceResponseSha256||d.originalSourceAvailableAtUtc!==o.sourceAvailableUtc||
  d.sourceExpiresAtUtc!==o.sourceExpiresUtc||d.reportedScheduledDepartureUtc!==o.scheduledDepartureUtc||d.configSha256!==s.configSha256||d.selectedTVersion!==s.selectedTVersion)hold("SIGNED_PRE_ORIGINAL_DRIFT");
 const anchor:P6PostPreservationAnchor={manifestSha256:o.manifestSha256,rightsSha256:o.rightsSha256,queryDigestSha256:s.queryDigestSha256,snapshotId:d.snapshotId,
  runDayIndex:o.runDayIndex,airportIcao:o.originIcao,frameSha256:s.frameSha256,flightInstanceId:o.serviceKey,horizon:"T-6h",selectedNativeTUtc:o.firstScheduledDepartureUtc,
  preIssuedAtUtc:d.preIssuedAtUtc,originalSourceAvailableAtUtc:o.sourceAvailableUtc,sourceExpiresAtUtc:o.sourceExpiresUtc,sourceResponseSha256:o.sourceResponseSha256,ambiguousIdentity:false};
 const group=await readPhase7ConditionalT6ScopedGroup(input.scopedReader,input.scopedReaderRole,input.contract,input.profile,anchor,o.protocolSha256,sha(input.prePacketBytes));
 if(!group.fragments.some(f=>f.packet.rows[0].horizon==="T-24h"))hold("ACTUAL_T24_FRAGMENT_REQUIRED");
 const witness=await readP6ConditionalPostT24WitnessPage(input.witnessMetadataPool,[{flightInstanceId:o.serviceKey,selectedTNativeUtc:o.firstScheduledDepartureUtc,
  predictionCutoffUtc:new Date(at(o.firstScheduledDepartureUtc)-21600000).toISOString(),preIssuedAtUtc:d.preIssuedAtUtc,sourceExpiresAtUtc:o.sourceExpiresUtc,
  assessmentWatermarkUtc:d.assessmentWatermarkUtc,expectedT24ReceiptSha256:o.t24WitnessReceiptSha256,configSha256:s.configSha256,selectedTVersion:s.selectedTVersion}],
  {independentConditionalPostWitnessReadApproved:true,existingPaidDispatchApproved:false,manifestSha256:o.manifestSha256,rightsSha256:o.rightsSha256,
   releaseSha256:s.releaseSha256,reviewedCodeSha:p.reviewedCodeSha,expectedFrameSha256:s.frameSha256,sourceQueryDigestSha256:s.queryDigestSha256,
   runDayIndex:o.runDayIndex,sourceObservedDbClockUtc:group.observedAtUtc,serviceWindowStartUtc:s.serviceWindowStartUtc,serviceWindowEndUtc:s.serviceWindowEndUtc},input.witnessCustody);
 if(witness.verifiedT24WitnessCount!==1||!witness.privateWitnesses.has(o.serviceKey)||at(witness.observedDbClockUtc)<at(clock)||at(witness.observedDbClockUtc)-at(clock)>120000)hold("LIVE_ORIGINAL_WITNESS");
 const result=Object.freeze(Object.defineProperties({status:"ACTUAL_PROSPECTIVE_CONDITIONAL_PRE_GROUP_VERIFIED",observedDbClockUtc:witness.observedDbClockUtc,providerCalls:0,databaseWrites:0},
  {privatePre:{value:pre},privateAnchor:{value:anchor},privateFragments:{value:group.fragments},privatePrePacketBytes:{value:input.prePacketBytes},privateWitness:{value:witness.privateWitnesses.get(o.serviceKey)!}})) as {readonly status:string;readonly observedDbClockUtc:string;readonly providerCalls:0;readonly databaseWrites:0;readonly privatePre:typeof pre;readonly privateAnchor:typeof anchor;readonly privateFragments:typeof group.fragments;readonly privatePrePacketBytes:Buffer;readonly privateWitness:P5WitnessedFrozenReference};
 actualPreGroups.add(result);return result;
}
/** End-to-end issuer: the caller cannot supply an asserted group, commit
 * clock, original body, or task receipt. Every one is independently read. */
export async function issueP6ConditionalPostReceipt(input:P6ConditionalPostProducerInput){
 const p=readP6ConditionalSchedulePolicy(input.trust.policyBytes,input.trust.expectedPolicySha256);
 if(input.sourcePool===input.scopedReader||input.scopedReaderRole!=="phase7_post_scoped_prod20261120"||
  hash(input.contract)!==p.contractSha256||hash(input.profile)!==p.profileSha256||input.contract.researchExpiryUtc!==p.researchExpiryUtc||
  !Buffer.isBuffer(input.prePacketBytes)||input.prePacketBytes.length>200000||typeof input.witnessMetadataPool?.connect!=="function")hold("EXACT_PRODUCER_SCOPE");
 const packet=JSON.parse(input.prePacketBytes.toString("utf8")),preWire=packet.conditionalSchedulePreReceipt as P5ConditionalScheduleWire,permit=packet.prePermit as P5Stage14SingleFlightPrePermit;
 if(packet.schema!=="v39.phase5.github-conditional-witnessed-later-pre-reviewed.v1"||packet.reviewedCodeSha!==p.reviewedCodeSha)hold("EXACT_PRE_PACKET");
 const preliminary=assertP6ConditionalPreReceiptMatchesPermit(preWire,permit),o=preliminary.observation,s=preliminary.sourceScope;
 const original=await readP6ActualConditionalPostOriginal(input.sourcePool,input.committedPost);
 const {receipt:pre}=verifyP6ProspectiveConditionalPreReceipt(input.trust,preWire,original.observedDbClockUtc);
 const actual=await auditP5ConditionalPostActualT6Batch(input.sourcePool,{manifestSha256:o.manifestSha256,runDayIndex:o.runDayIndex,airportIcao:o.originIcao,
  reviewedFrameSha256:s.frameSha256,queryDigestSha256:s.queryDigestSha256,rightsSha256:o.rightsSha256,protocolSha256:o.protocolSha256,
  releaseSha256:s.releaseSha256,providerContractSha256:s.providerContractSha256,slot:s.slot,serviceWindowStartUtc:s.serviceWindowStartUtc,serviceWindowEndUtc:s.serviceWindowEndUtc,
  cohortStartUtc:s.cohortStartUtc,candidates:[{flightInstanceId:o.serviceKey,expectedSelectedTNativeUtc:o.firstScheduledDepartureUtc,expectedPacketSha256:sha(input.prePacketBytes),boundSourceQueryDigests:[s.queryDigestSha256]}]},"SETTLEMENT_AFTER_FROZEN_W");
 const d=actual.privateDecisions[0];if(actual.eligibleCount!==1||d?.status!=="ACTUAL_RETAINED_CONDITIONAL_T6_FOR_POST_REVIEW")return hold("ACTUAL_T6_UNAVAILABLE");
 if(d.originalPopulationQueryId.toLowerCase()!==o.sourceQueryId.toLowerCase()||d.originalSourceResponseSha256!==o.sourceResponseSha256||d.originalSourceAvailableAtUtc!==o.sourceAvailableUtc||
  d.sourceExpiresAtUtc!==o.sourceExpiresUtc||d.reportedScheduledDepartureUtc!==o.scheduledDepartureUtc||d.configSha256!==s.configSha256||d.selectedTVersion!==s.selectedTVersion)hold("SIGNED_PRE_ORIGINAL_DRIFT");
 const anchor:P6PostPreservationAnchor={manifestSha256:o.manifestSha256,rightsSha256:o.rightsSha256,queryDigestSha256:s.queryDigestSha256,snapshotId:d.snapshotId,
  runDayIndex:o.runDayIndex,airportIcao:o.originIcao,frameSha256:s.frameSha256,flightInstanceId:o.serviceKey,horizon:"T-6h",selectedNativeTUtc:o.firstScheduledDepartureUtc,
  preIssuedAtUtc:d.preIssuedAtUtc,originalSourceAvailableAtUtc:o.sourceAvailableUtc,sourceExpiresAtUtc:o.sourceExpiresUtc,sourceResponseSha256:o.sourceResponseSha256,ambiguousIdentity:false};
 const group=await readPhase7ConditionalT6ScopedGroup(input.scopedReader,input.scopedReaderRole,input.contract,input.profile,anchor,o.protocolSha256,sha(input.prePacketBytes));
 const witnessPage=await readP6ConditionalPostT24WitnessPage(input.witnessMetadataPool,[{flightInstanceId:o.serviceKey,selectedTNativeUtc:o.firstScheduledDepartureUtc,
  predictionCutoffUtc:new Date(at(o.firstScheduledDepartureUtc)-21600000).toISOString(),preIssuedAtUtc:d.preIssuedAtUtc,sourceExpiresAtUtc:o.sourceExpiresUtc,
  assessmentWatermarkUtc:d.assessmentWatermarkUtc,expectedT24ReceiptSha256:o.t24WitnessReceiptSha256,configSha256:s.configSha256,selectedTVersion:s.selectedTVersion}],
  {independentConditionalPostWitnessReadApproved:true,existingPaidDispatchApproved:false,manifestSha256:o.manifestSha256,rightsSha256:o.rightsSha256,
   releaseSha256:s.releaseSha256,reviewedCodeSha:p.reviewedCodeSha,expectedFrameSha256:s.frameSha256,sourceQueryDigestSha256:s.queryDigestSha256,
   runDayIndex:o.runDayIndex,sourceObservedDbClockUtc:group.observedAtUtc,serviceWindowStartUtc:s.serviceWindowStartUtc,serviceWindowEndUtc:s.serviceWindowEndUtc},input.witnessCustody,"SETTLEMENT_AFTER_FROZEN_W");
 const witness=witnessPage.privateWitnesses.get(o.serviceKey);if(witnessPage.verifiedT24WitnessCount!==1||!witness)return hold("ACTUAL_T24_WITNESS_UNAVAILABLE");
 // Re-read after witness wait; the earlier raw read is never treated as a
 // fresh completed observation merely because signing is fast.
 const fresh=await readP6ActualConditionalPostOriginal(input.sourcePool,input.committedPost),member=matchActualPost(fresh,pre);
 const finalGroup=await readPhase7ConditionalT6ScopedGroup(input.scopedReader,input.scopedReaderRole,input.contract,input.profile,anchor,o.protocolSha256,sha(input.prePacketBytes));
 const now=finalGroup.observedAtUtc;
 if(!finalGroup.fragments.some(f=>f.packet.rows[0].horizon==="T-24h"))hold("ACTUAL_T24_FRAGMENT_REQUIRED");
 if(hash(group.fragments)!==hash(finalGroup.fragments)||hash(group.conditionalTaskProof)!==hash(finalGroup.conditionalTaskProof)||
  at(now)<at(fresh.observedDbClockUtc)||at(now)-at(fresh.observedDbClockUtc)>120000)hold("GROUP_CHANGED_OR_STALE");
 auditP6ActualPostOutcomeObservability(input.committedPost,fresh.row,[],now);
 const sourceAvailableUtc=new Date(fresh.row.available_at as string).toISOString(),sourceExpiresUtc=new Date(new Date(fresh.row.fids_retrieval_utc as string).getTime()+23*3600000).toISOString();
 const committed=input.committedPost,post:P6ConditionalPostReceipt={schema:"v39.phase6.conditional-schedule-post-review.v2",policySha256:input.trust.expectedPolicySha256,
  preReviewSha256:conditionalScheduleReceiptSha256(preWire),committedPostScopeSha256:hash(committed),prePacketSha256:sha(input.prePacketBytes),preAnchorSha256:hash(anchor),fragmentsSha256:hash(finalGroup.fragments),witnessSha256:hash(witness),observation:{...o,lane:"POST",sourceQueryId:committed.populationQueryId,
   sourceResponseSha256:committed.responseSha256,sourceBodySha256:member.sourceBodySha256,sourceAvailableUtc,sourceExpiresUtc,
   sourcePlannedUtc:committed.packet.postDispatchEarliestUtc,reviewedAtUtc:now,scheduledDepartureUtc:member.scheduledDepartureUtc,
   preIssueReceiptSha256:finalGroup.conditionalTaskProof.postCommitReceiptSha256,preIssuedUtc:d.preIssuedAtUtc,postReservationSha256:committed.reservationSha256}};
 const commit={receiptSha256:finalGroup.conditionalTaskProof.postCommitReceiptSha256,issuedAtUtc:d.preIssuedAtUtc};
 const wire=signP6CommittedConditionalPostReceipt(input.trust,preWire,post,commit,input.postSigner,now,witness);
 const summary={status:"CONDITIONAL_POST_RECEIPT_ISSUED_FROM_ACTUAL_ORIGINAL_AND_PRE",providerCalls:0,databaseWrites:0,physicalGateOutCertified:false};
 const result=Object.freeze(Object.defineProperties(summary,
  {privatePreWire:{value:preWire},privatePostWire:{value:wire},privateCommit:{value:commit},privateAnchor:{value:anchor},privateFragments:{value:finalGroup.fragments},privateWitness:{value:witness},privateTaskPacketSha256:{value:sha(input.prePacketBytes)},privateObservedDbClockUtc:{value:now}})) as typeof summary&{readonly privatePreWire:typeof preWire;readonly privatePostWire:typeof wire;readonly privateCommit:typeof commit;readonly privateAnchor:typeof anchor;readonly privateFragments:typeof finalGroup.fragments;readonly privateWitness:typeof witness;readonly privateTaskPacketSha256:string;readonly privateObservedDbClockUtc:string};
 issuedConditionalPostReceipts.add(result);return result;
}

export type P6ConditionalPostReviewEnvelope={preWire:P5ConditionalScheduleWire;postWire:P5ConditionalScheduleWire;commit:{receiptSha256:string;issuedAtUtc:string};anchor:P6PostPreservationAnchor;fragments:Awaited<ReturnType<typeof readPhase7ConditionalT6ScopedGroup>>["fragments"];witness:P5WitnessedFrozenReference;taskPacketSha256:string;observedDbClockUtc:string};
/** Private IPC only. Every field is covered by the POST signature; consumer
 * independently re-reads the group before committing. Never log this wire. */
export function privateP6ConditionalPostReviewEnvelope(x:Awaited<ReturnType<typeof issueP6ConditionalPostReceipt>>):P6ConditionalPostReviewEnvelope{
 requireP6ActualConditionalPostIssue(x);
 return {preWire:x.privatePreWire,postWire:x.privatePostWire,commit:x.privateCommit,anchor:x.privateAnchor,fragments:x.privateFragments,witness:x.privateWitness,taskPacketSha256:x.privateTaskPacketSha256,observedDbClockUtc:x.privateObservedDbClockUtc};
}
