import {digestP5Stage24ReviewedReceipt} from "../server/lib/disruption/phase5T24WitnessedLaterHorizonGuard_v39";
import {P6_T24_CUSTODY_SCHEMA,p6T24WitnessCustodyPath,p6T24WitnessCustodyPreimage} from "../server/lib/disruption/phase6PrivateT24WitnessReceiptTransport_v39.mjs";
import {signP6DelegatedConditionalLaterRegistry} from "../server/lib/disruption/phase6StoredSourceNativeCandidateAudit_v39.mjs";
import {readP6ConditionalLaterT24EvidencePage} from "../server/lib/disruption/phase6LaterT24EvidenceBatchReadOnly_v39";
import {deriveP6ConditionalT24Scope,verifyP6T24PrivateRegistry,p6T24RegistryReviewPreimage} from "../server/lib/disruption/phase6PrivateT24RegistryTransport_v39.mjs";
import {projectP6T24QueuePackets} from "../server/lib/disruption/phase6PrivateT24QueueRouting_v39.mjs";
import {resolveP7ConditionalPublicationPage,refreshP7ResolvedConditionalPageClock,readP7ResolvedConditionalPageBinding,publishP7StandaloneReceiptsAfterRegistry,partitionP7VerifiedProofClock} from "../server/lib/disruption/phase7IndependentPreProofPublication_v39.mjs";
import type {Phase7CanonicalFieldDisposition} from "../server/lib/disruption/phase7CanonicalFieldParity_v39";
import {verifyP5SignedLaterPreDayRegistry,type P5SignedLaterPreDayRegistry,type P5SignedLaterPreDayRegistryPins} from "../server/lib/disruption/phase5SignedLaterPreDayRegistry_v39";
import type {P5SignedSourceBatchRegistry} from "../server/lib/disruption/phase5SignedPerDaySourceBatchReadonly_v39";
import {createHash} from "node:crypto";
import {describe,it,expect} from "vitest";
import {addCanonicalFidsEnvelopeHashV39} from "../server/lib/disruption/fidsEnvelopeCanonical_v39";
import {readP7ExactConditionalSelectedFeaturesPage,readP7ReviewedTierSelectedFeaturesPage,requireP7ActualSourceReadback,readP7ActualConditionalReviewLeadSeconds} from "../server/lib/disruption/phase7IndependentPreSourceReader_v39";
import {verifyP6StandaloneT6PreAndIndependentReviews,type P6StandaloneT6SchedulePolicy} from "../server/lib/disruption/phase6StandaloneT6ScheduleReceipts_v39";
import {issueP5StandaloneT6IndependentReviews,issueP5StandaloneT6FinalPreReviews,p5StandaloneT6ReviewLeadAllowsPair,p5StandaloneT6SourceLifetimeAllowsPair,digestP5ConditionalPermitEvidence,prepareP5ConditionalPrePermitForIndependentSigning,prepareP5ConditionalPrePermitPageForIndependentSigning,buildP5ConditionalPrePacketPreview,buildP5ConditionalPreProofPage,completeP5ConditionalPreProofPage,attachP5ConditionalPreFieldProof,prepareP5ConditionalPrePermitPageFromSignedReviews,p5ConditionalReviewPagePreimage,issueP5ConditionalT24SignedReviewPage,issueP5ConditionalLaterSignedReviewPage,type P5ConditionalReviewPage} from "../server/lib/disruption/phase5ConditionalPrePermitPreparation_v39";
import {generateKeyPairSync,sign} from "node:crypto";
import {hashPhase7DurableCandidate} from "../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39";
import {digestP5LaterShardPrivatePacketFileManifest,signedP5ExternalLaterReviewBytes,verifyP5ExternalEd25519ReviewOfLaterShard,type P5Ed25519ExternalLaterShardReview,type P5Ed25519ReviewWireEnvelope} from "../server/lib/disruption/phase5ExternalEd25519LaterShardReviewerVerify_v39";
import {proposeP5ConditionalLaterPacketsAsUnsignedDayShard} from "../server/lib/disruption/phase5ReviewedLaterPacketToUnsignedDayRegistryProposal_v39";
import {verifyP5ConditionalQueuePacket} from "../server/lib/disruption/phase5ConditionalPreQueuePacket_v39";
import {verifyP5CdFrozenRoster,type P5CdFrozenRoster} from "../server/lib/disruption/phase5CdGithubBoundedPreTick_v39";
import {readP5CdConditionalPreScope} from "../server/lib/disruption/phase5CdGithubPreReleaseGate_v39";
import type {P5Stage14SingleFlightPrePermit} from "../server/lib/disruption/phase5V0079SingleBoundFlightPreWriter_v39";
import {prepareP5BoundConditionalServiceReview as prepare,readP5BoundConditionalServiceReview as read,readP5SignedConditionalServiceReview as readSigned,readP5ConditionalLaterIdentityInventory as readInventory,readP5ConditionalLaterCustodyIdentityPage as readCustodyInventory,readP5ConditionalLaterPlanningInventory as readPlanningInventory,readP5ConditionalT24PlanningInventory as readT24PlanningInventory,matchP5ConditionalStage14Members as match} from "../server/lib/disruption/phase5ConditionalBoundSourceReview_v39";
const h=(c:string)=>c.repeat(64),t=(s:string)=>"2035-11-25T"+s+":00.000Z";
function fixture(additionalDepartures:Record<string,unknown>[]=[]) {
 const manifest=createHash("sha256").update("synthetic manifest").digest("hex"),rights=createHash("sha256").update("synthetic rights review").digest("hex");
 const departures=[{number:"SQ78",codeshareStatus:"IsOperator",isCargo:false,airline:{icao:"SIA"},status:"Scheduled",departure:{scheduledTime:{utc:t("12:00")},revisedTime:{utc:t("12:15")}},arrival:{airport:{icao:"YSSY"},scheduledTime:{utc:t("20:00")}}},...additionalDepartures];
 const bytes=Buffer.from(JSON.stringify({departures,arrivals:[]}));
 const body=createHash("sha256").update(bytes).digest("hex");
 const id="c23e4567-e89b-42d3-a456-426614174013";
 const p=addCanonicalFidsEnvelopeHashV39({fidsRequestContract:{schema:"v39.fids-request-frame.application-intent.v1",endpointKind:"airport_local_fids",direction:"Departure",airportIcao:"WSSS",fromLocal:"2035-11-25T19:00",toLocal:"2035-11-25T20:00",withLeg:true,withCancelled:true,withCodeshared:true,withCargo:false,withPrivate:false,withLocation:false,openapiSha256:h("e")},payloadRepresentation:"RECONSTRUCTED_RESPONSE_JSON_NOT_VERBATIM_HTTP_BYTES",originalHttpWireBytesPreserved:false,originalDecodedEntityBodyPreserved:true,originalDecodedEntityBodyEvidence:{schema:"v39.fids-fetch-decoded-source-body.v1",representation:"FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE",bodySha256:body,bodyLengthBytes:bytes.length,bodyBase64:bytes.toString("base64")},departures,arrivals:[],fetchedAtUtc:t("05:01")});
 const scope={source:{manifestSha256:manifest,queryDigestSha256:h("b"),reviewedReleaseSha256:h("c"),rightsReviewSha256:rights,providerContractSha256:h("e"),earlyDrawSha256:h("f"),runDayIndex:2,slot:"HUB",horizon:"T-6h" as const,airportIcao:"WSSS",expectedSourceGithubRunId:"123456",maxPopulationStalenessSeconds:3600,plannedRequestUtc:t("05:00")},protocolSha256:h("1"),ownerProspectiveSeparateTierApproved:true as const,frozenStudyStartUtc:t("00:00"),policyEffectiveUtc:t("04:00"),minimumReviewLeadSeconds:900,expectedPopulationQueryId:id,expectedResponseSha256:h("2"),expectedDecodedBodySha256:body,expectedLocalFrom:"2035-11-25T19:00",expectedLocalTo:"2035-11-25T20:00"};
 const o={manifest_sha256:manifest,run_day_index:2,slot_id:"HUB",horizon:"T-6h",airport_icao:"WSSS",fids_airport_icao:"WSSS",github_run_id:"123456",attempt_run_id:"123456",state:"ACTIVE",early_draw_sha256:h("f"),reviewed_release_sha256:h("c"),rights_review_sha256:rights,provider_contract_sha256:h("e"),bound_rights:rights,population_query_id:id,original_response_hash:h("2"),fids_response_hash:h("2"),original_current:true,reserved_at:t("05:00"),fids_retrieval_utc:t("05:01"),raw_persisted_at_utc:t("05:02"),source_available:t("05:02"),bound_at_utc:t("05:03"),source_expires_at_utc:t("23:00"),service_window_start_utc:t("11:00"),service_window_end_utc:t("15:00")};
 const r={raw_payload:p,stored_response_hash:h("2"),raw_expired_at_utc:null,raw_persisted_at_utc:t("05:02"),decoded_original_body_sha256:body,binding_rights:rights,source_expires_at_utc:t("23:00"),population_query_id:id};
 return {scope,o,r};
}
describe("source-bound conditional service preparation",()=>{
 it("extracts prospective positive operator review candidate from exact original, without a native or publication claim",()=>{
  const {scope,o,r}=fixture(),x=prepare(scope,[o],[r],t("05:04"));
  expect(x.counts.conditionalCandidates).toBe(1);
  expect(x.privateCandidates[0].runDayIndex).toBe(2);
  expect(x.trainingOrPrePublicationAuthorized).toBe(false);
  expect(JSON.stringify(x)).not.toContain("SQ78");
 });
 it("matches only exact prospectively marked G5A normalized membership, not old provisional rows",()=>{
  const {scope,o,r}=fixture();
  const raw=r.raw_payload as any;
  const {canonicalEnvelopeHashSchema,canonicalEnvelopeSha256,...bare}=raw;
  const marked=addCanonicalFidsEnvelopeHashV39({...bare,fidsRequestContract:{...bare.fidsRequestContract,phase5ConditionalService:{protocolSha256:scope.protocolSha256,cohortStartUtc:scope.frozenStudyStartUtc}}});
  const report=prepare(scope,[o],[{...r,raw_payload:marked}],t("05:04"));
  const id=report.privateCandidates[0].stage14ConditionalFlightInstanceId!;
  expect(id).toMatch(/^leg:g5a:[a-f0-9]{64}$/);
  const m={population_query_id:scope.expectedPopulationQueryId,response_hash:scope.expectedResponseSha256,provider_content_expired_at_utc:null,population_member_id:"member-1",analytic_identity_id:id,canonical_flight_instance_id:id,source_airport_icao:"WSSS",dep_airport_icao:"WSSS",arr_airport_icao:"YSSY",flight_number:"SQ78",scope_classification:"unknown",codeshare_resolution_status:"g5a_conditional_operator_composite_no_native_id",source_type:"fids",population_role:"requested_airport_primary",query_direction:"Departure",dep_scheduled_utc:t("12:00"),available_at:t("05:02")};
  const x=match(scope,report,[m],1,t("05:04"));
  expect(x.stage14MatchedMembershipCount).toBe(1);
  // A previously valid report may no longer meet the required lead.
  expect(match(scope,report,[m],1,t("05:45")).stage14MatchedMembershipCount).toBe(0);
  expect(x.privateReviewProposals[0]).toMatchObject({flightInstanceId:id,identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",reviewedStableServiceKeySha256:id.slice(8)});
  expect(x.actualPreIssued).toBe(false);
  expect(x.privateReviewProposals[0]).toMatchObject({sourceMemberAvailableUtc:t("05:02"),observedDbClockUtc:t("05:04"),
   sourceBodySha256:scope.expectedDecodedBodySha256,queryDigestSha256:scope.source.queryDigestSha256});
  for(const patch of [{dep_scheduled_utc:null},{available_at:null},{available_at:"invalid"},{available_at:t("05:01")}])
   expect(match(scope,report,[{...m,...patch}],1,t("05:04"),t("05:02")).stage14MatchedMembershipCount).toBe(0);
  expect(()=>match(scope,report,[m,{...m,analytic_identity_id:"other"}],2,t("05:04"))).toThrow(/DUPLICATE_POPULATION_MEMBER_ID/);
  // Repeated analytic identities remain ambiguous even with distinct
  // stored member IDs; unrelated valid memberships must not be suppressed.
  const collisions=Array.from({length:2499},(_,i)=>({...m,population_member_id:"collision-"+i,analytic_identity_id:"unrelated"}));
  expect(match(scope,report,[m,...collisions],2500,t("05:04")).stage14MatchedMembershipCount).toBe(1);
  expect(match(scope,report,[m,...collisions.map(c=>({...c,analytic_identity_id:id}))],2500,t("05:04"))).toMatchObject({stage14MatchedMembershipCount:0,missingOrAmbiguous:1});
  expect(()=>match(scope,report,[m,...collisions.slice(0,2498),{...collisions[2498],response_hash:h("9")}],2500,t("05:04"))).toThrow(/MEMBER_CUSTODY/);
  expect(JSON.stringify(x)).not.toContain(id);
  expect(match(scope,report,[{...m,canonical_flight_instance_id:null}],1,t("05:04")).stage14MatchedMembershipCount).toBe(0);
  expect(match(scope,prepare(scope,[o],[r],t("05:04")),[m],1,t("05:04")).stage14MatchedMembershipCount).toBe(0);
  expect(()=>match(scope,report,[m],2,t("05:04"))).toThrow(/MEMBER_COUNT/);
  expect(()=>match(scope,report,[{...m,response_hash:h("9")}],1,t("05:04"))).toThrow(/MEMBER_CUSTODY/);
 });
 it("F026/F033 final feature clock cannot promote a member rejected at the authenticated member read",async()=>{
  const {scope,o,r}=fixture([{number:"SQ79",codeshareStatus:"IsOperator",isCargo:false,airline:{icao:"SIA"},status:"Scheduled",
   departure:{scheduledTime:{utc:t("12:00")},revisedTime:{utc:t("12:15")}},arrival:{airport:{icao:"YSSY"},scheduledTime:{utc:t("20:00")}}}]);
  const {expectedDecodedBodySha256,...rest}=scope;
  const input={...rest,expectedServiceWindowStartUtc:t("11:00"),expectedServiceWindowEndUtc:t("15:00"),externalContentUseReviewSha256:h("8")};
  const raw=r.raw_payload as any;
  const {canonicalEnvelopeHashSchema,canonicalEnvelopeSha256,...bare}=raw;
  const marked=addCanonicalFidsEnvelopeHashV39({...bare,fidsRequestContract:{...bare.fidsRequestContract,phase5ConditionalService:{protocolSha256:scope.protocolSha256,cohortStartUtc:scope.frozenStudyStartUtc}}});
  const candidates=prepare(scope,[o],[{...r,raw_payload:marked}],t("05:04")).privateCandidates;
  expect(candidates).toHaveLength(2);
  const members=candidates.map((c,i)=>({population_query_id:scope.expectedPopulationQueryId,response_hash:scope.expectedResponseSha256,
   provider_content_expired_at_utc:null,population_member_id:"member-"+i,analytic_identity_id:c.stage14ConditionalFlightInstanceId,
   canonical_flight_instance_id:c.stage14ConditionalFlightInstanceId,source_airport_icao:"WSSS",dep_airport_icao:"WSSS",
   arr_airport_icao:"YSSY",flight_number:c.operatorFlightNumber,scope_classification:"unknown",
   codeshare_resolution_status:"g5a_conditional_operator_composite_no_native_id",source_type:"fids",
   population_role:"requested_airport_primary",query_direction:"Departure",dep_scheduled_utc:t("12:00"),
   available_at:c.operatorFlightNumber==="SQ78"?t("05:02"):t("05:05")}));
  const first=candidates.find(c=>c.operatorFlightNumber==="SQ78")!.stage14ConditionalFlightInstanceId;
  const second=candidates.find(c=>c.operatorFlightNumber==="SQ79")!.stage14ConditionalFlightInstanceId;
  const clocks=[t("05:04"),t("05:04"),t("05:04"),t("05:06")],queries:string[]=[];
  let clockIndex=0;
  const pool={connect:async()=>({release(){},query:async(sql:string)=>{
   queries.push(sql);
   if(sql.startsWith("SELECT session_user"))return {rows:[{login:"phase5_p5_source_login_20261108",actor:"phase5_fids_source_prod_20261107",db:"neondb",version:160010,ro:"on",primary:true}]};
   if(sql.includes("FROM clean.phase5_fids_allowed_query_v39"))return {rows:[{...o,normalized_members_count:members.length,conditional_source_protocol_sha256:scope.protocolSha256,decoded_original_body_sha256:expectedDecodedBodySha256}]};
   if(sql.includes("SELECT r.raw_payload"))return {rows:[{...r,raw_payload:marked}]};
   if(sql.includes("FROM clean.flight_population"))return {rows:members};
   if(sql.startsWith("SELECT clock_timestamp()"))return {rows:[{at:clocks[clockIndex++]}]};
   return {rows:[]};
  }})};
  const actual=await readSigned(pool,input);
  expect(actual.observedDbClockUtc).toBe(t("05:06"));
  expect(actual.report.counts.conditionalCandidates).toBe(2);
  expect(actual.memberReview).toMatchObject({stage14MatchedMembershipCount:1,missingOrAmbiguous:1,actualPreIssued:false});
  expect(actual.memberReview.privateReviewProposals.map(p=>p.flightInstanceId)).toEqual([first]);
  expect(actual.memberReview.privateReviewProposals[0].observedDbClockUtc).toBe(t("05:06"));
  expect(actual.privateFeatureDrafts.map(p=>p.flightInstanceId)).toEqual([first]);
  expect(actual.privateFeatureDrafts.some(p=>p.flightInstanceId===second)).toBe(false);
  expect(actual.conditionalFeatureReview).toMatchObject({featureDraftCount:1,lateDraftCount:0,actualPreIssued:false});
  expect(JSON.stringify(actual)).not.toContain(first);
  expect(queries.filter(q=>q.includes("FROM clean.flight_population"))).toHaveLength(1);
  expect(queries.at(-1)).toBe("COMMIT");
 });
 it("F026/F033/S038 exact page compiles only selected feature drafts, retaining full original custody and clock screens",async()=>{
  const {scope,o,r}=fixture([{number:"SQ79",codeshareStatus:"IsOperator",isCargo:false,airline:{icao:"SIA"},status:"Scheduled",
   departure:{scheduledTime:{utc:t("12:02")},revisedTime:{utc:t("12:15")}},arrival:{airport:{icao:"YSSY"},scheduledTime:{utc:t("20:02")}}}]);
  const {expectedDecodedBodySha256,...rest}=scope;
  const input={...rest,expectedServiceWindowStartUtc:t("11:00"),expectedServiceWindowEndUtc:t("15:00"),externalContentUseReviewSha256:h("8")};
  const raw=r.raw_payload as any;
  const {canonicalEnvelopeHashSchema,canonicalEnvelopeSha256,...bare}=raw;
  const marked=addCanonicalFidsEnvelopeHashV39({...bare,fidsRequestContract:{...bare.fidsRequestContract,phase5ConditionalService:{protocolSha256:scope.protocolSha256,cohortStartUtc:scope.frozenStudyStartUtc}}});
  const candidates=prepare(scope,[o],[{...r,raw_payload:marked}],t("05:04")).privateCandidates;
  expect(candidates).toHaveLength(2);
  const members=candidates.map((c,i)=>({population_query_id:scope.expectedPopulationQueryId,response_hash:scope.expectedResponseSha256,
   provider_content_expired_at_utc:null,population_member_id:"page-member-"+i,analytic_identity_id:c.stage14ConditionalFlightInstanceId,
   canonical_flight_instance_id:c.stage14ConditionalFlightInstanceId,source_airport_icao:"WSSS",dep_airport_icao:"WSSS",
   arr_airport_icao:"YSSY",flight_number:c.operatorFlightNumber,scope_classification:"unknown",
   codeshare_resolution_status:"g5a_conditional_operator_composite_no_native_id",source_type:"fids",
   population_role:"requested_airport_primary",query_direction:"Departure",dep_scheduled_utc:c.selectedReportedDepartureUtc,available_at:t("05:02")}));
  const first=candidates[0].stage14ConditionalFlightInstanceId!,second=candidates[1].stage14ConditionalFlightInstanceId!;
  function makePool(final=t("05:04"),corrupt=false,memberClock=t("05:04"),firstAvailable?:string,sourceExpiry=t("23:00")){
   let clocks=0,connects=0;const calls:string[]=[];
   const pool={connect:async()=>{connects++;return {release(){},query:async(sql:string)=>{
    calls.push(sql);
    if(sql.startsWith("SELECT session_user"))return {rows:[{login:"phase5_p5_source_login_20261108",actor:"phase5_fids_source_prod_20261107",db:"neondb",version:160010,ro:"on",primary:true}]};
    if(sql.includes("FROM clean.phase5_fids_allowed_query_v39"))return {rows:[{...o,source_expires_at_utc:sourceExpiry,normalized_members_count:members.length,conditional_source_protocol_sha256:scope.protocolSha256,decoded_original_body_sha256:expectedDecodedBodySha256}]};
    if(sql.includes("SELECT r.raw_payload"))return {rows:[{...r,source_expires_at_utc:sourceExpiry,raw_payload:marked}]};
    if(sql.includes("FROM clean.flight_population"))return {rows:corrupt?[members[0],{...members[1],response_hash:h("9")}]:firstAvailable?[{...members[0],available_at:firstAvailable},members[1]]:members};
    if(sql.startsWith("SELECT clock_timestamp()")){const i=clocks++;return {rows:[{at:i===3?final:i===2?memberClock:t("05:04")}]};}
    return {rows:[]};
   }}}};
   return {pool,calls,connects:()=>connects};
  }
  const full=await readSigned(makePool().pool,input);
  expect(full.privateFeatureDrafts).toHaveLength(2);
  const f=makePool(),page=await readSigned(f.pool,input,undefined,[first]);
  expect(page.report.counts).toEqual(full.report.counts);
  expect(page.memberReview.stage14MatchedMembershipCount).toBe(2);
  expect(page.memberReview.privateReviewProposals.map(p=>p.flightInstanceId)).toEqual(full.memberReview.privateReviewProposals.map(p=>p.flightInstanceId));
  expect(page.privateFeatureDrafts).toEqual(full.privateFeatureDrafts.filter(d=>d.flightInstanceId===first));
  expect(page.conditionalFeatureReview).toMatchObject({featureCompilationScope:"EXACT_REQUESTED_PAGE_FULL_ORIGINAL_SCREEN",requestedFeatureCount:1,compiledBeforeFinalClockCount:1,featureDraftCount:1,lateDraftCount:0,actualPreIssued:false});
  expect(JSON.stringify(page)).not.toContain(first);expect(JSON.stringify(page)).not.toContain(second);
  expect(f.calls.filter(sql=>sql.includes("SELECT r.raw_payload"))).toHaveLength(1);
  expect(f.calls.filter(sql=>sql.includes("FROM clean.flight_population"))).toHaveLength(1);
  expect(f.calls.at(-1)).toBe("COMMIT");
  const missing=await readSigned(makePool().pool,input,undefined,["leg:g5a:"+h("0")]);
  expect(missing.privateFeatureDrafts).toHaveLength(0);
  expect(missing.memberReview.stage14MatchedMembershipCount).toBe(2);
  const late=await readSigned(makePool(t("05:45")).pool,input,undefined,[first]);
  expect(late.privateFeatureDrafts).toHaveLength(0);
  expect(late.conditionalFeatureReview).toMatchObject({compiledBeforeFinalClockCount:1,lateDraftCount:1});
  expect(late.memberReview.stage14MatchedMembershipCount).toBe(1);
  expect(late.privateElapsedFeaturePairs.map(x=>x.proposal.flightInstanceId)).toEqual([first]);
  expect(JSON.stringify(late)).not.toContain(first);
  // Independently signed synthetic page: the first member loses its lead
  // during final feature work, the second remains eligible.
  const keys=generateKeyPairSync("ed25519"),hash=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex"),code="a".repeat(40);
  const authority={expectedReviewerFingerprintSha256:hash(keys.publicKey.export({type:"spki",format:"der"})),reviewerPublicKeyPem:keys.publicKey.export({type:"spki",format:"pem"}).toString(),expectedReviewedCodeSha:code,forbiddenSignerFingerprints:[h("c")],independentlyApprovedStandaloneProtocolSha256:h("b")};
  const artifacts=full.memberReview.privateReviewProposals.map(p=>{
   const d=full.privateFeatureDrafts.find(x=>x.flightInstanceId===p.flightInstanceId)!;
   const review={schema:"v39.phase5.external-conditional-pre-permit-review.v1",reviewedCodeSha:code,reviewedProtocolSha256:scope.protocolSha256,
    reviewedMemberEvidenceSha256:digestP5ConditionalPermitEvidence(p,d,full.privateSourceBoundAtUtc),reviewedAtUtc:t("05:04"),
    reviewedFrameSha256:h("4"),reviewedConfigSha256:h("5"),reviewedConditionalServiceEvidenceSha256:h("6"),reviewedReportedScheduleEvidenceSha256:h("7"),
    reviewedRunAndRetentionEvidenceSha256:h("8"),frozenBuilderSha256:h("9"),builderFrozenAtUtc:t("04:00"),
    selectedTConfig:{milestone:"departure.scheduledTime.utc",version:"v1",artifactHash:h("a"),verifiedProviderNativeSchedule:true,semanticsEvidenceSha256:h("7")},
    reviewedConditionalScheduleSourceAndUse:true,nativeOperatingLegCertified:false,
    reviewedStandaloneLaterNoT24:{schema:"v39.phase5.standalone-later-asof-no-t24.v1",reviewedProtocolSha256:h("b"),reviewedOriginalResponseSha256:scope.expectedResponseSha256,
     reviewedNativeTSemanticsSha256:h("7"),missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",independentLaterAsOfAndMissingnessReviewAttested:true}};
   const b=Buffer.from(JSON.stringify(review));
   return {flightInstanceId:p.flightInstanceId,reviewArtifactBase64:b.toString("base64"),reviewArtifactSha256:hash(b),separatelyApprovedStandaloneProtocolSha256:h("b")};
  });
  const signedPage:P5ConditionalReviewPage={schema:"v39.phase5.conditional-pre-external-review-page.v1",reviewedCodeSha:code,manifestSha256:scope.source.manifestSha256,
   rightsSha256:scope.source.rightsReviewSha256,protocolSha256:scope.protocolSha256,externalContentUseReviewSha256:h("8"),queryDigestSha256:scope.source.queryDigestSha256,
   populationQueryId:scope.expectedPopulationQueryId,responseSha256:scope.expectedResponseSha256,runDayIndex:scope.source.runDayIndex,horizon:scope.source.horizon,sourceGithubRunId:scope.source.expectedSourceGithubRunId,reviews:artifacts};
  const wire=(page=signedPage)=>({page,signatureBase64:sign(null,p5ConditionalReviewPagePreimage(page),keys.privateKey).toString("base64")});
  const mode="CENSOR_AUTHENTIC_ELAPSED_PEERS" as const,ids=[first,second];
  await expect(prepareP5ConditionalPrePermitPageFromSignedReviews(makePool(t("05:45")).pool,input,ids,wire(),authority)).rejects.toThrow("CURRENT_ELIGIBLE_MEMBER_REQUIRED");
  const mixedDb=makePool(t("05:45"));
  const mixed=await prepareP5ConditionalPrePermitPageFromSignedReviews(mixedDb.pool,input,ids,wire(),authority,mode);
  expect(mixed).toMatchObject({preparedCount:1,reviewClockHeldCount:1,signedPrePacketsIssued:0,databaseWrites:0,providerCalls:0});
  expect(mixed.privatePrepared.map(p=>p.privatePermit.flightInstanceId)).toEqual([second]);
  expect(JSON.stringify(mixed)).not.toContain(first);
  expect(mixedDb.calls.filter(x=>x.includes("SELECT r.raw_payload"))).toHaveLength(1);
  const allLate=await prepareP5ConditionalPrePermitPageFromSignedReviews(makePool(t("05:47")).pool,input,ids,wire(),authority,mode);
  expect(allLate.preparedCount).toBe(0);expect(allLate.reviewClockHeldCount).toBe(2);
  // The same peer can lose its lead earlier, during the actual membership
  // query. Preserve the live peer without inventing an earlier observation.
  const earlyDb=makePool(t("05:45"),false,t("05:45"));
  const early=await readSigned(earlyDb.pool,input,undefined,ids);
  expect(early.privateFeatureDrafts.map(x=>x.flightInstanceId)).toEqual([second]);
  expect(early.privateElapsedFeaturePairs).toHaveLength(1);
  expect(early.privateElapsedFeaturePairs[0]).toMatchObject({validationClockUtc:t("05:04"),
   proposal:{flightInstanceId:first,observedDbClockUtc:t("05:45")}});
  expect(JSON.stringify(early)).not.toContain(first);
  expect(earlyDb.calls.filter(x=>x.includes("FROM clean.flight_population"))).toHaveLength(1);
  const earlyMixed=await prepareP5ConditionalPrePermitPageFromSignedReviews(makePool(t("05:45"),false,t("05:45")).pool,input,ids,wire(),authority,mode);
  expect(earlyMixed).toMatchObject({preparedCount:1,reviewClockHeldCount:1,signedPrePacketsIssued:0});
  expect(earlyMixed.privatePrepared.map(p=>p.privatePermit.flightInstanceId)).toEqual([second]);
  const earlyAll=await prepareP5ConditionalPrePermitPageFromSignedReviews(makePool(t("05:47"),false,t("05:47")).pool,input,ids,wire(),authority,mode);
  expect(earlyAll).toMatchObject({preparedCount:0,reviewClockHeldCount:2});
  await expect(prepareP5ConditionalPrePermitPageFromSignedReviews(makePool(t("05:45"),false,t("05:45")).pool,input,ids,wire(),authority)).rejects.toThrow("CURRENT_ELIGIBLE_MEMBER_REQUIRED");
  // Later availability cannot be retrospectively used as earlier evidence.
  await expect(prepareP5ConditionalPrePermitPageFromSignedReviews(makePool(t("05:45"),false,t("05:45"),t("05:44")).pool,input,ids,wire(),authority,mode)).rejects.toThrow("CURRENT_ELIGIBLE_MEMBER_REQUIRED");
  await expect(prepareP5ConditionalPrePermitPageFromSignedReviews(makePool(t("05:45"),true,t("05:45")).pool,input,ids,wire(),authority,mode)).rejects.toThrow("MEMBER_CUSTODY");
  // Even a correctly signed but incorrect elapsed review must still hold.
  const badReview=JSON.parse(Buffer.from(artifacts[0].reviewArtifactBase64,"base64").toString("utf8"));
  const badBytes=Buffer.from(JSON.stringify({...badReview,reviewedMemberEvidenceSha256:h("0")}));
  const invalidPage={...signedPage,reviews:[{...artifacts[0],reviewArtifactBase64:badBytes.toString("base64"),reviewArtifactSha256:hash(badBytes)},artifacts[1]]};
  await expect(prepareP5ConditionalPrePermitPageFromSignedReviews(makePool(t("05:45")).pool,input,ids,wire(invalidPage),authority,mode)).rejects.toThrow("MEMBER_REVIEW_OR_PROSPECTIVE_CLOCK");
  await expect(prepareP5ConditionalPrePermitPageFromSignedReviews(makePool(t("05:45"),false,t("05:45")).pool,input,ids,wire(invalidPage),authority,mode)).rejects.toThrow("MEMBER_REVIEW_OR_PROSPECTIVE_CLOCK");
  await expect(prepareP5ConditionalPrePermitPageFromSignedReviews(makePool(t("05:45"),true).pool,input,ids,wire(),authority,mode)).rejects.toThrow("MEMBER_CUSTODY");

  // The actual independent proof ingress receives only the still-live
  // member after a fresh clock between signed permit reassembly and roles.
  // Both original signed review artifacts were authenticated first.
  const proofSigner=generateKeyPairSync("ed25519");
  const contract={sourceToReleaseMappingExpiryHours:24,researchExpiryUtc:"2036-01-01T00:00:00.000Z"},
   profile={mappingExpiryHours:24},dispositions:Phase7CanonicalFieldDisposition[]=[];
  const review={schema:"v39.phase7.prospective-pre-preservation-review.v1",manifestSha256:scope.source.manifestSha256,
   rightsSha256:scope.source.rightsReviewSha256,contractSha256:hashPhase7DurableCandidate(contract),profileSha256:hashPhase7DurableCandidate(profile),
   dispositionsSha256:hashPhase7DurableCandidate(dispositions),mappingHours:24,researchExpiryUtc:contract.researchExpiryUtc,
   approvedForPreDurableStorage:true,boundedSameLegLinkApproved:true};
  const reviewSha=hashPhase7DurableCandidate(review);
  const proofEnv={V39_P5_MANIFEST_SHA256:scope.source.manifestSha256,V39_P5_RIGHTS_SHA256:scope.source.rightsReviewSha256,
   P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256:reviewSha,
   P6_PHASE7_PRE_POLICY_BASE64:Buffer.from(JSON.stringify({contract,profile,dispositions,review,reviewSha256:reviewSha})).toString("base64"),
   P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:hash(proofSigner.publicKey.export({type:"spki",format:"der"})),
   P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64:Buffer.from(proofSigner.publicKey.export({type:"spki",format:"pem"})).toString("base64")};
  const requestedProofs:string[][]=[];
  const proofPortAt=(issuedAtUtc:string)=>({readExactPermitProofs:async(ps:readonly P5Stage14SingleFlightPrePermit[])=>{
   requestedProofs.push(ps.map(p=>p.flightInstanceId));
   return new Map(ps.map(p=>{
    const key=hashPhase7DurableCandidate(p);
    const raw=Buffer.from(JSON.stringify({schema:"v39.phase7.separate-pre-field-proof.v1",manifestSha256:p.manifestSha256,
     rightsSha256:p.expectedReviewedSourceRightsSha256,policySha256:reviewSha,permitSha256:key,issuedAtUtc,
     validUntilUtc:new Date(Date.parse(p.selectedTNativeUtc)-21600000).toISOString(),fields:[]}));
    return [key,{payloadBase64:raw.toString("base64"),signatureBase64:sign(null,raw,proofSigner.privateKey).toString("base64")}] as const;
   }));
  }});
  const proofPort=proofPortAt(t("05:45"));
  const proofArgs={pool:makePool().pool,scope:input,requestedFlightIds:ids,reviewWire:wire(),reviewAuthority:authority,env:proofEnv,port:proofPort};
  const resolved=await resolveP7ConditionalPublicationPage({...proofArgs,readClock:async()=>t("05:45")});
  expect(resolved).toMatchObject({packetCount:1,reviewClockHeldCount:1,proofClockHeldCount:0});
  expect(resolved.privateAttachedPackets.map((x:any)=>x.packet.prePermit.flightInstanceId)).toEqual([second]);
  expect(requestedProofs).toEqual([[second]]);
  expect(await resolveP7ConditionalPublicationPage({...proofArgs,pool:makePool().pool,readClock:async()=>t("05:47")})).toBeNull();
  expect(requestedProofs).toEqual([[second]]);
  await expect(resolveP7ConditionalPublicationPage({...proofArgs,pool:makePool().pool,reviewWire:wire(invalidPage),readClock:async()=>t("05:47")})).rejects.toThrow("MEMBER_REVIEW_OR_PROSPECTIVE_CLOCK");
  expect(requestedProofs).toEqual([[second]]);
  // Final standalone review keeps the original two-member signed wire.
  // The ordinary exact reader must still refuse this partial selector.
  const selectedDb=makePool(t("05:45"),false,t("05:45"));
  const selected=await prepareP5ConditionalPrePermitPageFromSignedReviews(selectedDb.pool,input,[second],wire(),authority,"STANDALONE_FINAL_EXACT_SUBSET");
  expect(selected.privatePrepared.map(p=>p.privatePermit.flightInstanceId)).toEqual([second]);
  expect(selectedDb.calls.filter(x=>x.includes("FROM clean.flight_population"))).toHaveLength(1);
  // W073/H073: the exact final optional receipt selector may contain a
  // peer which crosses its deadline during this authenticated reread.
  // Retain the ordered commitment to that peer, not a signable permit.
  const finalMixed=await prepareP5ConditionalPrePermitPageFromSignedReviews(makePool(t("05:45"),false,t("05:45")).pool,input,ids,wire(),authority,"STANDALONE_FINAL_EXACT_SUBSET");
  const fullPrepared=await prepareP5ConditionalPrePermitPageFromSignedReviews(makePool().pool,input,ids,wire(),authority,"STANDALONE_FINAL_EXACT_SUBSET");
  expect(finalMixed).toMatchObject({preparedCount:1,reviewClockHeldCount:1,signedPrePacketsIssued:0});
  expect(finalMixed.privatePrepared.map(p=>p.privatePermit.flightInstanceId)).toEqual([second]);
  expect(finalMixed.privateVerifiedPermitSha256s).toEqual(fullPrepared.privatePrepared.map(p=>hashPhase7DurableCandidate(p.privatePermit)));
  expect(JSON.stringify(finalMixed)).not.toContain(finalMixed.privateVerifiedPermitSha256s[0]);
  const finalAll=await prepareP5ConditionalPrePermitPageFromSignedReviews(makePool(t("05:47"),false,t("05:47")).pool,input,ids,wire(),authority,"STANDALONE_FINAL_EXACT_SUBSET");
  expect(finalAll).toMatchObject({preparedCount:0,reviewClockHeldCount:2});
  expect(finalAll.privateVerifiedPermitSha256s).toEqual(finalMixed.privateVerifiedPermitSha256s);
  await expect(prepareP5ConditionalPrePermitPageFromSignedReviews(makePool(t("05:45"),false,t("05:45"),t("05:44")).pool,input,ids,wire(),authority,"STANDALONE_FINAL_EXACT_SUBSET")).rejects.toThrow("CURRENT_ELIGIBLE_MEMBER_REQUIRED");
  await expect(prepareP5ConditionalPrePermitPageFromSignedReviews(makePool(t("05:45"),true,t("05:45")).pool,input,ids,wire(),authority,"STANDALONE_FINAL_EXACT_SUBSET")).rejects.toThrow("MEMBER_CUSTODY");
  await expect(prepareP5ConditionalPrePermitPageFromSignedReviews(makePool().pool,input,[second],wire(),authority)).rejects.toThrow("EXACT_SIGNED_REVIEW_PAGE_SCOPE");
  await expect(prepareP5ConditionalPrePermitPageFromSignedReviews(makePool().pool,input,[second,first],wire(),authority,"STANDALONE_FINAL_EXACT_SUBSET")).rejects.toThrow("EXACT_SIGNED_REVIEW_ARTIFACT_SET");
  const noSig=makePool();
  await expect(prepareP5ConditionalPrePermitPageFromSignedReviews(noSig.pool,input,[second],{...wire(),signatureBase64:Buffer.alloc(64).toString("base64")},authority,"STANDALONE_FINAL_EXACT_SUBSET")).rejects.toThrow("SIGNED_REVIEW_PAGE_SIGNATURE");
  expect(noSig.connects()).toBe(0);
  const omittedDrift={...signedPage,reviews:[{...artifacts[0],reviewArtifactSha256:h("0")},artifacts[1]]};
  await expect(prepareP5ConditionalPrePermitPageFromSignedReviews(makePool().pool,input,[second],wire(omittedDrift),authority,"STANDALONE_FINAL_EXACT_SUBSET")).rejects.toThrow("EXACT_SIGNED_REVIEW_ARTIFACT_BYTES");
  const optionalEnv={...proofEnv,P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",P6_STANDALONE_T6_SCHEDULE_POLICY_BASE64:"synthetic-port-only",P6_STANDALONE_T6_SCHEDULE_POLICY_SHA256:h("d")};
  let optionalCalls=0;
  const partial=await resolveP7ConditionalPublicationPage({...proofArgs,pool:makePool().pool,env:optionalEnv,readClock:async()=>t("05:45"),port:{...proofPort,
   publishStandaloneT6PreReviews:async(ps:readonly P5Stage14SingleFlightPrePermit[],taskPage:any)=>{
    optionalCalls++;
    expect(ps.map(p=>p.flightInstanceId)).toEqual([second]);
    expect(taskPage.reviewWire).toEqual(wire());
    expect(taskPage.tasks).toHaveLength(1);
    expect(taskPage.tasks[0].permitSha256).toBe(hashPhase7DurableCandidate(ps[0]));
    return {committedCount:1};
   }}});
  const committed={status:"REVIEWED_LATER_SHARD_AND_SIGNED_DAY_APPEND_ACTUAL_READBACK_NO_GO",automatedDelegatedDaySignatureIssued:true,runDayIndex:scope.source.runDayIndex,
   verifiedPacketCount:1,indexSha256:h("d"),providerCalls:0,phase6PaidGo:false};
  const stillLive=refreshP7ResolvedConditionalPageClock(partial,t("05:46"));
  expect(stillLive.packetCount).toBe(1);
  expect(stillLive.standaloneReceiptDeferredCount).toBe(1);
  expect(stillLive.standaloneReceiptAcknowledgedCount).toBe(0);
  expect(optionalCalls).toBe(0);
  await expect(publishP7StandaloneReceiptsAfterRegistry(stillLive,committed)).resolves.toEqual({committedCount:1,deferredCount:0});
  await expect(publishP7StandaloneReceiptsAfterRegistry(partial,committed)).rejects.toThrow("STANDALONE_RECEIPT_ALREADY_ATTEMPTED_NO_REPLAY");
  expect(optionalCalls).toBe(1);
  // Both members have valid base PRE, but the shared actual source
  // lifetime covers the first member's paired outcome and not the second.
  // Authenticate the exact shortened-lifetime original, keep the complete
  // signed review and both committed base packets, then send only the
  // applicable original task to the optional independent receipt roles.
  const shortPool=()=>makePool(t("05:04"),false,t("05:04"),undefined,t("14:01")).pool;
  const shortOriginal=await readSigned(shortPool(),input);
  const shortArtifacts=shortOriginal.memberReview.privateReviewProposals.map(p=>{
   const a=artifacts.find(x=>x.flightInstanceId===p.flightInstanceId)!;
   const d=shortOriginal.privateFeatureDrafts.find(x=>x.flightInstanceId===p.flightInstanceId)!;
   const b=Buffer.from(JSON.stringify({...JSON.parse(Buffer.from(a.reviewArtifactBase64,"base64").toString("utf8")),
    reviewedMemberEvidenceSha256:digestP5ConditionalPermitEvidence(p,d,shortOriginal.privateSourceBoundAtUtc)}));
   return {...a,reviewArtifactBase64:b.toString("base64"),reviewArtifactSha256:hash(b)};
  });
  const shortWire=wire({...signedPage,reviews:shortArtifacts});
  let shortCalls=0;
  const both=await resolveP7ConditionalPublicationPage({...proofArgs,pool:shortPool(),reviewWire:shortWire,env:optionalEnv,
   readClock:async()=>t("05:05"),port:{...proofPortAt(t("05:05")),
    publishStandaloneT6PreReviews:async(ps:readonly P5Stage14SingleFlightPrePermit[],taskPage:any)=>{
     shortCalls++;
     expect(ps.map(p=>p.flightInstanceId)).toEqual([first]);
     expect(taskPage.reviewWire).toEqual(shortWire);
     expect(taskPage.tasks).toHaveLength(1);
     expect(taskPage.tasks[0].permitSha256).toBe(hashPhase7DurableCandidate(ps[0]));
     return {committedCount:1};
    }}});
  expect(both).toMatchObject({packetCount:2,standaloneReceiptDeferredCount:2});
  expect(both.privateAttachedPackets.map((x:any)=>x.packet.prePermit.flightInstanceId)).toEqual(ids);
  expect(shortCalls).toBe(0);
  await expect(publishP7StandaloneReceiptsAfterRegistry(both,{...committed,verifiedPacketCount:2})).resolves.toEqual({committedCount:1,deferredCount:1});
  expect(shortCalls).toBe(1);
  expect(both.privateAttachedPackets.map((x:any)=>x.packet.prePermit.flightInstanceId)).toEqual(ids);
  const unknown="leg:g5a:"+h("0"),unknownPage={...signedPage,reviews:[{...artifacts[0],flightInstanceId:unknown},artifacts[1]]};
  await expect(prepareP5ConditionalPrePermitPageFromSignedReviews(makePool(t("05:45")).pool,input,[unknown,second],wire(unknownPage),authority,mode)).rejects.toThrow("CURRENT_ELIGIBLE_MEMBER_REQUIRED");
  for(const invalid of [[],[first,first],["bad"],Array.from({length:97},()=>first),new Array(1)]){
   const x=makePool();
   await expect(readSigned(x.pool,input,undefined,invalid)).rejects.toThrow("EXACT_FEATURE_PAGE_SCOPE");
   expect(x.connects()).toBe(0);
  }
  const corrupted=makePool(t("05:04"),true);
  await expect(readSigned(corrupted.pool,input,undefined,[first])).rejects.toThrow("MEMBER_CUSTODY");
  expect(corrupted.calls.at(-1)).toBe("ROLLBACK");
  // Later witness discovery also uses the exact page without turning an
  // unsigned identity inventory into a timing or scientific review.
  const inventoryFull=await readInventory(makePool().pool,input);
  const inventoryDb=makePool(),inventory=await readInventory(inventoryDb.pool,input,[second]);
  expect(inventory.report.predictionTimingReviewed).toBe(false);
  expect(inventory.report.initialTimingScreen).toBeNull();
  expect(inventory.memberReview.privateReviewProposals).toEqual(inventoryFull.memberReview.privateReviewProposals);
  expect(inventory.memberReview.privateReviewProposals.every(x=>x.forecastReferenceEvidence==="PENDING_T24_REVIEW")).toBe(true);
  expect(inventory.privateFeatureDrafts).toEqual(inventoryFull.privateFeatureDrafts.filter(d=>d.flightInstanceId===second));
  expect(inventory.conditionalFeatureReview).toMatchObject({predictionTimingReviewed:false,requestedFeatureCount:1,compiledBeforeFinalClockCount:1,featureDraftCount:1,actualPreIssued:false});
  expect(inventoryDb.calls.filter(sql=>sql.includes("SELECT r.raw_payload"))).toHaveLength(1);
  expect(inventoryDb.calls.filter(sql=>sql.includes("FROM clean.flight_population"))).toHaveLength(1);
  expect(JSON.stringify(inventory)).not.toContain(second);
  // UV020 F026/F033: the separate custody reader does not compile unused
  // movement supplements or request a feature-completion clock. The exact
  // identity inventory and actual later feature review remain unchanged.
  const custodyDb=makePool(),custodyPage=await readCustodyInventory(custodyDb.pool,input,[second]);
  expect(custodyPage.report.predictionTimingReviewed).toBe(false);
  expect(custodyPage.memberReview.privateReviewProposals).toEqual(inventory.memberReview.privateReviewProposals);
  expect(custodyPage.privateFeatureDrafts).toHaveLength(0);
  expect(custodyPage.privateRequestedStoredMemberCount).toBe(1);
  expect(custodyPage.conditionalFeatureReview).toMatchObject({status:"CONDITIONAL_CUSTODY_IDENTITY_ONLY_NO_FEATURE_DRAFTS",featureCompilationScope:"CUSTODY_IDENTITY_ONLY_FULL_ORIGINAL_SCREEN",featureDraftCount:0,compiledBeforeFinalClockCount:0,actualPreIssued:false});
  expect(custodyDb.calls.filter(sql=>sql.startsWith("SELECT clock_timestamp()"))).toHaveLength(3);
  expect(inventoryDb.calls.filter(sql=>sql.startsWith("SELECT clock_timestamp()"))).toHaveLength(4);
  expect(custodyDb.calls.at(-1)).toBe("COMMIT");
  expect(JSON.stringify(custodyPage)).not.toContain(second);
  // Initial later SOURCE planning also avoids building all movement drafts
  // before the original T24/standalone timing reference is authenticated.
  const planningDb=makePool(),planning=await readPlanningInventory(planningDb.pool,input);
  expect(planning.report.predictionTimingReviewed).toBe(false);
  expect(planning.memberReview.privateReviewProposals).toEqual(inventoryFull.memberReview.privateReviewProposals);
  expect(planning.privateFeatureDrafts).toHaveLength(0);
  expect(planning.privatePermitReadbacks).toBeNull();
  expect(planning.conditionalFeatureReview).toMatchObject({status:"CONDITIONAL_PLANNING_IDENTITIES_NO_FEATURE_DRAFTS",predictionTimingReviewed:false,planningIdentityCount:inventoryFull.memberReview.privateReviewProposals.length,featureCompilationScope:"PLANNING_IDENTITY_ONLY_FULL_ORIGINAL_SCREEN",featureDraftCount:0,actualPreIssued:false});
  expect(planningDb.calls.filter(sql=>sql.startsWith("SELECT clock_timestamp()"))).toHaveLength(3);
  expect(planningDb.calls.filter(sql=>sql.includes("SELECT r.raw_payload"))).toHaveLength(1);
  expect(planningDb.calls.filter(sql=>sql.includes("FROM clean.flight_population"))).toHaveLength(1);
  expect(planningDb.calls.at(-1)).toBe("COMMIT");
  expect(JSON.stringify(planning)).not.toContain(second);
  const invalidPlanning=makePool();
  await expect(readPlanningInventory(invalidPlanning.pool,{...input,externalContentUseReviewSha256:"bad"})).rejects.toThrow("LATER_IDENTITY_INVENTORY_SCOPE");
  expect(invalidPlanning.connects()).toBe(0);
  const corruptPlanning=makePool(t("05:04"),true);
  await expect(readPlanningInventory(corruptPlanning.pool,input)).rejects.toThrow("MEMBER_CUSTODY");
  expect(corruptPlanning.calls.at(-1)).toBe("ROLLBACK");
  const corruptCustody=makePool(t("05:04"),true);
  await expect(readCustodyInventory(corruptCustody.pool,input,[first])).rejects.toThrow("MEMBER_CUSTODY");
  expect(corruptCustody.calls.at(-1)).toBe("ROLLBACK");
  const invalidCustody=makePool();
  await expect(readCustodyInventory(invalidCustody.pool,input,[second,second])).rejects.toThrow("EXACT_FEATURE_PAGE_SCOPE");
  expect(invalidCustody.connects()).toBe(0);
  const invalidInventory=makePool();
  await expect(readInventory(invalidInventory.pool,input,[second,second])).rejects.toThrow("EXACT_FEATURE_PAGE_SCOPE");
  expect(invalidInventory.connects()).toBe(0);
  const corruptInventory=makePool(t("05:04"),true);
  await expect(readInventory(corruptInventory.pool,input,[first])).rejects.toThrow("MEMBER_CUSTODY");
  expect(corruptInventory.calls.at(-1)).toBe("ROLLBACK");
 });
 it("rejects wrong response, body, rights, day, request scope, and late binding",()=>{
  const {scope,o,r}=fixture();
  expect(()=>prepare(scope,[{...o,original_response_hash:h("9")}],[r],t("05:04"))).toThrow(/ORIGINAL_BINDING/);
  expect(()=>prepare(scope,[o],[{...r,decoded_original_body_sha256:h("9")}],t("05:04"))).toThrow(/ORIGINAL_BINDING/);
  expect(()=>prepare(scope,[o],[{...r,binding_rights:h("9")}],t("05:04"))).toThrow(/ORIGINAL_BINDING/);
  expect(()=>prepare(scope,[{...o,run_day_index:3}],[r],t("05:04"))).toThrow(/ORIGINAL_BINDING/);
  expect(()=>prepare({...scope,expectedLocalTo:"wrong"},[o],[r],t("05:04"))).toThrow(/ORIGINAL_BINDING/);
  expect(()=>prepare(scope,[{...o,bound_at_utc:t("05:10")}],[r],t("05:04"))).toThrow(/SOURCE_CLOCK/);
  expect(()=>prepare({...scope,policyEffectiveUtc:t("05:01")},[o],[r],t("05:04"))).toThrow(/RETROSPECTIVE/);
 });
 it("accepts the real Stage28 SOURCE group and rejects the login-only or wrong database session before raw read",async()=>{
  const {scope,o,r}=fixture();
  const good={login:"phase5_p5_source_login_20261108",actor:"phase5_fids_source_prod_20261107",db:"neondb",version:160010,ro:"on",primary:true};
  const make=(role:Record<string,unknown>)=>{
   const queries:string[]=[];
   const pool={connect:async()=>({release(){},query:async(sql:string)=>{
    queries.push(sql);
    if(sql.startsWith("SELECT session_user"))return {rows:[role]};
    if(sql.includes("FROM clean.phase5_fids_allowed_query_v39"))return {rows:[{...o,normalized_members_count:0}]};
    if(sql.includes("SELECT r.raw_payload"))return {rows:[r]};
    if(sql.includes("FROM clean.flight_population"))return {rows:[]};
    if(sql.startsWith("SELECT clock_timestamp()"))return {rows:[{at:t("05:04")}]};
    return {rows:[]};
   }})};
   return {pool,queries};
  };
  const ok=make(good);
  const result=await read(ok.pool,scope);
  expect(result.report.counts.conditionalCandidates).toBe(1);
  expect(result.memberReview.stage14MatchedMembershipCount).toBe(0);
  expect(ok.queries.at(-1)).toBe("COMMIT");
  expect(ok.queries.filter(sql=>sql.startsWith("SET LOCAL"))).toEqual(["SET LOCAL statement_timeout='15s'; SET LOCAL lock_timeout='2000ms'"]);
  for(const bad of [{actor:good.login},{actor:"phase5_fids_pre_writer_prod_20261107"},{db:"wrong"},{version:150000},{version:170000},{version:NaN},{primary:false},{ro:"off"}]){
   const rejected=make({...good,...bad});
   await expect(read(rejected.pool,scope)).rejects.toThrow(/ROLE/);
   expect(rejected.queries.some(x=>x.includes("raw_payload"))).toBe(false);
   expect(rejected.queries.at(-1)).toBe("ROLLBACK");
  }
 });
 it("runtime signed read binds the actual stored digest and requires the prospective source marker before raw read",async()=>{
  const {scope,o,r}=fixture();
  const {expectedDecodedBodySha256,...rest}=scope;
  const input={...rest,expectedServiceWindowStartUtc:t("11:00"),expectedServiceWindowEndUtc:t("15:00")};
  const raw=r.raw_payload as any;
  const {canonicalEnvelopeHashSchema,canonicalEnvelopeSha256,...bare}=raw;
  const marked=addCanonicalFidsEnvelopeHashV39({...bare,fidsRequestContract:{...bare.fidsRequestContract,phase5ConditionalService:{protocolSha256:scope.protocolSha256,cohortStartUtc:scope.frozenStudyStartUtc}}});
  const make=(marker:string,body:string,original=marked,members:Record<string,unknown>[]=[],clocks:string[]=[])=>{
   const queries:string[]=[];let clockIndex=0;
   const pool={connect:async()=>({release(){},query:async(sql:string)=>{
    queries.push(sql);
    if(sql.startsWith("SELECT session_user"))return {rows:[{login:"phase5_p5_source_login_20261108",actor:"phase5_fids_source_prod_20261107",db:"neondb",version:160010,ro:"on",primary:true}]};
    if(sql.includes("FROM clean.phase5_fids_allowed_query_v39"))return {rows:[{...o,normalized_members_count:members.length,conditional_source_protocol_sha256:marker,decoded_original_body_sha256:body}]};
    if(sql.includes("SELECT r.raw_payload"))return {rows:[{...r,raw_payload:original}]};
    if(sql.includes("FROM clean.flight_population"))return {rows:members};
    if(sql.startsWith("SELECT clock_timestamp()"))return {rows:[{at:clocks[clockIndex++]??t("05:04")}]};
    return {rows:[]};
   }})};
   return {pool,queries};
  };
  const good=make(scope.protocolSha256,expectedDecodedBodySha256);
  expect((await readSigned(good.pool,input)).report.counts.conditionalCandidates).toBe(1);
  const window=make(scope.protocolSha256,expectedDecodedBodySha256);
  await expect(readSigned(window.pool,{...input,expectedServiceWindowEndUtc:t("14:00")})).rejects.toThrow(/SIGNED_SOURCE_WINDOW_DRIFT/);
  expect(window.queries.some(x=>x.includes("SELECT r.raw_payload"))).toBe(false);
  expect(good.queries.at(-1)).toBe("COMMIT");
  const id=prepare(scope,[o],[{...r,raw_payload:marked}],t("05:04")).privateCandidates[0].stage14ConditionalFlightInstanceId!;
  const m={population_query_id:scope.expectedPopulationQueryId,response_hash:scope.expectedResponseSha256,provider_content_expired_at_utc:null,population_member_id:"member-1",analytic_identity_id:id,canonical_flight_instance_id:id,source_airport_icao:"WSSS",dep_airport_icao:"WSSS",arr_airport_icao:"YSSY",flight_number:"SQ78",scope_classification:"unknown",codeshare_resolution_status:"g5a_conditional_operator_composite_no_native_id",source_type:"fids",population_role:"requested_airport_primary",query_direction:"Departure",dep_scheduled_utc:t("12:00"),available_at:t("05:02")};
  const actual=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
  const noFeature=await readSigned(actual.pool,input);
  expect(noFeature.conditionalFeatureReview.featureDraftCount).toBe(0);
  const withFeature=await readSigned(actual.pool,{...input,externalContentUseReviewSha256:h("8")});
  expect(withFeature.conditionalFeatureReview).toMatchObject({featureDraftCount:1,evidencedFidsFields:4,missingFidsFields:0,actualPreIssued:false});
  const draft=withFeature.privateFeatureDrafts[0];
  expect(draft.identityEvidenceTier).toBe("CONDITIONAL_QUERY_FILTERED_SERVICE");
  expect(draft.physicalGateOutCertified).toBe(false);
  expect(draft.compiled.bundle.observations.map(x=>[x.field,x.value])).toEqual([["operating_carrier","SIA"],["scheduled_arrival_utc",t("20:00")],["provider_revised_departure_utc",t("12:15")],["reported_pre_departure_status","Scheduled"]]);
  expect(draft.compiled.bundle.externalSourceAndContentsReviewReceiptSha256).toBe(h("8"));
  // F033: the final clock arrives after the minimum review lead was lost.
  // No stale private proposal or candidate can survive just because the
  // earlier source/member read completed before the boundary.
  const late=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m],
   [t("05:04"),t("05:04"),t("05:04"),t("05:45")]);
  const expiredLead=await readSigned(late.pool,{...input,externalContentUseReviewSha256:h("8")});
  expect(expiredLead.observedDbClockUtc).toBe(t("05:45"));
  expect(expiredLead.report.counts).toMatchObject({conditionalCandidates:0,lateOrStale:1});
  expect(expiredLead.report.privateCandidates).toHaveLength(0);
  expect(expiredLead.memberReview.stage14MatchedMembershipCount).toBe(0);
  expect(expiredLead.memberReview.privateReviewProposals).toHaveLength(0);
  expect(expiredLead.conditionalFeatureReview).toMatchObject({featureDraftCount:0,lateDraftCount:1,actualPreIssued:false});
  expect(expiredLead.privateFeatureDrafts).toHaveLength(0);
  // An exact lead boundary can pass while the normalized members are being
  // read. The first verified body is not reinterpreted at a new clock.
  const memberLate=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m],
   [t("05:04"),t("05:04"),t("05:45")]);
  const droppedBeforeFeatures=await readSigned(memberLate.pool,{...input,externalContentUseReviewSha256:h("8")});
  expect(droppedBeforeFeatures.report.counts).toMatchObject({conditionalCandidates:0,lateOrStale:1});
  expect(droppedBeforeFeatures.privateFeatureDrafts).toEqual([]);
  expect(memberLate.queries.filter(x=>x.includes("SELECT r.raw_payload"))).toHaveLength(1);
  for(const [clocks,error] of [
   [[t("05:04"),t("05:03")],"ORIGINAL_READ_CLOCK_MOVED_BACKWARD"],
   [[t("05:04"),t("05:05"),t("05:04")],"FRESH_MEMBER_CLOCK"],
   [[t("05:04"),t("05:04"),t("05:05"),t("05:04")],"FRESH_FEATURE_CLOCK"]
  ] as const){
   const backwards=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m],[...clocks]);
   await expect(readSigned(backwards.pool,{...input,externalContentUseReviewSha256:h("8")})).rejects.toThrow(error);
   expect(backwards.queries.at(-1)).toBe("ROLLBACK");
   expect(backwards.queries).not.toContain("COMMIT");
  }
  const stillLive=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m],
   [t("05:04"),t("05:04"),t("05:04"),t("05:44")]);
  const updated=await readSigned(stillLive.pool,{...input,externalContentUseReviewSha256:h("8")});
  expect(updated.memberReview.privateReviewProposals[0].observedDbClockUtc).toBe(t("05:44"));
  expect(updated.privateFeatureDrafts).toHaveLength(1);
  expect(JSON.stringify(withFeature)).not.toMatch(/SIA|SQ78|Scheduled|privateFeatureDrafts/);
  // Exact independent conditional readback uses the same original and actual
  // restricted reader, not a publisher's self-declared feature values.
  const p={manifestSha256:scope.source.manifestSha256,queryDigestSha256:scope.source.queryDigestSha256,
   expectedSourcePopulationQueryId:scope.expectedPopulationQueryId,expectedSourceResponseSha256:scope.expectedResponseSha256,
   runDayIndex:2,slot:"HUB",horizon:"T-6h",airportIcao:"WSSS",flightInstanceId:id,expectedGithubSourceRunId:"123456",
   expectedReviewedReleaseSha256:scope.source.reviewedReleaseSha256,expectedReviewedSourceRightsSha256:scope.source.rightsReviewSha256,
   expectedProviderContractSha256:scope.source.providerContractSha256,expectedEarlyDrawSha256:scope.source.earlyDrawSha256,
   selectedTNativeUtc:t("12:00"),maxPopulationStalenessSeconds:3600,identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",
   requireProspectiveConditionalSourceMarker:true,externalConditionalScheduleSourceAndUseReviewed:true,
   reviewedProtocolAmendmentSha256:scope.protocolSha256,reviewedStableServiceKeySha256:id.slice(8),
   expectedOperatorFlightNumber:"SQ78",expectedDestinationIcao:"YSSY",reviewedSupplementalFeatureBundle:draft.compiled.bundle
  } as P5Stage14SingleFlightPrePermit;
  const proofScope={...input,externalContentUseReviewSha256:h("8")};
  // T053: conditional later uses the same actual PRE/witness lookup and
  // independent private custody read, without manufacturing a native dossier.
  const witnessPolicy={independentT24CustodyTrustApproved:true as const,runDayIndex:2,reviewedCodeSha:"a".repeat(40),
   manifestSha256:scope.source.manifestSha256,rightsSha256:scope.source.rightsReviewSha256,releaseSha256:scope.source.reviewedReleaseSha256,
   policySha256:h("7"),reviewerFingerprintSha256:h("6"),reviewerPublicKeyPem:"synthetic unused on absent receipt",
   expectedFrameSha256:h("4"),expectedConfigSha256:h("5"),expectedSelectedTVersion:"departure.scheduledTime.utc:v1:"+h("e"),
   maximumRetentionHours:24,policyValidFromUtc:t("00:00"),policyValidUntilUtc:t("23:00")};
  const custody={trust:witnessPolicy,scope:{privateT24CustodyApproved:true as const,existingPaidDispatchApproved:false as const,adbAutoCollect:"0" as const,phase6ProcessArmed:"0" as const,expectedSessionLogin:"phase6_private_reader_login_ci_later"},
   readerClient:{query:async(sql:string)=>{
    if(sql.includes("clock_timestamp()"))return {rowCount:1,rows:[{db:"neondb",actor:"phase6_private_frozen_reader_v39",login:"phase6_private_reader_login_ci_later",ro:"on",replica:false,version:160010,db_now:t("05:04"),index_select:true,index_insert:false,index_update:false,index_delete:false,packet_select:true,packet_insert:false,packet_update:false,packet_delete:false,login_enabled:true,login_superuser:false,login_createrole:false,login_bypassrls:false,group_login:false,group_superuser:false,group_bypassrls:false}]};
    return {rowCount:0,rows:[]};
   }}};
  const preRead=(partial=false,calls:string[]=[],failSettings=false)=>({connect:async()=>({release(){},query:async(sql:string,args?:unknown[])=>{
   calls.push(sql);
   if(sql.includes("ANY($1::text[])"))expect(args?.[0]).toEqual([id]);
   if(failSettings&&sql.startsWith("SET LOCAL"))throw Error("synthetic witness setup acknowledgement lost");
   if(sql.includes("current_database()"))return {rowCount:1,rows:[{db:"neondb",actor:"phase5_fids_pre_writer_prod_20261107",login:"phase5_p30_pre_login_20261107",ro:"on",replica:false,version:160010,now:t("05:04")}]};
   if(sql.includes("SELECT flight_instance_id,id::text")&&partial)return {rowCount:1,rows:[{flight_instance_id:id,snapshot_id:"1"}]};
   return {rowCount:0,rows:[]};
  }})}) as any;
  const laterScope={independentConditionalLaterEvidenceReadApproved:true as const,existingPaidDispatchApproved:false as const,
   expectedReviewedCodeSha:"a".repeat(40),expectedProtocolSha256:scope.protocolSha256,expectedContentUseReviewSha256:h("8"),
   expectedFrameSha256:h("4"),expectedConfigSha256:h("5"),expectedSelectedTVersion:witnessPolicy.expectedSelectedTVersion};
  // Exact scope rejection must occur before any custody or PRE read.
  await expect(readP6ConditionalLaterT24EvidencePage(actual.pool,preRead(),proofScope,[id,id],laterScope,custody)).rejects.toThrow(/CONDITIONAL_EXACT_SCOPE/);
  await expect(readP6ConditionalLaterT24EvidencePage(actual.pool,preRead(),proofScope,[id],{...laterScope,expectedProtocolSha256:h("9")},custody)).rejects.toThrow(/CONDITIONAL_EXACT_SCOPE/);
  const witnessCalls:string[]=[];
  const absent=await readP6ConditionalLaterT24EvidencePage(actual.pool,preRead(false,witnessCalls),proofScope,[id],laterScope,custody);
  expect(witnessCalls.filter(sql=>sql.startsWith("SET LOCAL"))).toEqual(["SET LOCAL statement_timeout='10000ms'; SET LOCAL lock_timeout='2000ms'"]);
  expect(witnessCalls.filter(sql=>sql==="ROLLBACK")).toHaveLength(1);
  const failedSetup:string[]=[];
  await expect(readP6ConditionalLaterT24EvidencePage(actual.pool,preRead(false,failedSetup,true),proofScope,[id],laterScope,custody)).rejects.toThrow("synthetic witness setup acknowledgement lost");
  expect(failedSetup).toEqual(["BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY","SET LOCAL statement_timeout='10000ms'; SET LOCAL lock_timeout='2000ms'","ROLLBACK"]);
  expect(absent.privateDecisions[0].status).toBe("T24_ABSENT_AFTER_CUTOFF_SEPARATE_MISSINGNESS_REVIEW_REQUIRED");
  expect(absent.standaloneLaterAuthorized).toBe(false);
  expect(absent.privateCustodyAbsentCount).toBe(1);
  expect(JSON.stringify(absent)).not.toContain(id);
  const partial=await readP6ConditionalLaterT24EvidencePage(actual.pool,preRead(true),proofScope,[id],laterScope,custody);
  expect(partial.privateDecisions[0].status).toBe("T24_PARTIAL_OR_AMBIGUOUS_NO_REPLAY");
  expect(partial.standaloneLaterAuthorized).toBe(false);
  // F026/S012: one unmatched SOURCE peer is neither a T24 absence
  // nor a reason to withhold the actual matched member.
  const unmatched="leg:g5a:"+h("0");
  expect(unmatched).not.toBe(id);
  const mixed=await readP6ConditionalLaterT24EvidencePage(actual.pool,preRead(),proofScope,[unmatched,id],laterScope,custody);
  expect(mixed).toMatchObject({candidateCount:2,counts:{CONDITIONAL_CURRENT_SOURCE_MEMBER_NOT_MATCHED:1,T24_ABSENT_AFTER_CUTOFF_SEPARATE_MISSINGNESS_REVIEW_REQUIRED:1},privateCustodyAbsentCount:1,standaloneLaterAuthorized:false,providerCalls:0,databaseWrites:0});
  expect(mixed.privateDecisions).toEqual([
   {flightInstanceId:unmatched,horizon:"T-6h",status:"CONDITIONAL_CURRENT_SOURCE_MEMBER_NOT_MATCHED",receiptSha256:null},
   {flightInstanceId:id,horizon:"T-6h",status:"T24_ABSENT_AFTER_CUTOFF_SEPARATE_MISSINGNESS_REVIEW_REQUIRED",receiptSha256:null}]);
  expect(mixed.privateCustodyReceipts).toHaveLength(0);
  expect(JSON.stringify(mixed)).not.toContain(unmatched);
  const noneCalls:string[]=[],noneCustodyCalls:string[]=[];
  const noMatchSource=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
  const noMatchCustody={...custody,readerClient:{query:async(sql:string)=>{noneCustodyCalls.push(sql);throw Error("unexpected custody read for unmatched page");}}};
  const noMatch=await readP6ConditionalLaterT24EvidencePage(noMatchSource.pool,preRead(false,noneCalls),proofScope,[unmatched],laterScope,noMatchCustody);
  expect(noMatch).toMatchObject({candidateCount:1,counts:{CONDITIONAL_CURRENT_SOURCE_MEMBER_NOT_MATCHED:1},
   privateCustodyVerifiedCount:0,privateCustodyAbsentCount:0,privateCustodyUnresolvedCount:0,
   standaloneLaterAuthorized:false,reviewedPacketsIssued:0,providerCalls:0,databaseWrites:0});
  expect(noMatch.privateDecisions).toEqual([{flightInstanceId:unmatched,horizon:"T-6h",status:"CONDITIONAL_CURRENT_SOURCE_MEMBER_NOT_MATCHED",receiptSha256:null}]);
  expect(noMatch.privateCustodyReceipts).toEqual([]);
  expect(JSON.stringify(noMatch)).not.toContain(unmatched);
  expect(noneCalls).toHaveLength(0);expect(noneCustodyCalls).toHaveLength(0);
  expect(noMatchSource.queries.filter(x=>x.includes("SELECT r.raw_payload"))).toHaveLength(1);
  const verifiedInventory=await readP6ConditionalLaterT24EvidencePage(actual.pool,preRead(),proofScope,[id],laterScope,custody);
  expect(verifiedInventory.privateDecisions[0].status).toBe("T24_ABSENT_AFTER_CUTOFF_SEPARATE_MISSINGNESS_REVIEW_REQUIRED");
  // A stored requested ID with mismatching member semantics is structural,
  // not the clean unmatched ID above. Do not access either witness port.
  for(const drift of [{...m,canonical_flight_instance_id:unmatched},{...m,flight_number:"ZZ999"},{...m,dep_airport_icao:"ZZZZ"}]){
   const mismatch=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[drift]);
   await expect(readP6ConditionalLaterT24EvidencePage(mismatch.pool,preRead(false,noneCalls),proofScope,[id],laterScope,noMatchCustody)).rejects.toThrow("CONDITIONAL_CURRENT_MEMBER_REQUIRED");
  }
  expect(noneCalls).toHaveLength(0);expect(noneCustodyCalls).toHaveLength(0);
  const badMembers=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[{...m,response_hash:h("0")}]);
  await expect(readP6ConditionalLaterT24EvidencePage(badMembers.pool,preRead(),proofScope,[unmatched,id],laterScope,custody)).rejects.toThrow("MEMBER_CUSTODY");

  // T061: actual restricted source/custody/PRE reads drive independent
  // later review. Explicit separate delegation; absent is not partial.
  const laterKeys=generateKeyPairSync("ed25519"),laterHash=(x:string|Buffer)=>createHash("sha256").update(x).digest("hex");
  const laterFp=laterHash(laterKeys.publicKey.export({format:"der",type:"spki"})),laterCode="a".repeat(40);
  const conditionalScope={protocolSha256:scope.protocolSha256,externalContentUseReviewSha256:h("8")};
  const custodyKeys=generateKeyPairSync("ed25519"),custodyPem=custodyKeys.publicKey.export({format:"pem",type:"spki"}).toString();
  const protectedCustody={independentT24CustodyTrustApproved:true as const,policySha256:witnessPolicy.policySha256,
   reviewerFingerprintSha256:laterHash(custodyKeys.publicKey.export({format:"der",type:"spki"})),reviewerPublicKeyPem:custodyPem,
   maximumRetentionHours:witnessPolicy.maximumRetentionHours,policyValidFromUtc:witnessPolicy.policyValidFromUtc,policyValidUntilUtc:witnessPolicy.policyValidUntilUtc};
  const exactCustody={...custody,trust:{...custody.trust,...protectedCustody}};
  const laterPolicy={schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,approvedCodeSha:laterCode,
   manifestSha256:scope.source.manifestSha256,rightsSha256:scope.source.rightsReviewSha256,releaseSha256:scope.source.reviewedReleaseSha256,
   providerContractSha256:scope.source.providerContractSha256,frameSha256:h("4"),configSha256:h("5"),
   conditionalPreFeatureReview:{schema:"v39.phase5.conditional-pre-feature-review-policy.v1",approved:true,rightsSha256:scope.source.rightsReviewSha256,...conditionalScope},
   conditionalLaterPermitReview:{schema:"v39.phase5.conditional-later-permit-review-delegation.v1",approved:true,...conditionalScope,reviewerFingerprintSha256:laterFp,
    reportedScheduleSemanticsSha256:h("7"),validFromUtc:t("04:00"),validUntilUtc:t("23:00"),standaloneNoT24ProtocolSha256:h("b")},
   nativeLaterReview:{approved:true,t24Custody:protectedCustody,frameSha256:h("4"),configSha256:h("5"),builderSha256:h("9"),builderFrozenAtUtc:t("04:00"),
    runAndRetentionEvidenceSha256:h("8"),laterReviewerFingerprintSha256:h("c"),validFromUtc:t("00:00"),validUntilUtc:t("23:00"),
    selectedTConfig:{milestone:"departure.scheduledTime.utc",version:"v1",artifactHash:h("e"),verifiedProviderNativeSchedule:true,semanticsEvidenceSha256:h("7")},
    conditionalLaterDayAppendPolicy:{schema:"v39.phase6.delegated-later-day-append-review-policy.v1",delegatedAutomatedLaterDayAppendApproved:true,approvedCodeSha:laterCode,
     manifestSha256:scope.source.manifestSha256,rightsSha256:scope.source.rightsReviewSha256,releaseSha256:scope.source.reviewedReleaseSha256,
     laterReviewerFingerprintSha256:h("c"),dayReviewerFingerprintSha256:h("d"),queryReviewerFingerprintSha256:h("f"),validFromUtc:t("00:00"),validUntilUtc:t("23:00"),
     conditionalLaterPreScope:{...conditionalScope,independentlyApprovedStandaloneProtocolSha256:h("b")}}}};
  const issueLater=(policy:unknown,partial=false,actualCustody:Parameters<typeof issueP5ConditionalLaterSignedReviewPage>[4]=exactCustody,sourcePool=actual.pool,metadataPool=preRead(partial),metadataEnabled=false,requested=[id],optionalEnv:NodeJS.ProcessEnv={})=>{
   const bytes=Buffer.from(JSON.stringify(policy)),sha=laterHash(bytes);
   return issueP5ConditionalLaterSignedReviewPage(sourcePool,metadataPool,proofScope,requested,actualCustody,{policyBytes:bytes,expectedPolicySha256:sha,
    expectedReviewedCodeSha:laterCode,expectedReviewerFingerprintSha256:laterFp,forbiddenSignerFingerprints:[h("c"),h("d"),h("f")],signer:laterKeys.privateKey,
    env:{P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_APPROVED:"1",P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:laterFp,P6_NONPAID_DAILY_POLICY_SHA256:sha,
     V39_P5_MANIFEST_SHA256:scope.source.manifestSha256,V39_P5_RIGHTS_SHA256:scope.source.rightsReviewSha256,
     P6_PHASE7_PRIVATE_REVIEW_READER_LOGIN:custody.scope.expectedSessionLogin,...(metadataEnabled?{P6_CONDITIONAL_LATER_METADATA_READ_ENABLED:"1"}:{}),...optionalEnv}});
  };
  const issued=await issueLater(laterPolicy);
  expect(issued).toMatchObject({reviewedCount:1,heldCount:0,providerCalls:0,databaseWrites:0});
  expect(JSON.stringify(issued)).not.toContain(id);
  const mixedIssued=await issueLater(laterPolicy,false,exactCustody,actual.pool,preRead(),false,[unmatched,id]);
  expect(mixedIssued).toMatchObject({reviewedCount:1,heldCount:1,diagnostics:{requestedCount:2,reviewedCount:1,
   custodyCounts:{CONDITIONAL_CURRENT_SOURCE_MEMBER_NOT_MATCHED:1,T24_ABSENT_AFTER_CUTOFF_SEPARATE_MISSINGNESS_REVIEW_REQUIRED:1},
   heldCounts:{sourceOrTimingNotEligible:1,missingT24WithoutStandalone:0,otherWitnessHold:0}}});
  expect(mixedIssued.privateWire?.page.reviews.map(r=>r.flightInstanceId)).toEqual([id]);
  expect(JSON.stringify(mixedIssued)).not.toContain(unmatched);
  // An entire unmatched page must be a normal zero-review result, so the
  // caller can continue to another exact page. No invented T24 absence.
  const emptyIssueSource=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
  const emptyIssueMetadata:string[]=[];
  const emptyIssue=await issueLater(laterPolicy,false,{...exactCustody,readerClient:noMatchCustody.readerClient},
   emptyIssueSource.pool,preRead(false,emptyIssueMetadata),false,[unmatched]);
  expect(emptyIssue).toMatchObject({reviewedCount:0,heldCount:1,providerCalls:0,databaseWrites:0,
   diagnostics:{requestedCount:1,reviewedCount:0,custodyCounts:{CONDITIONAL_CURRENT_SOURCE_MEMBER_NOT_MATCHED:1},
    heldCounts:{sourceOrTimingNotEligible:1,missingT24WithoutStandalone:0,otherWitnessHold:0}}});
  expect(emptyIssue.privateWire).toBeNull();
  expect(JSON.stringify(emptyIssue)).not.toContain(unmatched);
  expect(emptyIssueSource.queries.filter(x=>x.includes("SELECT r.raw_payload"))).toHaveLength(1);
  expect(emptyIssueMetadata).toHaveLength(0);expect(noneCustodyCalls).toHaveLength(0);
  // A subsequent independently matched page still produces its real wire.
  const nextIssue=await issueLater(laterPolicy,false,exactCustody,actual.pool,preRead(),false,[id]);
  expect(nextIssue.privateWire?.page.reviews.map(r=>r.flightInstanceId)).toEqual([id]);
  const verified=await prepareP5ConditionalPrePermitPageFromSignedReviews(actual.pool,proofScope,[id],issued.privateWire!,{
   expectedReviewerFingerprintSha256:laterFp,reviewerPublicKeyPem:laterKeys.publicKey.export({format:"pem",type:"spki"}).toString(),
   expectedReviewedCodeSha:laterCode,forbiddenSignerFingerprints:[h("c")],independentlyApprovedStandaloneProtocolSha256:h("b")});
  expect(verified.privatePrepared[0].privatePermit.reviewedStandaloneLaterNoT24?.missingT24Class).toBe("HONEST_T24_UNOBSERVED_NOT_BACKFILLED");
  const partialSource=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
  const partialIssue=await issueLater(laterPolicy,true,exactCustody,partialSource.pool);
  expect(partialIssue.privateWire).toBeNull();
  expect(partialIssue).toMatchObject({reviewedCount:0,heldCount:1,diagnostics:{heldCounts:{otherWitnessHold:1}}});
  // The authenticated identity/custody observation is sufficient to hold
  // an impossible review: do not read/compile the same original again.
  expect(partialSource.queries.filter(x=>x.includes("SELECT r.raw_payload"))).toHaveLength(1);
  const witnessedOnly={...laterPolicy,conditionalLaterPermitReview:{...laterPolicy.conditionalLaterPermitReview,standaloneNoT24ProtocolSha256:null},
   nativeLaterReview:{...laterPolicy.nativeLaterReview,conditionalLaterDayAppendPolicy:{...laterPolicy.nativeLaterReview.conditionalLaterDayAppendPolicy,conditionalLaterPreScope:conditionalScope}}};
  const absentSource=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
  const absentIssue=await issueLater(witnessedOnly,false,exactCustody,absentSource.pool);
  expect(absentIssue.privateWire).toBeNull();
  expect(absentIssue).toMatchObject({reviewedCount:0,heldCount:1,diagnostics:{heldCounts:{missingT24WithoutStandalone:1}}});
  expect(absentSource.queries.filter(x=>x.includes("SELECT r.raw_payload"))).toHaveLength(1);
  // An eligible standalone source still receives the second independent
  // source read and actual signed review. An unmatched peer stays held.
  const liveSource=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
  const liveIssue=await issueLater(laterPolicy,false,exactCustody,liveSource.pool,preRead(),false,[unmatched,id]);
  expect(liveIssue.privateWire?.page.reviews.map(r=>r.flightInstanceId)).toEqual([id]);
  expect(liveIssue).toMatchObject({reviewedCount:1,heldCount:1,diagnostics:{heldCounts:{sourceOrTimingNotEligible:1}}});
  expect(liveSource.queries.filter(x=>x.includes("SELECT r.raw_payload"))).toHaveLength(2);
  // T072: witnessed-only policy; synthetic signed custody and matching
  // narrow metadata read, not a production observation or standalone GO.
  const witnessNative=t("12:00"),witnessCutoff=Date.parse(witnessNative)-86400000,
   before=(ms:number)=>new Date(witnessCutoff-ms).toISOString();
  const fields={schema:"v39.phase5.stage24.externally-reviewed-stage17-receipt.v1" as const,snapshotId:"17",
   flightInstanceId:id,selectedTNativeUtc:witnessNative,frozenT24CutoffUtc:before(0),
   expectedSelectedTVersion:witnessPolicy.expectedSelectedTVersion,t24OriginalFidsSha256:h("1"),t24SourceQueryDigestSha256:h("2"),
   t24FrameSha256:h("4"),t24ConfigSha256:h("5"),witnessDbObservedAtUtc:before(20000),stage17PostCommitReadbackAtUtc:before(10000)};
  const witnessReceipt={...fields,receiptSha256:digestP5Stage24ReviewedReceipt(fields)};
  const packetBytes=Buffer.from(JSON.stringify({schema:"v39.phase6.private-t24-witness-candidate.v1",runDayIndex:2,
   manifestSha256:scope.source.manifestSha256,candidate:{schema:"v39.phase5.unsigned-t24-stage24-handoff.v1",
    status:"DURABLE_T24_RECEIPT_CANDIDATE_AWAITING_INDEPENDENT_REVIEW",receipt:witnessReceipt,
    reviewedByIndependentAuthority:false,mayLaunchLaterPreAutomatically:false,providerCalls:0}}));
  const custodyReview={schema:P6_T24_CUSTODY_SCHEMA,audience:"HKcode22/ReplitTranvr:PHASE6_T24_WITNESS_CUSTODY_ONLY",
   logicalPath:p6T24WitnessCustodyPath({...exactCustody.trust,flightInstanceId:id}),runDayIndex:2,
   packetSha256:laterHash(packetBytes),receiptSha256:witnessReceipt.receiptSha256,reviewedCodeSha:laterCode,
   manifestSha256:scope.source.manifestSha256,rightsSha256:scope.source.rightsReviewSha256,releaseSha256:scope.source.reviewedReleaseSha256,
   policySha256:protectedCustody.policySha256,reviewedAtUtc:t("04:00"),validUntilUtc:t("08:00"),retentionNotAfterUtc:t("08:00"),
   reviewerPublicKeyFingerprintSha256:protectedCustody.reviewerFingerprintSha256};
  const custodyWire={review:custodyReview,signatureBase64:sign(null,p6T24WitnessCustodyPreimage(custodyReview),custodyKeys.privateKey).toString("base64")};
  const wireBytes=Buffer.from(JSON.stringify(custodyWire)),custodyRow={kind:"T24_WITNESS_RECEIPT_CANDIDATE",logical_path:custodyReview.logicalPath,
   run_day_index:2,shard_index:1,content_sha256:custodyReview.packetSha256,reviewed_code_sha:laterCode,
   manifest_sha256:custodyReview.manifestSha256,rights_sha256:custodyReview.rightsSha256,external_review_sha256:laterHash(wireBytes),
   externally_reviewed_at_utc:custodyReview.reviewedAtUtc,retention_not_after_utc:custodyReview.retentionNotAfterUtc,committed_at_utc:t("04:01"),
   payload_bytes:packetBytes,review_wire_bytes:wireBytes};
  const signedCustody={...exactCustody,readerClient:{query:async(sql:string)=>{
   if(sql.includes("logical_path=ANY"))return {rowCount:1,rows:[custodyRow]};
   return exactCustody.readerClient.query(sql);
  }}};
  const narrow=(patch:Record<string,unknown>={},acl=true,observedAt=t("05:04"))=>({connect:async()=>({release(){},query:async(sql:string)=>{
   if(sql.includes("current_database()"))return {rowCount:1,rows:[{db:"neondb",actor:"phase6_private_frozen_reader_v39",login:custody.scope.expectedSessionLogin,
    ro:"on",replica:false,version:160010,now:observedAt,snap_read:acl,witness_read:acl,snap_write:false,witness_write:false,base_access:false,
    login_enabled:true,login_super:false,login_admin:false,login_bypass:false,group_login:false,group_super:false,group_bypass:false}]};
   if(sql.includes("SELECT flight_instance_id"))return {rowCount:1,rows:[{flight_instance_id:id,snapshot_id:"17"}]};
   if(sql.includes("SELECT")&&sql.includes("witness"))return {rowCount:1,rows:[{snapshot_id:"17",joined_snapshot_id:"17",flight_instance_id:id,
    selected_t_version:witnessReceipt.expectedSelectedTVersion,fids_response_hash:witnessReceipt.t24OriginalFidsSha256,source_query_digest:witnessReceipt.t24SourceQueryDigestSha256,
    frame_hash:witnessReceipt.t24FrameSha256,config_hash:witnessReceipt.t24ConfigSha256,source_t24_population_query_id:scope.expectedPopulationQueryId,
    snapshot_prediction_state:"PRE_DEPARTURE",snapshot_horizon:"T-24h",selected_t_native_utc:witnessNative,t24_cutoff_utc:witnessReceipt.frozenT24CutoffUtc,
    post_pre_commit_db_observed_at_utc:witnessReceipt.witnessDbObservedAtUtc,...patch}]};
   return {rowCount:0,rows:[]};
  }})}) as any;
  // S012: the real issuer with a separately approved standalone scope
  // need not possess a T24 custody verification policy if neither a
  // custody row nor a persisted T24 snapshot/witness exists. The same
  // restricted reads must still distinguish absence from uncertainty.
  const standaloneOnly={...laterPolicy,nativeLaterReview:{...laterPolicy.nativeLaterReview,t24Custody:undefined}};
  const queries:string[]=[];
  const noCustody={scope:custody.scope,readerClient:{query:async(sql:string)=>{
   queries.push(sql);return exactCustody.readerClient.query(sql);
  }}};
  const emptyNarrow=(observedAt=t("05:04"))=>({connect:async()=>({release(){},query:async(sql:string)=>{
   if(sql.includes("current_database()"))return {rowCount:1,rows:[{db:"neondb",actor:"phase6_private_frozen_reader_v39",login:custody.scope.expectedSessionLogin,
    ro:"on",replica:false,version:160010,now:observedAt,snap_read:true,witness_read:true,snap_write:false,witness_write:false,base_access:false,
    login_enabled:true,login_super:false,login_admin:false,login_bypass:false,group_login:false,group_super:false,group_bypass:false}]};
   return {rowCount:0,rows:[]};
  }})}) as any;
  const standaloneWithoutTrust=await issueLater(standaloneOnly,false,noCustody,actual.pool,emptyNarrow(),true);
  expect(standaloneWithoutTrust).toMatchObject({reviewedCount:1,heldCount:0});
  expect((await prepareP5ConditionalPrePermitPageFromSignedReviews(actual.pool,proofScope,[id],standaloneWithoutTrust.privateWire!,{
   expectedReviewerFingerprintSha256:laterFp,reviewerPublicKeyPem:laterKeys.publicKey.export({format:"pem",type:"spki"}).toString(),
   expectedReviewedCodeSha:laterCode,forbiddenSignerFingerprints:[h("c")],independentlyApprovedStandaloneProtocolSha256:h("b")})).privatePrepared[0].privatePermit.reviewedStandaloneLaterNoT24?.missingT24Class).toBe("HONEST_T24_UNOBSERVED_NOT_BACKFILLED");
  expect(queries.filter(x=>x.includes("logical_path=ANY"))).toEqual(["SELECT logical_path FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=ANY($1::text[]) LIMIT $2"]);
  const existingUnverified={...noCustody,readerClient:{query:async(sql:string)=>{
   if(sql.includes("logical_path=ANY"))return {rowCount:1,rows:[{logical_path:custodyReview.logicalPath}]};
   return noCustody.readerClient.query(sql);
  }}};
  expect((await issueLater(standaloneOnly,false,existingUnverified,actual.pool,emptyNarrow(),true)).privateWire).toBeNull();
  expect((await issueLater(standaloneOnly,false,noCustody,actual.pool,narrow(),true)).privateWire).toBeNull();
  await expect(issueLater(standaloneOnly,false,noCustody,actual.pool,emptyNarrow(),false)).rejects.toThrow("CONDITIONAL_LATER_CUSTODY_POLICY_DRIFT");
  await expect(issueLater({...witnessedOnly,nativeLaterReview:{...witnessedOnly.nativeLaterReview,t24Custody:undefined}},false,noCustody,actual.pool,emptyNarrow(),true)).rejects.toThrow("CONDITIONAL_LATER_CUSTODY_POLICY_DRIFT");
  await expect(issueLater({...standaloneOnly,nativeLaterReview:{...standaloneOnly.nativeLaterReview,t24Custody:{invalid:true}}},false,noCustody,actual.pool,emptyNarrow(),true)).rejects.toThrow("CONDITIONAL_LATER_CUSTODY_POLICY_DRIFT");
  // W076: a stricter authenticated SOURCE margin must already apply at
  // frozen-witness classification, before another original/feature read.
  // Legacy 900s is unchanged. A raw caller-supplied 300 cannot activate
  // the prospective policy, even with otherwise genuine custody.
  const witnessScope={...laterScope,conditionalMetadataReaderLogin:custody.scope.expectedSessionLogin};
  const defaultLead=await readP6ConditionalLaterT24EvidencePage(actual.pool,narrow({},true,t("05:40")),proofScope,[id],witnessScope,signedCustody);
  expect(defaultLead.privateDecisions[0].status).toBe("T24_PERSISTED_AND_SEPARATE_RECEIPT_MATCH_REVIEW_REQUIRED");
  const strictLead=await readP6ConditionalLaterT24EvidencePage(actual.pool,narrow({},true,t("05:40")),{...proofScope,minimumReviewLeadSeconds:1200},[id],witnessScope,signedCustody);
  expect(strictLead.privateDecisions[0]).toMatchObject({status:"LATER_REVIEW_LEAD_MISSED_CENSOR",receiptSha256:null});
  const justLive=await readP6ConditionalLaterT24EvidencePage(actual.pool,narrow({},true,"2035-11-25T05:39:59.999Z"),{...proofScope,minimumReviewLeadSeconds:1200},[id],witnessScope,signedCustody);
  expect(justLive.privateDecisions[0].status).toBe("T24_PERSISTED_AND_SEPARATE_RECEIPT_MATCH_REVIEW_REQUIRED");
  await expect(readP6ConditionalLaterT24EvidencePage(actual.pool,narrow(),{...proofScope,minimumReviewLeadSeconds:300},[id],witnessScope,signedCustody)).rejects.toThrow("CONDITIONAL_EXACT_SCOPE");
  const witnessed=await issueLater(witnessedOnly,false,signedCustody,actual.pool,narrow(),true);
  expect(witnessed).toMatchObject({reviewedCount:1,heldCount:0,providerCalls:0,databaseWrites:0});
  const verifiedWitness=await prepareP5ConditionalPrePermitPageFromSignedReviews(actual.pool,proofScope,[id],witnessed.privateWire!,{
   expectedReviewerFingerprintSha256:laterFp,reviewerPublicKeyPem:laterKeys.publicKey.export({format:"pem",type:"spki"}).toString(),expectedReviewedCodeSha:laterCode,forbiddenSignerFingerprints:[h("c")]});
  expect(verifiedWitness.privatePrepared[0].privatePermit.reviewedT24WitnessReceipt).toEqual(witnessReceipt);
  expect(verifiedWitness.privatePrepared[0].privatePermit.reviewedStandaloneLaterNoT24).toBeUndefined();
  // Enabled but uncommissioned optional POST must not veto the actual
  // authenticated witnessed T6 base permit. No paired receipt or POST authority.
  const noPair=await issueLater(witnessedOnly,false,signedCustody,actual.pool,narrow(),true,[id],{P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1"});
  expect(noPair).toMatchObject({reviewedCount:1,heldCount:0,diagnostics:{optionalWitnessedPostPolicy:{status:"UNAVAILABLE",reason:"OPTIONAL_POST_CONFIGURATION_MISSING",receiptsIssued:0}}});
  expect(noPair.privateWire?.page.reviews[0].conditionalSchedulePreReceipt).toBeUndefined();
  const noPairVerified=await prepareP5ConditionalPrePermitPageFromSignedReviews(actual.pool,proofScope,[id],noPair.privateWire!,{
   expectedReviewerFingerprintSha256:laterFp,reviewerPublicKeyPem:laterKeys.publicKey.export({format:"pem",type:"spki"}).toString(),expectedReviewedCodeSha:laterCode,forbiddenSignerFingerprints:[h("c")]});
  expect(noPairVerified.privatePrepared[0].privatePermit.reviewedT24WitnessReceipt).toEqual(witnessReceipt);
  expect((await issueLater(witnessedOnly,false,signedCustody,actual.pool,narrow({fids_response_hash:h("0")}),true)).privateWire).toBeNull();
  await expect(issueLater(witnessedOnly,false,signedCustody,actual.pool,narrow({},false),true)).rejects.toThrow(/CONDITIONAL_METADATA_ROLE_OR_ACL/);

  await expect(issueLater({...laterPolicy,conditionalLaterPermitReview:undefined})).rejects.toThrow(/EXACT_CONDITIONAL_LATER_DELEGATION_REQUIRED/);
  await expect(issueLater({...laterPolicy,conditionalLaterPermitReview:{...laterPolicy.conditionalLaterPermitReview,standaloneNoT24ProtocolSha256:h("a")}})).rejects.toThrow(/EXACT_CONDITIONAL_LATER_DELEGATION_REQUIRED/);
  // T062 rejects trust substitution before SOURCE, custody or PRE SQL.
  const noRead=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
  for(const patch of [{policySha256:h("0")},{reviewerFingerprintSha256:h("0")},{maximumRetentionHours:168},{policyValidUntilUtc:t("22:00")}])
   await expect(issueLater(laterPolicy,false,{...exactCustody,trust:{...exactCustody.trust,...patch}},noRead.pool)).rejects.toThrow(/CUSTODY_POLICY_DRIFT/);
  await expect(issueLater(laterPolicy,false,{...exactCustody,scope:{...exactCustody.scope,expectedSessionLogin:"phase6_private_reader_login_wrong_role"}},noRead.pool)).rejects.toThrow(/CUSTODY_POLICY_DRIFT/);
  const wrongKey={...protectedCustody,reviewerPublicKeyPem:laterKeys.publicKey.export({format:"pem",type:"spki"}).toString()};
  await expect(issueLater({...laterPolicy,nativeLaterReview:{...laterPolicy.nativeLaterReview,t24Custody:wrongKey}},false,
   {...exactCustody,trust:{...exactCustody.trust,...wrongKey}},noRead.pool)).rejects.toThrow(/CUSTODY_KEY_DRIFT/);
  expect(noRead.queries).toHaveLength(0);
  // These are synthetic restricted-role/SQL fixtures, not live evidence.

  // T029: actual restricted source reread + separate reviewed bytes construct
  // the existing Stage14 permit, not an invented native identity or T24.
  const review={schema:"v39.phase5.external-conditional-pre-permit-review.v1",reviewedCodeSha:"a".repeat(40),
   reviewedProtocolSha256:scope.protocolSha256,reviewedMemberEvidenceSha256:digestP5ConditionalPermitEvidence(withFeature.memberReview.privateReviewProposals[0],draft,withFeature.privateSourceBoundAtUtc),
   reviewedAtUtc:t("05:04"),reviewedFrameSha256:h("4"),reviewedConfigSha256:h("5"),reviewedConditionalServiceEvidenceSha256:h("6"),
   reviewedReportedScheduleEvidenceSha256:h("7"),reviewedRunAndRetentionEvidenceSha256:h("8"),frozenBuilderSha256:h("9"),builderFrozenAtUtc:t("04:00"),
   selectedTConfig:{milestone:"departure.scheduledTime.utc",version:"v1",artifactHash:h("a"),verifiedProviderNativeSchedule:true,semanticsEvidenceSha256:h("7")},
   reviewedConditionalScheduleSourceAndUse:true,nativeOperatingLegCertified:false,
   reviewedStandaloneLaterNoT24:{schema:"v39.phase5.standalone-later-asof-no-t24.v1",reviewedProtocolSha256:h("b"),reviewedOriginalResponseSha256:scope.expectedResponseSha256,
    reviewedNativeTSemanticsSha256:h("7"),missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",independentLaterAsOfAndMissingnessReviewAttested:true}};
  const preparePermit=async(v:unknown=review,patch:Record<string,unknown>={},clocks:string[]=[])=>{
   const bytes=Buffer.from(JSON.stringify(v)),pins={expectedReviewArtifactSha256:createHash("sha256").update(bytes).digest("hex"),expectedReviewedCodeSha:"a".repeat(40),expectedConditionalProtocolSha256:scope.protocolSha256,expectedExternalContentUseReviewSha256:h("8"),separatelyApprovedStandaloneProtocolSha256:h("b"),...patch};
   return prepareP5ConditionalPrePermitForIndependentSigning(make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m],clocks).pool,proofScope,id,bytes,pins);
  };
  const built=await preparePermit();
  expect(built.privatePermit).toMatchObject(p);
  // T035: one bounded C+D page uses one actual original read, validates
  // independent artifacts before SQL and never signs or duplicates a permit.
  const pageInput={flightInstanceId:id,reviewBytes:Buffer.from(JSON.stringify(review)),pins:{expectedReviewArtifactSha256:createHash("sha256").update(JSON.stringify(review)).digest("hex"),expectedReviewedCodeSha:"a".repeat(40),expectedConditionalProtocolSha256:scope.protocolSha256,expectedExternalContentUseReviewSha256:h("8"),separatelyApprovedStandaloneProtocolSha256:h("b")}};
  const pageDb=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
  const page=await prepareP5ConditionalPrePermitPageForIndependentSigning(pageDb.pool,proofScope,[pageInput]);
  expect(page).toMatchObject({preparedCount:1,originalBodyReadCount:1,signedPrePacketsIssued:0,providerCalls:0,databaseWrites:0});
  expect(page.privatePrepared[0].privatePermit).toEqual(built.privatePermit);
  expect(pageDb.queries.filter(x=>x.includes("SELECT r.raw_payload"))).toHaveLength(1);
  // T045: a protected independent reviewer signs exact dynamic artifact pins,
  // not a publisher-selected digest. Authenticate before touching SQL.
  const permitReviewer=generateKeyPairSync("ed25519");
  const permitAuthority={expectedReviewerFingerprintSha256:createHash("sha256").update(permitReviewer.publicKey.export({format:"der",type:"spki"})).digest("hex"),
   reviewerPublicKeyPem:permitReviewer.publicKey.export({type:"spki",format:"pem"}).toString(),expectedReviewedCodeSha:review.reviewedCodeSha,
   forbiddenSignerFingerprints:[h("f")],independentlyApprovedStandaloneProtocolSha256:h("b")};
  const reviewPage:P5ConditionalReviewPage={schema:"v39.phase5.conditional-pre-external-review-page.v1",reviewedCodeSha:review.reviewedCodeSha,
   manifestSha256:proofScope.source.manifestSha256,rightsSha256:proofScope.source.rightsReviewSha256,protocolSha256:proofScope.protocolSha256,
   externalContentUseReviewSha256:proofScope.externalContentUseReviewSha256,queryDigestSha256:proofScope.source.queryDigestSha256,
   populationQueryId:proofScope.expectedPopulationQueryId,responseSha256:proofScope.expectedResponseSha256,runDayIndex:proofScope.source.runDayIndex,
   horizon:proofScope.source.horizon,sourceGithubRunId:proofScope.source.expectedSourceGithubRunId,
   reviews:[{flightInstanceId:id,reviewArtifactBase64:pageInput.reviewBytes.toString("base64"),reviewArtifactSha256:pageInput.pins.expectedReviewArtifactSha256,separatelyApprovedStandaloneProtocolSha256:h("b")}]};
  const reviewWire=(x=reviewPage)=>({page:x,signatureBase64:sign(null,p5ConditionalReviewPagePreimage(x),permitReviewer.privateKey).toString("base64")});
  const wireDb=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
  const signedPage=await prepareP5ConditionalPrePermitPageFromSignedReviews(wireDb.pool,proofScope,[id],reviewWire(),permitAuthority);
  expect(signedPage.privatePrepared[0].privatePermit).toEqual(built.privatePermit);
  expect(wireDb.queries.filter(x=>x.includes("SELECT r.raw_payload"))).toHaveLength(1);
  const rejectDb=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
  const tryReview=(w=reviewWire(),a=permitAuthority,ids=[id])=>prepareP5ConditionalPrePermitPageFromSignedReviews(rejectDb.pool,proofScope,ids,w,a);
  await expect(tryReview({...reviewWire(),signatureBase64:Buffer.alloc(64).toString("base64")})).rejects.toThrow("SIGNED_REVIEW_PAGE_SIGNATURE");
  await expect(tryReview(reviewWire({...reviewPage,queryDigestSha256:h("0")}))).rejects.toThrow("EXACT_SIGNED_REVIEW_PAGE_SCOPE");
  await expect(tryReview(reviewWire({...reviewPage,reviews:[{...reviewPage.reviews[0],reviewArtifactSha256:h("0")}]}))).rejects.toThrow("EXACT_SIGNED_REVIEW_ARTIFACT_BYTES");
  await expect(tryReview(reviewWire(),{...permitAuthority,independentlyApprovedStandaloneProtocolSha256:h("0")})).rejects.toThrow("EXACT_SIGNED_REVIEW_ARTIFACT_SET");
  await expect(tryReview(reviewWire(),{...permitAuthority,forbiddenSignerFingerprints:[permitAuthority.expectedReviewerFingerprintSha256]})).rejects.toThrow("EXACT_SIGNED_REVIEW_PAGE_SCOPE");
  await expect(tryReview(reviewWire(),permitAuthority,[id,id])).rejects.toThrow("EXACT_SIGNED_REVIEW_PAGE_SCOPE");
  expect(rejectDb.queries).toHaveLength(0);
  expect(JSON.stringify(page)).not.toMatch(/SQ78|privatePrepared|SIA/);
  const badPage=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
  await expect(prepareP5ConditionalPrePermitPageForIndependentSigning(badPage.pool,proofScope,[pageInput,pageInput])).rejects.toThrow("EXACT_PAGE_SCOPE");
  await expect(prepareP5ConditionalPrePermitPageForIndependentSigning(badPage.pool,proofScope,[pageInput,{...pageInput,flightInstanceId:"leg:g5a:"+h("9"),pins:{...pageInput.pins,expectedReviewArtifactSha256:h("0")}}])).rejects.toThrow("INDEPENDENT_REVIEW_PINS");
  expect(badPage.queries).toHaveLength(0);
  const missingPage=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
  await expect(prepareP5ConditionalPrePermitPageForIndependentSigning(missingPage.pool,proofScope,[pageInput,{...pageInput,flightInstanceId:"leg:g5a:"+h("9")}])).rejects.toThrow("CURRENT_ELIGIBLE_MEMBER_REQUIRED");
  expect(missingPage.queries.filter(x=>x.includes("SELECT r.raw_payload"))).toHaveLength(1);
  expect(built.privatePermit.externalNativeTPhysicalLegAndSourceUseReviewed).toBeUndefined();
  expect(built.privateWitnessReview).toBeNull();
  // T036 actual prepared conditional permit -> independent signed proof ->
  // exact private packet bytes -> existing C+D roster consumer. Synthetic
  // signer is fixture only; no production registry signature or SQL claim.
  const preview=buildP5ConditionalPrePacketPreview(built),keys=generateKeyPairSync("ed25519");
  const hd=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex"),policySha=hd("policy"),env={
   P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256:policySha,P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:hd(keys.publicKey.export({type:"spki",format:"der"})),P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64:Buffer.from(keys.publicKey.export({type:"spki",format:"pem"})).toString("base64")};
  const meta=Buffer.from(JSON.stringify({schema:"v39.phase7.separate-pre-field-proof.v1",manifestSha256:p.manifestSha256,rightsSha256:p.expectedReviewedSourceRightsSha256,policySha256:policySha,permitSha256:hashPhase7DurableCandidate(preview.packet.prePermit),issuedAtUtc:t("05:04"),validUntilUtc:t("06:00"),fields:[]}));
  const wire={payloadBase64:meta.toString("base64"),signatureBase64:sign(null,meta,keys.privateKey).toString("base64")};
  // T041: same actual independently prepared member enters the shared
  // bounded proof interface; never expose the private packet in JSON.
  const proofPage=buildP5ConditionalPreProofPage(page.privatePrepared);
  expect(proofPage).toMatchObject({phase7ProofPreviewOnly:true,signatureIssued:false,packetCount:1,providerCalls:0,databaseWrites:0,phase6PaidGo:false});
  expect(proofPage.privateCompletedPackets[0].completed.packet.prePermit).toEqual(built.privatePermit);
  expect(Object.getOwnPropertyDescriptor(proofPage,"privateCompletedPackets")?.enumerable).toBe(false);
  expect(JSON.stringify(proofPage)).not.toMatch(/SQ78|privateCompletedPackets|SIA/);
  expect(()=>buildP5ConditionalPreProofPage([])).toThrow("EXACT_PROOF_PAGE_SCOPE");
  expect(()=>buildP5ConditionalPreProofPage([built,built])).toThrow("EXACT_PROOF_PAGE_SCOPE");
  expect(()=>buildP5ConditionalPreProofPage(Array(97).fill(built))).toThrow("EXACT_PROOF_PAGE_SCOPE");
  expect(()=>buildP5ConditionalPreProofPage([{...built}])).toThrow("ACTUAL_PREPARED_PERMIT_REQUIRED");
  const proofKey=hashPhase7DurableCandidate(preview.packet.prePermit),proofs=new Map([[proofKey,wire]]);
  const attachedPage=completeP5ConditionalPreProofPage(proofPage,env,policySha,[],proofs);
  expect(attachedPage).toMatchObject({packetCount:1,signatureIssued:false,databaseWrites:0});
  expect(JSON.stringify(attachedPage)).not.toMatch(/SQ78|privateAttachedPackets|payloadBase64/);
  expect(()=>completeP5ConditionalPreProofPage(proofPage,env,policySha,[],new Map())).toThrow("EXACT_CONDITIONAL_PROOF_SET");
  expect(()=>completeP5ConditionalPreProofPage(proofPage,env,policySha,[],new Map([...proofs,["extra",wire]]))).toThrow("EXACT_CONDITIONAL_PROOF_SET");
  expect(()=>completeP5ConditionalPreProofPage({...proofPage},env,policySha,[],proofs)).toThrow("ACTUAL_CONDITIONAL_PROOF_PAGE_REQUIRED");
  // T046: actual shared policy/proof resolver. The empty-disposition
  // policy is a synthetic wire/clock fixture, not production field approval.
  const contract={sourceToReleaseMappingExpiryHours:24,researchExpiryUtc:"2036-01-01T00:00:00.000Z"},profile={mappingExpiryHours:24},dispositions:Phase7CanonicalFieldDisposition[]=[];
  const staticReview={schema:"v39.phase7.prospective-pre-preservation-review.v1",manifestSha256:p.manifestSha256,
   rightsSha256:p.expectedReviewedSourceRightsSha256,contractSha256:hashPhase7DurableCandidate(contract),profileSha256:hashPhase7DurableCandidate(profile),
   dispositionsSha256:hashPhase7DurableCandidate(dispositions),mappingHours:24,researchExpiryUtc:contract.researchExpiryUtc,
   approvedForPreDurableStorage:true,boundedSameLegLinkApproved:true};
  const staticSha=hashPhase7DurableCandidate(staticReview);
  const protectedEnv={...env,V39_P5_MANIFEST_SHA256:p.manifestSha256,V39_P5_RIGHTS_SHA256:p.expectedReviewedSourceRightsSha256,
   P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256:staticSha,
   P6_PHASE7_PRE_POLICY_BASE64:Buffer.from(JSON.stringify({contract,profile,dispositions,review:staticReview,reviewSha256:staticSha})).toString("base64")};
  const sharedWire=(permit:P5Stage14SingleFlightPrePermit)=>{
   const raw=Buffer.from(JSON.stringify({...JSON.parse(meta.toString("utf8")),policySha256:staticSha,permitSha256:hashPhase7DurableCandidate(permit)}));
   return {payloadBase64:raw.toString("base64"),signatureBase64:sign(null,raw,keys.privateKey).toString("base64")};
  };
  let portCalls=0;
  const sharedPort={readExactPermitProofs:async(permits:readonly P5Stage14SingleFlightPrePermit[])=>{
   portCalls++;return new Map(permits.map(x=>[hashPhase7DurableCandidate(x),sharedWire(x)]));
  }};
  const sharedDb=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
  const sharedArgs={pool:sharedDb.pool,scope:proofScope,requestedFlightIds:[id],reviewWire:reviewWire(),reviewAuthority:permitAuthority,
   env:protectedEnv,port:sharedPort,readClock:async()=>t("05:05"),forbiddenSignerFingerprints:[h("e")]};
  const shared=await resolveP7ConditionalPublicationPage(sharedArgs);
  expect(shared.privateAttachedPackets[0].packet.prePermit).toEqual(built.privatePermit);
  expect(shared.packetCount).toBe(1);expect(portCalls).toBe(1);
  // An uncommissioned optional POST receipt is missingness, not a PRE gate.
  expect(shared.standaloneReceiptAcknowledgedCount).toBe(0);
  expect(shared.standaloneReceiptDeferredCount).toBe(1);
  const selectedAt=built.privatePermit.selectedTNativeUtc;
  const boundary=Date.parse(selectedAt)+7200000;
  expect(p5StandaloneT6SourceLifetimeAllowsPair(new Date(boundary-1).toISOString(),selectedAt)).toBe(false);
  expect(p5StandaloneT6SourceLifetimeAllowsPair(new Date(boundary).toISOString(),selectedAt)).toBe(false);
  expect(p5StandaloneT6SourceLifetimeAllowsPair(new Date(boundary+1).toISOString(),selectedAt)).toBe(true);
  expect(()=>p5StandaloneT6SourceLifetimeAllowsPair("invalid",selectedAt)).toThrow("CLOCK");
  // S024/W076: conditional review lead is distinct from the execution
  // window. Exact equality never admits a receipt; a stricter scope must
  // remain stricter at the final independent observation.
  for(const lead of [900,1200,3600]){
   const cutoff=Date.parse(selectedAt)-21600000,edge=cutoff-lead*1000;
   expect(p5StandaloneT6ReviewLeadAllowsPair(new Date(edge-1).toISOString(),selectedAt,lead)).toBe(true);
   expect(p5StandaloneT6ReviewLeadAllowsPair(new Date(edge).toISOString(),selectedAt,lead)).toBe(false);
   expect(p5StandaloneT6ReviewLeadAllowsPair(new Date(edge+1).toISOString(),selectedAt,lead)).toBe(false);
  }
  // An exact future 300s base profile cannot lower the legacy paired
  // receipt floor. The helper is only an optional eligibility predicate.
  const legacyPairEdge=Date.parse(selectedAt)-21600000-900000;
  expect(p5StandaloneT6ReviewLeadAllowsPair(new Date(legacyPairEdge-1).toISOString(),selectedAt,300)).toBe(true);
  expect(p5StandaloneT6ReviewLeadAllowsPair(new Date(legacyPairEdge).toISOString(),selectedAt,300)).toBe(false);
  expect(p5StandaloneT6ReviewLeadAllowsPair(new Date(legacyPairEdge+1).toISOString(),selectedAt,300)).toBe(false);
  expect(p5StandaloneT6ReviewLeadAllowsPair(new Date(legacyPairEdge+599999).toISOString(),selectedAt,300)).toBe(false);
  for(const bad of [0,299,301,600,899,900.1,3601,NaN])expect(()=>p5StandaloneT6ReviewLeadAllowsPair(t("05:04"),selectedAt,bad)).toThrow("STANDALONE_FINAL_REVIEW_LEAD");
  // F026: a fresh head read must not make the already verified page stale
  // silently, nor create another independent proof request or change bytes.
  const stillValid=refreshP7ResolvedConditionalPageClock(shared,t("05:06"));
  expect(stillValid?.packetCount).toBe(1);
  expect(stillValid?.privateAttachedPackets[0]).toBe(shared.privateAttachedPackets[0]);
  expect(readP7ResolvedConditionalPageBinding(stillValid)).toEqual(readP7ResolvedConditionalPageBinding(shared));
  expect(readP7ResolvedConditionalPageBinding(stillValid).minimumReviewLeadSeconds).toBe(900);
  expect(JSON.stringify(stillValid)).not.toMatch(/SQ78|privateAttachedPackets|payloadBase64/);
  expect(refreshP7ResolvedConditionalPageClock(stillValid,t("05:45"))).toBeNull();
  expect(()=>refreshP7ResolvedConditionalPageClock(stillValid,t("05:05"))).toThrow("FRESH_RESOLVED_CONDITIONAL_PAGE_REQUIRED");
  expect(()=>refreshP7ResolvedConditionalPageClock({...shared},t("05:06"))).toThrow("FRESH_RESOLVED_CONDITIONAL_PAGE_REQUIRED");
  expect(portCalls).toBe(1);
  expect(JSON.stringify(shared)).not.toMatch(/SQ78|privateAttachedPackets|payloadBase64/);
  // W076/H076/T253: exercise the actual signed review + exact proof
  // resolver and final publication clock, not just a threshold helper.
  // The fixture cutoff is 06:00. A 1200s scope expires at 05:40,
  // whereas the unchanged 900s native default would still admit it.
  let strictCalls=0;
  const strictPort={readExactPermitProofs:async(permits:readonly P5Stage14SingleFlightPrePermit[])=>{
   strictCalls++;return new Map(permits.map(x=>[hashPhase7DurableCandidate(x),sharedWire(x)]));
  }};
  const strictArgs=()=>({...sharedArgs,pool:make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]).pool,
   scope:{...proofScope,minimumReviewLeadSeconds:1200},port:strictPort});
  const strict=await resolveP7ConditionalPublicationPage({...strictArgs(),readClock:async()=>t("05:39")});
  expect(strict?.packetCount).toBe(1);expect(strictCalls).toBe(1);
  const binding=readP7ResolvedConditionalPageBinding(strict);
  expect(binding.minimumReviewLeadSeconds).toBe(1200);
  binding.minimumReviewLeadSeconds=300; // a returned copy cannot alter private provenance
  expect(readP7ResolvedConditionalPageBinding(strict).minimumReviewLeadSeconds).toBe(1200);
  const freshStrict=refreshP7ResolvedConditionalPageClock(strict,"2035-11-25T05:39:59.999Z");
  expect(freshStrict?.packetCount).toBe(1);
  expect(readP7ResolvedConditionalPageBinding(freshStrict).minimumReviewLeadSeconds).toBe(1200);
  expect(()=>readP7ResolvedConditionalPageBinding({...strict,minimumReviewLeadSeconds:300})).toThrow("ACTUAL_RESOLVED_CONDITIONAL_PAGE_REQUIRED");
  expect(refreshP7ResolvedConditionalPageClock(strict,t("05:40"))).toBeNull();
  expect(strictCalls).toBe(1);
  let strictClock=0;
  expect(await resolveP7ConditionalPublicationPage({...strictArgs(),readClock:async()=>strictClock++===0?t("05:39"):t("05:40")})).toBeNull();
  expect(strictCalls).toBe(2);
  expect(await resolveP7ConditionalPublicationPage({...strictArgs(),readClock:async()=>t("05:40")})).toBeNull();
  expect(strictCalls).toBe(2);
  // An authenticated permit already too late BEFORE the independent
  // role is not requested at all. Once requested, missing/invalid proof
  // still fails closed even if its later completion clock is too late.
  const beforeEarlyOmission=portCalls;
  expect(await resolveP7ConditionalPublicationPage({...sharedArgs,readClock:async()=>t("05:45")})).toBeNull();
  expect(portCalls).toBe(beforeEarlyOmission);
  await expect(resolveP7ConditionalPublicationPage({...sharedArgs,readClock:async()=>t("05:03")})).rejects.toThrow("PRE_PROOF_CLOCK_SCOPE");
  expect(portCalls).toBe(beforeEarlyOmission);
  const beforeElapsedPortCalls=portCalls;
  const elapsedDb=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m],[t("05:04"),t("05:04"),t("05:04"),t("05:45")]);
  expect(await resolveP7ConditionalPublicationPage({...sharedArgs,pool:elapsedDb.pool})).toBeNull();
  expect(portCalls).toBe(beforeElapsedPortCalls);
  const crossing=()=>{let n=0;return async()=>t(n++===0?"05:05":"05:45");};
  expect(await resolveP7ConditionalPublicationPage({...sharedArgs,readClock:crossing()})).toBeNull();
  await expect(resolveP7ConditionalPublicationPage({...sharedArgs,readClock:crossing(),
   port:{readExactPermitProofs:async()=>new Map()}})).rejects.toThrow("EXACT_PROOF_SET_MISSING");
  await expect(resolveP7ConditionalPublicationPage({...sharedArgs,readClock:crossing(),
   port:{readExactPermitProofs:async(permits:readonly P5Stage14SingleFlightPrePermit[])=>new Map(permits.map(p=>[hashPhase7DurableCandidate(p),{...sharedWire(p),signatureBase64:Buffer.alloc(64).toString("base64")}]))}})).rejects.toThrow(/SIGNATURE/);
  let clockReads=0;
  await expect(resolveP7ConditionalPublicationPage({...sharedArgs,readClock:async()=>t(clockReads++===0?"05:06":"05:05")})).rejects.toThrow("PROOF_CLOCK_REGRESSION");
  await expect(resolveP7ConditionalPublicationPage({...sharedArgs,port:{readExactPermitProofs:async()=>new Map()}})).rejects.toThrow("EXACT_PROOF_SET_MISSING");
  const aliasDb=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
  await expect(resolveP7ConditionalPublicationPage({...sharedArgs,pool:aliasDb.pool,
   forbiddenSignerFingerprints:[permitAuthority.expectedReviewerFingerprintSha256]})).rejects.toThrow("CONDITIONAL_PROTECTED_SCOPE_OR_SIGNER_ALIAS");
  expect(aliasDb.queries).toHaveLength(0);
  // F007: production issuer functions, real independent CI signatures and
  // exact final task binding, using the restricted SOURCE/metadata SQL fixture.
  const postKey=generateKeyPairSync("ed25519");
  const standalonePolicy:P6StandaloneT6SchedulePolicy={
   schema:"v39.phase6.standalone-t6-conditional-schedule-policy.v1",reviewedCodeSha:review.reviewedCodeSha,
   pairPolicy:{schema:"v39.phase5.conditional-schedule-pair-policy.v1",manifestSha256:p.manifestSha256,
    protocolSha256:scope.protocolSha256,rightsSha256:p.expectedReviewedSourceRightsSha256,
    effectiveUtc:t("04:00"),expiresUtc:t("23:00"),preSignerSpkiSha256:permitAuthority.expectedReviewerFingerprintSha256,
    postSignerSpkiSha256:hd(postKey.publicKey.export({format:"der",type:"spki"})),endpoint:"PROVIDER_SCHEDULE_REVISION_ABS_GE_15_MIN",approvedSeparateTier:true},
   standaloneNoT24ProtocolSha256:h("b"),contractSha256:hashPhase7DurableCandidate(contract),profileSha256:hashPhase7DurableCandidate(profile),
   sourceFreezeReviewPolicySha256:hd("CI source freeze"),missingT24ReviewPolicySha256:hd("CI missingness"),
   independentReviewerSpkiSha256:env.P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256,researchExpiryUtc:contract.researchExpiryUtc,
   firstRunDayIndex:1,lastRunDayIndex:31,independentSourceFreezeReviewRequired:true,independentT24MissingnessReviewRequired:true,
   physicalGateOutApproved:false,sourceMappingPersisted:false};
  const standaloneBytes=Buffer.from(JSON.stringify(standalonePolicy));
  const standaloneTrust={policyBytes:standaloneBytes,expectedPolicySha256:hd(standaloneBytes),prePublicKeyPem:permitAuthority.reviewerPublicKeyPem,
   postPublicKeyPem:postKey.publicKey.export({type:"spki",format:"pem"}).toString(),
   independentReviewerPublicKeyPem:keys.publicKey.export({type:"spki",format:"pem"}).toString()};
  const stableEnv={...protectedEnv,V39_P5_APPROVED_CODE_SHA:review.reviewedCodeSha,P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",
   P6_STANDALONE_T6_SCHEDULE_POLICY_SHA256:standaloneTrust.expectedPolicySha256,
   P6_STANDALONE_T6_SCHEDULE_POLICY_BASE64:standaloneBytes.toString("base64"),P6_PHASE7_PRE_PROOF_ISSUER_APPROVED:"1",
   P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_APPROVED:"1",P6_CONDITIONAL_LATER_METADATA_READ_ENABLED:"1",
   P6_PHASE7_PRIVATE_REVIEW_READER_LOGIN:custody.scope.expectedSessionLogin};
  const fragment={packetId:"10000000-0000-4000-8000-000000000001",rowId:"10000000-0000-4000-8000-000000000002",packetSha256:hd("synthetic original fragment commitment")};
  const finalProofPayload=Buffer.from(JSON.stringify({...JSON.parse(Buffer.from(sharedWire(built.privatePermit).payloadBase64,"base64").toString("utf8")),preparedFragment:fragment}));
  const finalProof={payloadBase64:finalProofPayload.toString("base64"),signatureBase64:sign(null,finalProofPayload,keys.privateKey).toString("base64")};
  const finalPacket=completeP5ConditionalPreProofPage(proofPage,stableEnv,staticSha,dispositions,new Map([[proofKey,finalProof]])).privateAttachedPackets[0];
  const finalPage={reviewWire:reviewWire(),tasks:[{permitSha256:proofKey,taskPacketSha256:finalPacket.packetSha256,fieldProof:finalProof}]};
  const freshSource=()=>make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]).pool;
  const independent=await issueP5StandaloneT6IndependentReviews(freshSource(),emptyNarrow(),proofScope,finalPage,permitAuthority,stableEnv,standaloneTrust,keys.privateKey,noCustody);
  expect(independent).toHaveLength(1);
  const strictFinalScope={...proofScope,minimumReviewLeadSeconds:1200};
  expect(await issueP5StandaloneT6IndependentReviews(freshSource(),emptyNarrow(),strictFinalScope,finalPage,permitAuthority,stableEnv,standaloneTrust,keys.privateKey,noCustody)).toHaveLength(1);
  // The independent custody/metadata read can advance beyond the exact
  // stricter boundary, while the original and field proof were verified
  // at the earlier SOURCE read. No independent review is issued then.
  expect(await issueP5StandaloneT6IndependentReviews(freshSource(),emptyNarrow(t("05:40")),strictFinalScope,finalPage,permitAuthority,stableEnv,standaloneTrust,keys.privateKey,noCustody)).toEqual([]);
  const receipts=await issueP5StandaloneT6FinalPreReviews(freshSource(),proofScope,finalPage,permitAuthority,stableEnv,standaloneTrust,permitReviewer.privateKey,independent);
  expect(receipts).toHaveLength(1);
  const authenticated=verifyP6StandaloneT6PreAndIndependentReviews(standaloneTrust,receipts[0].wire,t("05:04"));
  expect(authenticated.privatePreReceipt.stage14TaskPacketSha256).toBe(finalPacket.packetSha256);
  expect(authenticated.privatePreReceipt.t6OriginalPacketSha256).toBe(fragment.packetSha256);
  // A deadline crossed during the final read produces no receipt and no
  // fabricated absence, even after a valid independent review was issued.
  const finalElapsed=()=>make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m],[t("05:04"),t("05:04"),t("05:04"),t("05:45")]).pool;
  await expect(issueP5StandaloneT6FinalPreReviews(finalElapsed(),proofScope,finalPage,permitAuthority,stableEnv,standaloneTrust,permitReviewer.privateKey,independent)).resolves.toEqual([]);
  await expect(issueP5StandaloneT6FinalPreReviews(finalElapsed(),proofScope,finalPage,permitAuthority,stableEnv,standaloneTrust,permitReviewer.privateKey,independent.map(x=>({...x,taskPacketSha256:hd("unrelated expired task")})))).rejects.toThrow("STANDALONE_INDEPENDENT_REVIEW_SET");
  await expect(issueP5StandaloneT6FinalPreReviews(finalElapsed(),proofScope,{...finalPage,tasks:[{...finalPage.tasks[0],permitSha256:hd("wrong elapsed permit")}]},permitAuthority,stableEnv,standaloneTrust,permitReviewer.privateKey,independent)).rejects.toThrow("STANDALONE_FINAL_PACKET_DRIFT");
  // Synthetic signed original page with an omitted independent review:
  // both production issuer implementations reconstruct only the exact
  // preserved task, while authenticating the unchanged complete wire.
  const originalPage=finalPage.reviewWire.page,otherId="leg:g5a:"+h("d");
  const expandedPage={...originalPage,reviews:[{...originalPage.reviews[0],flightInstanceId:otherId},...originalPage.reviews]};
  const expanded={...finalPage,reviewWire:{page:expandedPage,signatureBase64:sign(null,p5ConditionalReviewPagePreimage(expandedPage),permitReviewer.privateKey).toString("base64")}};
  const subsetIndependent=await issueP5StandaloneT6IndependentReviews(freshSource(),emptyNarrow(),proofScope,expanded,permitAuthority,stableEnv,standaloneTrust,keys.privateKey,noCustody,[id]);
  expect(subsetIndependent).toHaveLength(1);
  const subsetReceipts=await issueP5StandaloneT6FinalPreReviews(freshSource(),proofScope,expanded,permitAuthority,stableEnv,standaloneTrust,permitReviewer.privateKey,subsetIndependent,[id]);
  expect(subsetReceipts).toHaveLength(1);
  expect(verifyP6StandaloneT6PreAndIndependentReviews(standaloneTrust,subsetReceipts[0].wire,t("05:04")).privatePreReceipt.stage14TaskPacketSha256).toBe(finalPacket.packetSha256);
  await expect(issueP5StandaloneT6IndependentReviews(freshSource(),emptyNarrow(),proofScope,expanded,permitAuthority,stableEnv,standaloneTrust,keys.privateKey,noCustody)).rejects.toThrow("STANDALONE_FINAL_TASK_SET");
  await expect(issueP5StandaloneT6FinalPreReviews(freshSource(),proofScope,{...expanded,reviewWire:{...expanded.reviewWire,signatureBase64:finalPage.reviewWire.signatureBase64}},permitAuthority,stableEnv,standaloneTrust,permitReviewer.privateKey,subsetIndependent,[id])).rejects.toThrow("SIGNED_REVIEW_PAGE_SIGNATURE");
  await expect(issueP5StandaloneT6IndependentReviews(freshSource(),emptyNarrow(),proofScope,{...finalPage,tasks:[{...finalPage.tasks[0],taskPacketSha256:hd("different task")}]},permitAuthority,stableEnv,standaloneTrust,keys.privateKey,noCustody)).rejects.toThrow("STANDALONE_FINAL_PACKET_DRIFT");
  // An unresolved optional T24 row must not be signed as absence or erase the authenticated base PRE.
  await expect(issueP5StandaloneT6IndependentReviews(freshSource(),emptyNarrow(),proofScope,finalPage,permitAuthority,stableEnv,standaloneTrust,keys.privateKey,existingUnverified)).resolves.toEqual([]);
  await expect(issueP5StandaloneT6FinalPreReviews(freshSource(),proofScope,finalPage,permitAuthority,stableEnv,standaloneTrust,permitReviewer.privateKey,[])).resolves.toEqual([]);
  expect(finalPacket.packetSha256).toBe(hd(finalPacket.packetBytes));
  await expect(issueP5StandaloneT6FinalPreReviews(freshSource(),proofScope,finalPage,permitAuthority,stableEnv,standaloneTrust,permitReviewer.privateKey,independent.map(r=>({...r,taskPacketSha256:hd("foreign task")})))).rejects.toThrow("STANDALONE_INDEPENDENT_REVIEW_SET");
  const badIndependent=independent.map(r=>({...r,reviews:{...r.reviews,missingT24Wire:{...r.reviews.missingT24Wire,signatureBase64:Buffer.alloc(64).toString("base64")}}}));
  await expect(issueP5StandaloneT6FinalPreReviews(freshSource(),proofScope,finalPage,permitAuthority,stableEnv,standaloneTrust,permitReviewer.privateKey,badIndependent)).rejects.toThrow("SIGNATURE");
  // Exercise the production resolver's optional standalone publication
  // handoff, rather than separately invoking the two issuers only. The
  // SQL ports here remain deterministic fixtures; the signatures, permit,
  // final packet and roster bytes use the actual implementation.
  const baseCommitted={status:"REVIEWED_LATER_SHARD_AND_SIGNED_DAY_APPEND_ACTUAL_READBACK_NO_GO",automatedDelegatedDaySignatureIssued:true,
   runDayIndex:p.runDayIndex,verifiedPacketCount:1,indexSha256:h("d"),providerCalls:0,phase6PaidGo:false};
  for(const missingness of ["ABSENT","UNRESOLVED"] as const){
   let calls=0,issuedCount=-1;
   const resolved=await resolveP7ConditionalPublicationPage({...sharedArgs,pool:freshSource(),env:stableEnv,
    port:{readExactPermitProofs:async(permits:readonly P5Stage14SingleFlightPrePermit[])=>{
      expect(permits.map(hashPhase7DurableCandidate)).toEqual([proofKey]);
      return new Map([[proofKey,finalProof]]);
     },publishStandaloneT6PreReviews:async(permits:readonly P5Stage14SingleFlightPrePermit[],taskPage:Parameters<typeof issueP5StandaloneT6FinalPreReviews>[2])=>{
      calls++;
      expect(permits.map(hashPhase7DurableCandidate)).toEqual([proofKey]);
      expect(taskPage).toEqual(finalPage);
      const reviews=await issueP5StandaloneT6IndependentReviews(freshSource(),emptyNarrow(),proofScope,taskPage,permitAuthority,stableEnv,standaloneTrust,keys.privateKey,
       missingness==="ABSENT"?noCustody:existingUnverified);
      const signed=await issueP5StandaloneT6FinalPreReviews(freshSource(),proofScope,taskPage,permitAuthority,stableEnv,standaloneTrust,permitReviewer.privateKey,reviews);
      issuedCount=signed.length;
      for(const row of signed)expect(verifyP6StandaloneT6PreAndIndependentReviews(standaloneTrust,row.wire,t("05:04")).privatePreReceipt.stage14TaskPacketSha256).toBe(finalPacket.packetSha256);
      return {committedCount:signed.length};
     }}});
   expect(calls).toBe(0);expect(issuedCount).toBe(-1);
   expect(resolved.standaloneReceiptAcknowledgedCount).toBe(0);
   expect(resolved.standaloneReceiptDeferredCount).toBe(1);
   await expect(publishP7StandaloneReceiptsAfterRegistry(resolved,{...baseCommitted,verifiedPacketCount:0})).rejects.toThrow("STANDALONE_BASE_REGISTRY_READBACK_REQUIRED");
   expect(calls).toBe(0);
   const live=refreshP7ResolvedConditionalPageClock(resolved,t("05:05"));
   expect(live).not.toBeNull();
   const optional=await publishP7StandaloneReceiptsAfterRegistry(live,baseCommitted);
   expect(calls).toBe(1);expect(issuedCount).toBe(missingness==="ABSENT"?1:0);
   expect(optional).toEqual({committedCount:issuedCount,deferredCount:1-issuedCount});
   await expect(publishP7StandaloneReceiptsAfterRegistry(resolved,baseCommitted)).rejects.toThrow("STANDALONE_RECEIPT_ALREADY_ATTEMPTED_NO_REPLAY");
   expect(calls).toBe(1);
   expect(resolved.privateAttachedPackets[0].packetSha256).toBe(finalPacket.packetSha256);
   expect(resolved.privateAttachedPackets[0].packetBytes).toEqual(finalPacket.packetBytes);
   expect(JSON.stringify(resolved)).not.toContain(finalProof.payloadBase64);
  }
  // A malformed optional write acknowledgement is not a known omission.
  // Fail closed without generating another permit or retrying the write.
  for(const bad of [undefined,{committedCount:-1},{committedCount:2},{committedCount:0.5},{committedCount:"1"}]){
   let optionalCalls=0;
   const base=await resolveP7ConditionalPublicationPage({...sharedArgs,pool:freshSource(),env:stableEnv,
    port:{readExactPermitProofs:async()=>new Map([[proofKey,finalProof]]),
     publishStandaloneT6PreReviews:async()=>{optionalCalls++;return bad;}}});
   expect(optionalCalls).toBe(0);
   expect(base.privateAttachedPackets[0].packetSha256).toBe(finalPacket.packetSha256);
   await expect(publishP7StandaloneReceiptsAfterRegistry(base,baseCommitted)).rejects.toThrow("STANDALONE_RECEIPT_ACK_SCOPE");
   expect(optionalCalls).toBe(1);
   await expect(publishP7StandaloneReceiptsAfterRegistry(base,baseCommitted)).rejects.toThrow("STANDALONE_RECEIPT_ALREADY_ATTEMPTED_NO_REPLAY");
   expect(optionalCalls).toBe(1);
  }
  const packet=attachedPage.privateAttachedPackets[0];
  expect(packet.packetSha256).toBe(hd(packet.packetBytes));
  expect(JSON.stringify(packet)).not.toMatch(/SQ78|payloadBase64|privatePermit/);
  const release={schema:"v39.phase5.cd-gh-pre-explicit-release.v1" as const,releaseMode:"PHASE6_APPROVED" as const,approvedCodeSha:review.reviewedCodeSha,
   rosterSha256:"",rightsSha256:p.expectedReviewedSourceRightsSha256,manifestSha256:p.manifestSha256,stop:false as const,providerCalls:0 as const,scientificFreezeEstablishedByThisFunction:false as const,
   conditionalPreScope:{protocolSha256:scope.protocolSha256,externalContentUseReviewSha256:h("8")},independentlyApprovedStandaloneProtocolSha256:h("b")};
  const path="data-collection/phase5/frozen/conditional_ci_packet.json",roster:P5CdFrozenRoster={schema:"v39.phase5.cd-existing-signed-pre-packet-roster.v1",reviewedCodeSha:release.approvedCodeSha,manifestSha256:release.manifestSha256,rightsSha256:release.rightsSha256,entries:[{filePath:path,packetSha256:packet.packetSha256}]};
  const rosterBytes=Buffer.from(JSON.stringify(roster)),gate={...release,rosterSha256:hd(rosterBytes)},files=[{filePath:path,packetSha256:packet.packetSha256,bytes:packet.packetBytes}];
  expect(verifyP5CdFrozenRoster(rosterBytes,roster,files,gate).get(packet.packetSha256)?.permit).toEqual(built.privatePermit);
  // T039: actual same fixture independent proof and packet through existing
  // signed later-day registry. No extra writer or approval inferred.
  const src:P5SignedSourceBatchRegistry={schema:"v39.phase5.signed-per-day-source-batch-readonly.v1",manifestSha256:gate.manifestSha256,runDayIndex:p.runDayIndex,entries:[{filePath:"data-collection/phase5/frozen/source_ci_query_packet.json",expectedPacketSha256:h("2"),expectedQueryDigestSha256:p.queryDigestSha256}]};
  const srcBytes=Buffer.from(JSON.stringify(src)),reg:P5SignedLaterPreDayRegistry={schema:"v39.phase5.signed-later-pre-day-registry.v1",manifestSha256:gate.manifestSha256,reviewedCodeSha:gate.approvedCodeSha,runDayIndex:p.runDayIndex,shardIndex:1,sourceDayRegistrySha256:hd(srcBytes),sourceDayRegistryFilePath:"data-collection/phase5/frozen/source_ci_registry.json",entries:[{filePath:path,expectedPacketSha256:packet.packetSha256,expectedQueryDigestSha256:p.queryDigestSha256,expectedFlightInstanceId:p.flightInstanceId,expectedHorizon:"T-6h",expectedSelectedTNativeUtc:p.selectedTNativeUtc,expectedSourcePopulationQueryId:p.expectedSourcePopulationQueryId}]};
  const regBytes=Buffer.from(JSON.stringify(reg)),rp:P5SignedLaterPreDayRegistryPins={registryFilePath:"data-collection/phase5/frozen/later_ci_registry.json",expectedRegistrySha256:hd(regBytes),expectedSourceDayRegistrySha256:hd(srcBytes),expectedManifestSha256:gate.manifestSha256,expectedApprovedMainSha:gate.approvedCodeSha,expectedRunDayIndex:p.runDayIndex,expectedReleaseSha256:p.expectedReviewedReleaseSha256,expectedRightsSha256:gate.rightsSha256,conditionalPreScope:gate.conditionalPreScope,independentlyApprovedStandaloneProtocolSha256:gate.independentlyApprovedStandaloneProtocolSha256};
  // T042: real proof-attached page -> unsigned conditional registry producer
  // -> exact existing consumer, with no native attestation or signed publish.
  const proposalScope={expectedExternallyApprovedSourceRegistrySha256:hd(srcBytes),sourceRegistryFilePath:reg.sourceDayRegistryFilePath,
   proposedLaterRegistryFilePath:rp.registryFilePath,reviewedMainCodeSha:gate.approvedCodeSha,expectedManifestSha256:gate.manifestSha256,
   expectedReviewedReleaseSha256:p.expectedReviewedReleaseSha256,expectedReviewedSourceRightsSha256:gate.rightsSha256,
   runDayIndex:p.runDayIndex,shardIndex:1,conditionalPreScope:gate.conditionalPreScope,independentlyApprovedStandaloneProtocolSha256:h("b")};
  const proposalFile={proposedFilePath:path,expectedExternallyPinnedReviewArtifactSha256:packet.packet.reviewArtifactSha256,completed:packet};
  const plan=proposeP5ConditionalLaterPacketsAsUnsignedDayShard(srcBytes,src,proposalScope,[proposalFile]);
  expect(plan).toMatchObject({independentlySignedRegistry:false,flightFilesPublished:0,registeredV0091Tasks:0,providerCalls:0,databaseWrites:0});
  expect(verifyP5SignedLaterPreDayRegistry(plan.registryProposalBytes,plan.registryProposal,srcBytes,src,{...rp,expectedRegistrySha256:plan.proposedRegistrySha256},()=>packet.packetBytes).entries[0].packet.prePermit).toEqual(built.privatePermit);
  expect(()=>proposeP5ConditionalLaterPacketsAsUnsignedDayShard(srcBytes,src,proposalScope,[proposalFile,{...proposalFile,proposedFilePath:"data-collection/phase5/frozen/conditional_duplicate.json"}])).toThrow();
  expect(()=>proposeP5ConditionalLaterPacketsAsUnsignedDayShard(srcBytes,src,{...proposalScope,conditionalPreScope:{...proposalScope.conditionalPreScope,protocolSha256:h("0")}},[proposalFile])).toThrow();
  expect(()=>proposeP5ConditionalLaterPacketsAsUnsignedDayShard(srcBytes,src,proposalScope,[{...proposalFile,completed:{...packet}}])).toThrow("ACTUAL_PROOF_ATTACHED_PACKET_REQUIRED");
  expect(()=>proposeP5ConditionalLaterPacketsAsUnsignedDayShard(srcBytes,{...src,runDayIndex:3},proposalScope,[proposalFile])).toThrow("SOURCE_REGISTRY_SCOPE_OR_EXACT_BYTES_CHANGED");
  // T043: a distinct conditional reviewer scope is signed along with exact
  // source/registry/packet manifest; native reviewer wires cannot authorize it.
  const reviewer=generateKeyPairSync("ed25519"),reviewerPem=reviewer.publicKey.export({type:"spki",format:"pem"}).toString(),
   reviewerFp=hd(reviewer.publicKey.export({type:"spki",format:"der"}));
  const conditionalPreScope={...proposalScope.conditionalPreScope,independentlyApprovedStandaloneProtocolSha256:h("b")};
  const reviewerPins={expectedReviewerPublicKeyFingerprintSha256:reviewerFp,expectedApprovedMainCodeSha:gate.approvedCodeSha,
   expectedReviewedReleaseSha256:p.expectedReviewedReleaseSha256,expectedReviewedRightsSha256:gate.rightsSha256,
   expectedIndependentReviewerEvidenceDigestSha256:hd("conditional reviewer fixture"),conditionalPreScope};
  const externalReview:P5Ed25519ExternalLaterShardReview={schema:"v39.phase5.external-ed25519-later-shard-review.v1",
   audience:"HKcode22/ReplitTranvr:PHASE6_LATER_PRE_REVIEW_ONLY",reviewerPublicKeyFingerprintSha256:reviewerFp,
   reviewedMainCodeSha:gate.approvedCodeSha,reviewedManifestSha256:gate.manifestSha256,reviewedReleaseSha256:p.expectedReviewedReleaseSha256,
   reviewedRightsSha256:gate.rightsSha256,sourceDayRegistrySha256:plan.sourceRegistrySha256,sourceDayRegistryFilePath:reg.sourceDayRegistryFilePath,
   proposedRegistrySha256:plan.proposedRegistrySha256,proposedRegistryFilePath:plan.proposedRegistryFilePath,
   packetFileManifestSha256:digestP5LaterShardPrivatePacketFileManifest(plan),runDayIndex:p.runDayIndex,shardIndex:1,
   reviewedAtUtc:t("05:04"),validUntilUtc:t("05:59"),independentReviewerEvidenceDigestSha256:reviewerPins.expectedIndependentReviewerEvidenceDigestSha256,conditionalPreScope};
  const wireFor=(review:P5Ed25519ExternalLaterShardReview):P5Ed25519ReviewWireEnvelope=>({schema:"v39.phase5.external-ed25519-later-shard-envelope.v1",
   review,signatureBase64:sign(null,signedP5ExternalLaterReviewBytes(review),reviewer.privateKey).toString("base64")});
  const signed=wireFor(externalReview),check=(w=signed,pins=reviewerPins,clock=t("05:05"))=>verifyP5ExternalEd25519ReviewOfLaterShard(plan,w,reviewerPem,pins,clock);
  expect(check()).toMatchObject({signatureCryptographicallyVerified:true,privatePacketOrRegistryFilesPublished:0,phase6PaidGoGranted:false});
  expect(()=>verifyP5ExternalEd25519ReviewOfLaterShard(plan,signed,reviewerPem,{...reviewerPins,conditionalPreScope:undefined},t("05:05"))).toThrow();
  expect(()=>check(wireFor({...externalReview,conditionalPreScope:{...conditionalPreScope,protocolSha256:h("0")}}))).toThrow();
  expect(()=>check(wireFor({...externalReview,conditionalPreScope:undefined}))).toThrow();
  expect(()=>check(signed,reviewerPins,t("06:00"))).toThrow("REVIEW_SIGNATURE_PREMATURE_EXPIRED_OR_REPLAYED");
  // T066: actual shared proof resolver output -> delegated conditional
  // shard signature -> existing external verifier. No live publication.
  const signingTrust={independentStudyTrustPinsApproved:true,reviewedCodeSha:gate.approvedCodeSha,
   manifestSha256:gate.manifestSha256,rightsSha256:gate.rightsSha256,releaseSha256:p.expectedReviewedReleaseSha256,
   calendarSha256:h("a"),dayReviewerFingerprintSha256:h("d"),queryReviewerFingerprintSha256:h("f")};
  const signingPolicy={...laterPolicy,calendarSha256:signingTrust.calendarSha256,
   conditionalLaterPermitReview:{...laterPolicy.conditionalLaterPermitReview,reviewerFingerprintSha256:permitAuthority.expectedReviewerFingerprintSha256},
   nativeLaterReview:{...laterPolicy.nativeLaterReview,privatePublicationApproved:true,maximumPrivateRetentionHours:24,
    laterReviewerFingerprintSha256:reviewerFp,conditionalLaterDayAppendPolicy:{...laterPolicy.nativeLaterReview.conditionalLaterDayAppendPolicy,
     calendarSha256:signingTrust.calendarSha256,laterReviewerFingerprintSha256:reviewerFp}}};
  const signingScope={expectedSourceRegistrySha256:hd(srcBytes),sourceRegistryFilePath:reg.sourceDayRegistryFilePath,
   expectedSourceReviewEvidenceSha256:h("5"),proposedLaterRegistryFilePath:rp.registryFilePath,shardIndex:1,
   observedDbClockUtc:t("05:05"),reviewValidUntilUtc:t("07:00"),retentionNotAfterUtc:t("08:00")};
  const issueRegistry=(policy:unknown=signingPolicy,patch:Record<string,unknown>={},actualPage:unknown=shared)=>{
   const bytes=Buffer.from(JSON.stringify(policy));
   return signP6DelegatedConditionalLaterRegistry({page:actualPage,sourceRegistryBytes:srcBytes,sourceRegistry:src,
    authority:{trust:signingTrust,policyBytes:bytes,expectedPolicySha256:hd(bytes),independentDelegatedNativeReviewApproved:true,
     noProviderCredentialsInReviewer:true,laterReviewerKey:reviewer.privateKey},scope:{...signingScope,...patch}});
  };
  const issuedRegistry=issueRegistry();
  expect(issuedRegistry).toMatchObject({signatureIssued:true,reviewedCount:1,databaseWrites:0,providerCalls:0});
  expect(JSON.stringify(issuedRegistry)).not.toContain(id);
  expect(verifyP5ExternalEd25519ReviewOfLaterShard(issuedRegistry.privatePlan,issuedRegistry.privateWire,
   issuedRegistry.privateReviewerPublicKeyPem,issuedRegistry.privateReviewerPins,t("05:05"))).toMatchObject({signatureCryptographicallyVerified:true});
  expect(()=>issueRegistry(signingPolicy,{}, {...shared})).toThrow("ACTUAL_RESOLVED_CONDITIONAL_PAGE_REQUIRED");
  expect(()=>issueRegistry(signingPolicy,{retentionNotAfterUtc:"2035-11-26T00:00:00.000Z"})).toThrow("CLOCK_OR_RETENTION");
  expect(()=>issueRegistry(signingPolicy,{observedDbClockUtc:t("05:46")})).toThrow("MEMBER_SCOPE_OR_LEAD");
  // W076/H076: the final signer must use the already resolved proof clock
  // and exact stricter lead, not its legacy 900s floor.
  expect(issueRegistry(signingPolicy,{observedDbClockUtc:t("05:39")},strict)).toMatchObject({signatureIssued:true,reviewedCount:1,databaseWrites:0,providerCalls:0});
  expect(()=>issueRegistry(signingPolicy,{observedDbClockUtc:t("05:40")},strict)).toThrow("MEMBER_SCOPE_OR_LEAD");
  expect(()=>issueRegistry(signingPolicy,{observedDbClockUtc:t("05:38")},strict)).toThrow("FRESH_RESOLVED_CONDITIONAL_PAGE_REQUIRED");
  expect(()=>issueRegistry(signingPolicy,{observedDbClockUtc:t("05:04")},shared)).toThrow("FRESH_RESOLVED_CONDITIONAL_PAGE_REQUIRED");
  expect(strictCalls).toBe(2);
  expect(()=>issueRegistry({...signingPolicy,nativeLaterReview:{...signingPolicy.nativeLaterReview,conditionalLaterDayAppendPolicy:{...signingPolicy.nativeLaterReview.conditionalLaterDayAppendPolicy,conditionalLaterPreScope:undefined}}})).toThrow("POLICY_SCOPE");
  const {conditionalPreScope:_scope,...legacyReview}=externalReview;
  expect(()=>check({...signed,signatureBase64:wireFor(legacyReview).signatureBase64})).toThrow("EXTERNAL_REVIEW_SIGNATURE_INVALID");
  // T047 synthetic T24 signed transport/witness metadata, not a real PRE.
  // Use a separate conditional registry domain and the existing singleton
  // roster. No standalone later approval is allowed in a T24 packet.
  const {reviewedStandaloneLaterNoT24:_laterOnly,...t24Base}=built.privatePermit;
  const t24Permit={...t24Base,horizon:"T-24h" as const,selectedTNativeUtc:"2035-11-26T06:00:00.000Z"};
  const witnessReview={flightInstanceId:t24Permit.flightInstanceId,sourcePopulationQueryId:t24Permit.expectedSourcePopulationQueryId,
   expectedSourceResponseSha256:t24Permit.expectedSourceResponseSha256,expectedSourceQueryDigestSha256:t24Permit.queryDigestSha256,
   expectedFrameSha256:t24Permit.reviewedFrameSha256,expectedConfigSha256:t24Permit.reviewedConfigSha256,selectedTNativeUtc:t24Permit.selectedTNativeUtc,
   expectedT24CutoffUtc:t("06:00"),expectedSelectedTVersion:t24Permit.selectedTConfig.milestone+":"+t24Permit.selectedTConfig.version+":"+t24Permit.selectedTConfig.artifactHash,
   expectedWitnessOnlyRole:"phase5_fids_t24_witness_prod_20261107",reviewedConditionalProtocolSha256:scope.protocolSha256};
  const t24Packet={...packet.packet,schema:"v39.phase5.github-conditional-t24-pre-witness-reviewed.v1",prePermit:t24Permit,
   witnessReview,phase7FieldProof:sharedWire(t24Permit)};
  const t24Bytes=Buffer.from(JSON.stringify(t24Packet)),t24Digest=hd(t24Bytes),t24Path="data-collection/phase5/frozen/t24p_"+t24Digest+".json",
   sourcePath=reg.sourceDayRegistryFilePath,sourceEvidence=h("d");
  const t24Trust={independentStudyTrustPinsApproved:true,independentNativeT24RegistryApproved:true,reviewedCodeSha:gate.approvedCodeSha,
   manifestSha256:gate.manifestSha256,calendarSha256:h("a"),rightsSha256:gate.rightsSha256,releaseSha256:p.expectedReviewedReleaseSha256,
   expectedT24ReviewerFingerprintSha256:reviewerFp,expectedT24PolicySha256:h("e"),expectedFrameSha256:t24Permit.reviewedFrameSha256,
   expectedConfigSha256:t24Permit.reviewedConfigSha256,maximumPrivateRetentionHours:48,policyValidFromUtc:t("00:00"),policyValidUntilUtc:t("23:00"),
   expectedSelectedTVersion:witnessReview.expectedSelectedTVersion,dayReviewerFingerprintSha256:h("4"),queryReviewerFingerprintSha256:h("5"),
   t24ReviewerPublicKeyPem:reviewerPem,conditionalT24Scope:gate.conditionalPreScope};
  const t24Reg={schema:"v39.phase6.conditional-t24-private-registry.v1",runDayIndex:p.runDayIndex,shardIndex:1,reviewedCodeSha:gate.approvedCodeSha,
   manifestSha256:gate.manifestSha256,rightsSha256:gate.rightsSha256,releaseSha256:p.expectedReviewedReleaseSha256,
   sourceRegistryPath:sourcePath,sourceRegistrySha256:hd(srcBytes),sourceReviewEvidenceSha256:sourceEvidence,conditionalT24Scope:gate.conditionalPreScope,sourceExpiresAtUtc:t("23:00"),
   entries:[{filePath:t24Path,packetSha256:t24Digest,flightInstanceId:p.flightInstanceId,queryDigestSha256:p.queryDigestSha256,
    selectedTNativeUtc:t24Permit.selectedTNativeUtc,cutoffUtc:t("06:00")}]};
  const idx={runDayIndex:p.runDayIndex,manifestSha256:gate.manifestSha256,reviewedCodeSha:gate.approvedCodeSha,
   reviewedRightsSha256:gate.rightsSha256,reviewedReleaseSha256:p.expectedReviewedReleaseSha256,calendarSha256:t24Trust.calendarSha256,
   entries:[{lane:"SOURCE",filePath:sourcePath,fileSha256:hd(srcBytes),reviewEvidenceSha256:sourceEvidence}]};
  const idxBytes=Buffer.from(JSON.stringify(idx)),index=Object.defineProperties({redactedSummary:{status:"SIGNED_DAY_EPOCH_FULL_REGISTRY_READONLY_NO_DISPATCH",
   externalEd25519ReviewerVerified:true,restrictedPrivatePg16ReaderVerified:true,providerCalls:0,databaseWrites:0,phase6PaidGo:false,runDayIndex:p.runDayIndex,indexSha256:hd(idxBytes)}},
   {privateCurrentIndexBytes:{value:idxBytes},privateParsedIndex:{value:idx},getFrozen:{value:()=>srcBytes}});
  const t24RegBytes=Buffer.from(JSON.stringify(t24Reg)),t24RegSha=hd(t24RegBytes);
  const t24Review={schema:"v39.phase6.conditional-t24-registry-ed25519.v1",audience:"HKcode22/ReplitTranvr:PHASE6_T24_CONDITIONAL_PRE_REGISTRY_ONLY",
   logicalPath:"data-collection/phase5/frozen/t24r_"+t24RegSha+".json",runDayIndex:p.runDayIndex,shardIndex:1,registrySha256:t24RegSha,
   reviewedCodeSha:gate.approvedCodeSha,manifestSha256:gate.manifestSha256,rightsSha256:gate.rightsSha256,releaseSha256:p.expectedReviewedReleaseSha256,
   policySha256:t24Trust.expectedT24PolicySha256,reviewedAtUtc:t("05:04"),validUntilUtc:t("07:00"),retentionNotAfterUtc:t("08:00"),
   reviewerFingerprintSha256:reviewerFp,conditionalT24Scope:gate.conditionalPreScope};
  const t24Wire={review:t24Review,signatureBase64:sign(null,p6T24RegistryReviewPreimage(t24Review),reviewer.privateKey).toString("base64")};
  const t24Files=[{filePath:t24Path,packetSha256:t24Digest,bytes:t24Bytes}],t24Args={trust:t24Trust,index,registryBytes:t24RegBytes,wire:t24Wire,observedDbClockUtc:t("05:05"),files:t24Files};
  expect(verifyP6T24PrivateRegistry(t24Args).reg).toEqual(t24Reg);
  // T056: even the metadata-only read must reject a freshly signed
  // wrong-tier identity or schema fields; packet hydration is not needed.
  const metadata=(registry:Record<string,unknown>,reviewPatch:Record<string,unknown>={})=>{
   const registryBytes=Buffer.from(JSON.stringify(registry)),registrySha256=hd(registryBytes);
   const review={...t24Review,...reviewPatch,registrySha256,logicalPath:"data-collection/phase5/frozen/t24r_"+registrySha256+".json"};
   return verifyP6T24PrivateRegistry({...t24Args,registryBytes,files:undefined,
    wire:{review,signatureBase64:sign(null,p6T24RegistryReviewPreimage(review),reviewer.privateKey).toString("base64")}});
  };
  expect(metadata(t24Reg).reg).toEqual(t24Reg);
  expect(()=>metadata({...t24Reg,entries:[{...t24Reg.entries[0],flightInstanceId:"leg:p5v1:"+h("7")}]})).toThrow("CROSS_SOURCE_DUPLICATE_OR_UNSAFE_T24_ENTRY");
  expect(()=>metadata({...t24Reg,unknownField:true})).toThrow("REGISTRY_TIER_FIELDS");
  expect(()=>metadata({...t24Reg,sourceExpiresAtUtc:t("07:30")})).toThrow("REGISTRY_SIGNATURE_EXPIRED_OR_FUTURE");
  const {conditionalT24Scope:unusedScope,sourceExpiresAtUtc:unusedExpiry,...nativeFields}=t24Reg;
  const nativeReview={...t24Review,schema:"v39.phase6.native-t24-registry-ed25519.v1",audience:"HKcode22/ReplitTranvr:PHASE6_T24_NATIVE_PRE_REGISTRY_ONLY"} as Record<string,unknown>;
  delete nativeReview.conditionalT24Scope;
  const nativeReg={...nativeFields,schema:"v39.phase6.native-t24-private-registry.v1"};
  const nativeBytes=Buffer.from(JSON.stringify(nativeReg)),nativeSha=hd(nativeBytes);
  const nativeWireReview={...nativeReview,registrySha256:nativeSha,logicalPath:"data-collection/phase5/frozen/t24r_"+nativeSha+".json"};
  expect(()=>verifyP6T24PrivateRegistry({...t24Args,registryBytes:nativeBytes,files:undefined,
   wire:{review:nativeWireReview,signatureBase64:sign(null,p6T24RegistryReviewPreimage(nativeWireReview),reviewer.privateKey).toString("base64")}})).toThrow("CROSS_SOURCE_DUPLICATE_OR_UNSAFE_T24_ENTRY");
  expect(()=>verifyP6T24PrivateRegistry({...t24Args,trust:{...t24Trust,conditionalT24Scope:undefined}})).toThrow("CONDITIONAL_T24_SCOPE");
  expect(()=>verifyP6T24PrivateRegistry({...t24Args,wire:{...t24Wire,signatureBase64:sign(null,p6T24RegistryReviewPreimage({...t24Review,schema:"v39.phase6.native-t24-registry-ed25519.v1"}),reviewer.privateKey).toString("base64")}})).toThrow("REGISTRY_SIGNATURE_INVALID");
  const gotT24=Object.defineProperties({status:"EXACT_PRIVATE_CONDITIONAL_T24_PACKETS_READONLY_NO_GO",registrySha256:t24RegSha,
   runDayIndex:p.runDayIndex,observedDbClockUtc:t("05:05"),packetCount:1,providerCalls:0,databaseWrites:0,phase6PaidGo:false},
   {privateRegistry:{value:t24Reg},privateFiles:{value:t24Files}});
  expect(projectP6T24QueuePackets(gotT24,t24Trust,"ENROLLMENT")[0].entry.permit).toEqual(t24Permit);
  expect(projectP6T24QueuePackets(gotT24,t24Trust,"PRE_EXECUTION")).toHaveLength(0);
  expect(()=>projectP6T24QueuePackets(gotT24,{...t24Trust,conditionalT24Scope:undefined},"ENROLLMENT")).toThrow("CONDITIONAL_T24_SCOPE");
  const t24Policy={rightsSha256:gate.rightsSha256,nativeLaterReview:{conditionalT24Scope:gate.conditionalPreScope},
   conditionalPreFeatureReview:{schema:"v39.phase5.conditional-pre-feature-review-policy.v1",approved:true,rightsSha256:gate.rightsSha256,...gate.conditionalPreScope}};
  expect(deriveP6ConditionalT24Scope(t24Policy)).toEqual(gate.conditionalPreScope);
  expect(()=>deriveP6ConditionalT24Scope({...t24Policy,conditionalPreFeatureReview:undefined})).toThrow("CONDITIONAL_T24_SCOPE");
  const readReg=(pins=rp,r=reg,s=src)=>verifyP5SignedLaterPreDayRegistry(regBytes,r,srcBytes,s,pins,()=>packet.packetBytes);
  expect(readReg().entries[0].packet.prePermit).toEqual(built.privatePermit);
  expect(()=>readReg({...rp,conditionalPreScope:undefined})).toThrow("SEPARATE_PROSPECTIVE_SCOPE");
  expect(()=>readReg({...rp,conditionalPreScope:{...rp.conditionalPreScope!,protocolSha256:h("0")}})).toThrow("SEPARATE_PROSPECTIVE_SCOPE");
  expect(()=>readReg(rp,{...reg,shardIndex:2})).toThrow("PARSED_REGISTRY_BYTES_DRIFT");
  expect(()=>readReg(rp,reg,{...src,entries:[{...src.entries[0],expectedPacketSha256:h("0")}]})).toThrow("PARSED_REGISTRY_BYTES_DRIFT");
  expect(()=>verifyP5CdFrozenRoster(rosterBytes,roster,files,{...gate,conditionalPreScope:undefined})).toThrow("SEPARATE_PROSPECTIVE_SCOPE");
  expect(()=>verifyP5CdFrozenRoster(rosterBytes,roster,files,{...gate,releaseMode:"PHASE5_CANARY"})).toThrow("SEPARATE_PROSPECTIVE_SCOPE");
  expect(()=>verifyP5ConditionalQueuePacket({...packet.packet,phase7FieldProof:wire,independentLaterHorizonAndT24ReviewAttested:true},gate,"LATER_ONLY")).toThrow("PACKET_SCHEMA_OR_HORIZON");
  expect(()=>verifyP5ConditionalQueuePacket({...packet.packet,phase7FieldProof:wire,prePermit:{...packet.packet.prePermit,externalNativeTPhysicalLegAndSourceUseReviewed:true}},gate,"LATER_ONLY")).toThrow("SEPARATE_PROSPECTIVE_SCOPE");
  expect(()=>buildP5ConditionalPrePacketPreview({...built} as typeof built)).toThrow("ACTUAL_PREPARED_PERMIT_REQUIRED");
  expect(()=>attachP5ConditionalPreFieldProof(preview,env,policySha,[],{...wire,signatureBase64:Buffer.alloc(64).toString("base64")})).toThrow("SIGNATURE");
  const daily={schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,approvedCodeSha:gate.approvedCodeSha,manifestSha256:gate.manifestSha256,rightsSha256:gate.rightsSha256,releaseSha256:p.expectedReviewedReleaseSha256,
   conditionalPreFeatureReview:{schema:"v39.phase5.conditional-pre-feature-review-policy.v1",approved:true,rightsSha256:gate.rightsSha256,protocolSha256:scope.protocolSha256,externalContentUseReviewSha256:h("8")}};
  const dailyBytes=Buffer.from(JSON.stringify(daily)),policyEnv={P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:scope.protocolSha256,P6_NONPAID_DAILY_POLICY_BASE64:dailyBytes.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:hd(dailyBytes),P5_CD_GH_PRE_APPROVED_CODE_SHA:gate.approvedCodeSha,V39_P5_MANIFEST_SHA256:gate.manifestSha256,V39_P5_RIGHTS_SHA256:gate.rightsSha256,V39_P5_RELEASE_SHA256:p.expectedReviewedReleaseSha256};
  expect(readP5CdConditionalPreScope(policyEnv)).toEqual(gate.conditionalPreScope);
  expect(readP5CdConditionalPreScope({...policyEnv,P6_NONPAID_DAILY_POLICY_SHA256:""})).toBeUndefined();
  expect(()=>readP5CdConditionalPreScope({...policyEnv,P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:h("0")})).toThrow("INVALID_CONDITIONAL_POLICY_PIN");
  expect(JSON.stringify(built)).not.toMatch(/SQ78|privatePermit|SIA/);
  await expect(preparePermit({...review,nativeOperatingLegCertified:true})).rejects.toThrow(/EXACT_CONDITIONAL_REVIEW/);
  await expect(preparePermit({...review,reviewedMemberEvidenceSha256:h("0")})).rejects.toThrow(/MEMBER_REVIEW_OR_PROSPECTIVE_CLOCK/);
  await expect(preparePermit(review,{expectedReviewArtifactSha256:h("0")})).rejects.toThrow(/INDEPENDENT_REVIEW_PINS/);
  await expect(preparePermit(review,{},[t("05:04"),t("05:04"),t("05:04"),t("05:45")])).rejects.toThrow(/CURRENT_ELIGIBLE_MEMBER_REQUIRED/);
  await expect(preparePermit(review,{separatelyApprovedStandaloneProtocolSha256:h("c")})).rejects.toThrow(/MISSING_SIGNED_INDEPENDENT_STANDALONE_REVIEW/);
  const proofRead=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
  // W076/T253: an offline 300s sensitivity result is not a complete
  // signed feature/proof route. Expose the existing 900s floor and test
  // its exact refusal before touching the database.
  for(const minimumReviewLeadSeconds of [299,300,600,899,900.5,3601,NaN,Infinity]){
   const refused=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
   await expect(readP7ExactConditionalSelectedFeaturesPage(refused.pool,[p],{...proofScope,minimumReviewLeadSeconds})).rejects.toThrow(/EXACT_CONDITIONAL_PERMIT_PAGE_SCOPE/);
   expect(refused.queries).toHaveLength(0);
  }
  const selected=await readP7ExactConditionalSelectedFeaturesPage(proofRead.pool,[p],proofScope);
  expect(selected).toHaveLength(1);
  expect(()=>requireP7ActualSourceReadback(selected[0])).not.toThrow();
  expect(readP7ActualConditionalReviewLeadSeconds(selected[0])).toBe(900);
  expect(()=>readP7ActualConditionalReviewLeadSeconds({...selected[0]})).toThrow("ACTUAL_SOURCE_READBACK_REQUIRED");
  const strictSourceRead=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
  const strictSelected=await readP7ExactConditionalSelectedFeaturesPage(strictSourceRead.pool,[p],{...proofScope,minimumReviewLeadSeconds:1200});
  expect(readP7ActualConditionalReviewLeadSeconds(strictSelected[0])).toBe(1200);
  expect(selected[0].privateSelectedFeatures.filter(x=>x.value!==null&&x.value!==undefined).map(x=>x.featureName))
   .toEqual(expect.arrayContaining(["origin_icao","destination_icao","operating_carrier","scheduled_arrival_utc","provider_revised_departure_utc","reported_pre_departure_status"]));
  expect(JSON.stringify(selected)).not.toMatch(/SIA|SQ78|Scheduled|privateSelectedFeatures/);
  expect(proofRead.queries.filter(x=>x.includes("SELECT r.raw_payload"))).toHaveLength(1);
  for(const patch of [{identityEvidenceTier:"PROVIDER_NATIVE_OPERATING_LEG"},{reviewedProtocolAmendmentSha256:h("9")},{queryDigestSha256:h("9")},{requireProspectiveConditionalSourceMarker:undefined}]){
   const rejected=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
   await expect(readP7ExactConditionalSelectedFeaturesPage(rejected.pool,[{...p,...patch} as P5Stage14SingleFlightPrePermit],proofScope)).rejects.toThrow(/EXACT_CONDITIONAL_PERMIT_PAGE_BINDING/);
   expect(rejected.queries).toHaveLength(0);
  }
  const changed=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]);
  await expect(readP7ExactConditionalSelectedFeaturesPage(changed.pool,[{...p,expectedDestinationIcao:"OMAA"}],proofScope)).rejects.toThrow(/EXACT_CONDITIONAL_PERMIT_MEMBER_NO_LONGER_ELIGIBLE/);
  const lateProof=make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m],[t("05:04"),t("05:04"),t("05:04"),t("05:45")]);
  await expect(readP7ExactConditionalSelectedFeaturesPage(lateProof.pool,[p],proofScope)).rejects.toThrow(/EXACT_CONDITIONAL_PERMIT_MEMBER_NO_LONGER_ELIGIBLE/);
  const omitted={...draft.compiled.bundle,observations:[],observationsSha256:createHash("sha256").update("[]").digest("hex")};
  await expect(readP7ExactConditionalSelectedFeaturesPage(make(scope.protocolSha256,expectedDecodedBodySha256,marked,[m]).pool,[{...p,reviewedSupplementalFeatureBundle:omitted}],proofScope)).rejects.toThrow(/FIDS_FEATURE_DRIFT/);
  await expect(readSigned(actual.pool,{...input,externalContentUseReviewSha256:"bad"})).rejects.toThrow(/CONDITIONAL_FEATURE_REVIEW_SCOPE/);
  for(const [marker,body] of [[h("9"),expectedDecodedBodySha256],[scope.protocolSha256,"bad"]]){
   const rejected=make(marker,body);
   await expect(readSigned(rejected.pool,input)).rejects.toThrow(/SIGNED_SOURCE_MARKER_OR_BODY_BINDING/);
   expect(rejected.queries.some(x=>x.includes("SELECT r.raw_payload"))).toBe(false);
  }
  const wrongCohort=make(scope.protocolSha256,expectedDecodedBodySha256,addCanonicalFidsEnvelopeHashV39({...bare,fidsRequestContract:{...bare.fidsRequestContract,phase5ConditionalService:{protocolSha256:scope.protocolSha256,cohortStartUtc:t("01:00")}}}));
  await expect(readSigned(wrongCohort.pool,input)).rejects.toThrow(/SIGNED_ORIGINAL_COHORT_MARKER_DRIFT/);
  expect(wrongCohort.queries.at(-1)).toBe("ROLLBACK");
  const wrongBody=make(scope.protocolSha256,h("9"));
  await expect(readSigned(wrongBody.pool,input)).rejects.toThrow(/ORIGINAL_BINDING/);
  expect(wrongBody.queries.at(-1)).toBe("ROLLBACK");
 });
 it("fails before any original body read if source role is wrong",async()=>{
  const {scope}=fixture(),queries:string[]=[];
  const pool={connect:async()=>({release(){},query:async(sql:string)=>{queries.push(sql);return {rows:sql.startsWith("SELECT session_user")?[{login:"wrong",actor:"wrong",ro:"on",primary:true}]:[]};}})};
  await expect(read(pool,scope)).rejects.toThrow(/ROLE/);
  expect(queries.some(x=>x.includes("raw_payload"))).toBe(false);
  expect(queries.at(-1)).toBe("ROLLBACK");
 });
});
it("T025 independent conditional authority routing refuses absent scope and mixed tiers before DB read",async()=>{
 let calls=0;const pool={connect:async()=>{calls++;throw Error("unexpected DB");}};
 const p={identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE"} as P5Stage14SingleFlightPrePermit;
 const n={identityEvidenceTier:"PROVIDER_NATIVE_OPERATING_LEG"} as P5Stage14SingleFlightPrePermit;
 await expect(readP7ReviewedTierSelectedFeaturesPage(pool,[p],h("8"))).rejects.toThrow("INDEPENDENT_CONDITIONAL_SCOPE_REQUIRED");
 await expect(readP7ReviewedTierSelectedFeaturesPage(pool,[p,n],h("8"))).rejects.toThrow("MIXED_IDENTITY_TIERS");
 await expect(readP7ReviewedTierSelectedFeaturesPage(pool,[n,p],h("8"))).rejects.toThrow("MIXED_IDENTITY_TIERS");
 expect(calls).toBe(0);
});

it("T048 independent conditional T24 issuer reads one genuine marked original, signs exact review page, and refuses uncommissioned scope",async()=>{
 const {scope,o,r}=fixture(),selected="2035-11-26T05:45:00.000Z",windowStart="2035-11-26T05:00:00.000Z",windowEnd="2035-11-26T06:00:00.000Z";
 const raw=r.raw_payload as any,{canonicalEnvelopeHashSchema,canonicalEnvelopeSha256,...bare}=raw;
 const departures=[{...bare.departures[0],departure:{scheduledTime:{utc:selected},revisedTime:{utc:"2035-11-26T06:00:00.000Z"}},arrival:{...bare.departures[0].arrival,scheduledTime:{utc:"2035-11-26T13:00:00.000Z"}}}];
 const hash=(x:string|Buffer)=>createHash("sha256").update(x).digest("hex"),body=Buffer.from(JSON.stringify({departures,arrivals:[]}));
 const from="2035-11-26T13:00",to="2035-11-26T14:00",frozen=windowStart;
 const marked=addCanonicalFidsEnvelopeHashV39({...bare,departures,fidsRequestContract:{...bare.fidsRequestContract,fromLocal:from,toLocal:to,phase5ConditionalService:{protocolSha256:scope.protocolSha256,cohortStartUtc:frozen}},
  originalDecodedEntityBodyEvidence:{...bare.originalDecodedEntityBodyEvidence,bodySha256:hash(body),bodyLengthBytes:body.length,bodyBase64:body.toString("base64")}});
 const proofScope={...scope,source:{...scope.source,horizon:"T-24h" as const},frozenStudyStartUtc:frozen,expectedLocalFrom:from,expectedLocalTo:to,
  expectedServiceWindowStartUtc:windowStart,expectedServiceWindowEndUtc:windowEnd,externalContentUseReviewSha256:h("8"),expectedDecodedBodySha256:hash(body)};
 const original={...r,raw_payload:marked,decoded_original_body_sha256:hash(body)},bound={...o,horizon:"T-24h",service_window_start_utc:windowStart,service_window_end_utc:windowEnd,
  decoded_original_body_sha256:hash(body),conditional_source_protocol_sha256:scope.protocolSha256,normalized_members_count:1};
 const id=prepare(proofScope,[bound],[original],t("05:04")).privateCandidates[0].stage14ConditionalFlightInstanceId!;
 const member={population_query_id:scope.expectedPopulationQueryId,response_hash:scope.expectedResponseSha256,provider_content_expired_at_utc:null,population_member_id:"member-t24",analytic_identity_id:id,canonical_flight_instance_id:id,source_airport_icao:"WSSS",dep_airport_icao:"WSSS",arr_airport_icao:"YSSY",flight_number:"SQ78",scope_classification:"unknown",codeshare_resolution_status:"g5a_conditional_operator_composite_no_native_id",source_type:"fids",population_role:"requested_airport_primary",query_direction:"Departure",dep_scheduled_utc:selected,available_at:t("05:02")};
 const make=()=>{const queries:string[]=[];return {queries,pool:{connect:async()=>({release(){},query:async(sql:string)=>{
  queries.push(sql);
  if(sql.startsWith("SELECT session_user"))return {rows:[{login:"phase5_p5_source_login_20261108",actor:"phase5_fids_source_prod_20261107",db:"neondb",version:160010,ro:"on",primary:true}]};
  if(sql.includes("FROM clean.phase5_fids_allowed_query_v39"))return {rows:[bound]};
  if(sql.includes("SELECT r.raw_payload"))return {rows:[original]};
  if(sql.includes("FROM clean.flight_population"))return {rows:[member]};
  if(sql.startsWith("SELECT clock_timestamp()"))return {rows:[{at:t("05:04")}]};
  return {rows:[]};
 }})}}};
 const keys=generateKeyPairSync("ed25519"),fp=hash(keys.publicKey.export({format:"der",type:"spki"})),code="a".repeat(40);
 const conditional={protocolSha256:scope.protocolSha256,externalContentUseReviewSha256:proofScope.externalContentUseReviewSha256};
 const policy={schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,approvedCodeSha:code,
  manifestSha256:scope.source.manifestSha256,rightsSha256:scope.source.rightsReviewSha256,releaseSha256:scope.source.reviewedReleaseSha256,
  providerContractSha256:scope.source.providerContractSha256,frameSha256:h("4"),configSha256:h("5"),
  conditionalPreFeatureReview:{schema:"v39.phase5.conditional-pre-feature-review-policy.v1",approved:true,rightsSha256:scope.source.rightsReviewSha256,...conditional},
  conditionalT24PermitReview:{schema:"v39.phase5.conditional-t24-permit-review-delegation.v1",approved:true,...conditional,reviewerFingerprintSha256:fp,
   reportedScheduleSemanticsSha256:h("7"),validFromUtc:t("04:00"),validUntilUtc:t("23:00")},
  nativeLaterReview:{approved:true,nativeT24ReviewApproved:true,independentT24WitnessProtocolReviewed:true,reviewedWitnessOnlyRole:"phase5_fids_t24_witness_prod_20261107",
   conditionalT24Scope:conditional,frameSha256:h("4"),configSha256:h("5"),builderSha256:h("9"),builderFrozenAtUtc:t("04:00"),
   runAndRetentionEvidenceSha256:h("8"),laterReviewerFingerprintSha256:h("c"),validFromUtc:t("00:00"),validUntilUtc:t("23:00"),
   selectedTConfig:{milestone:"departure.scheduledTime.utc",version:"v1",artifactHash:h("a"),verifiedProviderNativeSchedule:true,semanticsEvidenceSha256:h("7")}}};
 const b=Buffer.from(JSON.stringify(policy)),sha=hash(b),input={policyBytes:b,expectedPolicySha256:sha,expectedReviewedCodeSha:code,
  expectedReviewerFingerprintSha256:fp,forbiddenSignerFingerprints:[h("c")],signer:keys.privateKey,env:{P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_APPROVED:"1",
   P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:fp,P6_NONPAID_DAILY_POLICY_SHA256:sha,
   V39_P5_MANIFEST_SHA256:scope.source.manifestSha256,V39_P5_RIGHTS_SHA256:scope.source.rightsReviewSha256}};
 const planningDb=make(),planning=await readT24PlanningInventory(planningDb.pool,proofScope);
 const fullDb=make(),full=await readSigned(fullDb.pool,proofScope);
 expect(planning.memberReview.privateReviewProposals.map(p=>p.flightInstanceId)).toEqual([id]);
 expect(planning.memberReview.privateReviewProposals.map(p=>p.flightInstanceId)).toEqual(full.memberReview.privateReviewProposals.map(p=>p.flightInstanceId));
 expect(planning.report.counts).toEqual(full.report.counts);
 expect(planning.privateFeatureDrafts).toHaveLength(0);expect(full.privateFeatureDrafts).toHaveLength(1);
 expect(planning.conditionalFeatureReview).toMatchObject({status:"CONDITIONAL_T24_PLANNING_IDENTITIES_NO_FEATURE_DRAFTS",predictionTimingReviewed:true,planningIdentityCount:1,featureDraftCount:0,actualPreIssued:false});
 expect(planningDb.queries.filter(q=>q.startsWith("SELECT clock_timestamp()"))).toHaveLength(3);
 expect(fullDb.queries.filter(q=>q.startsWith("SELECT clock_timestamp()"))).toHaveLength(4);
 expect(JSON.stringify(planning)).not.toContain(id);
 const deniedPlanning=make();
 await expect(readT24PlanningInventory(deniedPlanning.pool,{...proofScope,source:{...proofScope.source,horizon:"T-6h"},externalContentUseReviewSha256:"bad"})).rejects.toThrow("T24_PLANNING_INVENTORY_SCOPE");
 expect(deniedPlanning.queries).toHaveLength(0);
 const missing="leg:g5a:"+hash(Buffer.from("missing-at-fresh-clock"));
 const db=make(),wire=await issueP5ConditionalT24SignedReviewPage(db.pool,proofScope,[missing,id],input);
 if(!wire)throw Error("T119 expected still-eligible T24 signed subset");
 expect(wire.page.reviews.map(r=>r.flightInstanceId)).toEqual([id]);
 expect(await issueP5ConditionalT24SignedReviewPage(make().pool,proofScope,[missing],input)).toBeNull();
 expect(db.queries.filter(x=>x.includes("SELECT r.raw_payload"))).toHaveLength(1);
 const next=make(),prepared=await prepareP5ConditionalPrePermitPageFromSignedReviews(next.pool,proofScope,[id],wire,
  {expectedReviewerFingerprintSha256:fp,reviewerPublicKeyPem:keys.publicKey.export({format:"pem",type:"spki"}).toString(),expectedReviewedCodeSha:code,forbiddenSignerFingerprints:[h("c")]});
 expect(prepared.privatePrepared[0].privatePermit).toMatchObject({flightInstanceId:id,horizon:"T-24h",identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE"});
 expect(prepared.privatePrepared[0].privateWitnessReview).toMatchObject({reviewedConditionalProtocolSha256:scope.protocolSha256,expectedT24CutoffUtc:t("05:45")});
 const deny=make(),bad=Buffer.from(JSON.stringify({...policy,conditionalT24PermitReview:undefined}));
 await expect(issueP5ConditionalT24SignedReviewPage(deny.pool,proofScope,[id],{...input,policyBytes:bad,expectedPolicySha256:hash(bad),env:{...input.env,P6_NONPAID_DAILY_POLICY_SHA256:hash(bad)}})).rejects.toThrow("EXACT_CONDITIONAL_T24_DELEGATION_REQUIRED");
 await expect(issueP5ConditionalT24SignedReviewPage(deny.pool,proofScope,[id],{...input,forbiddenSignerFingerprints:[fp]})).rejects.toThrow("INDEPENDENT_T24_ISSUER_SCOPE");
 expect(deny.queries).toHaveLength(0);
});


it("W076/H076 F033/S024/T253: verified proof partition retains stricter lead at exact boundary without changing native default",()=>{
 const at=t("05:00");
 const rows=[["a",t("11:16")],["b",t("11:20")],["c",t("11:21")]].map(([key,selectedTNativeUtc])=>({
  key:key.repeat(64),horizon:"T-6h",selectedTNativeUtc,proof:{issuedAtUtc:t("04:59"),validUntilUtc:t("05:15")}
 }));
 expect(partitionP7VerifiedProofClock(rows,at).eligibleKeys).toEqual(rows.map(x=>x.key));
 const strict=partitionP7VerifiedProofClock(rows,at,1200);
 expect(strict.eligibleKeys).toEqual([rows[2].key]);expect(strict.insufficientLeadCount).toBe(2);
 expect(partitionP7VerifiedProofClock(rows,t("05:01"),1200).eligibleKeys).toEqual([]);
 for(const invalid of [0,-1,900.1,3601,NaN,Infinity])
  expect(()=>partitionP7VerifiedProofClock(rows,at,invalid)).toThrow(/VERIFIED_PROOF_CLOCK_SCOPE/);
 // The mathematical helper can compare 300 offline, not authorize it.
 expect(partitionP7VerifiedProofClock(rows,at,300).eligibleKeys).toHaveLength(3);
 expect(()=>partitionP7VerifiedProofClock([...rows,rows[0]],at,1200)).toThrow(/VERIFIED_PROOF_CLOCK_SCOPE/);
});


it("W076/H076 T253: compare 300/600/900 second proof boundaries for every horizon without commissioning a policy",()=>{
 const at=t("05:00"),now=Date.parse(at);
 const horizons={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000};
 for(const [horizon,offset] of Object.entries(horizons)){
  for(const lead of [300,600,900]){
   const rows=[-1,0,1].map((delta,i)=>({key:String(i+1).repeat(64),horizon,selectedTNativeUtc:new Date(now+offset+lead*1000+delta).toISOString(),proof:{issuedAtUtc:new Date(now-1000).toISOString(),validUntilUtc:new Date(now+1000).toISOString()}}));
   const result=partitionP7VerifiedProofClock(rows,at,lead);
   expect(result.eligibleKeys).toEqual([rows[2].key]);
   expect(result.insufficientLeadCount).toBe(2);
   expect(result.expiredProofCount).toBe(0);
  }
 }
});
