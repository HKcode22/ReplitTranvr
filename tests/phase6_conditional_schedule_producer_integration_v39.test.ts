/** Synthetic PostgreSQL wire integration, not a production or live-PG claim.
 * All SOURCE/T6/V0115/custody/witness/signature/settlement production functions
 * execute unchanged. Existing V0088/V0115 and V0116 disposable PG16 suites
 * independently exercise their SQL and real restricted roles.
 */
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {describe,it,expect,vi} from "vitest";
import * as fidsLimiter from "../server/lib/disruption/aerodataboxLimiter_v3";
import * as fidsCensus from "../server/lib/disruption/fidsCensus_v3";
import type {Pool} from "pg";
import {addCanonicalFidsEnvelopeHashV39} from "../server/lib/disruption/fidsEnvelopeCanonical_v39";
import {readP5SignedConditionalServiceReview,type P5SignedConditionalFeatureReadScope} from "../server/lib/disruption/phase5ConditionalBoundSourceReview_v39";
import {p5ConditionalStage14Id} from "../server/lib/disruption/phase5ConditionalServiceIdentity_v39";
import {digestP5Stage24ReviewedReceipt,type P5Stage24ReviewedT24Receipt} from "../server/lib/disruption/phase5T24WitnessedLaterHorizonGuard_v39";
import {P6_T24_CUSTODY_SCHEMA,p6T24WitnessCustodyPath,p6T24WitnessCustodyPreimage} from "../server/lib/disruption/phase6PrivateT24WitnessReceiptTransport_v39.mjs";
import {issueP6ConditionalPreReceiptFromActualRead,readP6ActualConditionalPreGroup,issueP6ConditionalPostReceipt,privateP6ConditionalPostReviewEnvelope,readP6ActualConditionalPostOriginal} from "../server/lib/disruption/phase6ConditionalScheduleReceiptProducer_v39";
import {readP6StandaloneT6ActualEvidence} from "../server/lib/disruption/phase6StandaloneT6PostReceiptProducer_v39";
import {P6_POST_PARTITION_PRE_SQL} from "../server/lib/disruption/phase6ActualPostOutcomeObservability_v39";
import {verifyP6ProspectiveConditionalPreReceipt,signP6ProspectiveConditionalPreReceipt,signP6ProspectiveConditionalPreReceiptIfRetained,type P6ConditionalSchedulePolicy,type P6ConditionalScheduleReceiptTrust} from "../server/lib/disruption/phase6ConditionalScheduleReceipts_v39";
import {auditP5ConditionalPostActualT6Batch,p5V0083FuturePostReservationSha256,verifyP5FuturePostPhysicalGeometry,prepareP5DetachedFuturePostV0083ReviewedCall,reserveP5DetachedFuturePostV0083OnePhysicalGet,verifyP5DetachedFuturePostOriginalBeforeCommit,verifyP5DetachedFuturePostOriginalAfterCommit,captureP5ReservedFuturePostOriginal,runP5DetachedFuturePostCapture,readP5DetachedCommittedCaptureScope,readP5DetachedCaptureForSettlement,P5_FUTURE_CONDITIONAL_POST_ACTUAL_T6_SQL,type P5ReviewedFuturePostOneGet} from "../server/lib/disruption/phase5V0083FuturePostOriginalDb_v39";
import {P7_POST_CONDITIONAL_T6_GROUP_SQL} from "../server/lib/disruption/phase7PostScopedGroup_v39";
import {P6_CONDITIONAL_T24_SNAPSHOTS_SQL,P6_CONDITIONAL_T24_WITNESSES_SQL} from "../server/lib/disruption/phase6LaterT24EvidenceBatchReadOnly_v39";
import {buildPhase7DerivedReleasePacket} from "../server/lib/disruption/phase7DerivedReleaseWriter_v39";
import {serializePhase7DerivedReleasePacket} from "../server/lib/disruption/phase6DerivedTrainingReleasePacket_v39";
import type {Phase7DerivedReleaseContract} from "../server/lib/disruption/phase6DerivedTrainingReleaseContract_v39";
import type {Phase7ReviewedTransformationProfile} from "../server/lib/disruption/phase7ReviewedSourceTransformation_v39";
import type {P5Stage14SingleFlightPrePermit} from "../server/lib/disruption/phase5V0079SingleBoundFlightPreWriter_v39";
import {hashPhase7DurableCandidate as hash} from "../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39";
import {settleP7ActualConditionalSchedule,validateP7ConditionalScheduleBundle} from "../server/lib/disruption/phase7ConditionalScheduleSettlement_v39";
import {P7_NO_VERIFIED_LABEL} from "../server/lib/disruption/phase7FinalGroupAssembly_v39";
import {readP7RestrictedSourceClock} from "../server/lib/disruption/phase7ExactSourcePreProofProducer_v39";
import {buildP6ConditionalPostPacket} from "../server/lib/disruption/phase6ConditionalPostSignedPublication_v39";
import {buildP6PostDayAppend} from "../server/lib/disruption/phase6NativePostSignedPublication_v39.mjs";
import {verifyP6ConditionalPhysicalPostRouteProjection,conditionalPhysicalPostRequestSha,projectP6ConditionalPhysicalPostRoute,readP6ConditionalPostBinding,verifyP6DetachedPhysicalPostReview,p6DetachedPhysicalPostReviewPreimage,type P6DetachedPhysicalPostReview,type P6DetachedPhysicalPostReviewPins} from "../server/lib/disruption/phase6ConditionalPostRequestBinding_v39";
import {readP6AuthenticatedConditionalPostPre,verifyP6ConditionalPostPrearm,waitForP6ConditionalPostDispatch} from "../server/lib/disruption/phase6ConditionalScheduleProtectedRuntime_v39";
import {projectConditionalPilotDerivedGroup} from "../scripts/v39_phase5b_conditional_post_pilot_owner.mjs";

const sha=(x:string|Buffer)=>createHash("sha256").update(x).digest("hex"),H=(x:string)=>sha("synthetic-integration:"+x);
const t=(hhmm:string)=>"2035-11-25T"+hhmm+":00.000Z",prior=(hhmm:string)=>"2035-11-24T"+hhmm+":00.000Z";
const CODE="a".repeat(40),SOURCE="phase5_fids_source_prod_20261107",LOGIN="phase5_p5_source_login_20261108",SCOPED="phase7_post_scoped_prod20261120";
const WRITER="phase7_bundle_writer_prod20261120",READER="phase7_bundle_reader_prod20261120",PRIVATE_LOGIN="phase6_private_reader_login_ci_chain";
const preId="c23e4567-e89b-42d3-a456-426614174013",postId="c23e4567-e89b-42d3-a456-426614174014",t24Id="c23e4567-e89b-42d3-a456-426614174012";
type Call={kind:string;sql:string;args:unknown[]};
const result=(rows:any[]=[])=>({rowCount:rows.length,rows});

async function fixture(){
 const keys=generateKeyPairSync("ed25519"),postKeys=generateKeyPairSync("ed25519"),custodyKeys=generateKeyPairSync("ed25519");
 const fingerprint=(k:typeof keys.publicKey)=>sha(k.export({format:"der",type:"spki"}));
 const dayKeys=generateKeyPairSync("ed25519"),packetKeys=generateKeyPairSync("ed25519"),queryKeys=generateKeyPairSync("ed25519");
 const pem=(k:typeof dayKeys)=>k.publicKey.export({format:"pem",type:"spki"}).toString();
 const publicationTrust={independentStudyTrustPinsApproved:true,independentPostReviewerPinsApproved:true,reviewedCodeSha:CODE,
  manifestSha256:H("manifest"),rightsSha256:H("rights"),releaseSha256:H("release"),calendarSha256:H("calendar"),expectedReaderSessionLogin:PRIVATE_LOGIN,
  dayReviewerFingerprintSha256:fingerprint(dayKeys.publicKey),dayReviewerPublicKeyPem:pem(dayKeys),
  postReviewerFingerprintSha256:fingerprint(packetKeys.publicKey),postReviewerPublicKeyPem:pem(packetKeys),
  queryReviewerFingerprintSha256:fingerprint(queryKeys.publicKey),queryReviewerPublicKeyPem:pem(queryKeys)};
 const nativePolicy={schema:"v39.phase6.native-post-physical-window-policy.v1",independentPostRequestGeometryApproved:true,delegatedPostPacketAndDayAppendApproved:true,
  independentSourceContentsUseAndRESTReleaseAttested:true,independentProviderContentRetentionApproved:true,reviewedCodeSha:CODE,
  manifestSha256:H("manifest"),rightsSha256:H("rights"),releaseSha256:H("release"),calendarSha256:H("calendar"),reviewedFrameSha256:H("frame"),
  reviewedProviderPriceSha256:H("price"),reviewedCategoryBudgetSha256:H("budget"),reviewedProviderContractSha256:H("provider"),externalPostContentsAndBudgetEvidenceSha256:H("contents-budget"),
  postReviewerFingerprintSha256:publicationTrust.postReviewerFingerprintSha256,dayReviewerFingerprintSha256:publicationTrust.dayReviewerFingerprintSha256,queryReviewerFingerprintSha256:publicationTrust.queryReviewerFingerprintSha256,
  expectedPublisherSessionLogin:"phase6_private_publisher_login_ci_chain",maximumPrivateRetentionHours:48,maximumIndexRevision:1024,maximumPopulationStalenessSeconds:3600,
  followupAfterPartitionEndSeconds:1800,dispatchWindowSeconds:1200,expectedApiUnitsPerGet:2,validFromUtc:prior("00:00"),validUntilUtc:t("23:00")};
 const nativeBytes=Buffer.from(JSON.stringify(nativePolicy)),authority={policyBytes:nativeBytes,expectedPolicySha256:sha(nativeBytes),postReviewerKey:packetKeys.privateKey,dayReviewerKey:dayKeys.privateKey,
  independentDelegatedPostAndDayAppendApproved:true,noProviderCredentialsInReviewer:true};
 const contract:Phase7DerivedReleaseContract={schema:"v39.phase6.phase7-derived-release-contract.v2",version:"v01",featureDictionarySha256:H("dictionary"),termsReviewSha256:H("terms"),derivedWorkReviewSha256:H("derived"),
  sourceToReleaseMappingExpiryHours:24,researchExpiryUtc:"2036-01-01T00:00:00.000Z",cohortBucketCount:31,
  features:[{name:"congestion_bin",bucketCount:3,fieldClass:"approved_derived",transformEvidenceSha256:H("feature"),nonReconstructable:true}],
  labels:[{name:"delay_bin",bucketCount:4,fieldClass:"approved_derived",transformEvidenceSha256:H("label"),nonReconstructable:true}],allowedHorizons:["T-24h","T-6h","T-90m"]};
 const profile:Phase7ReviewedTransformationProfile={schema:"v39.phase7.reviewed-source-transformation.v1",version:"v01",featureDictionarySha256:contract.featureDictionarySha256,termsReviewSha256:contract.termsReviewSha256,
  derivedWorkReviewSha256:contract.derivedWorkReviewSha256,mappingExpiryHours:24,approvedForUse:true,fields:[
   {sourceField:"congestion",outputField:"congestion_bin",role:"feature",kind:"numeric_threshold_bucket",bucketCount:3,boundaries:[1,2],categories:null,transformEvidenceSha256:H("feature"),nonReconstructable:true},
   {sourceField:"delay",outputField:"delay_bin",role:"label",kind:"numeric_threshold_bucket",bucketCount:4,boundaries:[0,15,30],categories:null,transformEvidenceSha256:H("label"),nonReconstructable:true}]};
 const cohort=t("11:00"),flight=p5ConditionalStage14Id({carrier:"SQ",number:"78",origin:"WSSS",destination:"YSSY"},cohort);
 const selectedTConfig={milestone:"departure.scheduledTime.utc",version:"v1",artifactHash:H("selected-t"),verifiedProviderNativeSchedule:true as const,semanticsEvidenceSha256:H("schedule-semantics")};
 const version=selectedTConfig.milestone+":"+selectedTConfig.version+":"+selectedTConfig.artifactHash;
 const receiptBase:Omit<P5Stage24ReviewedT24Receipt,"receiptSha256">={schema:"v39.phase5.stage24.externally-reviewed-stage17-receipt.v1",snapshotId:"9001",flightInstanceId:flight,selectedTNativeUtc:t("12:00"),frozenT24CutoffUtc:prior("12:00"),
  expectedSelectedTVersion:version,t24OriginalFidsSha256:H("t24-response"),t24SourceQueryDigestSha256:H("t24-query"),t24FrameSha256:H("frame"),t24ConfigSha256:H("config"),witnessDbObservedAtUtc:prior("11:58"),stage17PostCommitReadbackAtUtc:"2035-11-24T11:58:30.000Z"};
 const receipt={...receiptBase,receiptSha256:digestP5Stage24ReviewedReceipt(receiptBase)};
 const movement=(scheduled:string)=>({number:"SQ78",codeshareStatus:"IsOperator",isCargo:false,airline:{icao:"SIA"},status:"Scheduled",departure:{scheduledTime:{utc:scheduled},revisedTime:{utc:t("12:45")}},arrival:{airport:{icao:"YSSY"},scheduledTime:{utc:t("20:00")}}});
 const envelope=(departures:unknown[],fetched:string,extra:Record<string,unknown>={})=>{
  const body=Buffer.from(JSON.stringify({departures,arrivals:[]}));
  const request={schema:"v39.fids-request-frame.application-intent.v1",endpointKind:"airport_local_fids",direction:"Departure",airportIcao:"WSSS",fromLocal:"2035-11-25T19:00",toLocal:"2035-11-25T23:00",withLeg:true,withCancelled:true,withCodeshared:true,withCargo:false,withPrivate:false,withLocation:false,openapiSha256:H("provider")};
  return addCanonicalFidsEnvelopeHashV39({fidsRequestContract:{...request,...extra},payloadRepresentation:"RECONSTRUCTED_RESPONSE_JSON_NOT_VERBATIM_HTTP_BYTES",originalHttpWireBytesPreserved:false,originalDecodedEntityBodyPreserved:true,
   originalDecodedEntityBodyEvidence:{schema:"v39.fids-fetch-decoded-source-body.v1",representation:"FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE",bodySha256:sha(body),bodyLengthBytes:body.length,bodyBase64:body.toString("base64")},departures,arrivals:[],fetchedAtUtc:fetched,
   ...(extra.phase5PostReservationSha256?{phase5PostReservationSha256:extra.phase5PostReservationSha256,phase5PostPurpose:"FUTURE_POST_SOURCE_OBSERVATION_NOT_AN_ACTUAL_PHYSICAL_LABEL"}:{})});
 };
 const raw=envelope([movement(t("12:15"))],t("05:01"),{phase5ConditionalService:{protocolSha256:H("protocol"),cohortStartUtc:cohort}}),response=sha(JSON.stringify(raw));
 const scope:P5SignedConditionalFeatureReadScope={source:{manifestSha256:H("manifest"),queryDigestSha256:H("query"),reviewedReleaseSha256:H("release"),rightsReviewSha256:H("rights"),providerContractSha256:H("provider"),earlyDrawSha256:H("draw"),runDayIndex:2,slot:"HUB",horizon:"T-6h",airportIcao:"WSSS",expectedSourceGithubRunId:"123456",maxPopulationStalenessSeconds:3600,plannedRequestUtc:t("05:00")},
  protocolSha256:H("protocol"),ownerProspectiveSeparateTierApproved:true,frozenStudyStartUtc:cohort,policyEffectiveUtc:prior("00:00"),minimumReviewLeadSeconds:900,expectedPopulationQueryId:preId,expectedResponseSha256:response,
  expectedLocalFrom:"2035-11-25T19:00",expectedLocalTo:"2035-11-25T23:00",expectedServiceWindowStartUtc:t("11:00"),expectedServiceWindowEndUtc:t("15:00"),externalContentUseReviewSha256:H("content-use")};
 const bound={manifest_sha256:H("manifest"),run_day_index:2,slot_id:"HUB",horizon:"T-6h",airport_icao:"WSSS",fids_airport_icao:"WSSS",github_run_id:"123456",attempt_run_id:"123456",state:"ACTIVE",early_draw_sha256:H("draw"),reviewed_release_sha256:H("release"),rights_review_sha256:H("rights"),provider_contract_sha256:H("provider"),bound_rights:H("rights"),population_query_id:preId,original_response_hash:response,fids_response_hash:response,original_current:true,
  reserved_at:t("05:00"),fids_retrieval_utc:t("05:01"),raw_persisted_at_utc:t("05:02"),source_available:t("05:02"),bound_at_utc:t("05:03"),source_expires_at_utc:t("23:00"),service_window_start_utc:t("11:00"),service_window_end_utc:t("15:00"),normalized_members_count:1,conditional_source_protocol_sha256:H("protocol"),decoded_original_body_sha256:raw.originalDecodedEntityBodyEvidence.bodySha256};
 const sourceOriginal={raw_payload:raw,stored_response_hash:response,raw_expired_at_utc:null,raw_persisted_at_utc:t("05:02"),decoded_original_body_sha256:raw.originalDecodedEntityBodyEvidence.bodySha256,binding_rights:H("rights"),source_expires_at_utc:t("23:00"),population_query_id:preId};
 const member={population_query_id:preId,response_hash:response,provider_content_expired_at_utc:null,population_member_id:"synthetic-member-1",analytic_identity_id:flight,canonical_flight_instance_id:flight,source_airport_icao:"WSSS",dep_airport_icao:"WSSS",arr_airport_icao:"YSSY",flight_number:"SQ78",scope_classification:"unknown",codeshare_resolution_status:"g5a_conditional_operator_composite_no_native_id",source_type:"fids",population_role:"requested_airport_primary",query_direction:"Departure",dep_scheduled_utc:t("12:15"),available_at:t("05:02")};
 const state:any={now:t("05:04"),calls:[] as Call[],releases:[],sourceOriginal,bound,member,prePacketSha256:"",taskReceipt:H("verified-v0087-receipt"),groupReads:0,stored:null,insertAttempts:0,commitAttempts:0,fault:{}};
 const actualT6={flight_instance_id:flight,snapshot_id:"9002",horizon:"T-6h",query_digest:H("query"),created_at:t("05:59"),prediction_cutoff_utc:t("06:00"),selected_t_milestone_utc:t("12:00"),fids_response_hash:response,binding_response_hash:response,config_hash:H("config"),selected_t_version:version,
  original_available_at:t("05:02"),population_query_id:preId,source_expires_at_utc:t("23:00"),member_available_at:t("05:02"),reported_departure_utc:t("12:15")};state.actualT6=actualT6;
 const groupId="3f2504e0-4f89-41d3-9a0c-0305e82c3301";
 state.fragments=["T-24h","T-6h"].map((horizon,n)=>{
  const packet=buildPhase7DerivedReleasePacket(contract,[{horizon:horizon as "T-24h"|"T-6h",cohortBucket:1,split:"train",featureBuckets:{congestion_bin:1},labelBuckets:{delay_bin:null},missingness:{congestion_bin:false,delay_bin:true},qualityFlags:0,censoring:"not_due"}]);
  const bytes=Buffer.from(serializePhase7DerivedReleasePacket(contract,packet));
  return {group_id:groupId,contract_sha256:hash(contract),profile_sha256:hash(profile),packet_sha256:sha(bytes),packet_bytes:bytes};
 });
 const witnessRow={snapshot_id:"9001",joined_snapshot_id:"9001",flight_instance_id:flight,selected_t_version:version,fids_response_hash:receipt.t24OriginalFidsSha256,source_query_digest:receipt.t24SourceQueryDigestSha256,frame_hash:H("frame"),config_hash:H("config"),
  selected_t_native_utc:new Date(t("12:00")),t24_cutoff_utc:new Date(prior("12:00")),post_pre_commit_db_observed_at_utc:new Date(prior("11:58")),source_t24_population_query_id:t24Id,snapshot_prediction_state:"PRE_DEPARTURE",snapshot_horizon:"T-24h"};state.witnessRow=witnessRow;
 const custodyTrust={independentT24CustodyTrustApproved:true as const,runDayIndex:2,reviewedCodeSha:CODE,manifestSha256:H("manifest"),rightsSha256:H("rights"),releaseSha256:H("release"),policySha256:H("custody-policy"),reviewerFingerprintSha256:fingerprint(custodyKeys.publicKey),reviewerPublicKeyPem:custodyKeys.publicKey.export({format:"pem",type:"spki"}).toString(),
  expectedFrameSha256:H("frame"),expectedConfigSha256:H("config"),expectedSelectedTVersion:version,maximumRetentionHours:48,policyValidFromUtc:prior("00:00"),policyValidUntilUtc:"2035-11-26T00:00:00.000Z"};
 const custodyBytes=Buffer.from(JSON.stringify({schema:"v39.phase6.private-t24-witness-candidate.v1",runDayIndex:2,manifestSha256:H("manifest"),candidate:{schema:"v39.phase5.unsigned-t24-stage24-handoff.v1",status:"DURABLE_T24_RECEIPT_CANDIDATE_AWAITING_INDEPENDENT_REVIEW",receipt,reviewedByIndependentAuthority:false,mayLaunchLaterPreAutomatically:false,providerCalls:0}}));
 const review={schema:P6_T24_CUSTODY_SCHEMA,audience:"HKcode22/ReplitTranvr:PHASE6_T24_WITNESS_CUSTODY_ONLY",logicalPath:p6T24WitnessCustodyPath({...custodyTrust,flightInstanceId:flight}),runDayIndex:2,packetSha256:sha(custodyBytes),receiptSha256:receipt.receiptSha256,reviewedCodeSha:CODE,manifestSha256:H("manifest"),rightsSha256:H("rights"),releaseSha256:H("release"),policySha256:custodyTrust.policySha256,
  reviewedAtUtc:prior("11:59"),validUntilUtc:t("23:00"),retentionNotAfterUtc:"2035-11-26T00:00:00.000Z",reviewerPublicKeyFingerprintSha256:custodyTrust.reviewerFingerprintSha256};
 const reviewBytes=Buffer.from(JSON.stringify({review,signatureBase64:sign(null,p6T24WitnessCustodyPreimage(review),custodyKeys.privateKey).toString("base64")}));
 state.custodyRow={logical_path:review.logicalPath,run_day_index:2,shard_index:1,kind:"T24_WITNESS_RECEIPT_CANDIDATE",content_sha256:review.packetSha256,reviewed_code_sha:CODE,manifest_sha256:H("manifest"),rights_sha256:H("rights"),external_review_sha256:sha(reviewBytes),externally_reviewed_at_utc:review.reviewedAtUtc,retention_not_after_utc:review.retentionNotAfterUtc,committed_at_utc:prior("11:59"),payload_bytes:custodyBytes,review_wire_bytes:reviewBytes};
 function client(kind:string){
  let pending:any=null;
  return {release:(discard?:boolean)=>state.releases.push({kind,discard:discard===true}),query:async(sql:string,args:unknown[]=[])=>{
   state.calls.push({kind,sql,args});
   state.onQuery?.(kind,sql,args);
   if(sql.startsWith("BEGIN")){if(state.fault.beginKind===kind)throw Error("SYNTHETIC_BEGIN_ACK_LOST");return result();}
   if(sql.startsWith("SET LOCAL"))return result();
   if(sql==="ROLLBACK"){if(state.fault.rollbackKind===kind){state.rollbackAttempts=(state.rollbackAttempts??0)+1;throw Error("SYNTHETIC_ROLLBACK_ACK_LOST");}pending=null;return result();}
   if(sql==="COMMIT"){
    if(kind==="writer"){state.commitAttempts++;if(state.fault.commit!=="rejected_ack_lost")state.stored=pending;
     if(state.fault.commit)throw Error("SYNTHETIC_COMMIT_ACK_LOST");}
    return result();
   }
   const clock=new Date(state.now);
   if(kind==="source"){
    if(sql.startsWith("SELECT session_user::text"))return result([{login:LOGIN,actor:SOURCE,db:"neondb",version:160011,ro:"on",primary:true}]);
    if(sql.startsWith("SELECT current_user actor"))return result([{login:LOGIN,actor:SOURCE,db:"neondb",ver:160011,ro:"on",replica:false,at:clock}]);
    if(sql.startsWith("SELECT current_user AS role"))return result([{login:LOGIN,role:SOURCE,db:"neondb",version:160011,ro:"on",replica:false,now:clock}]);
    if(sql.startsWith("SELECT current_user AS actor"))return result([{login:LOGIN,actor:SOURCE,db:"neondb",version:160011,ro:"on",replica:false,at:clock}]);
    if(sql===P5_FUTURE_CONDITIONAL_POST_ACTUAL_T6_SQL){expect(args).toEqual([H("manifest"),2,"WSSS",[flight],H("frame"),H("query"),H("rights"),H("protocol"),H("release"),H("provider"),"HUB",t("11:00"),t("15:00"),cohort,3]);return result(state.fault.missingT6?[]:[state.actualT6]);}
    if(sql.includes("FROM clean.phase5_fids_allowed_query_v39"))return result([state.bound]);
    if(sql.includes("SELECT r.raw_payload")){expect(args).toContain(preId);expect(args).not.toContain(t24Id);return result([state.sourceOriginal]);}
    if(sql.includes("SELECT r.population_query_id::text")){expect(args).toEqual([postId,state.committedPost.reservationSha256,state.committedPost.responseSha256]);return result([state.postRow]);}
    if(sql.includes("FROM clean.flight_population"))return result([state.member]);
    if(sql.startsWith("SELECT clock_timestamp() AS at"))return result([{at:clock}]);
    if(sql.startsWith("SELECT clock_timestamp() AS now"))return result([{now:clock}]);
   }
   if(kind==="scoped"){
    if(sql.includes("FROM pg_roles"))return result([{actor:SCOPED,login:SCOPED,db:"neondb",ro:"on",version:160011,replica:false,at:clock,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_use:true,can_create:false,can_scope:true,can_direct:false}]);
    if(sql===P7_POST_CONDITIONAL_T6_GROUP_SQL){
     // The same fixed assessment watermark governs the actual SQL and
     // this synthetic wire. Do not hide a missing or wrong ninth argument.
     const mode=clock.getTime()<Date.parse(t("14:00"))?"PLANNING_BEFORE_W":"SETTLEMENT_AFTER_FROZEN_W";
     expect(args).toEqual([H("manifest"),"9002",H("rights"),H("query"),2,"WSSS",H("frame"),H("protocol"),mode]);state.groupReads++;
     const task=state.fault.changedTaskAt===state.groupReads?H("changed-task-receipt"):state.taskReceipt;
     return result(state.fragments.map((f:any)=>({...f,verified_task_packet_sha256:state.fault.taskPacket??state.prePacketSha256,verified_task_receipt_sha256:task})));
    }
    if(sql==="SELECT clock_timestamp() AS at")return result([{at:clock}]);
   }
   if(kind==="custody"){
    if(sql.includes("clock_timestamp()"))return result([{db:"neondb",version:160011,ro:"on",replica:false,actor:"phase6_private_frozen_reader_v39",login:PRIVATE_LOGIN,db_now:clock,index_select:true,index_insert:false,index_update:false,index_delete:false,packet_select:true,packet_insert:false,packet_update:false,packet_delete:false,login_enabled:true,login_superuser:false,login_createrole:false,login_bypassrls:false,group_login:false,group_superuser:false,group_bypassrls:false}]);
    if(sql.includes("FROM phase6_private.frozen_native_packet_v39"))return result(state.fault.missingCustody?[]:[state.custodyRow]);
   }
   if(kind==="metadata"){
    if(sql.includes("has_table_privilege"))return result([{db:"neondb",actor:"phase6_private_frozen_reader_v39",login:PRIVATE_LOGIN,version:160011,ro:"on",replica:false,now:clock,snap_read:true,witness_read:true,snap_write:false,witness_write:false,base_access:false,login_enabled:true,login_super:false,login_admin:false,login_bypass:false,group_login:false,group_super:false,group_bypass:false}]);
    if(sql===P6_CONDITIONAL_T24_SNAPSHOTS_SQL)return result([{flight_instance_id:flight,snapshot_id:"9001"}]);
    if(sql===P6_CONDITIONAL_T24_WITNESSES_SQL)return result(state.fault.missingWitness?[]:[state.witnessRow]);
    if(sql==="SELECT clock_timestamp() AS now")return result([{now:clock}]);
   }
   if(kind==="writer"||kind==="reader"){
    const ro=kind==="reader",role=ro?READER:WRITER;
    if(sql.includes("FROM pg_roles"))return result([{db_clock:clock,actor:state.fault.storageActor??role,login:role,ro:ro?"on":"off",db:"neondb",replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolreplication:false,member:false,can_use:true,can_create:false,can_read:ro,can_read_any:ro,can_write:!ro,can_write_any:!ro,can_update:false,can_reference:false,can_mutate:false}]);
    if(sql.startsWith("SELECT bundle_sha256")){expect(ro).toBe(true);if(state.fault.readback&&state.commitAttempts)throw Error("SYNTHETIC_READBACK_UNAVAILABLE");return result(state.stored?[state.stored]:[]);}
    if(sql.startsWith("INSERT INTO phase7_private.derived_release_bundle_v39")){
     expect(ro).toBe(false);expect(state.stored).toBe(null);state.insertAttempts++;const [packetId,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes]=args;
     pending={packetId,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes};return {rowCount:1,rows:[]};
    }
   }
   throw Error("UNEXPECTED_SYNTHETIC_SQL "+kind+" "+sql.slice(0,100));
  }};
 }
 const pool=(kind:string)=>({connect:async()=>client(kind)}) as unknown as Pick<Pool,"connect">;
 const sourcePool=pool("source"),scopedReader=pool("scoped"),metadataPool=pool("metadata"),bundleWriter=pool("writer"),bundleReader=pool("reader");
 const actual=await readP5SignedConditionalServiceReview(sourcePool,scope,[receipt]);
 expect(actual.memberReview.stage14MatchedMembershipCount).toBe(1);
 const permit={...actual.memberReview.privateReviewProposals[0],manifestSha256:H("manifest"),queryDigestSha256:H("query"),runDayIndex:2,slot:"HUB",horizon:"T-6h",airportIcao:"WSSS",flightInstanceId:flight,
  expectedSourcePopulationQueryId:preId,expectedSourceResponseSha256:response,expectedReviewedSourceRightsSha256:H("rights"),expectedProviderContractSha256:H("provider"),expectedReviewedReleaseSha256:H("release"),expectedEarlyDrawSha256:H("draw"),expectedGithubSourceRunId:"123456",
  selectedTNativeUtc:t("12:00"),selectedTConfig,reviewedFrameSha256:H("frame"),reviewedConfigSha256:H("config"),reviewedProtocolAmendmentSha256:H("protocol"),identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",reviewedT24WitnessReceipt:receipt,expectedOperatorFlightNumber:"SQ78",expectedDestinationIcao:"YSSY",maxPopulationStalenessSeconds:3600} as P5Stage14SingleFlightPrePermit;
 const policy:P6ConditionalSchedulePolicy={schema:"v39.phase6.conditional-schedule-production-policy.v1",reviewedCodeSha:CODE,
  pairPolicy:{schema:"v39.phase5.conditional-schedule-pair-policy.v1",manifestSha256:H("manifest"),protocolSha256:H("protocol"),rightsSha256:H("rights"),effectiveUtc:prior("00:00"),expiresUtc:t("23:00"),preSignerSpkiSha256:fingerprint(keys.publicKey),postSignerSpkiSha256:fingerprint(postKeys.publicKey),endpoint:"PROVIDER_SCHEDULE_REVISION_ABS_GE_15_MIN",approvedSeparateTier:true,witnessedFrozenT24RetimeApproved:true},
  prePolicySha256:H("pre-policy"),postPolicySha256:H("post-policy"),contractSha256:hash(contract),profileSha256:hash(profile),sourceParityReviewSha256:H("parity"),reconstructionReviewSha256:H("reconstruction"),associationReviewSha256:H("association"),conditionalEndpointReviewSha256:H("endpoint"),researchExpiryUtc:contract.researchExpiryUtc,firstRunDayIndex:1,lastRunDayIndex:31,approvedDerivedConditionalTarget:true,physicalGateOutApproved:false,sourceMappingPersisted:false,
  requestPolicy:{schema:"v39.phase6.conditional-post-one-group-request-policy.v1",nativeDelegationSha256:authority.expectedPolicySha256,prearmLeadSeconds:900,dispatchLeadSeconds:300,dispatchWindowSeconds:240,maximumGroupsPerRequest:1,existingV0083OutcomeReservationRequired:true,automaticPostParentApproved:false}};
 const policyBytes=Buffer.from(JSON.stringify(policy)),policySha256=sha(policyBytes);
 const env={P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",P6_CONDITIONAL_POST_POLICY_BASE64:policyBytes.toString("base64"),P6_CONDITIONAL_POST_POLICY_SHA256:policySha256,V39_P5_APPROVED_CODE_SHA:CODE,V39_P5_MANIFEST_SHA256:H("manifest"),V39_P5_RIGHTS_SHA256:H("rights"),P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256:H("pre-policy"),P6_PHASE7_POST_PRESERVATION_POLICY_SHA256:H("post-policy"),P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:policy.pairPolicy.preSignerSpkiSha256,P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256:policy.pairPolicy.postSignerSpkiSha256,P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_APPROVED:"1"};
 const wire=issueP6ConditionalPreReceiptFromActualRead(env,keys.privateKey,scope,actual,flight,permit)!;
 const prePacketBytes=Buffer.from(JSON.stringify({schema:"v39.phase5.github-conditional-witnessed-later-pre-reviewed.v1",reviewedCodeSha:CODE,prePermit:permit,conditionalSchedulePreReceipt:wire}));state.prePacketSha256=sha(prePacketBytes);
 const packet:P5ReviewedFuturePostOneGet={schema:"v39.phase5.future-post-reviewed-outcome-one-get.v1",manifestSha256:H("manifest"),requestSha256:H("post-request"),githubRunId:"1234567890",reviewedSourceRightsSha256:H("rights"),reviewedProviderPriceSha256:H("price"),reviewedCategoryBudgetSha256:H("budget"),reviewedRequestContextSha256:H("request-context"),reviewedProviderContractSha256:H("provider"),reviewedFrameSha256:H("frame"),runDayIndex:2,slot:"HUB",airportIcao:"WSSS",flightInstanceId:flight,
  expectedSelectedTNativeUtc:t("12:00"),plannedSourceFromUtc:t("11:00"),plannedSourceToUtc:t("15:00"),fromLocal:scope.expectedLocalFrom,toLocal:scope.expectedLocalTo,airportIanaTimezone:"Asia/Singapore",postDispatchEarliestUtc:t("13:55"),postDispatchHardLatestUtc:t("13:59"),expectedApiUnitsPerGet:2,independentFuturePostRequestAndRightsReview:true};
 const reservationSha256=p5V0083FuturePostReservationSha256(packet),postRaw=envelope([movement(t("12:30"))],t("13:56"),{phase5PostReservationSha256:reservationSha256}),postResponse=sha(JSON.stringify(postRaw));
 const committedPost={packet,populationQueryId:postId,responseSha256:postResponse,normalizedMembers:1,reservationSha256};state.committedPost=committedPost;
 state.postRow={population_query_id:postId,response_hash:postResponse,source_airport_icao:"WSSS",query_direction:"Departure",service_window_start_utc:t("11:00"),service_window_end_utc:t("15:00"),from_local:packet.fromLocal,to_local:packet.toLocal,airport_iana_timezone:"Asia/Singapore",openapi_sha256:H("provider"),fids_retrieval_utc:t("13:56"),available_at:"2035-11-25T13:56:30.000Z",raw_persisted_at_utc:"2035-11-25T13:56:30.000Z",raw_expired_at_utc:null,raw_payload:postRaw,members:1};
 const trust:P6ConditionalScheduleReceiptTrust={policyBytes,expectedPolicySha256:policySha256,prePublicKeyPem:keys.publicKey.export({format:"pem",type:"spki"}).toString(),postPublicKeyPem:postKeys.publicKey.export({format:"pem",type:"spki"}).toString()};
 const witnessCustody={trust:custodyTrust,readerClient:client("custody"),scope:{privateT24CustodyApproved:true as const,existingPaidDispatchApproved:false as const,adbAutoCollect:"0" as const,phase6ProcessArmed:"0" as const,expectedSessionLogin:PRIVATE_LOGIN}};
 const input={trust,sourcePool,scopedReader,scopedReaderRole:SCOPED,contract,profile,prePacketBytes,committedPost,postSigner:postKeys.privateKey,witnessMetadataPool:metadataPool,witnessCustody};
 const issue=async()=>{state.now="2035-11-25T14:00:30.000Z";return issueP6ConditionalPostReceipt(input);};
 const settle=async(issued:ReturnType<typeof privateP6ConditionalPostReviewEnvelope>)=>settleP7ActualConditionalSchedule({trust,issued,committedPost,contract,profile,scopedReader,bundleWriter,bundleReader});
 const replacePost=(departures:unknown[])=>{const raw=envelope(departures,t("13:56"),{phase5PostReservationSha256:committedPost.reservationSha256}),response=sha(JSON.stringify(raw));committedPost.responseSha256=response;state.postRow={...state.postRow,raw_payload:raw,response_hash:response};};
 return {state,scope,actual,permit,env,keys,postKeys,trust,wire,input,sourcePool,contract,profile,flight,prePacketBytes,issue,settle,replacePost,movement,policy,policySha256,publicationTrust,authority};
}

async function publicationFixture(){
 const f=await fixture();f.state.now=t("06:02");const actual=await readP6ActualConditionalPreGroup(f.input);
 const query={schema:"v39.phase5.github-source-one-query-template.v2",manifestSha256:H("manifest"),queryDigestSha256:H("query"),plan:{
  independentlyApprovedSourceAndRetention:true,githubOnlyOwnerApproved:true,reviewedProviderRightsSha256:H("rights"),reviewedReleaseSha256:H("release"),openapiSha256:H("provider"),
  localFrom:f.scope.expectedLocalFrom,localTo:f.scope.expectedLocalTo,ianaTimezone:"Asia/Singapore",expectedEarlyDrawSha256:H("draw"),day:{scheduledStartUtc:t("11:00")},
  acquisition:{runDayIndex:2,slot:"HUB",horizon:"T-6h",icao:"WSSS",providerQueryDirection:"Departure",apiUnitsPerAttempt:2,maxAttempts:1,serviceWindowStartUtc:t("11:00"),serviceWindowEndUtc:t("15:00")}}};
 const queryBytes=Buffer.from(JSON.stringify(query)),sourcePath="data-collection/phase5/frozen/source_synthetic_chain_registry.json",laterPath="data-collection/phase5/frozen/later_synthetic_chain_registry.json";
 const sourceBytes=Buffer.from(JSON.stringify({schema:"v39.phase5.signed-per-day-source-batch-readonly.v1",manifestSha256:H("manifest"),runDayIndex:2,
  entries:[{filePath:"data-collection/phase5/frozen/sourceq_synthetic_chain.json",expectedPacketSha256:sha(queryBytes),expectedQueryDigestSha256:H("query")}]}));
 const laterBytes=Buffer.from(JSON.stringify({schema:"v39.phase5.signed-later-pre-day-registry.v1",manifestSha256:H("manifest"),reviewedCodeSha:CODE,runDayIndex:2,shardIndex:1,
  sourceDayRegistryFilePath:sourcePath,sourceDayRegistrySha256:sha(sourceBytes),entries:[{filePath:"data-collection/phase5/frozen/pre_synthetic_chain.json",expectedPacketSha256:sha(f.prePacketBytes),expectedQueryDigestSha256:H("query"),
   expectedFlightInstanceId:f.flight,expectedHorizon:"T-6h",expectedSelectedTNativeUtc:t("12:00"),expectedT24ReceiptSha256:f.permit.reviewedT24WitnessReceipt!.receiptSha256}]}));
 const source={lane:"SOURCE",runDayIndex:2,shardIndex:1,filePath:sourcePath,fileSha256:sha(sourceBytes),publishedAtUtc:t("04:59"),notBeforeUtc:t("05:00"),hardLatestUtc:t("05:30"),reviewEvidenceSha256:H("query-review"),sourceRegistryFilePath:null,sourceRegistrySha256:null};
 const parsed={schema:"v39.phase6.run-day-scoped-append-only-index.v1",runDayIndex:2,revision:2,previousIndexSha256:H("prior-index"),manifestSha256:H("manifest"),calendarSha256:H("calendar"),reviewedCodeSha:CODE,
  reviewedReleaseSha256:H("release"),reviewedRightsSha256:H("rights"),entries:[source,{...source,lane:"LATER_PRE",filePath:laterPath,fileSha256:sha(laterBytes),publishedAtUtc:t("05:10"),notBeforeUtc:t("05:10"),hardLatestUtc:t("06:00"),sourceRegistryFilePath:sourcePath,sourceRegistrySha256:sha(sourceBytes)}]};
 const raw=Buffer.from(JSON.stringify(parsed));
 function current(rawIndex=raw,clock="2035-11-25T06:02:01.000Z",wire?:any,postBytes?:Buffer){
  const p=JSON.parse(rawIndex.toString()),index:any={redactedSummary:{status:"SIGNED_DAY_EPOCH_FULL_REGISTRY_READONLY_NO_DISPATCH",externalEd25519ReviewerVerified:true,restrictedPrivatePg16ReaderVerified:true,actualPrivateRegistryBytesRead:true,
   runDayIndex:2,indexRevision:p.revision,indexSha256:sha(rawIndex),observedDbClockUtc:clock,providerCalls:0,databaseWrites:0,phase6PaidGo:false}};
  Object.defineProperties(index,{privateParsedIndex:{value:p},privateCurrentIndexBytes:{value:rawIndex},getFrozen:{value:(path:string)=>path===sourcePath?sourceBytes:path===laterPath?laterBytes:postBytes}});
  return {index,day:{wire:wire??{review:{indexSha256:sha(rawIndex),retentionNotAfterUtc:t("23:00"),validUntilUtc:t("23:00")}}}};
 }
 const page={privateSourceQueryBytes:queryBytes,privateSourceScope:{...f.scope.source},privateIndexSha256:sha(raw),privateSourceRegistryPath:sourcePath,privateSourceRegistrySha256:sha(sourceBytes),privateSourceQueryRetentionNotAfterUtc:t("23:00")};
 const args={resources:{compiled:{policy:f.policy,policySha256:f.policySha256,trust:f.trust}} as any,actual,page,current:current(),authority:f.authority,trust:f.publicationTrust,githubRunId:"1234567890",prePacketExpiresAtUtc:t("23:00")};
 const readback=(b:any)=>{const r=b.privateWire.review,receipt:any={redactedSummary:{status:"VERIFIED_ONE_PRIVATE_PACKET_BYTE_TRANSPORT_NO_GO",verifiedEd25519Review:true,kind:"POST_PACKET",runDayIndex:2,shardIndex:r.shardIndex,
  contentSha256:r.contentSha256,observedDatabaseClockUtc:"2035-11-25T06:02:02.000Z",providerCalls:0,databaseWrites:0}};Object.defineProperties(receipt,{privateBytes:{value:b.privatePacketBytes},privateLogicalPath:{value:r.logicalPath}});return receipt;};
 const append=(b:any,overrides:any={})=>buildP6PostDayAppend({currentDay:current(raw,"2035-11-25T06:02:03.000Z"),signedPacket:b,receipt:readback(b),trust:f.publicationTrust,
  authority:{...f.authority,conditionalProductionTrust:f.trust,githubRunId:args.githubRunId},...overrides});
 return {f,args,current,raw,source,readback,append};
}

describe("conditional production APIs, synthetic PG wire and real signatures across independent roles",()=>{
 it("F042: shares the actual witnessed PRE reader between an exact signed POST route and prospective planning",async()=>{
  const x=await publicationFixture(),signed=buildP6ConditionalPostPacket(x.args),packet=JSON.parse(signed.privatePacketBytes.toString());
  const f=x.f,run=x.args.githubRunId,p=readP6ConditionalPostBinding(packet,f.trust,"2035-11-25T06:02:01.000Z",run).packet;
  const r:any={compiled:{policy:f.policy,trust:f.trust},source:f.sourcePool,
   withPre:async(bytes:Buffer,fn:any)=>fn({...f.input,prePacketBytes:bytes}),
   readStandalonePre:async()=>{throw Error("wrong scientific tier")}};
  f.state.now=t("13:50");
  const got=await readP6AuthenticatedConditionalPostPre(r,packet,p,true);
  expect(got.observedValidHorizonCount).toBeGreaterThan(0);
  expect(got.observedValidHorizonCount+got.missingPreHorizons.length).toBe(3);
  expect(JSON.stringify(got)).not.toContain(f.flight);
  await expect(readP6AuthenticatedConditionalPostPre(r,packet,p,false)).rejects.toThrow("SIGNED_DISPATCH_CLOCK");
  await expect(readP6AuthenticatedConditionalPostPre(r,packet,{...p,requestSha256:H("tampered")},true)).rejects.toThrow("EXACT_SIGNED_PACKET");
  f.state.now=t("13:56");
  expect((await readP6AuthenticatedConditionalPostPre(r,packet,p,false)).observedValidHorizonCount).toBe(got.observedValidHorizonCount);
  f.state.now=t("13:59");
  await expect(readP6AuthenticatedConditionalPostPre(r,packet,p,false)).rejects.toThrow("SIGNED_DISPATCH_CLOCK");
  expect(f.state.insertAttempts).toBe(0);
 });
 it("UV021 removes the prearm scientific reread while keeping signed prearm and actual dispatch PRE mandatory",async()=>{
  const x=await publicationFixture(),signed=buildP6ConditionalPostPacket(x.args),packet=JSON.parse(signed.privatePacketBytes.toString());
  const f=x.f,p=readP6ConditionalPostBinding(packet,f.trust,"2035-11-25T06:02:01.000Z",x.args.githubRunId).packet;
  const calls:string[]=[];
  const resources:any={compiled:{policy:f.policy,trust:f.trust},source:f.sourcePool,
   withPre:async(bytes:Buffer,fn:any)=>{calls.push("SCIENTIFIC_READ");return fn({...f.input,prePacketBytes:bytes})},
   readStandalonePre:async()=>{throw Error("wrong scientific tier")}};
  const ready=async(q:Readonly<P5ReviewedFuturePostOneGet>)=>{expect(q).toBe(p);calls.push("READINESS")};
  const read=(q:Readonly<P5ReviewedFuturePostOneGet>,prearm:boolean)=>readP6AuthenticatedConditionalPostPre(resources,packet,q,prearm);
  f.state.now=t("13:50");
  const prearm=async(q:Readonly<P5ReviewedFuturePostOneGet>)=>{calls.push("SIGNED_PREARM");await verifyP6ConditionalPostPrearm(resources,packet,q)};
  await waitForP6ConditionalPostDispatch(p,ready,prearm,async q=>{expect(q).toBe(p);calls.push("WAIT");f.state.now=t("13:56")});
  // Existing paid worker verifies readiness, then independently reads actual
  // PRE at dispatch. The signed packet and role checks have not been relaxed.
  await ready(p);await read(p,false);
  expect(calls).toEqual(["READINESS","SIGNED_PREARM","WAIT","READINESS","SCIENTIFIC_READ"]);
  f.state.now=t("13:59");
  await expect(read(p,false)).rejects.toThrow("SIGNED_DISPATCH_CLOCK");
  expect(f.state.insertAttempts).toBe(0);
  f.state.now=t("13:50");
  const noWait=vi.fn();
  await expect(waitForP6ConditionalPostDispatch(p,async()=>{throw Error("READINESS_HOLD")},prearm,noWait)).rejects.toThrow("READINESS_HOLD");
  expect(noWait).not.toHaveBeenCalled();
  await expect(verifyP6ConditionalPostPrearm(resources,packet,{...p,requestSha256:H("tampered")})).rejects.toThrow("EXACT_SIGNED_PACKET");
  f.state.now=t("13:44");
  await expect(verifyP6ConditionalPostPrearm(resources,packet,p)).rejects.toThrow("SIGNED_DISPATCH_CLOCK");
  f.state.now=t("13:59");
  await expect(verifyP6ConditionalPostPrearm(resources,packet,p)).rejects.toThrow("SIGNED_DISPATCH_CLOCK");
  f.state.now=t("13:50");
  resources.withPre=async()=>{throw Error("ACTUAL_PRE_UNAVAILABLE")};
  await waitForP6ConditionalPostDispatch(p,ready,prearm,async()=>{f.state.now=t("13:56")});
  await expect(read(p,false)).rejects.toThrow("ACTUAL_PRE_UNAVAILABLE");
  expect(f.state.insertAttempts).toBe(0);
 });
 it("signs a prospective conditional POST packet and appends its original prearm route before W without a provider call",async()=>{
  const f=await publicationFixture(),packet=buildP6ConditionalPostPacket(f.args),raw=JSON.parse(packet.privatePacketBytes.toString());
  expect(packet).toMatchObject({status:"CONDITIONAL_POST_PACKET_AWAIT_PUBLICATION_NO_GO",providerCalls:0,phase6PaidGo:false});
  expect(raw.reviewed).not.toHaveProperty("githubRunId");expect(raw).not.toHaveProperty("nativePostSourceBinding");
  expect(raw.reviewed).toMatchObject({postDispatchEarliestUtc:t("13:55"),postDispatchHardLatestUtc:t("13:59"),expectedApiUnitsPerGet:2});
  const binding=readP6ConditionalPostBinding(raw,f.f.trust,"2035-11-25T06:02:01.000Z",f.args.githubRunId);
  expect(binding.prePacketBytes.equals(f.f.prePacketBytes)).toBe(true);expect(binding.assessmentWatermarkUtc).toBe(t("14:00"));
  // I255/T252: the actual existing producer creates a content-minimized
  // geometry projection without changing the signed private payload or
  // physical request digest. Geometry can be rechecked without PRE bytes.
  const route=packet.privatePhysicalRouteProjection;
  expect(route).toEqual(projectP6ConditionalPhysicalPostRoute(binding.packet));
  expect(route.requestSha256).toBe(binding.packet.requestSha256);
  expect(JSON.stringify(route)).not.toMatch(/SQ78|leg:g5a:|prePacketBase64|flightInstanceId|expectedSelectedTNativeUtc|sourceRegistryPath/);
  expect(verifyP6ConditionalPhysicalPostRouteProjection(JSON.parse(JSON.stringify(route)))).toMatchObject({
   physicalGeometryVerified:true,physicalRequestIdentityVerified:true,retentionRightsCertifiedHere:false,
   detachedAuthorizationVerified:false,admissionAuthorized:false,phase6PaidGo:false});
  expect(()=>verifyP6ConditionalPhysicalPostRouteProjection({...route,requestSha256:H("wrong route")})).toThrow("PHYSICAL_ROUTE_REQUEST_IDENTITY");
  expect(()=>verifyP6ConditionalPhysicalPostRouteProjection({...route,airportIcao:"YSSY"})).toThrow("PHYSICAL_ROUTE_REQUEST_IDENTITY");
  expect(()=>verifyP6ConditionalPhysicalPostRouteProjection({...route,postDispatchHardLatestUtc:t("14:30")})).toThrow("POST_SOURCE_WINDOW_NOT_PROSPECTIVE_OR_BOUNDED");
  expect(()=>verifyP6ConditionalPhysicalPostRouteProjection({...route,prePacketBase64:"forbidden"})).toThrow("PHYSICAL_ROUTE_PROJECTION_SCOPE");
  expect(()=>projectP6ConditionalPhysicalPostRoute({...binding.packet,expectedSelectedTNativeUtc:t("16:00")})).toThrow("POST_SOURCE_WINDOW_NOT_PROSPECTIVE_OR_BOUNDED");
  expect(packet.privateWire.review.retentionNotAfterUtc).toBe(t("23:00"));expect(JSON.stringify(packet)).not.toMatch(/SQ78|leg:g5a:|prePacketBase64/);
  const appended=f.append(packet),next=JSON.parse(appended.privateIndexBytes.toString());
  expect(appended.status).toBe("DELEGATED_POST_DAY_APPEND_AWAIT_PUBLICATION_NO_GO");expect(next.revision).toBe(3);expect(next.previousIndexSha256).toBe(sha(f.raw));
  expect(next.entries.slice(0,2)).toEqual(JSON.parse(f.raw.toString()).entries);
  expect(next.entries[2]).toMatchObject({lane:"POST",filePath:packet.privateWire.review.logicalPath,fileSha256:sha(packet.privatePacketBytes),notBeforeUtc:t("13:45"),hardLatestUtc:t("13:59"),sourceRegistryFilePath:f.source.filePath,sourceRegistrySha256:f.source.fileSha256});
  expect(appended.privateWire.review.reviewerPublicKeyFingerprintSha256).toBe(f.f.publicationTrust.dayReviewerFingerprintSha256);
  expect(appended.privateWire.review.reviewerPublicKeyFingerprintSha256).not.toBe(packet.privateWire.review.reviewerPublicKeyFingerprintSha256);
  expect(f.append(packet,{currentDay:f.current(appended.privateIndexBytes,"2035-11-25T06:02:04.000Z",appended.privateWire,packet.privatePacketBytes)}).status).toBe("POST_PHYSICAL_REQUEST_ALREADY_INDEXED_NO_REPLAY");
  expect(f.f.state.insertAttempts).toBe(0);
  // Feed this exact issued request into the synthetic committed original,
  // then run the real distinct signer and durable consumer at original W.
  f.f.input.committedPost.packet=binding.packet;
  f.f.input.committedPost.reservationSha256=p5V0083FuturePostReservationSha256(binding.packet);
  f.f.replacePost([f.f.movement(t("12:30"))]);
  const issued=privateP6ConditionalPostReviewEnvelope(await f.f.issue());
  expect(await f.f.settle(JSON.parse(JSON.stringify(issued)))).toMatchObject({retainedRows:2,conditionalObserved:1,physicalObserved:0,providerCalls:0,databaseWrites:1,independentlyReadBack:true});
 });
 it("rejects rehashed but inconsistent local/UTC physical POST geometry",async()=>{
  const f=await publicationFixture(),route=buildP6ConditionalPostPacket(f.args).privatePhysicalRouteProjection;
  expect(verifyP5FuturePostPhysicalGeometry(route).chargeDateUtc).toBe("2035-11-25");
  for(const patch of [
   {fromLocal:"2035-11-25T18:59"},{toLocal:"2035-11-25T23:01"},
   {fromLocal:"2035-11-26T19:00"},{airportIanaTimezone:"Invalid/Airport"},
   {airportIanaTimezone:"America/Los_Angeles"},{fromLocal:"2035-11-25T29:00"}
  ]){
   const modified={...route,...patch},rehash={...modified,requestSha256:conditionalPhysicalPostRequestSha(modified)};
   expect(()=>verifyP6ConditionalPhysicalPostRouteProjection(rehash)).toThrow("POST_SOURCE_LOCAL_UTC_DRIFT");
  }
  const pacific={...route,airportIcao:"KLAX",airportIanaTimezone:"America/Los_Angeles",
   plannedSourceFromUtc:"2026-03-08T09:00:00.000Z",plannedSourceToUtc:"2026-03-08T11:00:00.000Z",
   fromLocal:"2026-03-08T01:00",toLocal:"2026-03-08T04:00",
   postDispatchEarliestUtc:"2026-03-08T11:05:00.000Z",postDispatchHardLatestUtc:"2026-03-08T11:09:00.000Z"};
  expect(verifyP5FuturePostPhysicalGeometry(pacific).chargeDateUtc).toBe("2026-03-08");
  expect(()=>verifyP5FuturePostPhysicalGeometry({...pacific,toLocal:"2026-03-08T02:00"})).toThrow("POST_SOURCE_LOCAL_UTC_DRIFT");
  const midnight={...route,plannedSourceFromUtc:"2035-11-25T16:00:00.000Z",plannedSourceToUtc:"2035-11-25T17:00:00.000Z",
   fromLocal:"2035-11-26T00:00",toLocal:"2035-11-26T01:00",
   postDispatchEarliestUtc:"2035-11-25T18:00:00.000Z",postDispatchHardLatestUtc:"2035-11-25T18:04:00.000Z"};
  expect(verifyP5FuturePostPhysicalGeometry(midnight).chargeDateUtc).toBe("2035-11-25");
  expect(f.f.state.insertAttempts).toBe(0);
 });
 it("verifies a separately signed physical POST lifetime after original access closes without accepting a replay or paid authority",async()=>{
  const f=await publicationFixture(),packet=buildP6ConditionalPostPacket(f.args),route=packet.privatePhysicalRouteProjection,
   reviewed=JSON.parse(packet.privatePacketBytes.toString()).reviewed,independent=generateKeyPairSync("ed25519");
  const pem=independent.publicKey.export({format:"pem",type:"spki"}).toString(),fp=sha(independent.publicKey.export({format:"der",type:"spki"}));
  // Counterfactual local fixture: independent geometry rights and eligibility
  // review pins are synthetic. No assertion of an actual provider license,
  // independently commissioned production rights, or an expired PRE read.
  const pins:P6DetachedPhysicalPostReviewPins={independentDetachedGeometryReviewApproved:true,
   expectedManifestSha256:route.manifestSha256,expectedReviewedCodeSha:CODE,expectedConditionalPolicySha256:f.f.trust.expectedPolicySha256,
   expectedSourceRightsSha256:reviewed.reviewedSourceRightsSha256,expectedProviderPriceSha256:reviewed.reviewedProviderPriceSha256,
   expectedCategoryBudgetSha256:reviewed.reviewedCategoryBudgetSha256,expectedDetachedGeometryRightsReviewSha256:H("detached-rights"),
   expectedIndependentEligibilityReviewSha256:H("independent-route-eligibility"),expectedReviewerFingerprintSha256:fp,
   expectedSourceAccessNotAfterUtc:t("13:40"),policyValidFromUtc:t("05:00"),policyValidUntilUtc:t("15:00"),maximumRouteRetentionNotAfterUtc:t("15:30")};
  const r:P6DetachedPhysicalPostReview={schema:"v39.phase6.detached-physical-post-review.v1",manifestSha256:route.manifestSha256,
   reviewedCodeSha:CODE,requestSha256:route.requestSha256,conditionalPolicySha256:pins.expectedConditionalPolicySha256,
   reviewedSourceRightsSha256:pins.expectedSourceRightsSha256,reviewedProviderPriceSha256:pins.expectedProviderPriceSha256,
   reviewedCategoryBudgetSha256:pins.expectedCategoryBudgetSha256,detachedGeometryRightsReviewSha256:pins.expectedDetachedGeometryRightsReviewSha256,
   independentEligibilityReviewSha256:pins.expectedIndependentEligibilityReviewSha256,reviewerFingerprintSha256:fp,
   reviewedAtUtc:t("06:03"),sourceAccessNotAfterUtc:pins.expectedSourceAccessNotAfterUtc,validUntilUtc:t("14:05"),routeRetentionNotAfterUtc:t("15:00")};
  const signed=(review:P6DetachedPhysicalPostReview)=>({review,signatureBase64:sign(null,p6DetachedPhysicalPostReviewPreimage(review),independent.privateKey).toString("base64")});
  const wire=signed(r),at=(clock:string)=>verifyP6DetachedPhysicalPostReview(JSON.parse(JSON.stringify(route)),JSON.parse(JSON.stringify(wire)),pins,pem,clock);
  expect(at(t("13:39"))).toMatchObject({detachedAuthorizationVerified:true,originalAccessWindowClosed:false,withinSignedDispatchWindow:false});
  expect(at(t("13:40"))).toMatchObject({originalAccessWindowClosed:true,withinSignedDispatchWindow:false});
  expect(at(t("13:55"))).toMatchObject({originalAccessWindowClosed:true,withinSignedDispatchWindow:true,originalRetentionExtended:false,
   actualDatabaseClockVerifiedHere:false,productionRightsCommissionedHere:false,admissionAuthorized:false,phase6PaidGo:false});
  expect(at(t("13:59")).withinSignedDispatchWindow).toBe(true);
  expect(()=>at("2035-11-25T13:59:00.001Z")).toThrow("DETACHED_REVIEW_CLOCK_OR_RETENTION");
  expect(()=>at(t("06:02"))).toThrow("DETACHED_REVIEW_CLOCK_OR_RETENTION");
  for(const modified of [
   {...r,validUntilUtc:t("13:59")},{...r,reviewedAtUtc:t("13:40")},
   {...r,routeRetentionNotAfterUtc:t("15:31")},{...r,validUntilUtc:t("15:01"),routeRetentionNotAfterUtc:t("15:30")}
  ])expect(()=>verifyP6DetachedPhysicalPostReview(route,signed(modified),pins,pem,t("13:56"))).toThrow("DETACHED_REVIEW_CLOCK_OR_RETENTION");
  expect(()=>verifyP6DetachedPhysicalPostReview(route,signed({...r,requestSha256:H("different-route")}),pins,pem,t("13:56"))).toThrow("DETACHED_REVIEW_SCOPE");
  expect(()=>verifyP6DetachedPhysicalPostReview(route,wire,{...pins,expectedDetachedGeometryRightsReviewSha256:H("wrong-rights")},pem,t("13:56"))).toThrow("DETACHED_REVIEW_SCOPE");
  expect(()=>verifyP6DetachedPhysicalPostReview(route,wire,{...pins,expectedSourceAccessNotAfterUtc:t("13:41")},pem,t("13:56"))).toThrow("DETACHED_REVIEW_SCOPE");
  expect(()=>verifyP6DetachedPhysicalPostReview(route,{...wire,review:{...r,routeRetentionNotAfterUtc:t("15:01")}},pins,pem,t("13:56"))).toThrow("DETACHED_REVIEW_SIGNATURE");
  expect(()=>verifyP6DetachedPhysicalPostReview(route,wire,pins,generateKeyPairSync("ed25519").publicKey.export({format:"pem",type:"spki"}).toString(),t("13:56"))).toThrow("DETACHED_REVIEW_SIGNATURE");
  expect(()=>p6DetachedPhysicalPostReviewPreimage({...r,prePacketBase64:"forbidden"} as any)).toThrow("DETACHED_REVIEW_SHAPE");
  expect(JSON.stringify(at(t("13:56")))).not.toMatch(/SQ78|leg:g5a:|prePacketBase64|sourceRegistryPath|requestSha256/);
  expect(f.f.state.insertAttempts).toBe(0);
  // Actual reviewed-call transaction adapter on a synthetic INSERT-only
  // SQL port. No reservation or real provider call; no source/PRE bytes.
  const input={route,wire,pins,reviewerPublicKeyPem:pem,githubRunId:f.args.githubRunId};
  const reviewDb=(clock:string,role="phase5_other_rest_review_prod_20261108")=>{
   const calls:{sql:string;params?:unknown[]}[]=[];
   const pool={connect:async()=>({query:async(sql:string,params?:unknown[])=>{
    calls.push({sql,params});
    if(sql.startsWith("SELECT current_database()"))return {rowCount:1,rows:[{db:"neondb",role,ro:"off",now:new Date(clock)}]};
    if(sql.startsWith("INSERT INTO clean.phase5_other_rest_reviewed_call_v39"))return {rowCount:1,rows:[]};
    if(/^(BEGIN|SET LOCAL|COMMIT|ROLLBACK)/.test(sql))return {rowCount:null,rows:[]};
    throw Error("unexpected SQL");
   },release:()=>{calls.push({sql:"RELEASE"});}})} as unknown as Pick<Pool,"connect">;
   return {pool,calls};
  };
  const admitted=reviewDb(t("13:50")),prepared=await prepareP5DetachedFuturePostV0083ReviewedCall(admitted.pool,input);
  expect(prepared).toEqual({status:"ONE_REAL_GITHUB_FUTURE_POST_CALL_PREPARED_NO_GET",requestSha256:route.requestSha256,physicalReservations:0,providerCalls:0});
  const inserts=admitted.calls.filter(x=>x.sql.startsWith("INSERT"));
  expect(inserts).toHaveLength(1);
  expect(inserts[0].params).toEqual([route.requestSha256,route.manifestSha256,"2035-11-25",t("13:55"),t("13:59"),input.githubRunId,
   reviewed.reviewedSourceRightsSha256,reviewed.reviewedProviderPriceSha256,
   sha(JSON.stringify({schema:"v39.phase6.detached-v0083-reviewed-call-context.v1",requestSha256:route.requestSha256,
    detachedReviewSha256:sha(p6DetachedPhysicalPostReviewPreimage(r)),githubRunId:input.githubRunId})),reviewed.reviewedCategoryBudgetSha256]);
  expect(admitted.calls.at(-2)?.sql).toBe("COMMIT");
  // Both actors reconstruct the same exact signed reviewed-call context
  // from the authenticated wire at the actual DB clock.
  const reserveDb=(clock:string,role="phase5_other_rest_reserve_prod_20261108",mode="ok")=>{
   const calls:{sql:string;params?:unknown[]}[]=[];let reserved=false;
   const pool={connect:async()=>({query:async(sql:string,params?:unknown[])=>{
    calls.push({sql,params});
    if(sql.startsWith("SELECT current_user"))return {rowCount:1,rows:[{db:"neondb",role,ro:"off",now:new Date(clock)}]};
    if(sql.startsWith("SELECT clean.reserve_phase5_detached_post_once_v39")){
     if(mode==="context")throw Error("P5_DETACHED_POST_REVIEWED_CALL_CONTEXT_MISMATCH");
     if(reserved)throw Error("P5_V0083_DUPLICATE_PHYSICAL_GET_NEVER_RETRY");
     reserved=true;return {rowCount:1,rows:[{reserved_at:new Date(clock)}]};
    }
    if(sql==="COMMIT"&&mode==="unknown")throw Error("CI_COMMIT_UNKNOWN");
    if(/^(BEGIN|SET LOCAL|COMMIT|ROLLBACK)/.test(sql))return {rowCount:null,rows:[]};
    throw Error("unexpected SQL");
   },release:(discard?:boolean)=>{calls.push({sql:"RELEASE",params:[discard]});}})} as unknown as Pick<Pool,"connect">;
   return {pool,calls};
  };
  const reservedDb=reserveDb(t("13:56")),reservation=await reserveP5DetachedFuturePostV0083OnePhysicalGet(reservedDb.pool,input);
  const expectedToken=sha([route.manifestSha256,route.requestSha256,input.githubRunId,"2",reviewed.reviewedSourceRightsSha256,reviewed.reviewedProviderPriceSha256].join("|"));
  expect(reservation).toMatchObject({reservationSha256:expectedToken,physicalPaidAttemptReserved:true,providerResponseSucceeded:false,providerOriginalCommitted:false,phase6PaidGoGrantedByThisCode:false});
  const calls=reservedDb.calls.filter(x=>x.sql.startsWith("SELECT clean.reserve_phase5_detached_post_once_v39"));
  expect(calls).toHaveLength(1);expect(calls[0].params).toEqual([route.manifestSha256,route.requestSha256,input.githubRunId,reviewed.reviewedSourceRightsSha256,reviewed.reviewedProviderPriceSha256,expectedToken,inserts[0].params?.[8],reviewed.reviewedCategoryBudgetSha256,t("13:55"),t("13:59")]);
  // Existing raw custody contract is now reachable from the actual
  // committed detached reservation, with no PRE bytes or synthetic flight.
  const popId="12345678-1234-1234-1234-123456789abc",response=H("detached-new-response");
  const raw={phase5PostReservationSha256:expectedToken,phase5PostPurpose:"FUTURE_POST_SOURCE_OBSERVATION_NOT_AN_ACTUAL_PHYSICAL_LABEL",
   originalDecodedEntityBodyPreserved:true,originalDecodedEntityBodyEvidence:{bodySha256:H("detached-post-body"),representation:"FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE"}};
  const q={rawPayload:raw,sourceAirportIcao:route.airportIcao,queryDirection:"Departure",serviceWindowStartUtc:new Date(route.plannedSourceFromUtc),
   serviceWindowEndUtc:new Date(route.plannedSourceToUtc),fromLocal:route.fromLocal,toLocal:route.toLocal,airportIanaTimezone:route.airportIanaTimezone,
   openapiSha256:route.reviewedProviderContractSha256,populationQueryId:popId,responseHash:response,fidsRetrievalUtc:new Date(t("13:57"))} as any;
  const rows=[{batchId:expectedToken,populationQueryId:popId,responseHash:response}] as any;
  const facts={durableAvailableAt:new Date(t("13:58")),normalizedInsertedRows:1};
  const noSql={query:async()=>{throw Error("unexpected SQL")}} as any;
  await expect(verifyP5DetachedFuturePostOriginalBeforeCommit(noSql,reservation,q,rows,facts)).resolves.toBeUndefined();
  await expect(verifyP5DetachedFuturePostOriginalBeforeCommit(noSql,{...reservation},q,rows,facts)).rejects.toThrow("DETACHED_COMMITTED_RESERVATION_REQUIRED");
  await expect(verifyP5DetachedFuturePostOriginalBeforeCommit(noSql,reservation,{...q,fromLocal:"2035-11-25T00:00"},rows,facts)).rejects.toThrow("UNBOUND_OR_PARTIAL");
  await expect(verifyP5DetachedFuturePostOriginalBeforeCommit(noSql,reservation,{...q,fidsRetrievalUtc:new Date(t("13:54"))},rows,facts)).rejects.toThrow("RESERVED_AFTER_ORIGINAL");
  await expect(verifyP5DetachedFuturePostOriginalBeforeCommit(noSql,reservation,q,rows,{...facts,normalizedInsertedRows:0})).rejects.toThrow("UNBOUND_OR_PARTIAL");
  await expect(verifyP5DetachedFuturePostOriginalBeforeCommit(noSql,reservation,q,rows,{...facts,durableAvailableAt:new Date(t("15:00"))})).rejects.toThrow("DETACHED_ORIGINAL_ROUTE_RETENTION");
  const detachedMetadata=(patch:any={})=>({id:popId,response_hash:response,source_airport_icao:route.airportIcao,
   reservation_marker:expectedToken,original_preserved:true,members:1,role:SOURCE,login:LOGIN,db:"neondb",
   ro:"on",version:160006,replica:false,observed_at:t("13:58"),persisted_at:t("13:58"),...patch});
  const custodyRead=(missing=false,patch:any={})=>{
   const sqls:{sql:string;args:unknown[]}[]=[];
   const pool={connect:async()=>({query:async(sql:string,args:unknown[])=>{
    sqls.push({sql,args});
    if(/^(BEGIN|SET LOCAL|ROLLBACK)/.test(sql))return {rowCount:null,rows:[]};
    return {rowCount:missing?0:1,rows:missing?[]:[detachedMetadata(patch)]};
   },release:()=>{}})} as unknown as Pick<Pool,"connect">;
   return {pool,sqls};
  };
  const postDb=custodyRead();
  await expect(verifyP5DetachedFuturePostOriginalAfterCommit(postDb.pool,reservation,popId,response,1)).resolves.toMatchObject({
   status:"FUTURE_POST_ORIGINAL_COMMITTED_NOT_ACTUAL_FLIGHT_OUTCOME",reservationSha256:expectedToken,normalizedMembers:1,actualPhysicalDepartureCertified:false,phase6ModelLabelApproved:false});
  const metadataQuery=postDb.sqls.find(x=>x.sql.startsWith("SELECT q.population_query_id"))!;
  expect(metadataQuery.sql).toContain("clock_timestamp() < $3::timestamptz");
  expect(metadataQuery.sql).toContain("q.raw_expired_at_utc IS NULL");
  expect(metadataQuery.sql).not.toContain("q.source_airport_icao,q.raw_payload,");
  expect(metadataQuery.args).toEqual([popId,expectedToken,r.routeRetentionNotAfterUtc]);
  for(const patch of [{reservation_marker:H("wrong")},{original_preserved:false},{login:"owner"},{observed_at:r.routeRetentionNotAfterUtc}])
   await expect(verifyP5DetachedFuturePostOriginalAfterCommit(custodyRead(false,patch).pool,reservation,popId,response,1)).rejects.toThrow("POST_COMMIT_FIDS_ORIGINAL_OR_MEMBERS_NOT_DURABLE");
  await expect(verifyP5DetachedFuturePostOriginalAfterCommit(custodyRead(true).pool,reservation,popId,response,1)).rejects.toThrow("POST_COMMIT_FIDS_ORIGINAL_OR_MEMBERS_NOT_DURABLE");
  await expect(verifyP5DetachedFuturePostOriginalAfterCommit(postDb.pool,{...reservation},popId,response,1)).rejects.toThrow("DETACHED_COMMITTED_RESERVATION_REQUIRED");
  // Exercise the actual shared physical capture with mocked provider I/O
  // and transaction ports. No network, real credentials, or production DB.
  // The original PRE expired at 13:40; only independently reviewed detached
  // geometry and the actual committed V0129 reservation reach this path.
  const sourceClockPool=(clock:string,role=SOURCE as string)=>{
   const sqls:string[]=[];
   const pool={connect:async()=>({query:async(sql:string)=>{
    sqls.push(sql);
    if(sql.startsWith("SELECT current_user role"))return {rowCount:1,rows:[{role,login:LOGIN,db:"neondb",ro:"on",version:160006,replica:false,now:new Date(clock)}]};
    if(sql.startsWith("SELECT q.population_query_id"))return {rowCount:1,rows:[detachedMetadata()]};
    if(/^(BEGIN|SET LOCAL|ROLLBACK)/.test(sql))return {rowCount:null,rows:[]};
    throw Error("unexpected SQL");
   },release:()=>{}})} as unknown as Pick<Pool,"connect">;
   return {pool,sqls};
  };
  let getCount=0,writeCount=0;
  const limiter=vi.spyOn(fidsLimiter,"fetchFidsAirport").mockImplementation(async(icao,from,to,opts)=>{
   expect([icao,from,to]).toEqual([route.airportIcao,route.fromLocal,route.toLocal]);
   expect(opts?.onePhysicalAttemptOnly).toBe(true);
   expect(await opts!.budgetOwner!.reserve("outcome",2,1)).toBe(expectedToken);
   getCount++;return {} as any;
  });
  const persistence=vi.spyOn(fidsCensus,"persistFidsObservation").mockImplementation(async(a,b,hook)=>{
   writeCount++;await hook!(noSql,facts);return 1;
  });
  const census=vi.spyOn(fidsCensus,"fetchFidsPopulation").mockImplementation(async(params,deps)=>{
   expect(params.phase5PostReservationSha256).toBe(expectedToken);
   expect(params.phase5ConditionalService).toBeUndefined();
   await deps!.fetchAirport!(params.airportIcao,params.fromLocal,params.toLocal,{direction:"Departure",category:"outcome",strictDepartureList:true,strictArrivalList:false});
   expect(await deps!.persist!(q,rows)).toBe(1);
   return {populationQueryId:popId,responseHash:response,persistedPopulationRows:1} as any;
  });
  try{
   const source=sourceClockPool(t("13:57"));
   await expect(captureP5ReservedFuturePostOriginal(source.pool,{...reservation})).rejects.toThrow("PHYSICAL_CAPTURE_COMMITTED_RESERVATION_REQUIRED_NO_REPLAY");
   expect(getCount).toBe(0);
   await expect(captureP5ReservedFuturePostOriginal(source.pool,reservation)).resolves.toMatchObject({populationQueryId:popId,responseHash:response,persistedPopulationRows:1});
   expect(getCount).toBe(1);expect(writeCount).toBe(1);
   expect(source.sqls.some(s=>s.startsWith("SELECT current_user role"))).toBe(true);
   expect(source.sqls.some(s=>s.startsWith("SELECT q.population_query_id"))).toBe(true);
   await expect(captureP5ReservedFuturePostOriginal(source.pool,reservation)).rejects.toThrow("PHYSICAL_CAPTURE_COMMITTED_RESERVATION_REQUIRED_NO_REPLAY");
   const expired=await reserveP5DetachedFuturePostV0083OnePhysicalGet(reserveDb(t("13:56")).pool,input);
   await expect(captureP5ReservedFuturePostOriginal(sourceClockPool(t("14:00")).pool,expired)).rejects.toThrow("DETACHED_DISPATCH_WINDOW_ELAPSED_NO_REPLAY");
   await expect(captureP5ReservedFuturePostOriginal(source.pool,expired)).rejects.toThrow("PHYSICAL_CAPTURE_COMMITTED_RESERVATION_REQUIRED_NO_REPLAY");
   expect(getCount).toBe(1);expect(writeCount).toBe(1);
   // Fresh isolated synthetic ledger; real adapters over fake SQL ports,
   // mocked provider and persistence. No old PRE reads or new credentials.
   const review=reviewDb(t("13:56")),reserve=reserveDb(t("13:56")),live=sourceClockPool(t("13:57"));
   const result=await runP5DetachedFuturePostCapture({reviewer:review.pool,spender:reserve.pool,source:live.pool},input);
   expect(result).toEqual({status:"DETACHED_POST_ORIGINAL_COMMITTED_SETTLEMENT_REQUIRED_NO_REPLAY",
    reservedApiUnits:2,providerOriginalCommitted:true,normalizedMembers:1,actualPhysicalEventCertified:false,phase6DataCollectionComplete:false});
   expect(readP5DetachedCommittedCaptureScope(result)).toEqual({manifestSha256:route.manifestSha256,requestSha256:route.requestSha256,
    githubRunId:input.githubRunId,reservationSha256:expectedToken,populationQueryId:popId,responseSha256:response,
    normalizedMembers:1,routeRetentionNotAfterUtc:r.routeRetentionNotAfterUtc});
   expect(()=>readP5DetachedCommittedCaptureScope({...result})).toThrow("DETACHED_COMMITTED_CAPTURE_REQUIRED");
   const settlementReader=custodyRead(false,{observed_at:t("14:10")});
   const settledRead=await readP5DetachedCaptureForSettlement(settlementReader.pool,result);
   expect(settledRead).toEqual({status:"DETACHED_POST_ORIGINAL_READBACK_FOR_INDEPENDENT_SETTLEMENT",observedDbClockUtc:t("14:10"),
    normalizedMembers:1,providerCalls:0,databaseWrites:0,originalPreRead:false,actualPhysicalEventCertified:false,settlementCertified:false});
   expect(settlementReader.sqls.some(x=>x.sql.includes("phase5_cd_pre_task"))).toBe(false);
   expect(JSON.stringify(settledRead)).not.toMatch(/populationQueryId|reservationSha256|responseSha256/);
   await expect(readP5DetachedCaptureForSettlement(settlementReader.pool,{...result})).rejects.toThrow("DETACHED_COMMITTED_CAPTURE_REQUIRED");
   await expect(readP5DetachedCaptureForSettlement(custodyRead(false,{observed_at:r.routeRetentionNotAfterUtc}).pool,result)).rejects.toThrow("POST_COMMIT_FIDS_ORIGINAL_OR_MEMBERS_NOT_DURABLE");
   expect(JSON.stringify(result)).not.toMatch(/populationQueryId|responseSha256|reservationSha256|leg:g5a:|prePacketBase64/);
   expect(review.calls.filter(x=>x.sql.startsWith("INSERT"))).toHaveLength(1);
   expect(reserve.calls.filter(x=>x.sql.startsWith("SELECT clean.reserve_phase5_detached_post_once_v39"))).toHaveLength(1);
   expect(live.sqls.filter(x=>x.startsWith("SELECT current_user role"))).toHaveLength(2);
   expect(live.sqls.some(x=>/flight_snapshots|pre_fragment|source_registry/i.test(x))).toBe(false);
   expect(getCount).toBe(2);expect(writeCount).toBe(2);
   for(const scenario of [
    {source:sourceClockPool(t("13:57"),"neondb_owner"),value:input,error:"DETACHED_DISPATCH_RESTRICTED_CLOCK_REQUIRED"},
    {source:sourceClockPool(t("13:54")),value:input,error:"ACTUAL_DB_CLOCK_OUTSIDE_REVIEWED_GET_WINDOW"},
    {source:sourceClockPool(t("14:00")),value:input,error:"DETACHED_REVIEW_CLOCK_OR_RETENTION"},
    {source:sourceClockPool(t("13:57")),value:{...input,wire:{...wire,signatureBase64:Buffer.alloc(64).toString("base64")}},error:"DETACHED_REVIEW_SIGNATURE"}
   ]){
    const untouchedReview=reviewDb(t("13:56")),untouchedReserve=reserveDb(t("13:56"));
    await expect(runP5DetachedFuturePostCapture({reviewer:untouchedReview.pool,spender:untouchedReserve.pool,source:scenario.source.pool},scenario.value)).rejects.toThrow(scenario.error);
    expect(untouchedReview.calls).toHaveLength(0);expect(untouchedReserve.calls).toHaveLength(0);
   }
   const failedReview=reviewDb(t("13:56"),"neondb_owner"),untouchedReserve=reserveDb(t("13:56"));
   await expect(runP5DetachedFuturePostCapture({reviewer:failedReview.pool,spender:untouchedReserve.pool,source:live.pool},input)).rejects.toThrow("OTHER_REST_REVIEW_ROLE_NOT_ISOLATED");
   expect(untouchedReserve.calls).toHaveLength(0);
   const lostReserve=reserveDb(t("13:56"),undefined,"unknown");
   await expect(runP5DetachedFuturePostCapture({reviewer:reviewDb(t("13:56")).pool,spender:lostReserve.pool,source:live.pool},input)).rejects.toThrow("WRITE_COMMIT_UNACKNOWLEDGED_NO_REPLAY");
   expect(lostReserve.calls.filter(x=>x.sql.startsWith("SELECT clean.reserve_phase5_detached_post_once_v39"))).toHaveLength(1);
   expect(lostReserve.calls.some(x=>x.sql.startsWith("SELECT clean.reserve_phase5_other_rest_once_v39"))).toBe(false);
   expect(getCount).toBe(2);expect(writeCount).toBe(2);
  }finally{census.mockRestore();persistence.mockRestore();limiter.mockRestore();}
  await expect(reserveP5DetachedFuturePostV0083OnePhysicalGet(reservedDb.pool,input)).rejects.toThrow("DUPLICATE_PHYSICAL_GET_NEVER_RETRY");
  for(const scenario of [
   {clock:t("13:56"),value:{...input,wire:{...wire,signatureBase64:Buffer.alloc(64).toString("base64")}},error:"DETACHED_REVIEW_SIGNATURE"},
   {clock:t("13:56"),value:{...input,pins:{...pins,expectedSourceRightsSha256:H("wrong")}},error:"DETACHED_REVIEW_SCOPE"},
   {clock:t("13:54"),value:input,error:"ACTUAL_DB_CLOCK_OUTSIDE_REVIEWED_GET_WINDOW"},
   {clock:t("14:00"),value:input,error:"DETACHED_REVIEW_CLOCK_OR_RETENTION"},
   {clock:t("13:56"),value:input,role:"neondb_owner",error:"NOT_RESTRICTED_V0083_REST_RESERVE_ROLE"},
   {clock:t("13:56"),value:input,mode:"context",error:"CONTEXT_MISMATCH"}
  ]){
   const db=reserveDb(scenario.clock,scenario.role,scenario.mode);
   await expect(reserveP5DetachedFuturePostV0083OnePhysicalGet(db.pool,scenario.value)).rejects.toThrow(scenario.error);
   expect(db.calls.some(x=>x.sql==="COMMIT")).toBe(false);
  }
  const uncertain=reserveDb(t("13:56"),undefined,"unknown");
  await expect(reserveP5DetachedFuturePostV0083OnePhysicalGet(uncertain.pool,input)).rejects.toThrow("WRITE_COMMIT_UNACKNOWLEDGED_NO_REPLAY");
  expect(uncertain.calls.filter(x=>x.sql.startsWith("SELECT clean.reserve_phase5_detached_post_once_v39"))).toHaveLength(1);
  expect(uncertain.calls.filter(x=>x.sql==="COMMIT")).toHaveLength(1);
  expect(uncertain.calls.some(x=>x.sql==="ROLLBACK"||x.sql.startsWith("SELECT clean.reserve_phase5_other_rest_once_v39"))).toBe(false);
  expect(uncertain.calls.at(-1)).toEqual({sql:"RELEASE",params:[true]});
  expect(reservedDb.calls.filter(x=>x.sql==="RELEASE")[0]).toEqual({sql:"RELEASE",params:[false]});
  expect(JSON.stringify(inserts)).not.toMatch(/SQ78|leg:g5a:|prePacketBase64|sourceRegistryPath/);
  for(const scenario of [
   {clock:t("13:50"),value:{...input,wire:{...wire,signatureBase64:Buffer.alloc(64).toString("base64")}},error:"DETACHED_REVIEW_SIGNATURE"},
   {clock:t("13:50"),value:{...input,pins:{...pins,expectedSourceRightsSha256:H("wrong")}},error:"DETACHED_REVIEW_SCOPE"},
   {clock:t("12:24"),value:input,error:"REVIEW_NOT_IN_FUTURE_DISPATCH_ADMISSION_WINDOW"},
   {clock:t("14:00"),value:input,error:"DETACHED_REVIEW_CLOCK_OR_RETENTION"},
   {clock:t("13:50"),value:input,role:"neondb_owner",error:"OTHER_REST_REVIEW_ROLE_NOT_ISOLATED"},
   {clock:t("13:50"),value:{...input,githubRunId:"invalid"},error:"DETACHED_REVIEWED_CALL_SCOPE"},
   {clock:t("13:50"),value:{...input,prePacketBase64:"forbidden"},error:"DETACHED_REVIEWED_CALL_SCOPE"}
  ]){
   const db=reviewDb(scenario.clock,scenario.role);
   await expect(prepareP5DetachedFuturePostV0083ReviewedCall(db.pool,scenario.value)).rejects.toThrow(scenario.error);
   expect(db.calls.some(x=>/^(INSERT|COMMIT)/.test(x.sql))).toBe(false);
  }

 });
 it("publication will not trust an asserted actual group or replace insufficient original retention",async()=>{
  const f=await publicationFixture();expect(()=>buildP6ConditionalPostPacket({...f.args,actual:{...f.args.actual}})).toThrow("ACTUAL_PRE_GROUP_REQUIRED");
  expect(()=>buildP6ConditionalPostPacket({...f.args,prePacketExpiresAtUtc:t("14:01")})).toThrow("UNCHANGED_LAWFUL_RETENTION");
  expect(()=>f.append(buildP6ConditionalPostPacket(f.args),{authority:f.f.authority})).toThrow("SEPARATE_CONDITIONAL_APPEND_AUTHORITY");
  expect(f.f.state.insertAttempts).toBe(0);
 });
 it("publication cannot silently move the original prearm window to accommodate a late owner",async()=>{
  const f=await publicationFixture();f.f.state.now=t("13:44");const actual=await readP6ActualConditionalPreGroup(f.f.input);
  expect(()=>buildP6ConditionalPostPacket({...f.args,actual,current:f.current(f.raw,t("13:44"))})).toThrow("PROSPECTIVE_PREARM_OR_CAPACITY");
 });
 it("original prospective PRE -> V0087/V0115/witness -> distinct POST -> JSON IPC -> immutable derived readback",async()=>{
  const f=await fixture();
  expect(verifyP6ProspectiveConditionalPreReceipt(f.trust,f.wire,t("05:04")).receipt.observation).toMatchObject({firstScheduledDepartureUtc:t("12:00"),scheduledDepartureUtc:t("12:15"),preIssuedUtc:null,preIssueReceiptSha256:null});
  f.state.now=t("06:02");const prepared=await readP6ActualConditionalPreGroup(f.input);
  expect(prepared.status).toBe("ACTUAL_PROSPECTIVE_CONDITIONAL_PRE_GROUP_VERIFIED");
  const signed=await f.issue(),wire=privateP6ConditionalPostReviewEnvelope(signed),ipc=JSON.parse(JSON.stringify(wire));
  expect(typeof ipc.witness.witnessRow.selected_t_native_utc).toBe("string");
  expect(hash(ipc.witness)).toBe(hash(wire.witness));
  expect(Date.parse(f.state.now)-Date.parse(ipc.witness.witnessRow.post_pre_commit_db_observed_at_utc)).toBeGreaterThan(26*3600000);
  // The one original PRE SOURCE read is T6. A T24 raw read has no fixture route.
  expect(f.state.calls.filter((c:Call)=>c.kind==="source"&&c.sql.includes("SELECT r.raw_payload"))).toHaveLength(1);
  expect(JSON.stringify(signed)).not.toMatch(/SQ78|leg:g5a:|privatePostWire|9002/);
  const outcome=await f.settle(ipc);
  expect(outcome).toMatchObject({status:"CONDITIONAL_DERIVED_BUNDLE_DURABLE_INDEPENDENT_READBACK",retainedRows:2,conditionalObserved:1,physicalObserved:0,sourceMappingPersisted:false,providerCalls:0,databaseWrites:1,insertAttempts:1,commitAcknowledged:true,independentlyReadBack:true});
  expect(f.state.calls.filter((c:Call)=>c.kind==="writer"&&c.sql.startsWith("SET LOCAL")).map((c:Call)=>c.sql)).toEqual(["SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='2000ms'"]);
  const bundle=JSON.parse(f.state.stored.payload_bytes.toString());
  expect(validateP7ConditionalScheduleBundle(f.contract,bundle).bundleSha256).toBe(f.state.stored.bundle_sha256);
  expect(bundle.conditional.rows[0]).toMatchObject({value:1,censoring:"observed"});
  expect(bundle.packet.rows.every((r:any)=>r.censoring==="censored"&&r.labelBuckets.delay_bin===null&&r.missingness.delay_bin&&(r.qualityFlags&P7_NO_VERIFIED_LABEL)!==0)).toBe(true);
  expect(bundle.packet.rows.map((r:any)=>r.releaseRowId)).toEqual(f.state.fragments.map((r:any)=>JSON.parse(r.packet_bytes.toString()).rows[0].releaseRowId));
  expect(f.state.stored.payload_bytes.toString()).not.toMatch(/SQ78|WSSS|YSSY|leg:g5a:|2035-11-25|preReviewSha256|sourceQueryId|gate_out_delay_minutes/);
  // T154: use the exact bytes written by the real settlement producer, with
  // its original PRE fragments. PG metadata and clocks remain this synthetic
  // wire fixture; the separate real-PG test proves the owner's SQL contract.
  const ownerRows=f.state.fragments.map((fragment:any)=>{
   const row=JSON.parse(fragment.packet_bytes.toString()).rows[0],stored=f.state.stored;
   return {...fragment,row_id:row.releaseRowId,horizon:row.horizon,cohort_bucket:row.cohortBucket,split:row.split,
    research_expiry_utc:f.contract.researchExpiryUtc,contract_version:f.contract.version,
    feature_dictionary_sha256:f.contract.featureDictionarySha256,policy_research_expiry_utc:f.contract.researchExpiryUtc,
    feature_bucket_limits:Object.fromEntries(f.contract.features.map(field=>[field.name,field.bucketCount])),
    label_bucket_limits:Object.fromEntries(f.contract.labels.map(field=>[field.name,field.bucketCount])),
    bundle_id:stored.packetId,bundle_sha256:stored.bundle_sha256,approval_sha256:stored.approval_sha256,
    row_count:stored.row_count,bundle_expiry_utc:stored.research_expiry_utc,bundle_created_at_utc:f.state.now,bundle_bytes:stored.payload_bytes};
  });
  const ownerReadback=projectConditionalPilotDerivedGroup(ownerRows,{day:2,policySha256:f.policySha256,observedAtUtc:outcome.observedAtUtc,
   settlementNotBeforeUtc:t("14:00"),settlementObservedAtUtc:outcome.observedAtUtc});
  expect(ownerReadback).toMatchObject({status:"EXACT_RETAINED_CONDITIONAL_BUNDLE_VERIFIED",durableConditionalBundleVerified:true,
   retainedPreRows:2,conditionalObserved:1,physicalObserved:0,bodyHashesVerified:true,researchExpiryUtc:f.contract.researchExpiryUtc});
  expect(JSON.stringify(ownerReadback)).not.toContain(f.state.fragments[0].group_id);
  expect(JSON.stringify(ownerReadback)).not.toContain(f.flight);
  const again=await f.settle(ipc);expect(again).toMatchObject({status:"CONDITIONAL_DERIVED_BUNDLE_EXACT_READBACK_NO_REPLAY",databaseWrites:0,insertAttempts:0,commitAcknowledged:false,independentlyReadBack:true});expect(f.state.insertAttempts).toBe(1);
 });
 it("S036 shares witnessed T6 reconstruction without caching planning or settlement evidence",async()=>{
  const f=await fixture();f.state.now=t("06:02");f.state.calls=[];
  const isT6=(c:Call)=>c.kind==="source"&&c.sql===P5_FUTURE_CONDITIONAL_POST_ACTUAL_T6_SQL;
  const isGroup=(c:Call)=>c.kind==="scoped"&&c.sql===P7_POST_CONDITIONAL_T6_GROUP_SQL;
  const isWitness=(c:Call)=>c.kind==="metadata"&&c.sql===P6_CONDITIONAL_T24_WITNESSES_SQL;
  const isPost=(c:Call)=>c.kind==="source"&&c.sql.includes("SELECT r.population_query_id::text");
  const planning=await readP6ActualConditionalPreGroup(f.input);
  expect(f.state.calls.filter(isT6)).toHaveLength(1);
  expect(f.state.calls.filter(isGroup)).toHaveLength(1);
  expect(f.state.calls.filter(isGroup).map((c:Call)=>c.args?.at(-1))).toEqual(["PLANNING_BEFORE_W"]);
  expect(f.state.calls.filter(isWitness)).toHaveLength(1);
  expect(f.state.calls.filter(isPost)).toHaveLength(0);
  f.state.calls=[];
  const issued=await f.issue();
  expect(f.state.calls.filter(isT6)).toHaveLength(1);
  expect(f.state.calls.filter(isGroup)).toHaveLength(2);
  expect(f.state.calls.filter(isGroup).map((c:Call)=>c.args?.at(-1))).toEqual(["SETTLEMENT_AFTER_FROZEN_W","SETTLEMENT_AFTER_FROZEN_W"]);
  expect(f.state.calls.filter(isWitness)).toHaveLength(1);
  expect(f.state.calls.filter(isPost)).toHaveLength(2);
  const evidenceReads=f.state.calls.filter((c:Call)=>isPost(c)||isT6(c)||isGroup(c)||isWitness(c));
  expect(evidenceReads.map((c:Call)=>isPost(c)?"POST":isT6(c)?"T6":isGroup(c)?"GROUP":"WITNESS")).toEqual(["POST","T6","GROUP","WITNESS","POST","GROUP"]);
  expect(hash(issued.privateAnchor)).toBe(hash(planning.privateAnchor));
  expect(f.state.insertAttempts).toBe(0);
  // A fresh settlement clock cannot be reused as pre-watermark planning authority.
  await expect(readP6ActualConditionalPreGroup(f.input)).rejects.toThrow("ACTUAL_T6_UNAVAILABLE");
 });
 it("does not accept caller fabricated SOURCE review evidence",async()=>{
  const f=await fixture();expect(()=>issueP6ConditionalPreReceiptFromActualRead(f.env,f.keys.privateKey,f.scope,{...f.actual},f.flight,f.permit)).toThrow("HOLD_P5_CONDITIONAL_BOUND_ACTUAL_READ_REQUIRED");
  expect(f.state.insertAttempts).toBe(0);
 });
 it.each(["AERODATABOX_API_KEY","RAPIDAPI_KEY","DATABASE_URL","P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64","P6_PRIVATE_PUBLISHER_DATABASE_URL","P5_V39_PRE_DATABASE_URL"])("refuses PRE issuer sharing %s custody",async key=>{
  const f=await fixture();expect(()=>issueP6ConditionalPreReceiptFromActualRead({...f.env,[key]:"synthetic-forbidden-custody"},f.keys.privateKey,f.scope,f.actual,f.flight,f.permit)).toThrow("INDEPENDENT_PRE_SCOPE");
 });
 it("requires the independently pinned PRE key and distinct pinned POST key",async()=>{
  const f=await fixture();expect(()=>issueP6ConditionalPreReceiptFromActualRead(f.env,f.postKeys.privateKey,f.scope,f.actual,f.flight,f.permit)).toThrow("SIGNER_PIN");
  f.input.postSigner=f.keys.privateKey;await expect(f.issue()).rejects.toThrow("SIGNER_PIN");expect(f.state.insertAttempts).toBe(0);
 });
 it("does not replace an original PRE signature after changing its clock",async()=>{
  const f=await fixture(),p=JSON.parse(f.input.prePacketBytes.toString()),body=JSON.parse(Buffer.from(p.conditionalSchedulePreReceipt.bodyBase64,"base64").toString());
  body.observation.reviewedAtUtc=t("05:05");p.conditionalSchedulePreReceipt.bodyBase64=Buffer.from(JSON.stringify(body)).toString("base64");f.input.prePacketBytes=Buffer.from(JSON.stringify(p));
  await expect(f.issue()).rejects.toThrow("SIGNATURE");expect(f.state.groupReads).toBe(0);
 });
 it.each([
  ["missing actual T6",(f:any)=>{f.state.fault.missingT6=true;},"ACTUAL_T6_UNAVAILABLE"],
  ["changed T6 response",(f:any)=>{f.state.actualT6.binding_response_hash=H("changed-source");},"ACTUAL_T6_UNAVAILABLE"],
  ["changed originally reviewed schedule",(f:any)=>{f.state.actualT6.reported_departure_utc=t("12:20");},"SIGNED_PRE_ORIGINAL_DRIFT"],
  ["retimed frozen T",(f:any)=>{f.state.actualT6.selected_t_milestone_utc=t("12:15");},"ACTUAL_T6_UNAVAILABLE"],
  ["expired T6 source",(f:any)=>{f.state.actualT6.source_expires_at_utc=t("13:59");},"ACTUAL_T6_UNAVAILABLE"],
  ["wrong V0087 task packet",(f:any)=>{f.state.fault.taskPacket=H("different-packet");},"SIGNED_TASK_PACKET_OR_RECEIPT_MISMATCH"],
  ["task receipt changed while witness read completes",(f:any)=>{f.state.fault.changedTaskAt=2;},"GROUP_CHANGED_OR_STALE"],
  ["missing signed private T24 custody",(f:any)=>{f.state.fault.missingCustody=true;},/T24|WITNESS/],
  ["missing actual witness metadata",(f:any)=>{f.state.fault.missingWitness=true;},/T24|WITNESS/],
  ["changed actual witness config",(f:any)=>{f.state.witnessRow.config_hash=H("wrong-witness-config");},/T24|WITNESS/],
  ["invalid private custody signature",(f:any)=>{const w=JSON.parse(f.state.custodyRow.review_wire_bytes.toString());w.signatureBase64=Buffer.alloc(64,1).toString("base64");f.state.custodyRow.review_wire_bytes=Buffer.from(JSON.stringify(w));f.state.custodyRow.external_review_sha256=sha(f.state.custodyRow.review_wire_bytes);},/T24|WITNESS|SIGNATURE/]
 ] as const)("holds %s before a durable write",async(_label,mutate,error)=>{
  const f=await fixture();mutate(f);await expect(f.issue()).rejects.toThrow(error);expect(f.state.insertAttempts).toBe(0);
 });
 it("missing retained T24 blocks preflight and independent POST issuance before any durable bundle",async()=>{
  const f=await fixture();f.state.fragments=f.state.fragments.slice(1);f.state.now=t("06:02");
  await expect(readP6ActualConditionalPreGroup(f.input)).rejects.toThrow("ACTUAL_T24_FRAGMENT_REQUIRED");
  await expect(f.issue()).rejects.toThrow("ACTUAL_T24_FRAGMENT_REQUIRED");expect(f.state.insertAttempts).toBe(0);
 });
 it("the conditional binary target uses original reviewed T6 schedule, not frozen T or revised departure",async()=>{
  const f=await fixture();f.replacePost([f.movement(t("12:29"))]);
  await f.settle(privateP6ConditionalPostReviewEnvelope(await f.issue()));
  // Frozen T is 12:00; original T6 schedule is 12:15; POST schedule is 12:29.
  // The unrelated provider revisedTime is 12:45 in both originals.
  expect(JSON.parse(f.state.stored.payload_bytes.toString()).conditional.rows[0].value).toBe(0);
 });
 it("verifies the actual canonical POST original before signing",async()=>{
  const f=await fixture();f.state.postRow.raw_payload.departures[0].departure.scheduledTime.utc=t("12:45");
  await expect(f.issue()).rejects.toThrow(/HOLD.*(BODY|HASH|PAYLOAD|CANONICAL)/);expect(f.state.insertAttempts).toBe(0);
 });
 it.each(["missing","ambiguous","provider-id"])("rejects a canonically valid but %s POST service",async kind=>{
  const f=await fixture(),m=f.movement(t("12:30"));
  if(kind==="missing")m.number="SQ79";
  f.replacePost(kind==="ambiguous"?[m,m]:kind==="provider-id"?[{...m,id:"native-id-no-longer-conditional"}]:[m]);
  await expect(f.issue()).rejects.toThrow(/POST_(MISSING_OR_AMBIGUOUS_SERVICE|SERVICE_EVIDENCE)/);expect(f.state.insertAttempts).toBe(0);
 });
 it.each([["source",2,"PRE_SOURCE_CLOCK_REGRESSION"],["scoped",1,"PRE_GROUP_CLOCK_REGRESSION"],["source",3,"POST_SOURCE_CLOCK_REGRESSION"]] as const)(
  "rejects an independently completed %s read %s whose clock regresses between actors",async(kind,index,error)=>{
   const f=await fixture();let begins=0;
   f.state.onQuery=(actor:string,sql:string)=>{
    if(actor===kind&&sql.startsWith("BEGIN")&&++begins===index)
     f.state.now="2035-11-25T14:00:29.000Z";
   };
   await expect(f.issue()).rejects.toThrow(error);
   expect(f.state.insertAttempts).toBe(0);
  });
 it("rejects a regressed planning group clock before requesting the T24 witness",async()=>{
  const f=await fixture();f.state.now=t("06:02");
  f.state.onQuery=(kind:string,sql:string)=>{
   if(kind==="scoped"&&sql.startsWith("BEGIN"))f.state.now="2035-11-25T06:01:59.000Z";
  };
  await expect(readP6ActualConditionalPreGroup(f.input)).rejects.toThrow("PRE_GROUP_CLOCK_REGRESSION");
  expect(f.state.insertAttempts).toBe(0);
 });
 it("reads the completed POST clock again after witness latency",async()=>{
  const f=await fixture();f.state.onQuery=(kind:string,sql:string)=>{if(kind==="metadata"&&sql===P6_CONDITIONAL_T24_WITNESSES_SQL)f.state.now=t("14:07");};
  await expect(f.issue()).rejects.toThrow(/FRESH|CLOCK|STALE/);expect(f.state.insertAttempts).toBe(0);
 });
 it.each([
  ["anchor",(i:any)=>{i.anchor.sourceResponseSha256=H("ipc-drift");}],
  ["commit",(i:any)=>{i.commit.receiptSha256=H("ipc-drift");}],
  ["fragment",(i:any)=>{i.fragments[0].packet.rows[0].featureBuckets.congestion_bin=2;}],
  ["witness",(i:any)=>{i.witness.witnessRow.config_hash=H("ipc-drift");}],
  ["observed clock",(i:any)=>{i.observedDbClockUtc=t("14:01");}]
 ] as const)("detects %s tampering across private JSON IPC before INSERT",async(_label,mutate)=>{
  const f=await fixture(),ipc=JSON.parse(JSON.stringify(privateP6ConditionalPostReviewEnvelope(await f.issue())));mutate(ipc);
  await expect(f.settle(ipc)).rejects.toThrow(/HOLD_|REFUSED_/);expect(f.state.insertAttempts).toBe(0);
 });
 it("does not issue a private envelope for an asserted unbranded POST result",async()=>{
  const f=await fixture(),issued=await f.issue();expect(()=>privateP6ConditionalPostReviewEnvelope({...issued} as typeof issued)).toThrow("ACTUAL_POST_ISSUER_REQUIRED");
 });
 it("rechecks scoped task proof immediately before a write",async()=>{
  const f=await fixture(),ipc=privateP6ConditionalPostReviewEnvelope(await f.issue());f.state.fault.changedTaskAt=3;
  await expect(f.settle(ipc)).rejects.toThrow("FINAL_GROUP_CHANGED");expect(f.state.insertAttempts).toBe(0);
 });
 it("cannot turn a fresh review into authority after its 120 second limit",async()=>{
  const f=await fixture(),ipc=privateP6ConditionalPostReviewEnvelope(await f.issue());f.state.now="2035-11-25T14:02:30.001Z";
  await expect(f.settle(ipc)).rejects.toThrow("POST_REVIEW_FRESHNESS_OR_COMMIT");expect(f.state.insertAttempts).toBe(0);
 });
 it("refuses an overprivileged storage identity",async()=>{
  const f=await fixture(),ipc=privateP6ConditionalPostReviewEnvelope(await f.issue());f.state.fault.storageActor="neondb_owner";
  await expect(f.settle(ipc)).rejects.toThrow("restricted-actor");expect(f.state.insertAttempts).toBe(0);
 });
 it("does not COMMIT when the review expires during INSERT, and rolls back only once",async()=>{
  const f=await fixture(),ipc=privateP6ConditionalPostReviewEnvelope(await f.issue());
  f.state.onQuery=(kind:string,sql:string)=>{if(kind==="writer"&&sql.startsWith("INSERT INTO"))f.state.now="2035-11-25T14:02:30.001Z";};
  await expect(f.settle(ipc)).rejects.toThrow("database-research-expired");expect(f.state.insertAttempts).toBe(1);expect(f.state.commitAttempts).toBe(0);expect(f.state.stored).toBe(null);
  expect(f.state.calls.filter((c:Call)=>c.kind==="writer"&&c.sql==="ROLLBACK")).toHaveLength(1);
 });
 it("accepts an actually committed lost ACK only through exact independent readback, with truthful counters",async()=>{
  const f=await fixture(),ipc=privateP6ConditionalPostReviewEnvelope(await f.issue());f.state.fault.commit="accepted_ack_lost";
  expect(await f.settle(ipc)).toMatchObject({status:"CONDITIONAL_DERIVED_BUNDLE_EXACT_READBACK_NO_REPLAY",databaseWrites:1,insertAttempts:1,commitAcknowledged:false,independentlyReadBack:true});
  expect(f.state.insertAttempts).toBe(1);expect(f.state.commitAttempts).toBe(1);expect(f.state.releases).toContainEqual({kind:"writer",discard:true});
  expect(f.state.calls.filter((c:Call)=>c.kind==="writer"&&c.sql==="ROLLBACK")).toHaveLength(0);
  expect(await f.settle(ipc)).toMatchObject({databaseWrites:0,insertAttempts:0,commitAcknowledged:false});expect(f.state.insertAttempts).toBe(1);
 });
 it.each(["rejected_ack_lost","accepted_ack_lost_unreadable"])("does not retry or claim durable success on %s",async mode=>{
  const f=await fixture(),ipc=privateP6ConditionalPostReviewEnvelope(await f.issue());f.state.fault.commit=mode==="rejected_ack_lost"?mode:"accepted_ack_lost";f.state.fault.readback=mode==="accepted_ack_lost_unreadable";
  await expect(f.settle(ipc)).rejects.toThrow("SYNTHETIC_COMMIT_ACK_LOST");expect(f.state.insertAttempts).toBe(1);expect(f.state.commitAttempts).toBe(1);
  expect(f.state.releases).toContainEqual({kind:"writer",discard:true});expect(f.state.calls.filter((c:Call)=>c.kind==="reader"&&c.sql.startsWith("SELECT bundle_sha256"))).toHaveLength(2);
 });
 it("does not overwrite a conflicting retained exact-group bundle",async()=>{
  const f=await fixture(),ipc=privateP6ConditionalPostReviewEnvelope(await f.issue());await f.settle(ipc);f.state.stored.bundle_sha256=H("corrupt-retained-bytes");
  await expect(f.settle(ipc)).rejects.toThrow("INDEPENDENT_READBACK_CONFLICT");expect(f.state.insertAttempts).toBe(1);
 });
 it.each(["clock","post-original","scoped"])("unknown %s rollback ACK performs one cleanup attempt and destroys the session",async which=>{
  const f=await fixture();f.state.calls=[];f.state.releases=[];f.state.now=t("06:02");f.state.fault.rollbackKind=which==="scoped"?"scoped":"source";
  const operation=which==="clock"?readP7RestrictedSourceClock(f.sourcePool):which==="post-original"?(f.state.now="2035-11-25T14:00:30.000Z",readP6ActualConditionalPostOriginal(f.sourcePool,f.input.committedPost)):readP6ActualConditionalPreGroup(f.input);
  await expect(operation).rejects.toThrow(/CLEANUP_UNACKNOWLEDGED|ROLLBACK_UNACKNOWLEDGED/);
  expect(f.state.rollbackAttempts).toBe(1);expect(f.state.releases).toContainEqual({kind:f.state.fault.rollbackKind,discard:true});expect(f.state.insertAttempts).toBe(0);
 });
 it.each(["clock","post-original"])("lost BEGIN plus lost cleanup ACK in %s cannot escape as a successful read",async which=>{
  const f=await fixture();f.state.calls=[];f.state.fault.beginKind="source";f.state.fault.rollbackKind="source";
  await expect(which==="clock"?readP7RestrictedSourceClock(f.sourcePool):readP6ActualConditionalPostOriginal(f.sourcePool,f.input.committedPost)).rejects.toThrow(/CLEANUP_UNACKNOWLEDGED|ROLLBACK_UNACKNOWLEDGED/);
  expect(f.state.rollbackAttempts).toBe(1);expect(f.state.calls.filter((c:Call)=>c.kind==="source"&&c.sql.startsWith("SELECT"))).toHaveLength(0);expect(f.state.releases.at(-1)).toEqual({kind:"source",discard:true});
 });
});

// I205/T202: use a fresh branded SOURCE read with a real shorter fixture
// expiry, not a fabricated object or a changed previously signed receipt.
it("retains eligible base T6 review without optional paired POST authority when source expires by W",async()=>{
 const f=await fixture(),expiry=t("13:30");
 f.state.bound.source_expires_at_utc=expiry;f.state.sourceOriginal.source_expires_at_utc=expiry;
 const actual=await readP5SignedConditionalServiceReview(f.sourcePool,f.scope,[f.permit.reviewedT24WitnessReceipt!]);
 expect(actual.memberReview.stage14MatchedMembershipCount).toBe(1);
 expect(actual.privateSourceExpiresAtUtc).toBe(expiry);
 expect(issueP6ConditionalPreReceiptFromActualRead(f.env,f.keys.privateKey,f.scope,actual,f.flight,f.permit)).toBeUndefined();
 // Missing optional outcome must not conceal a bad identity or signer.
 expect(()=>issueP6ConditionalPreReceiptFromActualRead(f.env,f.keys.privateKey,f.scope,actual,f.flight,{...f.permit,expectedSourceResponseSha256:H("wrong-original")})).toThrow("PRE_PERMIT_DRIFT");
 expect(()=>issueP6ConditionalPreReceiptFromActualRead(f.env,f.postKeys.privateKey,f.scope,actual,f.flight,f.permit)).toThrow("SIGNER_PIN");
 const strict=JSON.parse(Buffer.from(f.wire.bodyBase64,"base64").toString("utf8"));
 strict.observation.sourceExpiresUtc=expiry;
 expect(()=>signP6ProspectiveConditionalPreReceipt(f.policy,f.policySha256,strict,f.keys.privateKey,actual.observedDbClockUtc)).toThrow("PROSPECTIVE_PRE_REVIEW_CLOCK");
 // Existing actual POST census independently excludes the short-retention
 // base observation. It cannot become a paid pair or a zero outcome.
 f.state.actualT6.source_expires_at_utc=expiry;f.state.now=t("06:02");
 const page=await auditP5ConditionalPostActualT6Batch(f.sourcePool,{
  manifestSha256:f.permit.manifestSha256,runDayIndex:f.permit.runDayIndex,airportIcao:f.permit.airportIcao,
  reviewedFrameSha256:f.permit.reviewedFrameSha256,queryDigestSha256:f.permit.queryDigestSha256,rightsSha256:f.permit.expectedReviewedSourceRightsSha256,
  protocolSha256:f.scope.protocolSha256,releaseSha256:f.permit.expectedReviewedReleaseSha256,providerContractSha256:f.permit.expectedProviderContractSha256,
  slot:f.permit.slot as "HUB",serviceWindowStartUtc:f.scope.expectedServiceWindowStartUtc,serviceWindowEndUtc:f.scope.expectedServiceWindowEndUtc,
  cohortStartUtc:f.scope.frozenStudyStartUtc,candidates:[{flightInstanceId:f.flight,expectedSelectedTNativeUtc:f.permit.selectedTNativeUtc,expectedPacketSha256:sha(f.prePacketBytes),boundSourceQueryDigests:[f.permit.queryDigestSha256]}]});
 expect(page).toMatchObject({candidateCount:1,eligibleCount:0,unavailableCount:1,providerCalls:0,databaseWrites:0});
 expect(page.privateDecisions[0]).toMatchObject({status:"CONDITIONAL_T6_UNAVAILABLE_OR_AMBIGUOUS",reason:"T6_CLOCK_RETENTION_OR_WATERMARK"});
});

it("UV021 W073: disabled or inapplicable optional POST configuration cannot veto base PRE",async()=>{
 const f=await fixture(),stale={...f.env,P6_CONDITIONAL_POST_POLICY_BASE64:"stale",P6_CONDITIONAL_POST_POLICY_SHA256:H("stale")};
 for(const enabled of [undefined,"0","false"]){
  expect(issueP6ConditionalPreReceiptFromActualRead({...stale,P6_CONDITIONAL_POST_RECEIPTS_APPROVED:enabled},f.keys.privateKey,f.scope,f.actual,f.flight,f.permit)).toBeUndefined();
 }
 // Non-witnessed base PRE has no witnessed optional pair even when
 // that separate feature is enabled but its config is malformed.
 expect(issueP6ConditionalPreReceiptFromActualRead(stale,f.keys.privateKey,f.scope,f.actual,f.flight,{...f.permit,reviewedT24WitnessReceipt:undefined})).toBeUndefined();
 // An applicable enabled pair still fails closed; valid configuration
 // still issues the genuine independently signed wire.
 expect(()=>issueP6ConditionalPreReceiptFromActualRead(stale,f.keys.privateKey,f.scope,f.actual,f.flight,f.permit)).toThrow();
 expect(issueP6ConditionalPreReceiptFromActualRead(f.env,f.keys.privateKey,f.scope,f.actual,f.flight,f.permit)).toEqual(f.wire);
 expect(f.state.insertAttempts).toBe(0);
});

it("F026/F042 W064/H064 W068/H068: optional witnessed pairing date/lifetime cannot discard independently valid base PRE",async()=>{
 const f=await fixture();
 expect(f.actual.memberReview.stage14MatchedMembershipCount).toBe(1);
 const environment=(policy:P6ConditionalSchedulePolicy)=>{
  const b=Buffer.from(JSON.stringify(policy));
  return {...f.env,P6_CONDITIONAL_POST_POLICY_BASE64:b.toString("base64"),P6_CONDITIONAL_POST_POLICY_SHA256:sha(b)};
 };
 const cases:P6ConditionalSchedulePolicy[]=[
  {...f.policy,firstRunDayIndex:3},
  {...f.policy,lastRunDayIndex:1},
  {...f.policy,pairPolicy:{...f.policy.pairPolicy,effectiveUtc:t("05:01")}},
  {...f.policy,pairPolicy:{...f.policy.pairPolicy,expiresUtc:t("05:03")}},
  {...f.policy,pairPolicy:{...f.policy.pairPolicy,expiresUtc:t("13:59")}},
  {...f.policy,pairPolicy:{...f.policy.pairPolicy,expiresUtc:t("14:00")}}
 ];
 for(const [i,policy] of cases.entries()){
  const env=environment(policy);
  expect(issueP6ConditionalPreReceiptFromActualRead(env,f.keys.privateKey,f.scope,f.actual,f.flight,f.permit)).toBeUndefined();
  expect(()=>issueP6ConditionalPreReceiptFromActualRead(env,f.postKeys.privateKey,f.scope,f.actual,f.flight,f.permit)).toThrow("SIGNER_PIN");
  expect(()=>issueP6ConditionalPreReceiptFromActualRead(env,f.keys.privateKey,f.scope,f.actual,f.flight,{...f.permit,expectedSourceResponseSha256:H("wrong original")})).toThrow("PRE_PERMIT_DRIFT");
  // The strict signer still refuses the four policies outside actual
  // PRE day/time. Only the optional no-wire branch is permissive.
  if(i<4){
   const strict=JSON.parse(Buffer.from(f.wire.bodyBase64,"base64").toString("utf8"));
   strict.policySha256=env.P6_CONDITIONAL_POST_POLICY_SHA256;
   expect(()=>signP6ProspectiveConditionalPreReceipt(policy,strict.policySha256,strict,f.keys.privateKey,f.actual.observedDbClockUtc)).toThrow("POLICY_OBSERVATION_SCOPE");
  }
 }
 const wrongProtocol=environment({...f.policy,firstRunDayIndex:3,pairPolicy:{...f.policy.pairPolicy,protocolSha256:H("wrong protocol")}});
 expect(()=>issueP6ConditionalPreReceiptFromActualRead(wrongProtocol,f.keys.privateKey,f.scope,f.actual,f.flight,f.permit)).toThrow("POLICY_OBSERVATION_SCOPE");
 const corrupt=environment({...f.policy,firstRunDayIndex:4,lastRunDayIndex:3});
 expect(()=>issueP6ConditionalPreReceiptFromActualRead(corrupt,f.keys.privateKey,f.scope,f.actual,f.flight,f.permit)).toThrow("EXACT_SEPARATE_POLICY");
 // One millisecond beyond W only proves the necessary policy lifetime;
 // it does not promise any future POST or settlement.
 const boundary=environment({...f.policy,pairPolicy:{...f.policy.pairPolicy,expiresUtc:"2035-11-25T14:00:00.001Z"}});
 const wire=issueP6ConditionalPreReceiptFromActualRead(boundary,f.keys.privateKey,f.scope,f.actual,f.flight,f.permit);
 expect(wire).toBeDefined();
 expect(verifyP6ProspectiveConditionalPreReceipt({...f.trust,policyBytes:Buffer.from(boundary.P6_CONDITIONAL_POST_POLICY_BASE64,"base64"),expectedPolicySha256:boundary.P6_CONDITIONAL_POST_POLICY_SHA256},wire!,f.actual.observedDbClockUtc).receipt.observation.serviceKey).toBe(f.flight);
 expect(f.state.insertAttempts).toBe(0);
});

it("W076: optional legacy paired receipt cannot veto a prospective shorter base review or promote it into POST authority",async()=>{
 const f=await fixture(),scope={...f.scope,minimumReviewLeadSeconds:300};
 // Synthetic actual SOURCE read only; no prospective policy installation
 // or Stage14/Phase7 proof admission is implied by this test.
 f.state.now=t("05:50");
 const actual=await readP5SignedConditionalServiceReview(f.sourcePool,scope,[f.permit.reviewedT24WitnessReceipt!]);
 expect(actual.memberReview.stage14MatchedMembershipCount).toBe(1);
 expect(issueP6ConditionalPreReceiptFromActualRead(f.env,f.keys.privateKey,scope,actual,f.flight,f.permit)).toBeUndefined();
 expect(()=>issueP6ConditionalPreReceiptFromActualRead(f.env,f.keys.privateKey,f.scope,actual,f.flight,f.permit)).toThrow("ACTUAL_PRE_REVIEW_LEAD_DRIFT");
 expect(()=>issueP6ConditionalPreReceiptFromActualRead(f.env,f.postKeys.privateKey,scope,actual,f.flight,f.permit)).toThrow("SIGNER_PIN");
 expect(()=>issueP6ConditionalPreReceiptFromActualRead(f.env,f.keys.privateKey,scope,actual,f.flight,{...f.permit,expectedSourceResponseSha256:H("wrong")})).toThrow("PRE_PERMIT_DRIFT");
 const x=JSON.parse(Buffer.from(f.wire.bodyBase64,"base64").toString("utf8"));
 x.observation.reviewedAtUtc=actual.observedDbClockUtc;
 expect(()=>signP6ProspectiveConditionalPreReceipt(f.policy,f.policySha256,x,f.keys.privateKey,actual.observedDbClockUtc)).toThrow("PROSPECTIVE_PRE_REVIEW_CLOCK");
 // The optional path also refuses a base review exactly at its own lead.
 x.observation.reviewedAtUtc=t("05:55");
 expect(()=>signP6ProspectiveConditionalPreReceiptIfRetained(f.policy,f.policySha256,x,f.keys.privateKey,t("05:55"),f.permit,300)).toThrow("PROSPECTIVE_PRE_REVIEW_CLOCK");
 expect(f.state.insertAttempts).toBe(0);
});
it("W076: exact legacy receipt lead remains exclusive and stricter base lead cannot be ignored",async()=>{
 const f=await fixture(),x=JSON.parse(Buffer.from(f.wire.bodyBase64,"base64").toString("utf8"));
 const at=(v:string,lead:number)=>{
  x.observation.reviewedAtUtc=v;
  return signP6ProspectiveConditionalPreReceiptIfRetained(f.policy,f.policySha256,x,f.keys.privateKey,v,f.permit,lead);
 };
 expect(at("2035-11-25T05:44:59.999Z",300)).toBeDefined();
 expect(at(t("05:45"),300)).toBeUndefined();
 expect(at("2035-11-25T05:54:59.999Z",300)).toBeUndefined();
 expect(()=>at(t("05:55"),300)).toThrow("PROSPECTIVE_PRE_REVIEW_CLOCK");
 expect(()=>at(t("05:40"),1200)).toThrow("PROSPECTIVE_PRE_REVIEW_CLOCK");
 expect(()=>at(t("05:04"),NaN)).toThrow("PRE_REVIEW_LEAD_SCOPE");
 expect(f.state.insertAttempts).toBe(0);
});
it("T224 standalone source evidence uses actual conditional T6 SQL and genuine ID-less POST matching, not native or T24 reads",async()=>{
 const f=await fixture();
 const pre=verifyP6ProspectiveConditionalPreReceipt(f.trust,f.wire,t("05:04")).receipt;
 f.state.now="2035-11-25T14:00:30.000Z";f.state.calls=[];
 const evidence=await readP6StandaloneT6ActualEvidence(f.sourcePool,sha(f.prePacketBytes),pre,f.input.committedPost);
 expect(evidence.anchor).toMatchObject({flightInstanceId:f.flight,horizon:"T-6h",snapshotId:"9002"});
 expect(evidence.reportedScheduledUtc).toBe(t("12:30"));
 expect(f.state.calls.filter((c:Call)=>c.sql===P5_FUTURE_CONDITIONAL_POST_ACTUAL_T6_SQL)).toHaveLength(1);
 expect(f.state.calls.filter((c:Call)=>c.sql===P6_POST_PARTITION_PRE_SQL||c.kind==="metadata"||c.kind==="custody")).toHaveLength(0);
 f.replacePost([f.movement(t("12:30")),f.movement(t("12:35"))]);
 await expect(readP6StandaloneT6ActualEvidence(f.sourcePool,sha(f.prePacketBytes),pre,f.input.committedPost)).rejects.toThrow("POST_MISSING_OR_AMBIGUOUS_SERVICE");
 expect(f.state.insertAttempts).toBe(0);
});
