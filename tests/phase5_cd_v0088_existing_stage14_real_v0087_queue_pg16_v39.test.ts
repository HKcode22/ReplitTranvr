import {readP6ActualStandaloneT6PreGroup} from "../server/lib/disruption/phase6StandaloneT6PostReceiptProducer_v39";
import {auditP5ConditionalPostActualT6Batch} from "../server/lib/disruption/phase5V0083FuturePostOriginalDb_v39";
import {preflightPhase7ConditionalT6ScopedReader} from "../server/lib/disruption/phase7PostScopedGroup_v39";
import {readP6ConditionalPostT6PreservationBatch} from "../scripts/v39_phase6_conditional_post_preservation_read_v39";
import {readP6ConditionalPostT24WitnessPage} from "../server/lib/disruption/phase6LaterT24EvidenceBatchReadOnly_v39";
import {P6_T24_CUSTODY_SCHEMA,p6T24WitnessCustodyPath,p6T24WitnessCustodyPreimage,publishP6T24WitnessCustodyOnce} from "../server/lib/disruption/phase6PrivateT24WitnessReceiptTransport_v39.mjs";
import {digestP5Stage24ReviewedReceipt,type P5Stage24ReviewedT24Receipt} from "../server/lib/disruption/phase5T24WitnessedLaterHorizonGuard_v39";
import {verifyP5SignedLaterPreDayRegistry,type P5SignedLaterPreDayRegistry} from "../server/lib/disruption/phase5SignedLaterPreDayRegistry_v39";
import type {P5SignedSourceBatchRegistry} from "../server/lib/disruption/phase5SignedPerDaySourceBatchReadonly_v39";
import {verifyP5CdFrozenRoster,type P5CdFrozenRoster} from "../server/lib/disruption/phase5CdGithubBoundedPreTick_v39";
import {readP5CdProspectivePreTimingPolicyV1,p5CdProspectivePreTimingReviewPreimageV1,P5_CD_PROSPECTIVE_TIMING_REVIEW_SCHEMA,P5_CD_PROSPECTIVE_TIMING_REVIEW_AUDIENCE,claimP5CdProspectiveSignedRosterDueTasksV39,claimP5CdSignedRosterDueTasksV39,markP5CdStage14WriteStartedV39,acknowledgeP5CdStage14PostCommitV39,type P5CdProspectivePreTimingReviewV1} from "../server/lib/disruption/phase5CdDurableQueueClient_v39";
import {verifyPhase7SignedPreFieldProof,phase7SelectedFeatureDigest} from "../server/lib/disruption/phase7SignedPreFieldProof_v39";
import {preparePhase7BoundPreFragment} from "../server/lib/disruption/phase7PreFragmentTransaction_v39";
import {recomputeP7ExactSelectedFeatures,readP7ExactConditionalSelectedFeaturesPage} from "../server/lib/disruption/phase7IndependentPreSourceReader_v39";
import {addCanonicalFidsEnvelopeHashV39} from "../server/lib/disruption/fidsEnvelopeCanonical_v39";
import {p5ConditionalStage14Id} from "../server/lib/disruption/phase5ConditionalServiceIdentity_v39";
import {readP5SignedConditionalServiceReview,type P5SignedConditionalFeatureReadScope} from "../server/lib/disruption/phase5ConditionalBoundSourceReview_v39";
import {digestP5ConditionalPermitEvidence,p5ConditionalReviewPagePreimage,type P5ConditionalReviewPage,issueP5StandaloneT6IndependentReviews,issueP5StandaloneT6FinalPreReviews} from "../server/lib/disruption/phase5ConditionalPrePermitPreparation_v39";
import {verifyP6StandaloneT6PreAndIndependentReviews,type P6StandaloneT6SchedulePolicy} from "../server/lib/disruption/phase6StandaloneT6ScheduleReceipts_v39";
import {publishP7PrivateSignedReviewOnce,readP7AvailableStandaloneT6Reviews,readP7StandaloneT6CustodyTrust,standaloneT6PreReviewSelector} from "../server/lib/disruption/phase7PrivateSignedReviewTransport_v39";
import {resolveP7ConditionalPublicationPage,refreshP7ResolvedConditionalPageClock,publishP7StandaloneReceiptsAfterRegistry} from "../server/lib/disruption/phase7IndependentPreProofPublication_v39.mjs";
import {parseP7ReferenceLinkPolicy,signP7ActualPreLaneReceipt} from "../server/lib/disruption/phase7ExactPreLaneEvidenceAuthority_v39";
import {createPhase7IndependentPreProofPort} from "../server/lib/disruption/phase7IndependentPreProofIssuer_v39";
import {readP7RestrictedSourceClock,reconcileP7ActualSourceLaneReceipt} from "../server/lib/disruption/phase7ExactSourcePreProofProducer_v39";
import {executeP6PrivateEnrollmentBatch} from "../scripts/v39_phase6_private_later_restartable_enrollment_v39";
import {makeP5CdV0091RegisterArgs,makeP5CdReviewedSourceRegistrationCall} from "../scripts/v39_phase5_cd_github_one_source_bound_enqueue_v39";
/**
 * The source fixture below is the same verified synthetic FIDS-original,
 * normalized flight-population and V0079 binding fixture reused from the
 * 32-flight Stage14 C+D SQL tests. NO provider HTTP or live Neon.
 *
 * This test differs by applying REAL staged V0087 + V0088, not p5_cd_stage14_ci.
 */
import {beforeAll,afterAll,describe,it,expect} from "vitest";
import {Pool,Client} from "pg";
import {inspectV0115,installV0115Once,inspectV0122,installV0122Once,V0115_PATH,V0122_PATH,NATIVE_PATH} from "../scripts/v39_phase5b_v0115_owner_once_v39.mjs";
import {readStudyPreservationMetadata} from "../scripts/v39_phase5b_retention_p7_inventory_owner.mjs";
import {PILOT_PRESERVATION_SQL,readProspectivePilotScope} from "../scripts/v39_phase5b_prospective_source_pilot_owner.mjs";
import {CONDITIONAL_PILOT_SETTLEMENT_ANCHOR_SQL,CONDITIONAL_PILOT_DERIVED_GROUP_SQL,CONDITIONAL_PILOT_CALENDAR_DAY_SQL,CONDITIONAL_PILOT_RETAINED_COHORT_SQL,projectConditionalPilotDerivedGroup} from "../scripts/v39_phase5b_conditional_post_pilot_owner.mjs";
import {createHash,generateKeyPairSync,randomUUID,sign} from "node:crypto";
import {createPhase7DerivedReleasePacket,serializePhase7DerivedReleasePacket} from "../server/lib/disruption/phase6DerivedTrainingReleasePacket_v39";
import {validateP7ConditionalScheduleBundle,type P7ConditionalScheduleBundle} from "../server/lib/disruption/phase7ConditionalScheduleSettlement_v39";
import {P7_NO_VERIFIED_LABEL} from "../server/lib/disruption/phase7FinalGroupAssembly_v39";
import {URL as NodeURL} from "node:url";
import {readFileSync} from "node:fs";
import {P5_E_ALLOWED_PRE_FEATURES} from "../server/lib/disruption/phase5AmendmentEAsOfFeatureSelectionOffline_v39";
import type {Phase7CanonicalFieldDisposition} from "../server/lib/disruption/phase7CanonicalFieldParity_v39";
import type {Phase7DerivedReleaseContract} from "../server/lib/disruption/phase6DerivedTrainingReleaseContract_v39";
import {P7_NATIVE_STATUS_DOMAIN,type Phase7ReviewedTransformationProfile} from "../server/lib/disruption/phase7ReviewedSourceTransformation_v39";
import type {Phase7ProspectivePrePreservationPolicy} from "../server/lib/disruption/phase7PreFragmentTransaction_v39";
import {hashPhase7DurableCandidate} from "../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39";
const sha=(s:string)=>createHash("sha256").update(s).digest("hex");
const P7=process.env.V39_P7_STAGE14_PRESERVATION_DISPOSABLE==="1";
const P7READER="phase7_pre_fragment_ci_reader";
const P7SCOPED=process.env.V39_P5B_CONDITIONAL_POST_WITNESS_CI==="1"?"phase7_post_scoped_prod20261120":"phase7_post_group_ci_reader";
import {readPhase7PostScopedGroup,readPhase7ConditionalT6ScopedGroup} from "../server/lib/disruption/phase7PostScopedGroup_v39";
import {
 persistP5V0079SingleBoundFlightPre,
 P5Stage14ConfirmedPrecommitSerializationAbort,P5Stage14ConfirmedCommitSerializationAbort,P5Stage14ConfirmedIdentityLockAbort,
 type P5Stage14SingleFlightPrePermit
} from "../server/lib/disruption/phase5V0079SingleBoundFlightPreWriter_v39";
import {persistPreSnapshot,type PreSnapshot}
 from "../server/lib/disruption/preSnapshotBuilder_v3";

const URL=process.env.DATABASE_URL??"";
const active=process.env.V39_P5_CD_V0088_STAGE14_CI==="1"?describe:describe.skip;
const ROLE="phase5_fids_pre_writer_cd_ciuser01";
const LOGIN_URL=process.env.P5_CD_CI_WRITER_URL??"";
const h=(c:string)=>c.repeat(64),iso=(n:number)=>new Date(n).toISOString();
const CONDITIONAL_QUEUE=process.env.V39_P5B_CONDITIONAL_QUEUE_CI==="1";
const manifest=P7||CONDITIONAL_QUEUE?sha("synthetic stage14 manifest"):h("a"),query=P7?sha("synthetic stage14 query"):h("b"),reservation=h("c"),
 rights=P7||CONDITIONAL_QUEUE?sha("synthetic stage14 rights"):h("d"),response=h("e"),contract=h("f");
const qid="c23e4567-e89b-42d3-a456-426614174013";
const FLIGHTS=63;
const RECEIPT=process.env.V39_P5_CD_STAGE14_RECEIPT_DISPOSABLE==="1";
const SCOPED=process.env.V39_P5_CD_STAGE14_SCOPED_DISPOSABLE==="1";
const LEGACY_ROLE="phase5_cd_legacy_ciuser01";
type Claim={id:string;flight_instance_id:string;horizon:"T-24h";
 selected_native_t:string;own_cutoff:string;packet_sha:string;
 generation:number;owner:string;lease_until:string};
active("Phase5 C+D actual Stage14 source-bound parallel PRE on disposable PG16",()=>{
 let admin:Pool,writer:Pool,legacy:Pool|undefined,permit:P5Stage14SingleFlightPrePermit;
 let cutoffMs=0,p7Reader:Pool|undefined,p7Scoped:Pool|undefined;
 let p7:NonNullable<NonNullable<Parameters<typeof persistP5V0079SingleBoundFlightPre>[2]>["phase7PrePreservation"]>|undefined;
 beforeAll(async()=>{
  if(process.env.GITHUB_ACTIONS!=="true"||
    process.env.V39_P5_CD_V0088_STAGE14_CI!=="1"||
    process.env.DATABASE_URL!==URL||
    process.env.V39_PHASE6_PROCESS_ARMED!=="0"||
    process.env.ADB_AUTO_COLLECT!=="0"||
    process.env.AERODATABOX_API_KEY||
    process.env.AERODATABOX_WEBHOOK_SECRET||
    process.env.P5_V39_PRE_DATABASE_URL||
    process.env.P5_V39_OTHER_REST_RESERVE_DATABASE_URL)
   throw Error("REFUSED_CD_STAGE14_NOT_DISPOSABLE_NO_PROVIDER");
  if(!/^[A-Za-z0-9-]{6,40}$/.test(process.env.P5_CD_CI_PASSWORD??"")||
    !LOGIN_URL.includes("localhost:5432/neondb"))
   throw Error("REFUSED_CD_TEST_LOCAL_DUMMY_CREDENTIALS_MISSING");
  let localOnly=false;
  try{
   const u=new NodeURL(URL);
   localOnly=u.protocol==="postgresql:"&&u.hostname==="localhost"&&
    u.port==="5432"&&u.pathname==="/neondb"&&
    u.username==="postgres"&&u.searchParams.get("sslmode")==="disable";
  }catch{}
  if(!localOnly)throw Error("REFUSED_CD_TEST_NONLOCAL_DATABASE");
  admin=new Pool({connectionString:URL,max:3});
  const who=(await admin.query(
   "SELECT current_database() AS db,current_user AS role,"+
   "current_setting('server_version_num')::integer AS ver"
  )).rows[0];
  if(who.db!=="neondb"||who.role!=="postgres"||who.ver<160000)
   throw Error("REFUSED_CD_STAGE14_WRONG_PG_TARGET");
  const now=new Date((await admin.query(
   "SELECT clock_timestamp() AS at")).rows[0].at).getTime();
  // Real Stage14 accepts only last three minutes and requires COMMIT
  // plus readback before cutoff. Allow 165 seconds for this small test.
  cutoffMs=now+165_000;
  const cutoff=new Date(cutoffMs),native=new Date(cutoffMs+86_400_000);
  const end=new Date(native.getTime()+4*3600_000);
  const dispatch=new Date(now-15*60_000);
  const arr=Array.from({length:FLIGHTS},(_,i)=>({
   flight:"CD"+String(i+1).padStart(3,"0"),
   status:"Boarding"
  }));
  const conditional=process.env.V39_P5B_CONDITIONAL_QUEUE_CI==="1";
  const conditionalId="leg:g5a:"+h("7");
  const cohort=new Date(Math.floor(native.getTime()/60000)*60000).toISOString();
  if(conditional)arr.push({flight:"CD900",status:"Boarding"});
  const payload=Buffer.from(JSON.stringify({departures:arr}));
  const bodyHash=createHash("sha256").update(payload).digest("hex");
  const original={
   ...(conditional?{phase5PopulationIdentityVersion:"P5_CANONICAL_SHA256_V1",fidsRequestContract:{
    schema:"v39.fids-request-frame.application-intent.v1",endpointKind:"airport_local_fids",direction:"Departure",withLeg:true,withCargo:false,withPrivate:false,withCancelled:true,withCodeshared:true,withLocation:false,airportIcao:"WSSS",openapiSha256:contract,
    phase5ConditionalService:{protocolSha256:h("8"),cohortStartUtc:cohort}}}:{}),
   originalDecodedEntityBodyPreserved:true,
   originalHttpWireBytesPreserved:false,
   originalDecodedEntityBodyEvidence:{
    representation:"FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE",
    bodySha256:bodyHash,bodyBase64:payload.toString("base64"),
    bodyLengthBytes:payload.length
   }
  };
  await admin.query(
   "INSERT INTO clean.phase5_fids_cycle_budget_v39"+
   "(manifest_sha256,cycle_api_ceiling,other_category_reserved_units,"+
   "protected_api_floor_units) VALUES($1,50000,100,100)",[manifest]);
  await admin.query(
   "INSERT INTO clean.phase5_fids_day_budget_v39"+
   "(manifest_sha256,run_day_index,budget_day_utc,calendar_hash,config_hash,"+
   "frame_hash,early_draw_sha256,daily_api_ceiling,"+
   "daily_other_reserved_units,daily_source_reserved_units)"+
   "VALUES($1,1,$2::date,$3,$4,$5,$6,1900,100,0)",
   [manifest,native.toISOString().slice(0,10),h("1"),h("2"),h("3"),h("4")]);
  await admin.query(
   "INSERT INTO clean.phase5_fids_utc_charge_budget_v39"+
   "(manifest_sha256,charge_day_utc,daily_api_ceiling,"+
   "daily_other_reserved_units) VALUES($1,$2::date,1900,100)",
   [manifest,dispatch.toISOString().slice(0,10)]);
  await admin.query(
   "INSERT INTO clean.phase5_fids_allowed_query_v39"+
   "(query_digest,manifest_sha256,run_day_index,query_key,slot_id,horizon,"+
   "airport_icao,early_draw_sha256,reviewed_release_sha256,"+
   "rights_review_sha256,provider_contract_sha256,github_run_id,"+
   "service_window_start_utc,service_window_end_utc,from_local,to_local,"+
   "airport_iana_timezone,provider_api_version,fids_protocol_version,"+
   "planned_dispatch_utc,planned_charge_utc_date,hard_latest_dispatch_utc,"+
   "prediction_cutoff_utc,api_units_per_attempt,max_physical_attempts,state)"+
   "VALUES($1,$2,1,'cd_parallel_stage14_ci','HUB','T-24h','WSSS',"+
   "$3,$4,$5,$6,'42363348888',$7,$8,'2027-01-01T00:00',"+
   "'2027-01-01T04:00','Asia/Singapore','1.15.4','v39',"+
   "$9,$10::date,$11,$12,2,1,'ACTIVE')",
   [query,manifest,h("4"),h("5"),rights,contract,native,end,
    dispatch,dispatch.toISOString().slice(0,10),
    new Date(now-10*60_000),cutoff]);
  await admin.query(
   "INSERT INTO clean.phase5_fids_physical_attempt_v39"+
   "(reservation_sha256,query_digest,manifest_sha256,github_run_id,"+
   "observed_selected_at_utc,charged_utc_date)"+
   "VALUES($1,$2,$3,'42363348888',$4,$5::date)",
   [reservation,query,manifest,new Date(now-48*3600_000),
    dispatch.toISOString().slice(0,10)]);
  await admin.query(
   "WITH t AS (SELECT clock_timestamp() AS at)"+
   " INSERT INTO clean.fids_query_response"+
   "(population_query_id,source_airport_icao,query_direction,"+
   "service_window_start_utc,service_window_end_utc,from_local,to_local,"+
   "airport_iana_timezone,fids_retrieval_utc,raw_persisted_at_utc,"+
   "available_at,response_hash,raw_payload,provider_api_version,"+
   "fids_protocol_version,openapi_sha256)"+
   "SELECT $1,'WSSS','Departure',$2,$3,"+
   "'2027-01-01T00:00','2027-01-01T04:00','Asia/Singapore',"+
   "t.at,t.at,t.at,$4,$5::jsonb,'1.15.4','v39',$6 FROM t",
   [qid,native,end,response,JSON.stringify(original),contract]);
  for(let i=1;i<=FLIGHTS;i++){
   const flight="leg:ci:cd:"+String(i).padStart(3,"0");
   const fn="CD"+String(i).padStart(3,"0");
   await admin.query(
    "INSERT INTO clean.flight_population"+
    "(source_airport_icao,dep_airport_icao,arr_airport_icao,dep_scheduled_utc,"+
    "window_start_utc,window_end_utc,cutoff_utc,"+
    "source_type,population_query_id,analytic_identity_id,"+
    "canonical_flight_instance_id,population_role,scope_classification,"+
    "available_at,response_hash,flight_number,"+
    "query_direction,from_local,to_local,airport_iana_timezone,"+
    "codeshare_resolution_status,fids_retrieval_utc,"+
    "provider_api_version,fids_protocol_version,openapi_sha256)"+
    "VALUES('WSSS','WSSS','YSSY',$1,$2,$3,$4,'fids',$5,$6,"+
    "$6,'requested_airport_primary','confirmed_core',"+
    "statement_timestamp(),$7,$8,'Departure',"+
    "'2027-01-01T00:00','2027-01-01T04:00','Asia/Singapore',"+
    "'confirmed_operating_leg',statement_timestamp(),'1.15.4','v39',$9)",
    [native,native,end,cutoff,qid,flight,response,fn,contract]);
  }
  if(conditional){
   await admin.query(
    "INSERT INTO clean.flight_population"+
    "(source_airport_icao,dep_airport_icao,arr_airport_icao,dep_scheduled_utc,window_start_utc,window_end_utc,cutoff_utc,source_type,population_query_id,analytic_identity_id,canonical_flight_instance_id,population_role,scope_classification,available_at,response_hash,flight_number,query_direction,from_local,to_local,airport_iana_timezone,codeshare_resolution_status,fids_retrieval_utc,provider_api_version,fids_protocol_version,openapi_sha256)"+
    " VALUES('WSSS','WSSS','YSSY',$1,$1,$2,$3,'fids',$4,$5,$5,'requested_airport_primary','unknown',statement_timestamp(),$6,'CD900','Departure','2027-01-01T00:00','2027-01-01T04:00','Asia/Singapore','g5a_conditional_operator_composite_no_native_id',statement_timestamp(),'1.15.4','v39',$7)",
    [native,end,cutoff,qid,conditionalId,response,contract]);
  }
  await admin.query(
   "INSERT INTO clean.phase5_fids_original_binding_v39"+
   "(population_query_id,reservation_sha256,query_digest,manifest_sha256,"+
   "response_hash,decoded_original_body_sha256,rights_review_sha256,"+
   "normalized_members_count,source_expires_at_utc)"+
   "VALUES($1,$2,$3,$4,$5,$6,$7,$8,clock_timestamp()+interval '1 hour')",
   [qid,reservation,query,manifest,response,bodyHash,rights,FLIGHTS+Number(conditional)]);
  await admin.query("CREATE ROLE "+ROLE+
   " LOGIN PASSWORD '"+process.env.P5_CD_CI_PASSWORD+"' NOSUPERUSER NOCREATEDB NOCREATEROLE");
  await admin.query("GRANT USAGE ON SCHEMA clean TO "+ROLE);
  await admin.query(
   "GRANT SELECT ON clean.phase5_fids_allowed_query_v39,"+
   "clean.phase5_fids_physical_attempt_v39,"+
   "clean.phase5_fids_original_binding_v39,"+
   "clean.fids_query_response,clean.flight_population,"+
   "clean.flight_snapshots TO "+ROLE);
  await admin.query("GRANT INSERT ON clean.flight_snapshots TO "+ROLE);
  if(CONDITIONAL_QUEUE)await admin.query("GRANT SELECT ON clean.phase5_t24_postcommit_witness_v39 TO "+ROLE);
  await admin.query("GRANT USAGE ON SEQUENCE clean.flight_snapshots_id_seq TO "+ROLE);
  writer=new Pool({connectionString:LOGIN_URL,max:16});
  if(P7){
   // Synthetic prospective profile only, NOT an actual field rights approval.
   // The existing source, native route selector and actual Stage14 transaction
   // are exercised, including rollback of both rows when preservation fails.
   await admin.query(readFileSync("data-collection/phase5/review-tools/p7_derived_release_storage_candidate_NOT_FOR_INSTALL.sql","utf8"));
   await admin.query(readFileSync("data-collection/phase5/review-tools/p7_pre_fragment_storage_candidate_NOT_FOR_INSTALL.sql","utf8"));
   await admin.query("CREATE ROLE "+P7READER+" LOGIN PASSWORD 'ci-only' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT");
   await admin.query("GRANT USAGE ON SCHEMA phase7_private TO "+ROLE+","+P7READER);
   await admin.query("GRANT SELECT ON phase7_private.pre_fragment_v39 TO "+P7READER);
   await admin.query("GRANT EXECUTE ON FUNCTION phase7_private.persist_bound_pre_fragment_v39(text,text,bigint,uuid,uuid,text,text,text,text,bytea,text,timestamptz,timestamptz,integer,timestamptz) TO "+ROLE);
   p7Reader=new Pool({connectionString:LOGIN_URL.replace(ROLE,P7READER),max:2});
   await admin.query("CREATE ROLE "+P7SCOPED+" LOGIN PASSWORD 'ci-only' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT; GRANT USAGE ON SCHEMA phase7_private TO "+P7SCOPED+"; GRANT EXECUTE ON FUNCTION phase7_private.read_bound_pre_group_v39(text,bigint,text,text,integer,text,text) TO "+P7SCOPED);
   if(process.env.V39_P5B_CONDITIONAL_POST_T6_CI==="1"){
    // Existing reviewed conditional storage shape, disposable database only.
    await admin.query(readFileSync("migrations/staged/V0116__phase7_conditional_schedule_settlement_v39.sql","utf8"));
    if(process.env.V39_P5B_CONDITIONAL_POST_WITNESS_CI==="1"){
     // Authentic NONSUPERUSER owner and the existing exact production role
     // name, with disposable credentials and original native body.
     await admin.query("ALTER SCHEMA phase7_private OWNER TO neondb_owner");
     await admin.query("ALTER FUNCTION phase7_private.read_bound_pre_group_v39(text,bigint,text,text,integer,text,text) OWNER TO neondb_owner");
     await admin.query("GRANT SELECT ON ALL TABLES IN SCHEMA phase7_private TO neondb_owner");
     await admin.query("GRANT SELECT ON clean.flight_snapshots,clean.flight_population,clean.fids_query_response,clean.phase5_fids_original_binding_v39,clean.phase5_fids_allowed_query_v39,clean.phase5_cd_pre_task_v39,clean.adb_phase6_calendar_day TO neondb_owner");
     const open=async()=>{const c=new Client({connectionString:"postgresql://neondb_owner:ci-only-day-real@localhost:5432/neondb?sslmode=disable"});await c.connect();return c;};
     const bytes=readFileSync(V0115_PATH),nativeBytes=readFileSync(NATIVE_PATH),args={open,bytes,nativeBytes};
     expect((await inspectV0115(args)).status).toBe("V0115_ABSENT_EXACT_NATIVE_AND_READER_NO_GO");
     await expect(installV0115Once({...args,bytes:Buffer.from("not reviewed SQL")})).rejects.toThrow("EXACT_SQL_BLOBS");
     const installed=await installV0115Once(args);
     expect(installed).toMatchObject({status:"V0115_INSTALLED_EXACT_NO_GO",schemaInstalled:true,studyDataWrites:0,phase6PaidGo:false});
     expect(await installV0115Once(args)).toMatchObject({schemaInstalled:false,alreadyInstalledNoReplay:true});
     await admin.query("GRANT EXECUTE ON FUNCTION phase7_private.read_bound_conditional_t6_group_v39(text,bigint,text,text,integer,text,text,text) TO PUBLIC");
     await expect(inspectV0115(args)).rejects.toThrow("EXACT_FUNCTION_ACL");
     await admin.query("REVOKE EXECUTE ON FUNCTION phase7_private.read_bound_conditional_t6_group_v39(text,bigint,text,text,integer,text,text,text) FROM PUBLIC");
     expect((await inspectV0115(args)).status).toBe("V0115_INSTALLED_EXACT_NO_GO");
     console.log("S010_V0115_ACTUAL_NONSUPERUSER_OWNER_INSTALL_EXACT_ACL_NO_REPLAY_PASS");
     // F042/T208: exercise the real reusable installer, rather than manual fixture grants.
     const scopedFn="phase7_private.read_bound_conditional_t6_group_v39(text,bigint,text,text,integer,text,text,text,text)";
     const nextArgs={...args,successorBytes:readFileSync(V0122_PATH),assertPinned:async()=>{}};
     expect((await inspectV0122(nextArgs)).status).toBe("V0122_ABSENT_EXACT_V0115_NO_GO");
     await expect(installV0122Once({...nextArgs,successorBytes:Buffer.from("not reviewed SQL")})).rejects.toThrow("EXACT_V0122_SQL_BLOB");
     let guards=0;
     await expect(installV0122Once({...nextArgs,assertPinned:async()=>{if(++guards===2)throw Error("fixture-final-pin-drift")}})).rejects.toThrow("fixture-final-pin-drift");
     expect((await inspectV0122(nextArgs)).status).toBe("V0122_ABSENT_EXACT_V0115_NO_GO");
     expect(await installV0122Once(nextArgs)).toMatchObject({status:"V0122_INSTALLED_EXACT_NO_GO",schemaInstalled:true,scopeGrantApplied:true,studyDataWrites:0,phase6PaidGo:false});
     expect(await installV0122Once(nextArgs)).toMatchObject({schemaInstalled:false,scopeGrantApplied:false,alreadyInstalledNoReplay:true});
     await admin.query("REVOKE EXECUTE ON FUNCTION "+scopedFn+" FROM "+P7SCOPED);
     expect((await inspectV0122(nextArgs)).status).toBe("V0122_EXACT_OWNER_ONLY_GRANT_MISSING_NO_GO");
     expect(await installV0122Once(nextArgs)).toMatchObject({schemaInstalled:false,scopeGrantApplied:true});
     await admin.query("GRANT EXECUTE ON FUNCTION "+scopedFn+" TO PUBLIC");
     await expect(installV0122Once(nextArgs)).rejects.toThrow("EXACT_FUNCTION_ACL");
     await admin.query("REVOKE EXECUTE ON FUNCTION "+scopedFn+" FROM PUBLIC");
     expect((await inspectV0122(nextArgs)).status).toBe("V0122_INSTALLED_EXACT_NO_GO");
     expect((await inspectV0115(args)).status).toBe("V0115_INSTALLED_EXACT_NO_GO");
     console.log("F042_T208_REAL_PG16_V0122_ATOMIC_INSTALL_GRANT_RECOVERY_NO_REPLAY_PASS");
    }else{
     await admin.query(readFileSync(V0115_PATH,"utf8"));
     await admin.query("GRANT EXECUTE ON FUNCTION phase7_private.read_bound_conditional_t6_group_v39(text,bigint,text,text,integer,text,text,text) TO "+P7SCOPED);
     // Alternate disposable T6-only fixture, not a production role creation.
     // V0122 refuses superuser installation even for this older test shape.
     const fixtureOwner="p7_v0122_ci_owner";
     await admin.query("CREATE ROLE "+fixtureOwner+" LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD 'ci-only-v0122'");
     await admin.query("GRANT USAGE,CREATE ON SCHEMA phase7_private TO "+fixtureOwner+"; GRANT USAGE ON SCHEMA clean TO "+fixtureOwner);
     await admin.query("GRANT SELECT ON ALL TABLES IN SCHEMA phase7_private TO "+fixtureOwner);
     await admin.query("GRANT SELECT ON clean.flight_snapshots,clean.flight_population,clean.fids_query_response,clean.phase5_fids_original_binding_v39,clean.phase5_fids_allowed_query_v39,clean.phase5_cd_pre_task_v39 TO "+fixtureOwner);
     await admin.query("ALTER FUNCTION phase7_private.read_bound_conditional_t6_group_v39(text,bigint,text,text,integer,text,text,text) OWNER TO "+fixtureOwner);
     const successor=new Client({connectionString:"postgresql://"+fixtureOwner+":ci-only-v0122@localhost:5432/neondb?sslmode=disable"});
     try{
      await successor.connect();
      await successor.query(readFileSync("migrations/staged/V0122__phase5b_conditional_t6_watermark_scoped_group_v39.sql","utf8"));
      await successor.query("GRANT EXECUTE ON FUNCTION phase7_private.read_bound_conditional_t6_group_v39(text,bigint,text,text,integer,text,text,text,text) TO "+P7SCOPED);
     }finally{await successor.end();}
    }
   }
   p7Scoped=new Pool({connectionString:LOGIN_URL.replace(ROLE,P7SCOPED),max:1});
   const shared={version:"v01",featureDictionarySha256:sha("synthetic dictionary"),termsReviewSha256:sha("synthetic terms"),derivedWorkReviewSha256:sha("synthetic derived review")};
   const expires=iso(now+7*86400000);
   const statusGroups=[["Unknown","Expected"],["CheckIn","Boarding","GateClosed"],["Departed","EnRoute","Approaching","Arrived"],["Delayed","Diverted"],["Canceled"],["CanceledUncertain"]];
   const p7Contract:Phase7DerivedReleaseContract={schema:"v39.phase6.phase7-derived-release-contract.v2",...shared,sourceToReleaseMappingExpiryHours:24,researchExpiryUtc:expires,cohortBucketCount:31,features:[{name:"status_bin",bucketCount:6,fieldClass:"approved_derived",transformEvidenceSha256:sha("status"),nonReconstructable:true},{name:"context_bin",bucketCount:3,fieldClass:"approved_derived",transformEvidenceSha256:sha("context"),nonReconstructable:true}],labels:[{name:"delay_bin",bucketCount:3,fieldClass:"approved_derived",transformEvidenceSha256:sha("target"),nonReconstructable:true}],allowedHorizons:["T-24h","T-6h","T-90m"]};
   const profile:Phase7ReviewedTransformationProfile={schema:"v39.phase7.reviewed-source-transformation.v1",...shared,mappingExpiryHours:24,approvedForUse:true,fields:[
    {sourceField:"reported_pre_departure_status",outputField:"status_bin",role:"feature",kind:"categorical_group_dictionary",bucketCount:6,boundaries:null,categories:statusGroups,transformEvidenceSha256:sha("status"),nonReconstructable:true},
    {sourceField:"prior_route_departure_delay_median_minutes",outputField:"context_bin",role:"feature",kind:"numeric_threshold_bucket",bucketCount:3,boundaries:[10,20],categories:null,transformEvidenceSha256:sha("context"),nonReconstructable:true},
    {sourceField:"gate_out_delay_minutes",outputField:"delay_bin",role:"label",kind:"numeric_threshold_bucket",bucketCount:3,boundaries:[0,15],categories:null,transformEvidenceSha256:sha("target"),nonReconstructable:true}
   ]};
   const dispositions:Phase7CanonicalFieldDisposition[]=P5_E_ALLOWED_PRE_FEATURES.map(field=>{
    const mapped=profile.fields.find(x=>x.role==="feature"&&x.sourceField===field);
    return {field,disposition:mapped?"REVIEWED_DERIVED_BUCKET":["origin_icao","destination_icao"].includes(field)?"PURPOSE_BOUND_REFERENCE_LANE":"INDEPENDENT_SOURCE_EXACT_LANE",outputField:mapped?.outputField??null,reviewSha256:mapped?.transformEvidenceSha256??sha("synthetic disposition "+field)};
   });
   const review:Phase7ProspectivePrePreservationPolicy={schema:"v39.phase7.prospective-pre-preservation-review.v1",manifestSha256:manifest,rightsSha256:rights,contractSha256:hashPhase7DurableCandidate(p7Contract),profileSha256:hashPhase7DurableCandidate(profile),dispositionsSha256:hashPhase7DurableCandidate(dispositions),mappingHours:24,researchExpiryUtc:expires,approvedForPreDurableStorage:true,boundedSameLegLinkApproved:true};
   const reviewSha256=hashPhase7DurableCandidate(review);
   await admin.query("INSERT INTO phase7_private.pre_preservation_policy_v39(manifest_sha256,contract_sha256,profile_sha256,rights_sha256,policy_review_sha256,valid_from_utc,valid_until_utc,feature_dictionary_sha256,contract_version,feature_bucket_limits,label_bucket_limits,mapping_hours,research_expiry_utc) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12,$13)",[manifest,review.contractSha256,review.profileSha256,rights,reviewSha256,iso(now-60000),iso(now+86400000),shared.featureDictionarySha256,shared.version,JSON.stringify({status_bin:6,context_bin:3}),JSON.stringify({delay_bin:3}),24,expires]);
   p7={contract:p7Contract,profile,review,reviewSha256,dispositions,separatelyVerifiedFields:["origin_icao","destination_icao"],reader:p7Reader,expectedReaderRole:P7READER};
  }
  if(SCOPED){
   if(!RECEIPT)throw Error("REFUSED_SCOPED_CI_WITHOUT_RECEIPT");
   await admin.query("CREATE ROLE "+LEGACY_ROLE+
    " LOGIN PASSWORD '"+process.env.P5_CD_CI_PASSWORD+"'"+
    " NOSUPERUSER NOCREATEDB NOCREATEROLE");
   await admin.query("GRANT USAGE ON SCHEMA clean TO "+LEGACY_ROLE);
   await admin.query("GRANT SELECT,INSERT ON clean.flight_snapshots TO "+LEGACY_ROLE);
   // The pre-existing population-member attachment trigger is INVOKER
   // security: even the old writer needs SELECT on flight_population.
   await admin.query("GRANT SELECT ON clean.flight_population TO "+LEGACY_ROLE);
   await admin.query("GRANT USAGE ON SEQUENCE clean.flight_snapshots_id_seq TO "+LEGACY_ROLE);
   legacy=new Pool({
    connectionString:LOGIN_URL.replace(ROLE,LEGACY_ROLE),max:2
   });
  }

  permit={
   manifestSha256:manifest,queryDigestSha256:query,
   expectedSourcePopulationQueryId:qid,expectedSourceResponseSha256:response,
   runDayIndex:1,slot:"HUB",horizon:"T-24h",airportIcao:"WSSS",
   flightInstanceId:"leg:ci:cd:001",expectedGithubSourceRunId:"42363348888",
   expectedReviewedReleaseSha256:h("5"),
   expectedReviewedSourceRightsSha256:rights,
   expectedProviderContractSha256:contract,
   expectedEarlyDrawSha256:h("4"),
   reviewedFrameSha256:h("3"),reviewedConfigSha256:h("2"),
   independentlyReviewedOperatingLegEvidenceSha256:h("8"),
   independentlyReviewedNativeTEvidenceSha256:h("7"),
   independentlyReviewedRunAndRetentionEvidenceSha256:h("9"),
   frozenBuilderSha256:h("c"),builderFrozenAtUtc:iso(now-2*86_400_000),
   selectedTConfig:{
    milestone:"departure.scheduledTime.utc",version:"cd-ci-native-T",
    artifactHash:h("6"),verifiedProviderNativeSchedule:true,
    semanticsEvidenceSha256:h("7")
   },selectedTNativeUtc:native.toISOString(),
   maxPopulationStalenessSeconds:3600,
   expectedRestrictedPreWriterRole:ROLE,
   externalNativeTPhysicalLegAndSourceUseReviewed:true
  };
  const registry=(await admin.query(
   "SELECT to_regclass('clean.phase5_cd_pre_task_v39') AS task,"+
   "to_regprocedure('clean.phase5_cd_admit_stage14_pre_v39("+
   "bigint,text,bigint,text,text,text,text,timestamptz,timestamptz,"+
   "text,text,text)') AS admission")).rows[0];
  if(!registry?.task||!registry.admission)
   throw Error("V0087_OR_V0088_REAL_DISPOSABLE_SCHEMA_NOT_INSTALLED");
  if(process.env.V39_P5_CD_V0089_GUARD_CI==="1"){
   // The real Phase5 PRE NOLOGIN group, NOT this synthetic login, is the
   // principal allowed to execute the V0088 security-definer guard.
   await admin.query("GRANT phase5_fids_pre_writer_prod_20261107 TO "+ROLE);
   const attrs=(await admin.query(
    "SELECT r.rolcanlogin,r.rolsuper,"+
    "has_function_privilege($1,'clean.phase5_cd_admit_stage14_pre_v39("+
    "bigint,text,bigint,text,text,text,text,timestamptz,timestamptz,"+
    "text,text,text)','EXECUTE') AS can_guard,"+
    "has_table_privilege($1,'clean.phase5_cd_pre_task_v39','UPDATE') AS can_update,"+
    "has_table_privilege($1,'clean.phase5_cd_pre_admission_receipt_v39','SELECT') AS can_read_receipt"+
    " FROM pg_catalog.pg_roles r WHERE r.rolname='phase5_cd_admission_guard_owner_v39'",
    [ROLE])).rows[0];
   if(!attrs||attrs.rolcanlogin||attrs.rolsuper||
      !attrs.can_guard||attrs.can_update||attrs.can_read_receipt)
    throw Error("V0089_REAL_LEAST_PRIVILEGE_OR_PRE_GROUP_NOT_VERIFIED");
  }else{
  await admin.query(
   "GRANT EXECUTE ON FUNCTION clean.phase5_cd_admit_stage14_pre_v39("+
   "bigint,text,bigint,text,text,text,text,timestamptz,timestamptz,"+
   "text,text,text) TO "+ROLE);
  }
  // Actual queue migration is already installed by the disposable CI job.
  // Source packet/rights hashes are SYNTHETIC and do not certify a license.
  if(process.env.V39_P5_CD_V0091_REGISTRATION_CI==="1"){
   const PREP="phase5_fids_prepare_prod_20261107";
   const sig="clean.phase5_cd_register_source_flight_v39("+
    "text,text,text,text,timestamptz,text,text,text,text,integer)";
   const prep=new Pool({connectionString:
    "postgresql://phase5_p30_prepare_login_20261107:ci-only"+
    "@localhost:5432/neondb?sslmode=disable",max:1});
   try{
    const before=(await admin.query(
     "SELECT count(*)::integer n FROM clean.phase5_cd_pre_task_v39")).rows[0];
    expect(before.n).toBe(0);
    expect((await admin.query(
     "SELECT has_function_privilege($1,$2,'EXECUTE') AS permitted,"+
     "has_table_privilege($1,'clean.phase5_cd_pre_task_v39','INSERT') AS direct",
     [PREP,sig])).rows[0]).toEqual({permitted:true,direct:false});
    const client=await prep.connect();
    try{
     await client.query("BEGIN");
     await client.query("SET LOCAL ROLE "+PREP);
     const actor=(await client.query("SELECT current_user AS role")).rows[0];
     expect(actor.role).toBe(PREP);
     // Original source expiry is read exclusively from V0079 inside
     // registration SQL; the untrusted packet may NOT supply an expiry.
     const args=[manifest,query,permit.flightInstanceId,permit.horizon,
      permit.selectedTNativeUtc,
      createHash("sha256").update("v0088-ci-packet-001").digest("hex"),
      qid,response,rights,3600];
     // PREPARE has only EXECUTE on scoped registration; direct queue
     // INSERT is forbidden before any signed packet is considered.
     await expect(client.query(
      "INSERT INTO clean.phase5_cd_pre_task_v39 DEFAULT VALUES"))
      .rejects.toMatchObject({code:"42501"});
     // Use parameterized arguments to the fixed reviewed function.
     const call="SELECT clean.phase5_cd_register_source_flight_v39("+
       "$1,$2,$3,$4,$5::timestamptz,$6,$7,$8,$9,$10) "+
       "AS task";
     await client.query("ROLLBACK");
     await client.query("BEGIN");
     await client.query("SET LOCAL ROLE "+PREP);
     await expect(client.query(call,[
      ...args.slice(0,4),
      new Date(Date.parse(permit.selectedTNativeUtc)+900_000).toISOString(),
      ...args.slice(5)])).rejects.toThrow("P5_CD_V0091_SOURCE_MEMBER_NOT_NATIVE_OPERATING_LEG");
     await client.query("ROLLBACK");
     await client.query("BEGIN");
     await client.query("SET LOCAL ROLE "+PREP);
     const restartable=process.env.V39_P6_V0100_RESTARTABLE_CI==="1";
     const ensure="SELECT * FROM clean.phase5_cd_ensure_exact_source_flight_v39("+
       "$1,$2,$3,$4,$5::timestamptz,$6,$7,$8,$9,$10)";
     if(restartable){
      await expect(client.query(ensure,[
       ...args.slice(0,4),
       new Date(Date.parse(permit.selectedTNativeUtc)+900_000).toISOString(),
       ...args.slice(5)])).rejects.toThrow("P5_CD_V0091_SOURCE_MEMBER_NOT_NATIVE_OPERATING_LEG");
      await client.query("ROLLBACK");
      await client.query("BEGIN");
      await client.query("SET LOCAL ROLE "+PREP);
     }
     if(conditional){
      // Real PREPARE login and the existing V0100 wrapper: prospectively
      // marked conditional member gets a task, not a native reclassification.
      // Roll back synthetic test task to preserve native test denominator.
      const ca=[...args];ca[2]=conditionalId;ca[5]=h("9");
      const got=await client.query(restartable?ensure:call,ca);
      expect(String(got.rows[0].task_id??got.rows[0].task)).toMatch(/^[1-9][0-9]*$/);
      await client.query("ROLLBACK");
      await client.query("BEGIN");
      await client.query("SET LOCAL ROLE "+PREP);
      const wrong=[...ca];wrong[2]="leg:g5a:"+h("6");
      await expect(client.query(restartable?ensure:call,wrong)).rejects.toThrow("P5_CD_V0091_SOURCE_MEMBER_MISSING_OR_DUPLICATED");
      await client.query("ROLLBACK");
      await client.query("BEGIN");
      await client.query("SET LOCAL ROLE "+PREP);
     }
     const raw=await client.query(restartable?ensure:call,args);
     const inserted=restartable?{task:raw.rows[0].task_id}:raw.rows[0];
     if(restartable)expect(raw.rows[0].newly_registered).toBe(true);
     expect(String(inserted.task)).toMatch(/^[1-9][0-9]*$/);
     await client.query("COMMIT");
     const final=(await admin.query(
      "SELECT task_id::text AS id,flight_instance_id AS flight,state,"+
      "packet_sha256 AS packet FROM clean.phase5_cd_pre_task_v39")).rows[0];
     expect(final).toMatchObject({
      id:String(inserted.task),flight:permit.flightInstanceId,state:"READY",
      packet:args[5]
     });
     await client.query("BEGIN");
     await client.query("SET LOCAL ROLE "+PREP);
     await expect(client.query(call,args)).rejects.toMatchObject({code:"23505"});
     await client.query("ROLLBACK");
     if(restartable){
      await client.query("BEGIN");
      await client.query("SET LOCAL ROLE "+PREP);
      const repeat=(await client.query(ensure,args)).rows[0];
      expect(repeat).toEqual({task_id:String(inserted.task),newly_registered:false});
      await client.query("COMMIT");
      await client.query("BEGIN");
      await client.query("SET LOCAL ROLE "+PREP);
      const conflicting=[...args];conflicting[5]="f".repeat(64);
      await expect(client.query(ensure,conflicting)).rejects.toThrow("P6_V0100_EXISTING_TASK_IDENTITY_OR_PACKET_CONFLICT");
      await client.query("ROLLBACK");
      expect((await admin.query("SELECT count(*)::int n FROM clean.phase5_cd_pre_task_v39")).rows[0].n).toBe(1);
      console.log("P6_V0100_REAL_ORIGINAL_EXACT_REPLAY_CONFLICT_PREPARE_ROLE_PASS");
     }
     console.log("P5_V0091_REAL_V0079_ORIGINAL_TO_V0087_QUEUE_TO_STAGE14_PREPARE_ROLE_PASS");
    }finally{client.release();}
   }finally{await prep.end();}
  }else{
   await admin.query(
    "INSERT INTO clean.phase5_cd_pre_task_v39("+
    "manifest_sha256,flight_instance_id,horizon,selected_native_t_utc,"+
    "prediction_cutoff_utc,packet_sha256,source_population_query_id,"+
    "source_response_sha256,reviewed_source_rights_sha256,source_expires_at_utc)"+
    " VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,clock_timestamp()+INTERVAL '1 hour')",
    [manifest,permit.flightInstanceId,permit.horizon,permit.selectedTNativeUtc,
     new Date(cutoffMs),createHash("sha256").update("v0088-ci-packet-001").digest("hex"),
     qid,response,rights]);
  }
 });
 afterAll(async()=>{
  if(p7Reader)await p7Reader.end();
  if(p7Scoped)await p7Scoped.end();
  if(writer)await writer.end();
  if(admin)await admin.end();
 });
 function syntheticPre(flightInstanceId:string,horizon:"T-24h"|"T-90m"="T-24h"):PreSnapshot{
  const native=new Date(permit.selectedTNativeUtc);
  const cutoff=new Date(native.getTime()-(horizon==="T-24h"?86400000:5400000));
  return {
   flightInstanceId,predictionState:"PRE_DEPARTURE",horizon,
   predictionCutoffUtc:cutoff,selectedTMilestoneUtc:native,
   selectedTVersion:"v0088-ci",
   populationQueryId:qid,features:[],
   provenance:{
    builderVersion:"v0088-ci",populationQueryId:qid,
    fidsResponseHash:response,scheduleVersion:null,
    frameHash:permit.reviewedFrameSha256,
    configHash:permit.reviewedConfigSha256,missingnessFlags:{}
   }
  };
 }
 async function claim(){
  const r=await admin.query(
   "SELECT * FROM clean.phase5_cd_claim_due_v39($1,1,90)",
   ["ci-owner-v0088"]);
  expect(r.rows).toHaveLength(1);
  const t=r.rows[0];
  expect((await admin.query(
   "SELECT clean.phase5_cd_mark_write_started_v39("+
   "$1::bigint,$2,$3::bigint) ok",
   [t.task_id,t.lease_owner,t.lease_generation])).rows[0].ok).toBe(true);
  return t;
 }
 it("enrolled flight preserves POST observation edits, but cannot promote POST to PRE",async()=>{
  const post=(await admin.query(
   "INSERT INTO clean.flight_snapshots("+
   "flight_instance_id,prediction_state,horizon,prediction_cutoff_utc,"+
   "selected_t_milestone_utc,selected_t_version,population_query_id,"+
   "fids_response_hash,builder_version)"+
   " VALUES($1,'POST_OBSERVATION','T-24h',$2,$3,'post-v1',$4,$5,'ci-post')"+
   " RETURNING id",
   [permit.flightInstanceId,new Date(cutoffMs+60_000),
    new Date(permit.selectedTNativeUtc),qid,response])).rows[0];
  expect(post?.id).toBeDefined();
  // An untrusted non-PRE row may NEVER preempt the exact unique-key
  // slot reserved for the genuine C+D PRE.
  await expect(admin.query(
   "INSERT INTO clean.flight_snapshots("+
   "flight_instance_id,prediction_state,horizon,prediction_cutoff_utc,"+
   "selected_t_milestone_utc,selected_t_version,population_query_id,"+
   "fids_response_hash,builder_version)"+
   " VALUES($1,'POST_OBSERVATION','T-24h',$2,$3,'post-preempt',$4,$5,'ci-post')",
   [permit.flightInstanceId,new Date(cutoffMs),
    new Date(permit.selectedTNativeUtc),qid,response]
  )).rejects.toThrow("P5_CD_V0088_RESERVED_PRE_KEY_COLLISION");
  await expect(admin.query(
   "UPDATE clean.flight_snapshots SET prediction_cutoff_utc=$1 WHERE id=$2",
   [new Date(cutoffMs),post.id]
  )).rejects.toThrow("P5_CD_V0088_RESERVED_PRE_KEY_COLLISION");
  const changed=await admin.query(
   "UPDATE clean.flight_snapshots SET selected_t_version='post-v2'"+
   " WHERE id=$1",[post.id]);
  expect(changed.rowCount).toBe(1);
  await expect(admin.query(
   "UPDATE clean.flight_snapshots SET prediction_state='PRE_DEPARTURE'"+
   " WHERE id=$1",[post.id])).rejects.toThrow(
    "P5_CD_V0088_ENROLLED_SNAPSHOT_IMMUTABLE");
  const del=await admin.query("DELETE FROM clean.flight_snapshots WHERE id=$1",
   [post.id]);
  expect(del.rowCount).toBe(1);
  console.log("P5_CD_V0088_POST_COMPAT_RESERVED_PRE_KEY_AND_PROMOTION_REFUSED");
 });
 it("real V0087 queue prevents PRE INSERT without in-transaction admission",async()=>{
  await expect(persistPreSnapshot(writer,syntheticPre(permit.flightInstanceId)))
    .rejects.toThrow("P5_CD_V0088_INSERT_REQUIRES_SAME_TX_RECEIPT");
  expect((await admin.query(
   "SELECT count(*)::integer n FROM clean.flight_snapshots"
  )).rows[0].n).toBe(0);
 });
 it("enrolled flight cannot bypass by sending a different horizon",async()=>{
  await expect(persistPreSnapshot(writer,
    syntheticPre(permit.flightInstanceId,"T-90m")))
    .rejects.toThrow("P5_CD_V0088_ENROLLED_FLIGHT_HORIZON_NOT_REGISTERED");
 });
 it("unregistered historical flight retains existing PRE INSERT path",async()=>{
  const historical=syntheticPre("leg:ci:historical:unregistered:001");
  expect(await persistPreSnapshot(admin,historical)).toBe(1);
  const id=(await admin.query(
   "SELECT id FROM clean.flight_snapshots WHERE flight_instance_id=$1",
   [historical.flightInstanceId])).rows[0]?.id;
  expect(id).toBeDefined();
  await admin.query("DELETE FROM clean.flight_snapshots WHERE id=$1",[id]);
 });
 it("stale or forged lease owner refused inside actual Stage14 before source write",async()=>{
  const t=await claim();
  await expect(persistP5V0079SingleBoundFlightPre(writer,permit,{
   realV0088QueueFenceCi:{
    taskId:String(t.task_id),owner:"ci-stale-generation",generation:"0",
    packetSha256:t.packet_sha256
   }
  })).rejects.toThrow("V0088_REAL_QUEUE_CLAIM_FIELDS_INVALID");
  await expect(persistP5V0079SingleBoundFlightPre(writer,permit,{
   realV0088QueueFenceCi:{
    taskId:String(t.task_id),owner:"ci-forged-owner",
    generation:String(t.lease_generation),packetSha256:t.packet_sha256
   }
  })).rejects.toThrow("P5_CD_V0088_LEASE_SOURCE_OR_CUTOFF_FENCE_FAILED");
  expect((await admin.query(
   "SELECT count(*)::integer n FROM clean.flight_snapshots"
  )).rows[0].n).toBe(0);
 });
 it("actual Stage14 writes source-bound PRE under real V0087 lock, then acknowledges",async()=>{
  const t=(await admin.query(
   "SELECT * FROM clean.phase5_cd_pre_task_v39 WHERE flight_instance_id=$1",
   [permit.flightInstanceId])).rows[0];
  const claimInfo={
   taskId:String(t.task_id),owner:String(t.lease_owner),
   generation:String(t.lease_generation),packetSha256:t.packet_sha256
  };
  // F048: actual Stage14 transaction starts on a restricted PG16
  // session, then the adapter loses BEGIN and optionally ROLLBACK ACK.
  // Both failures must leave the original task and all PRE rows intact.
  for(const loseRollback of [false,true]){
   let rollbacks=0;const releases:(boolean|Error|undefined)[]=[];
   const faulty={connect:async()=>{
    const client=await writer.connect();
    return new Proxy(client,{get(target,k){
     if(k==="query")return async(sql:string,...args:unknown[])=>{
      if(sql.startsWith("BEGIN TRANSACTION")){
       await Reflect.apply(target.query,target,[sql,...args]);throw Error("CI_PRE_BEGIN_ACK_LOST");
      }
      if(sql==="ROLLBACK"){
       rollbacks++;if(loseRollback)throw Error("CI_PRE_ROLLBACK_ACK_LOST");
      }
      return Reflect.apply(target.query,target,[sql,...args]);
     };
     if(k==="release")return (err?:boolean|Error)=>{releases.push(err);target.release(err);};
     const v=Reflect.get(target,k);return typeof v==="function"?v.bind(target):v;
    }});
   }};
   await expect(persistP5V0079SingleBoundFlightPre(faulty,permit,{realV0088QueueFenceCi:claimInfo})).rejects.toThrow(loseRollback?"PRE_ROLLBACK_UNACKNOWLEDGED_QUARANTINE":"CI_PRE_BEGIN_ACK_LOST");
   expect(rollbacks).toBe(1);expect(releases).toEqual([loseRollback?true:undefined]);
   expect((await admin.query("SELECT count(*)::int n FROM clean.flight_snapshots")).rows[0].n).toBe(0);
  }
  console.log("F048_REAL_STAGE14_BEGIN_ROLLBACK_ACK_NO_REPLAY_PASS");
  // Synthetic as-of receipts exercise the original Stage14 DB feature path.
  // They neither imply physical FIDS rights nor represent measured flights.
  const member=(await admin.query(
   "SELECT available_at FROM clean.flight_population"+
   " WHERE analytic_identity_id=$1",[permit.flightInstanceId]
  )).rows[0];
  const memberAt=new Date(member.available_at).toISOString();
  const nowCi=new Date((await admin.query(
   "SELECT clock_timestamp() AS at")).rows[0].at).getTime();
  const observations=[
   {flightInstanceId:permit.flightInstanceId,
    field:"reported_pre_departure_status" as const,value:"Boarding",
    source:"AERODATABOX_FIDS" as const,sourceRecordId:response,
    observedAtUtc:memberAt,availableAtUtc:memberAt,
    rightsDisposition:"EXTERNALLY_REVIEWED_ALLOW" as const},
   {flightInstanceId:permit.flightInstanceId,
    field:"prior_route_departure_delay_median_minutes" as const,value:13,
    source:"REVIEWED_HISTORIC_CONTEXT" as const,sourceRecordId:h("9"),
    observedAtUtc:iso(nowCi-50*60_000),
    availableAtUtc:iso(nowCi-45*60_000),
    validFromUtc:iso(nowCi-60*60_000),validToUtc:null,
    rightsDisposition:"EXTERNALLY_REVIEWED_ALLOW" as const}
  ];
  const extendedPermit={
   ...permit,reviewedSupplementalFeatureBundle:{
    schema:"v39.phase5.e-signed-source-supplement.v1" as const,
    flightInstanceId:permit.flightInstanceId,
    populationQueryId:qid,
    originalResponseSha256:response,
    observationsSha256:createHash("sha256").update(
     JSON.stringify(observations)).digest("hex"),
    externalSourceAndContentsReviewReceiptSha256:h("c"),
    fields:["reported_pre_departure_status",
     "prior_route_departure_delay_median_minutes"] as Array<
     "reported_pre_departure_status"|
     "prior_route_departure_delay_median_minutes">,
    observations
   }
  } satisfies P5Stage14SingleFlightPrePermit;
  process.env.V39_P5_E_SUPPLEMENT_CI="1";
  let saved:Awaited<ReturnType<typeof persistP5V0079SingleBoundFlightPre>>;
  try{
   if(p7){
    await expect(persistP5V0079SingleBoundFlightPre(writer,extendedPermit,{
     realV0088QueueFenceCi:claimInfo,amendmentENativeRouteBoundCi:true,phase7PrePreservation:{...p7,separatelyVerifiedFields:[]}
    })).rejects.toThrow(/unpreserved-present-field/);
    expect((await admin.query("SELECT count(*)::int n FROM clean.flight_snapshots")).rows[0].n).toBe(0);
    expect((await admin.query("SELECT count(*)::int n FROM phase7_private.pre_fragment_v39")).rows[0].n).toBe(0);
   }
   // F033: execute the real writer and its actual database statements.
   // At the adapter only, report a backwards clock at each precommit
   // boundary. Neither a PRE nor its atomic Packet B may survive.
   const finalFenceSql="WITH checked AS MATERIALIZED (SELECT clean.phase5_cd_admit_stage14_pre_v39(";
   // Boundary 3 injects an elapsed cutoff at the final fence readback,
   // after the actual restricted DB function has successfully executed.
   for(const boundary of [1,2,3]){
    let firstClock:number|undefined,reads=0,rollbackCount=0;
    const fault={connect:async()=>{
     const client=await writer.connect();
     return new Proxy(client,{get(target,k){
      if(k==="query")return async(sql:string,...args:unknown[])=>{
       const got=await Reflect.apply(target.query,target,[sql,...args]);
       if(sql.startsWith("SELECT current_database() AS db"))firstClock=got.rows[0].at.getTime();
       if((sql==="SELECT clock_timestamp() AS at"||sql.startsWith(finalFenceSql))&&++reads===(boundary===3?2:boundary)){
        if(firstClock===undefined)throw Error("CI_INITIAL_CLOCK_MISSING");
        got.rows[0].at=boundary===3?new Date(t.prediction_cutoff_utc):new Date(firstClock-1);
       }
       if(sql==="ROLLBACK")rollbackCount++;
       return got;
      };
      const v=Reflect.get(target,k);return typeof v==="function"?v.bind(target):v;
     }});
    }};
    await expect(persistP5V0079SingleBoundFlightPre(fault,extendedPermit,{
     realV0088QueueFenceCi:claimInfo,amendmentENativeRouteBoundCi:true,...(p7?{phase7PrePreservation:p7}:{})
    })).rejects.toThrow(boundary===3?"MISSED_OWN_FLIGHT_PRE_CUTOFF_NO_BACKFILL":"PRE_WRITE_CLOCK_REGRESSION");
    expect(rollbackCount).toBe(1);
    expect((await admin.query("SELECT count(*)::int n FROM clean.flight_snapshots")).rows[0].n).toBe(0);
    if(p7)expect((await admin.query("SELECT count(*)::int n FROM phase7_private.pre_fragment_v39")).rows[0].n).toBe(0);
   }
   console.log("F033_REAL_STAGE14_BACKWARD_CLOCK_ATOMIC_ROLLBACK_PASS");
   const writerQueries:string[]=[];
   const observedWriter={connect:async()=>{
    const client=await writer.connect();
    return new Proxy(client,{get(target,k){
     if(k==="query")return async(sql:string,...args:unknown[])=>{
      writerQueries.push(sql);
      return Reflect.apply(target.query,target,[sql,...args]);
     };
     const v=Reflect.get(target,k);return typeof v==="function"?v.bind(target):v;
    }});
   }};
   saved=await persistP5V0079SingleBoundFlightPre(observedWriter,extendedPermit,{
    realV0088QueueFenceCi:claimInfo,
    amendmentENativeRouteBoundCi:true,
    ...(p7?{phase7PrePreservation:p7}:{})
   });
   expect(writerQueries.filter(q=>q.startsWith("SELECT clean.phase5_cd_admit_stage14_pre_v39("))).toHaveLength(1);
   expect(writerQueries.filter(q=>q.startsWith(finalFenceSql))).toHaveLength(1);
   expect(writerQueries[writerQueries.indexOf("COMMIT")-1]).toMatch(/^WITH checked AS MATERIALIZED \(SELECT clean\.phase5_cd_admit_stage14_pre_v39\(/);
   console.log("F033_S037_REAL_STAGE14_FINAL_FENCE_CLOCK_ONE_ROUNDTRIP_PASS");
  }finally{delete process.env.V39_P5_E_SUPPLEMENT_CI;}
  expect(saved.preSnapshotsInserted).toBe(1);
  expect(saved.postCommitDatabaseReadbackVerified).toBe(true);
  if(p7){
   expect(saved.phase7DerivedPreFragmentIndependentlyVerified).toBe(true);
   const pre=(await admin.query("SELECT f.packet_bytes,l.expires_at_utc,b.source_expires_at_utc FROM phase7_private.pre_fragment_v39 f JOIN phase7_private.pre_source_link_v39 l ON l.row_id=f.row_id JOIN clean.flight_snapshots s ON s.id=l.snapshot_id JOIN clean.phase5_fids_original_binding_v39 b ON b.population_query_id::text=s.population_query_id WHERE l.snapshot_id=$1",[saved.committedSnapshotId])).rows;
   expect(pre).toHaveLength(1);
   const bytes=pre[0].packet_bytes.toString("utf8"),row=JSON.parse(bytes).rows[0];
   expect(row.featureBuckets).toEqual({status_bin:1,context_bin:1});
   expect(row.labelBuckets).toEqual({delay_bin:null});
   expect(row.censoring).toBe("not_due");
   expect(bytes).not.toMatch(/WSSS|YSSY|leg:ci:cd|Boarding|2026-|population_query_id/);
   expect(pre[0].expires_at_utc.getTime()).toBeLessThanOrEqual(pre[0].source_expires_at_utc.getTime());
   await expect(p7Reader!.query("SELECT * FROM phase7_private.pre_source_link_v39")).rejects.toMatchObject({code:"42501"});
   await expect(writer.query("SELECT * FROM phase7_private.pre_fragment_v39")).rejects.toMatchObject({code:"42501"});
   // Actual scoped function, not a mocked result. It may read only through
   // the still-live exact source link and returns no source identity.
   const anchor={manifestSha256:permit.manifestSha256,rightsSha256:permit.expectedReviewedSourceRightsSha256,
    queryDigestSha256:permit.queryDigestSha256,snapshotId:saved.committedSnapshotId,runDayIndex:permit.runDayIndex,
    airportIcao:permit.airportIcao,frameSha256:permit.reviewedFrameSha256,flightInstanceId:permit.flightInstanceId,
    horizon:permit.horizon,selectedNativeTUtc:permit.selectedTNativeUtc,preIssuedAtUtc:memberAt,
    originalSourceAvailableAtUtc:memberAt,sourceExpiresAtUtc:pre[0].source_expires_at_utc.toISOString(),
    sourceResponseSha256:permit.expectedSourceResponseSha256,ambiguousIdentity:false};
   const group=await readPhase7PostScopedGroup(p7Scoped!,P7SCOPED,p7.contract,p7.profile,anchor);
   expect(group.fragments).toHaveLength(1);
   expect(group.fragments[0].packet.rows[0]).toEqual(row);
   await expect(readPhase7PostScopedGroup(p7Scoped!,P7SCOPED,p7.contract,p7.profile,{...anchor,queryDigestSha256:sha("wrong query")})).rejects.toThrow();
   await expect(p7Scoped!.query("SELECT * FROM phase7_private.pre_fragment_v39")).rejects.toMatchObject({code:"42501"});
   expect((await admin.query("SELECT phase7_private.sweep_due_pre_links_v39(10) n")).rows[0].n).toBe(0);
   // Synthetic forced expiry only, proves deletion is restricted to links
   // and that an earlier derived row survives original-link expiry.
   await admin.query("UPDATE phase7_private.pre_source_link_v39 SET expires_at_utc=clock_timestamp()-interval '1 second' WHERE snapshot_id=$1",[saved.committedSnapshotId]);
   expect((await admin.query("SELECT phase7_private.sweep_due_pre_links_v39(10) n")).rows[0].n).toBe(1);
   expect((await admin.query("SELECT count(*)::int n FROM phase7_private.pre_fragment_v39")).rows[0].n).toBe(1);
   await expect(readPhase7PostScopedGroup(p7Scoped!,P7SCOPED,p7.contract,p7.profile,anchor)).rejects.toThrow();
   console.log("P7_STAGE14_ATOMIC_PRE_FRAGMENT_INDEPENDENT_READBACK_EXPIRED_LINK_REMOVED_NO_GO");
  }
  const features=(await admin.query(
   "SELECT features_json,missingness_flags FROM clean.flight_snapshots"+
   " WHERE id=$1",[saved.committedSnapshotId])).rows[0];
  expect(features.features_json).toEqual([
   {name:"origin_icao",value:"WSSS"},
   {name:"destination_icao",value:"YSSY"},
   {name:"reported_pre_departure_status",value:"Boarding"},
   {name:"prior_route_departure_delay_median_minutes",value:13}
  ]);
  expect(features.missingness_flags).toMatchObject({
   origin_icao:null,destination_icao:null,
   reported_pre_departure_status:null,
   prior_route_departure_delay_median_minutes:null
  });
  console.log("P5_E_STAGE14_ACTUAL_SOURCE_BOUND_PRE_ROUTE_FEATURES_PERSISTED");

  const receipt=createHash("sha256").update(
   JSON.stringify([saved.committedSnapshotId,saved.cutoffUtc,
    saved.postCommitDbClockAtUtc,claimInfo.taskId])
  ).digest("hex");
  const ack=(await admin.query(
   "SELECT clean.phase5_cd_ack_verified_v39($1::bigint,$2,$3::bigint,"+
   "$4::bigint,$5) ok",
   [t.task_id,t.lease_owner,t.lease_generation,
    saved.committedSnapshotId,receipt])).rows[0];
  expect(ack.ok).toBe(true);
  expect((await admin.query(
   "SELECT state,verified_snapshot_id::text AS snapshot FROM "+
   "clean.phase5_cd_pre_task_v39 WHERE task_id=$1",[t.task_id]
  )).rows[0]).toEqual({
   state:"VERIFIED_ON_TIME",snapshot:saved.committedSnapshotId
  });
  const witness=(await admin.query(
   "SELECT transaction_id,login_role FROM clean.phase5_cd_pre_admission_receipt_v39"+
   " WHERE task_id=$1",[t.task_id])).rows;
  expect(witness).toHaveLength(1);
  expect(witness[0].login_role).toBe(ROLE);
  console.log("P5_V0088_REAL_STAGE14_V0087_QUEUE_ONTIME_RECEIPT_PASS");
 });
 it("registered PRE row cannot be UPDATE or DELETE modified by legacy/admin",async()=>{
  await expect(admin.query(
   "UPDATE clean.flight_snapshots SET selected_t_version='changed'"+
   " WHERE flight_instance_id=$1",[permit.flightInstanceId]
  )).rejects.toThrow("P5_CD_V0088_ENROLLED_SNAPSHOT_IMMUTABLE");
  await expect(admin.query(
   "DELETE FROM clean.flight_snapshots WHERE flight_instance_id=$1",
   [permit.flightInstanceId]
  )).rejects.toThrow("P5_CD_V0088_ENROLLED_SNAPSHOT_IMMUTABLE");
  const no=(await admin.query(
   "SELECT count(*)::integer n FROM clean.flight_snapshots WHERE flight_instance_id=$1",
   [permit.flightInstanceId])).rows[0];
  expect(no.n).toBe(1);
 });
 // Use the other 31 original source-bound fixture flights, not duplicate
 // horizon rows or fabricated writer results. Each wave has distinct IDs.
 // The fixture's owner-side V0087 claim/ACK is intentional: the actual
 // Stage14 transaction and Packet B readback still use the restricted actors.
 (P7&&!CONDITIONAL_QUEUE&&!SCOPED&&!RECEIPT?it:it.skip)("C+D/S008/S024 real Stage14 overlapping-cutoff lane probe 1/2/4/8/16",async()=>{
  if(!p7)throw Error("STAGE14_LANE_PROBE_PACKET_B_REQUIRED");
  const preservation=p7;
  const ids=Array.from({length:31},(_,i)=>"leg:ci:cd:"+String(i+2).padStart(3,"0"));
  for(const id of ids)await admin.query(
   "INSERT INTO clean.phase5_cd_pre_task_v39(manifest_sha256,flight_instance_id,horizon,selected_native_t_utc,prediction_cutoff_utc,packet_sha256,source_population_query_id,source_response_sha256,reviewed_source_rights_sha256,source_expires_at_utc) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,clock_timestamp()+interval '30 minutes')",
   [manifest,id,permit.horizon,permit.selectedTNativeUtc,new Date(cutoffMs),sha("uv022-lane-"+id),qid,response,rights]);
  const results=[];
  let verifiedTotal=0,abortedTotal=0;
  for(const lanes of [1,2,4,8,16]){
   const start=performance.now(),owner="ci-uv022-lanes-"+lanes;
   const claims=(await admin.query("SELECT * FROM clean.phase5_cd_claim_due_v39($1,$2,120)",[owner,lanes])).rows;
   expect(claims).toHaveLength(lanes);
   for(const t of claims)expect((await admin.query("SELECT clean.phase5_cd_mark_write_started_v39($1::bigint,$2,$3::bigint) AS ok",[t.task_id,t.lease_owner,t.lease_generation])).rows[0].ok).toBe(true);
   // All writes start together. Keep ACK updates outside concurrent
   // SERIALIZABLE writers to avoid adding a fixture-only source of SSI.
   const settled=await Promise.allSettled(claims.map(async t=>{
    const began=performance.now();
    const saved=await persistP5V0079SingleBoundFlightPre(writer,{...permit,flightInstanceId:t.flight_instance_id},{
     realV0088QueueFenceCi:{taskId:String(t.task_id),owner:t.lease_owner,generation:String(t.lease_generation),packetSha256:t.packet_sha256},
     amendmentENativeRouteBoundCi:true,phase7PrePreservation:preservation
    });
    expect(saved).toMatchObject({flightPreCommittedBeforeOwnCutoff:true,postCommitDatabaseReadbackVerified:true,phase7DerivedPreFragmentIndependentlyVerified:true,providerCalls:0});
    return {saved,ms:performance.now()-began};
   }));
   const samples:number[]=[],margins:number[]=[];let verified=0,serializationAborts=0,identityLockAborts=0;
   for(const [i,out] of settled.entries()){
    const t=claims[i];
    if(out.status==="rejected"){
     if(out.reason instanceof P5Stage14ConfirmedPrecommitSerializationAbort||out.reason instanceof P5Stage14ConfirmedCommitSerializationAbort)serializationAborts++;
     else if(out.reason instanceof P5Stage14ConfirmedIdentityLockAbort)identityLockAborts++;
     else throw out.reason;
     // Known rollback is not a successful PRE or permission to replay.
     const absent=(await admin.query("SELECT count(*)::int AS n FROM clean.flight_snapshots WHERE flight_instance_id=$1",[t.flight_instance_id])).rows[0];
     expect(absent.n).toBe(0);
     continue;
    }
    const {saved,ms}=out.value;
    const ack=(await admin.query("SELECT clean.phase5_cd_ack_verified_v39($1::bigint,$2,$3::bigint,$4::bigint,$5) AS ok",[t.task_id,t.lease_owner,t.lease_generation,saved.committedSnapshotId,sha(JSON.stringify(saved))])).rows[0];
    expect(ack.ok).toBe(true);
    samples.push(ms);margins.push(cutoffMs-Date.parse(saved.postCommitDbClockAtUtc));verified++;
   }
   samples.sort((a,b)=>a-b);
   const percentile=(p:number)=>samples.length?Math.round(samples[Math.ceil(samples.length*p)-1]*100)/100:null;
   const elapsedMs=Math.round((performance.now()-start)*100)/100;
   const aborted=serializationAborts+identityLockAborts;
   expect(verified+aborted).toBe(lanes);expect(margins.every(x=>x>0)).toBe(true);
   verifiedTotal+=verified;abortedTotal+=aborted;
   results.push({lanes,attempted:lanes,verified,serializationAborts,identityLockAborts,elapsedMs,commitReadbackP95Ms:percentile(.95),commitReadbackP99Ms:percentile(.99),minimumCutoffMarginMs:margins.length?Math.min(...margins):null});
  }
  const counts=(await admin.query("SELECT count(*) FILTER (WHERE state='VERIFIED_ON_TIME')::int AS verified,count(*) FILTER (WHERE state='WRITE_STARTED_UNKNOWN')::int AS held FROM clean.phase5_cd_pre_task_v39 WHERE flight_instance_id=ANY($1::text[])",[ids])).rows[0];
  expect(counts).toEqual({verified:verifiedTotal,held:abortedTotal});
  expect(verifiedTotal).toBeGreaterThan(0);
  expect((await admin.query("SELECT count(*)::int AS n FROM clean.flight_snapshots WHERE flight_instance_id=ANY($1::text[])",[ids])).rows[0].n).toBe(verifiedTotal);
  expect((await admin.query("SELECT count(*)::int AS n FROM phase7_private.pre_source_link_v39 l JOIN clean.flight_snapshots s ON s.id=l.snapshot_id WHERE s.flight_instance_id=ANY($1::text[])",[ids])).rows[0].n).toBe(verifiedTotal);
  console.log("UV022_REAL_STAGE14_LANE_PROBE "+JSON.stringify({syntheticOriginal:true,productionCapacityApproved:false,attempted:31,verified:verifiedTotal,held:abortedTotal,results}));
  // One original FIDS query, 31 NEW operating-flight identities. The
  // alternate reviewed scheduler uses one admitted flight from this
  // original at a time, without an automatic retry of the prior 40001.
  const siblings=Array.from({length:31},(_,i)=>"leg:ci:cd:"+String(i+33).padStart(3,"0"));
  for(const id of siblings)await admin.query(
   "INSERT INTO clean.phase5_cd_pre_task_v39(manifest_sha256,flight_instance_id,horizon,selected_native_t_utc,prediction_cutoff_utc,packet_sha256,source_population_query_id,source_response_sha256,reviewed_source_rights_sha256,source_expires_at_utc) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,clock_timestamp()+interval '30 minutes')",
   [manifest,id,permit.horizon,permit.selectedTNativeUtc,new Date(cutoffMs),sha("uv022-ordered-"+id),qid,response,rights]);
  const elapsed=[];
  for(let i=0;i<siblings.length;i++){
   const next=(await admin.query("SELECT * FROM clean.phase5_cd_claim_due_v39($1,1,120)",["ci-uv022-ordered"])).rows;
   expect(next).toHaveLength(1);
   const t=next[0];
   expect((await admin.query("SELECT clean.phase5_cd_mark_write_started_v39($1::bigint,$2,$3::bigint) AS ok",[t.task_id,t.lease_owner,t.lease_generation])).rows[0].ok).toBe(true);
   const started=performance.now();
   const saved=await persistP5V0079SingleBoundFlightPre(writer,{...permit,flightInstanceId:t.flight_instance_id},{
    realV0088QueueFenceCi:{taskId:String(t.task_id),owner:t.lease_owner,generation:String(t.lease_generation),packetSha256:t.packet_sha256},
    amendmentENativeRouteBoundCi:true,phase7PrePreservation:preservation
   });
   expect(saved).toMatchObject({flightPreCommittedBeforeOwnCutoff:true,postCommitDatabaseReadbackVerified:true,phase7DerivedPreFragmentIndependentlyVerified:true,providerCalls:0});
   const ack=(await admin.query("SELECT clean.phase5_cd_ack_verified_v39($1::bigint,$2,$3::bigint,$4::bigint,$5) AS ok",[t.task_id,t.lease_owner,t.lease_generation,saved.committedSnapshotId,sha(JSON.stringify(saved))])).rows[0];
   expect(ack.ok).toBe(true);
   elapsed.push(performance.now()-started);
  }
  const counts2=(await admin.query("SELECT count(*) FILTER (WHERE state='VERIFIED_ON_TIME')::int AS verified,count(*) FILTER (WHERE state='WRITE_STARTED_UNKNOWN')::int AS held FROM clean.phase5_cd_pre_task_v39 WHERE flight_instance_id=ANY($1::text[])",[siblings])).rows[0];
  expect(counts2).toEqual({verified:31,held:0});
  expect((await admin.query("SELECT count(*)::int AS n FROM clean.flight_snapshots WHERE flight_instance_id=ANY($1::text[])",[siblings])).rows[0].n).toBe(31);
  expect((await admin.query("SELECT count(*)::int AS n FROM phase7_private.pre_source_link_v39 l JOIN clean.flight_snapshots s ON s.id=l.snapshot_id WHERE s.flight_instance_id=ANY($1::text[])",[siblings])).rows[0].n).toBe(31);
  elapsed.sort((a,b)=>a-b);
  const percentile=p=>Math.round(elapsed[Math.ceil(elapsed.length*p)-1]*100)/100;
  console.log("UV022_REAL_STAGE14_SOURCE_AWARE_NO_RETRY "+JSON.stringify({oneSyntheticOriginal:true,attempted:31,verified:counts2.verified,held:counts2.held,writerCommitReadbackP95Ms:percentile(.95),writerCommitReadbackP99Ms:percentile(.99),productionCapacityApproved:false}));
 },90000);
 // Preserve the four original cases. T161 adds an actual restricted Day8
 // commit so day8/cohort7 SQL is not certified by a mocked database.
 (CONDITIONAL_QUEUE?it:it.skip).each([["T-6h",false,1],["T-90m",false,1],["T-6h",true,1],["T-90m",true,1],["T-6h",true,8]] as const)("T070/T129/T161 conditional %s witnessed=%s day=%s exact registry to committed queue PRE",async (horizon,witnessed,runDayIndex)=>{
  const dbNow=new Date((await admin.query(
   "SELECT clock_timestamp() AS at")).rows[0].at).getTime();
  const ownCutoff=dbNow+150_000, t=new Date(ownCutoff+(horizon==="T-6h"?21600000:5400000));
  const end=new Date(t.getTime()+4*3600_000);
  // I143/T139 downstream contract: a witnessed service may be reported
  // 15 minutes later in its current original; its original T stays frozen.
  const reportedT=new Date(t.getTime()+(witnessed?15*60_000:0));
  const caseKey=horizon+(witnessed?"-witnessed":"-standalone")+(runDayIndex===8?"-day8":""),suffix=runDayIndex===8?5:(witnessed?3:1)+(horizon==="T-90m"?1:0);
  const q2=sha("conditional later query "+caseKey),r2=sha("conditional reservation "+caseKey),qid2="a23e4567-e89b-42d3-a456-42661417400"+suffix;
  const stable=sha("conditional service "+caseKey),flight="leg:g5a:"+stable,protocol=sha("CI conditional protocol"),standalone=sha("CI-only standalone protocol"),content=sha("CI content review");
  const payload=Buffer.from(JSON.stringify({departures:[{flight:"CI300",status:"Boarding",
   ...(witnessed?{departure:{scheduledTime:{utc:reportedT.toISOString()}}}:{})}]})),bodyHash=sha(payload.toString("utf8"));
  const dispatch=new Date(dbNow-15*60_000);
  if(runDayIndex===8){
   // V0079 requires a distinct service-day budget parent before its allowed
   // query. These are synthetic disposable ledgers, not production billing.
   // Keep the real schema's unique service date and separate UTC charge-day
   // budget; no source/physical reserved counter is credited or refunded.
   const budget=(await admin.query("INSERT INTO clean.phase5_fids_day_budget_v39(manifest_sha256,run_day_index,budget_day_utc,calendar_hash,config_hash,frame_hash,early_draw_sha256,daily_api_ceiling,daily_other_reserved_units,daily_source_reserved_units) SELECT manifest_sha256,$2::integer,budget_day_utc+($2::integer-run_day_index),$3,config_hash,frame_hash,early_draw_sha256,daily_api_ceiling,daily_other_reserved_units,0 FROM clean.phase5_fids_day_budget_v39 WHERE manifest_sha256=$1 AND run_day_index=1 RETURNING run_day_index,calendar_hash,config_hash,frame_hash,early_draw_sha256,daily_api_ceiling,daily_other_reserved_units,daily_source_reserved_units",
    [manifest,runDayIndex,sha("T161 synthetic calendar")])).rows;
   expect(budget).toEqual([{run_day_index:8,calendar_hash:sha("T161 synthetic calendar"),config_hash:h("2"),frame_hash:h("3"),early_draw_sha256:h("4"),daily_api_ceiling:1900,daily_other_reserved_units:100,daily_source_reserved_units:0}]);
  }
  await admin.query("INSERT INTO clean.phase5_fids_utc_charge_budget_v39(manifest_sha256,charge_day_utc,daily_api_ceiling,daily_other_reserved_units) VALUES($1,$2,1900,100) ON CONFLICT DO NOTHING",[manifest,dispatch.toISOString().slice(0,10)]);
  await admin.query(
   "INSERT INTO clean.phase5_fids_allowed_query_v39"+
   "(query_digest,manifest_sha256,run_day_index,query_key,slot_id,horizon,"+
   "airport_icao,early_draw_sha256,reviewed_release_sha256,"+
   "rights_review_sha256,provider_contract_sha256,github_run_id,"+
   "service_window_start_utc,service_window_end_utc,from_local,to_local,"+
   "airport_iana_timezone,provider_api_version,fids_protocol_version,"+
   "planned_dispatch_utc,planned_charge_utc_date,hard_latest_dispatch_utc,"+
   "prediction_cutoff_utc,api_units_per_attempt,max_physical_attempts,state)"+
   " VALUES($1,$2,$15,$13,'MID_A',$14,'WSSS',"+
   "$3,$4,$5,$6,'42363348763',$7,$8,'2027-01-01T00:00',"+
   "'2027-01-01T04:00','Asia/Singapore','1.15.4','v39',"+
   "$9,$10::date,$11,$12,2,1,'ACTIVE')",
   [q2,manifest,h("4"),h("5"),rights,contract,t,end,dispatch,
    dispatch.toISOString().slice(0,10),
    new Date(dbNow-10*60_000),new Date(ownCutoff),"ci_later_"+caseKey,horizon,runDayIndex]);
  await admin.query(
   "INSERT INTO clean.phase5_fids_physical_attempt_v39"+
   "(reservation_sha256,query_digest,manifest_sha256,github_run_id,"+
   "observed_selected_at_utc,charged_utc_date)"+
   " VALUES($1,$2,$3,'42363348763',$4,$5::date)",
   [r2,q2,manifest,new Date(dbNow-48*3600_000),
    dispatch.toISOString().slice(0,10)]);
  await admin.query(
   "WITH t AS (SELECT clock_timestamp() AS at)"+
   " INSERT INTO clean.fids_query_response"+
   "(population_query_id,source_airport_icao,query_direction,"+
   "service_window_start_utc,service_window_end_utc,from_local,to_local,"+
   "airport_iana_timezone,fids_retrieval_utc,raw_persisted_at_utc,"+
   "available_at,response_hash,raw_payload,provider_api_version,"+
   "fids_protocol_version,openapi_sha256)"+
   " SELECT $1,'WSSS','Departure',$2,$3,"+
   "'2027-01-01T00:00','2027-01-01T04:00','Asia/Singapore',"+
   "t.at,t.at,t.at,$4,$5::jsonb,'1.15.4','v39',$6 FROM t",
   [qid2,t,end,response,JSON.stringify({
    phase5PopulationIdentityVersion:"P5_CANONICAL_SHA256_V1",fidsRequestContract:{schema:"v39.fids-request-frame.application-intent.v1",endpointKind:"airport_local_fids",direction:"Departure",withLeg:true,withCargo:false,withPrivate:false,withCancelled:true,withCodeshared:true,withLocation:false,airportIcao:"WSSS",openapiSha256:contract,phase5ConditionalService:{protocolSha256:protocol,cohortStartUtc:iso(Math.floor(t.getTime()/60000)*60000)}},
    originalDecodedEntityBodyPreserved:true,
    originalHttpWireBytesPreserved:false,
    originalDecodedEntityBodyEvidence:{
     representation:"FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE",
     bodySha256:bodyHash,bodyBase64:payload.toString("base64"),
     bodyLengthBytes:payload.length}
   }),contract]);
  await admin.query(
   "INSERT INTO clean.flight_population"+
   "(source_airport_icao,dep_airport_icao,arr_airport_icao,dep_scheduled_utc,"+
   "window_start_utc,window_end_utc,cutoff_utc,"+
   "source_type,population_query_id,analytic_identity_id,"+
   "canonical_flight_instance_id,population_role,scope_classification,"+
   "available_at,response_hash,flight_number,"+
   "query_direction,from_local,to_local,airport_iana_timezone,"+
   "codeshare_resolution_status,fids_retrieval_utc,"+
   "provider_api_version,fids_protocol_version,openapi_sha256)"+
   " VALUES('WSSS','WSSS','YSSY',$1,$2,$3,$4,'fids',$5,$6,"+
   "$6,'requested_airport_primary','unknown',"+
   "clock_timestamp(),$7,'CI300','Departure',"+
   "'2027-01-01T00:00','2027-01-01T04:00','Asia/Singapore',"+
   "'g5a_conditional_operator_composite_no_native_id',clock_timestamp(),'1.15.4','v39',$8)",
   [reportedT,t,end,new Date(ownCutoff),qid2,flight,response,contract]);
  await admin.query(
   "INSERT INTO clean.phase5_fids_original_binding_v39"+
   "(population_query_id,reservation_sha256,query_digest,manifest_sha256,"+
   "response_hash,decoded_original_body_sha256,rights_review_sha256,"+
   "normalized_members_count,source_expires_at_utc)"+
   " VALUES($1,$2,$3,$4,$5,$6,$7,1,CASE WHEN $8::boolean THEN"+
   " (SELECT available_at+interval '22 hours' FROM clean.fids_query_response WHERE population_query_id=$1::uuid)"+
   " ELSE clock_timestamp()+interval '1 hour' END)",
   [qid2,r2,q2,manifest,response,bodyHash,rights,process.env.V39_P5B_CONDITIONAL_POST_T6_CI==="1"&&horizon==="T-6h"]);

  const memberAt=(await admin.query("SELECT available_at FROM clean.flight_population WHERE analytic_identity_id=$1 AND population_query_id=$2",[flight,qid2])).rows[0].available_at.toISOString();
  const observations=[{flightInstanceId:flight,field:"reported_pre_departure_status" as const,value:"Boarding",source:"AERODATABOX_FIDS" as const,sourceRecordId:response,observedAtUtc:memberAt,availableAtUtc:memberAt,rightsDisposition:"EXTERNALLY_REVIEWED_ALLOW" as const}];
  const {externalNativeTPhysicalLegAndSourceUseReviewed:unused,...base}=permit;
  // Historical synthetic T24 precondition only: 18h/22.5h cannot elapse
  // in this disposable CI job. T074 separately exercises real Stage17
  // commit clocks; this tests the actual later consumer, not T24 issuance.
  let witness:P5Stage24ReviewedT24Receipt|undefined;
  if(witnessed){
   expect(P7).toBe(true);
   const t24=t.getTime()-86400000,preAt=iso(t24-90000),witnessAt=iso(t24-60000),readbackAt=iso(t24-45000);
   // PostgreSQL keeps microseconds; the existing pg/JS receipt transports
   // milliseconds. This positive case must not lose an authentic anchor.
   const storedWitnessAt=witnessAt.replace(/Z$/,"456Z");
   const qid24="b23e4567-e89b-42d3-a456-42661417400"+suffix,hash24=sha("historical CI T24 response "+caseKey),query24=sha("historical CI T24 query "+caseKey);
   const version=base.selectedTConfig.milestone+":"+base.selectedTConfig.version+":"+base.selectedTConfig.artifactHash;
   const fixture=await admin.connect();
   try{
    await fixture.query("BEGIN");
    await fixture.query("INSERT INTO clean.fids_query_response(population_query_id,source_airport_icao,query_direction,service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,fids_retrieval_utc,raw_persisted_at_utc,available_at,response_hash,provider_api_version,fids_protocol_version,openapi_sha256) VALUES($1,'WSSS','Departure',$2,$3,'2027-01-01T00:00','2027-01-01T04:00','Asia/Singapore',$4,$4,$4,$5,'1.15.4','v39',$6)",[qid24,t,end,iso(t24-120000),hash24,contract]);
    await fixture.query("INSERT INTO clean.flight_population(source_airport_icao,dep_airport_icao,arr_airport_icao,dep_scheduled_utc,window_start_utc,window_end_utc,cutoff_utc,source_type,population_query_id,analytic_identity_id,canonical_flight_instance_id,population_role,scope_classification,available_at,response_hash,flight_number,query_direction,from_local,to_local,airport_iana_timezone,codeshare_resolution_status,fids_retrieval_utc,provider_api_version,fids_protocol_version,openapi_sha256) VALUES('WSSS','WSSS','YSSY',$1,$1,$2,$3,'fids',$4,$5,$5,'requested_airport_primary','unknown',$6,$7,'CI300','Departure','2027-01-01T00:00','2027-01-01T04:00','Asia/Singapore','g5a_conditional_operator_composite_no_native_id',$6,'1.15.4','v39',$8)",[t,end,iso(t24),qid24,flight,iso(t24-120000),hash24,contract]);
    const row=(await fixture.query("INSERT INTO clean.flight_snapshots(flight_instance_id,prediction_state,horizon,prediction_cutoff_utc,selected_t_milestone_utc,selected_t_version,population_query_id,fids_response_hash,frame_hash,config_hash,builder_version,created_at) VALUES($1,'PRE_DEPARTURE','T-24h',$2,$3,$4,$5,$6,$7,$8,'historical-ci',$9) RETURNING id::text AS id,population_member_id",[flight,iso(t24),t,version,qid24,hash24,base.reviewedFrameSha256,base.reviewedConfigSha256,preAt])).rows[0];
    expect(row.population_member_id).toBeTruthy();
    // Seed only a historical synthetic row under the guarded disposable
    // admin. Restore the one time-dependent trigger in the same transaction.
    await fixture.query("ALTER TABLE clean.phase5_t24_postcommit_witness_v39 DISABLE TRIGGER p5_t24_witness_before_insert_v39");
    await fixture.query("INSERT INTO clean.phase5_t24_postcommit_witness_v39(snapshot_id,flight_instance_id,population_query_id,fids_response_hash,source_query_digest,rights_review_sha256,selected_t_native_utc,selected_t_version,t24_cutoff_utc,frame_hash,config_hash,post_pre_commit_db_observed_at_utc) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)",[row.id,flight,qid24,hash24,query24,rights,t,version,iso(t24),base.reviewedFrameSha256,base.reviewedConfigSha256,storedWitnessAt]);
    await fixture.query("ALTER TABLE clean.phase5_t24_postcommit_witness_v39 ENABLE TRIGGER p5_t24_witness_before_insert_v39");
    const bare:Omit<P5Stage24ReviewedT24Receipt,"receiptSha256">={schema:"v39.phase5.stage24.externally-reviewed-stage17-receipt.v1",snapshotId:row.id,flightInstanceId:flight,selectedTNativeUtc:t.toISOString(),frozenT24CutoffUtc:iso(t24),expectedSelectedTVersion:version,t24OriginalFidsSha256:hash24,t24SourceQueryDigestSha256:query24,t24FrameSha256:base.reviewedFrameSha256,t24ConfigSha256:base.reviewedConfigSha256,witnessDbObservedAtUtc:witnessAt,stage17PostCommitReadbackAtUtc:readbackAt};
    witness={...bare,receiptSha256:digestP5Stage24ReviewedReceipt(bare)};
    await fixture.query("COMMIT");
   }catch(e){await fixture.query("ROLLBACK");throw e;}finally{fixture.release();}
   expect((await admin.query("SELECT tgenabled FROM pg_trigger WHERE tgrelid='clean.phase5_t24_postcommit_witness_v39'::regclass AND tgname='p5_t24_witness_before_insert_v39'")).rows[0].tgenabled).toBe("O");
  }
  const p:P5Stage14SingleFlightPrePermit={...base,runDayIndex,horizon,slot:"MID_A",queryDigestSha256:q2,expectedGithubSourceRunId:"42363348763",expectedSourcePopulationQueryId:qid2,flightInstanceId:flight,selectedTNativeUtc:t.toISOString(),
   identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",externalConditionalScheduleSourceAndUseReviewed:true,reviewedProtocolAmendmentSha256:protocol,reviewedStableServiceKeySha256:stable,expectedOperatorFlightNumber:"CI300",expectedDestinationIcao:"YSSY",requireProspectiveConditionalSourceMarker:true,
   ...(witness?{reviewedT24WitnessReceipt:witness}:{reviewedStandaloneLaterNoT24:{schema:"v39.phase5.standalone-later-asof-no-t24.v1" as const,reviewedProtocolSha256:standalone,reviewedOriginalResponseSha256:response,reviewedNativeTSemanticsSha256:base.independentlyReviewedNativeTEvidenceSha256,missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED" as const,independentLaterAsOfAndMissingnessReviewAttested:true as const}}),
   reviewedSupplementalFeatureBundle:{schema:"v39.phase5.e-signed-source-supplement.v1",flightInstanceId:flight,populationQueryId:qid2,originalResponseSha256:response,observationsSha256:sha(JSON.stringify(observations)),externalSourceAndContentsReviewReceiptSha256:content,fields:["reported_pre_departure_status"],observations}};
  const issued=(await admin.query("SELECT clock_timestamp() AS at")).rows[0].at.toISOString(),code="a".repeat(40),proof=generateKeyPairSync("ed25519");
  const prepared=p7&&!witnessed&&horizon==="T-6h"?await (async()=>{
   const member=(await admin.query("SELECT * FROM clean.flight_population WHERE analytic_identity_id=$1 AND population_query_id=$2",[flight,qid2])).rows[0];
   const expiry=(await admin.query("SELECT source_expires_at_utc FROM clean.phase5_fids_original_binding_v39 WHERE population_query_id=$1",[qid2])).rows[0].source_expires_at_utc.toISOString();
   const actual=recomputeP7ExactSelectedFeatures(p,p.reviewedSupplementalFeatureBundle!,{normalizedMember:member,observedDbClockUtc:issued,sourceExpiresAtUtc:expiry},content);
   const fields=p7!.separatelyVerifiedFields.map(field=>({field,selectedFeatureSha256:phase7SelectedFeatureDigest(actual.privateSelectedFeatures.find(f=>f.featureName===field)!),independentEvidenceSha256:sha("CI independent "+field)}));
   const fragment=preparePhase7BoundPreFragment({...p7!,manifestSha256:manifest,rightsSha256:rights,queryDigestSha256:q2,runDayIndex,selectedNativeTUtc:p.selectedTNativeUtc,cutoffUtc:iso(ownCutoff),issuedAtUtc:issued,sourceExpiresAtUtc:expiry,horizon,features:actual.privateSelectedFeatures},issued);
   return {fields,fragment};
  })():undefined;
  const policy=prepared?p7!.reviewSha256:sha("CI proof policy");
  const proofEnv={P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256:policy,P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:createHash("sha256").update(proof.publicKey.export({type:"spki",format:"der"})).digest("hex"),P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64:Buffer.from(proof.publicKey.export({type:"spki",format:"pem"})).toString("base64")};
  const proofValue={schema:"v39.phase7.separate-pre-field-proof.v1",manifestSha256:manifest,rightsSha256:rights,policySha256:policy,permitSha256:hashPhase7DurableCandidate(p),issuedAtUtc:issued,validUntilUtc:iso(ownCutoff),fields:prepared?.fields??[],...(prepared?{preparedFragment:{packetId:prepared.fragment.packetId,rowId:prepared.fragment.rowId,packetSha256:prepared.fragment.packetSha256}}:{})};
  const makeWire=(v:unknown)=>{const raw=Buffer.from(JSON.stringify(v));return {payloadBase64:raw.toString("base64"),signatureBase64:sign(null,raw,proof.privateKey).toString("base64")}};
  const wire=makeWire(proofValue);
  expect(verifyPhase7SignedPreFieldProof(proofEnv,p,policy,prepared?p7!.dispositions:[],wire).permitSha256).toBe(hashPhase7DurableCandidate(p));
  const bytes=Buffer.from(JSON.stringify({schema:witnessed?"v39.phase5.github-conditional-witnessed-later-pre-reviewed.v1":"v39.phase5.github-conditional-standalone-later-pre-asof-reviewed.v1",reviewedCodeSha:code,reviewArtifactSha256:sha("CI review artifact"),independentlyReviewedConditionalScheduleServiceAndSourceAttested:true,reviewedConditionalProtocolSha256:protocol,prePermit:p,phase7FieldProof:wire})),packetSha=sha(bytes.toString("utf8")),path="data-collection/phase5/frozen/conditional_ci_packet.json",sourcePath="data-collection/phase5/frozen/conditional_ci_source.json",registryPath="data-collection/phase5/frozen/conditional_ci_registry.json";
  const source:P5SignedSourceBatchRegistry={schema:"v39.phase5.signed-per-day-source-batch-readonly.v1",manifestSha256:manifest,runDayIndex,entries:[{filePath:"data-collection/phase5/frozen/conditional_ci_query.json",expectedPacketSha256:sha("CI source packet"),expectedQueryDigestSha256:q2}]};
  const sourceRaw=Buffer.from(JSON.stringify(source)),sourceSha=sha(sourceRaw.toString("utf8")),reg:P5SignedLaterPreDayRegistry={schema:"v39.phase5.signed-later-pre-day-registry.v1",manifestSha256:manifest,reviewedCodeSha:code,sourceDayRegistryFilePath:sourcePath,sourceDayRegistrySha256:sourceSha,runDayIndex,shardIndex:1,entries:[{filePath:path,expectedPacketSha256:packetSha,expectedQueryDigestSha256:q2,expectedFlightInstanceId:flight,expectedHorizon:horizon,expectedSelectedTNativeUtc:p.selectedTNativeUtc,expectedSourcePopulationQueryId:qid2,...(witness?{expectedT24ReceiptSha256:witness.receiptSha256}:{})}]};
  const regRaw=Buffer.from(JSON.stringify(reg)),regSha=sha(regRaw.toString("utf8")),conditionalPreScope={protocolSha256:protocol,externalContentUseReviewSha256:content};
  const pins={registryFilePath:registryPath,expectedRegistrySha256:regSha,expectedSourceDayRegistrySha256:sourceSha,expectedManifestSha256:manifest,expectedApprovedMainSha:code,expectedRunDayIndex:runDayIndex,expectedReleaseSha256:h("5"),expectedRightsSha256:rights,conditionalPreScope,...(!witnessed?{independentlyApprovedStandaloneProtocolSha256:standalone}:{})};
  if(!witnessed)expect(()=>verifyP5SignedLaterPreDayRegistry(regRaw,reg,sourceRaw,source,{...pins,independentlyApprovedStandaloneProtocolSha256:undefined},()=>bytes)).toThrow("MISSING_SIGNED_INDEPENDENT_STANDALONE_REVIEW");
  if(witnessed){
    const wrongReg={...reg,entries:reg.entries.map(e=>({...e,expectedT24ReceiptSha256:sha("wrong witness digest")}))},wrongRaw=Buffer.from(JSON.stringify(wrongReg));
    expect(()=>verifyP5SignedLaterPreDayRegistry(wrongRaw,wrongReg,sourceRaw,source,{...pins,expectedRegistrySha256:sha(wrongRaw.toString("utf8"))},()=>bytes)).toThrow("T24_WITNESS_RECEIPT_NOT_BOUND_TO_SIGNED_REGISTRY");
   }
   const verified=verifyP5SignedLaterPreDayRegistry(regRaw,reg,sourceRaw,source,pins,()=>bytes);
  const roster:P5CdFrozenRoster={schema:"v39.phase5.cd-existing-signed-pre-packet-roster.v1",reviewedCodeSha:code,manifestSha256:manifest,rightsSha256:rights,entries:verified.entries.map(x=>({filePath:x.filePath,packetSha256:x.packetSha256}))},rr=Buffer.from(JSON.stringify(roster));
  const packets=verifyP5CdFrozenRoster(rr,roster,verified.entries,{schema:"v39.phase5.cd-gh-pre-explicit-release.v1",releaseMode:"PHASE6_APPROVED",approvedCodeSha:code,rosterSha256:sha(rr.toString("utf8")),manifestSha256:manifest,rightsSha256:rights,conditionalPreScope,...(!witnessed?{independentlyApprovedStandaloneProtocolSha256:standalone}:{}),stop:false,providerCalls:0,scientificFreezeEstablishedByThisFunction:false});
  const entry=packets.get(packetSha)!;expect(entry.permit).toEqual(p);
  const prep=new Pool({connectionString:"postgresql://phase5_p30_prepare_login_20261107:ci-only@localhost:5432/neondb?sslmode=disable",max:1});
  try{const c=await prep.connect();try{
   await c.query("SET ROLE phase5_fids_prepare_prod_20261107");
   const oldSql="SELECT clean.phase5_cd_register_source_flight_v39($1,$2,$3,$4,$5::timestamptz,$6,$7,$8,$9,$10) AS task_id";
   const args=makeP5CdV0091RegisterArgs(p,packetSha);
   if(witnessed){
    // Old native/standalone signature stays strict even when a genuine
    // witness exists. Only an explicit reviewed receipt selects V0114.
    await expect(c.query(oldSql,args)).rejects.toThrow("P5_CD_V0091_SOURCE_MEMBER_NOT_NATIVE_OPERATING_LEG");
    const exact=makeP5CdReviewedSourceRegistrationCall(p,packetSha,"REGISTER");
    const rehash=(delta:Record<string,unknown>)=>{const r={...witness!,...delta};return {...r,receiptSha256:digestP5Stage24ReviewedReceipt(r as P5Stage24ReviewedT24Receipt)};};
    const malformed=[null,[],{...witness!,snapshotId:[witness!.snapshotId]},{...witness!,snapshotId:Number(witness!.snapshotId)},
     {...witness!,unexpected:true},{...witness!,receiptSha256:sha("incorrect receipt digest")},
     rehash({snapshotId:"999999999999999999"}),rehash({flightInstanceId:"leg:g5a:"+sha("wrong service")}),
     rehash({selectedTNativeUtc:iso(t.getTime()+60000)}),rehash({frozenT24CutoffUtc:iso(t.getTime()-86400000+1)}),
     rehash({t24OriginalFidsSha256:sha("wrong T24 original")}),rehash({t24SourceQueryDigestSha256:sha("wrong T24 query")}),
     rehash({t24FrameSha256:sha("wrong T24 frame")}),rehash({t24ConfigSha256:sha("wrong T24 config")}),
     rehash({expectedSelectedTVersion:"wrong-version"}),rehash({witnessDbObservedAtUtc:iso(t.getTime()-86400000-181000)}),
     rehash({stage17PostCommitReadbackAtUtc:iso(t.getTime()-86400000)})];
    for(const receipt of malformed)
     await expect(c.query(exact.sql,[...args,JSON.stringify(receipt)])).rejects.toThrow(/P5B_V0114_/);
    const wrongRights=[...exact.args];wrongRights[8]=sha("wrong rights");
    await expect(c.query(exact.sql,wrongRights)).rejects.toThrow("P5B_V0114_PERSISTED_T24_WITNESS_MISMATCH");
    const stale=[...exact.args];stale[9]=1;
    await expect(c.query(exact.sql,stale)).rejects.toThrow("P5_CD_V0091_REAL_SOURCE_OR_FRAME_TIME_NOT_QUALIFIED");
    const wrongOriginal=[...exact.args];wrongOriginal[7]=sha("wrong current original");
    await expect(c.query(exact.sql,wrongOriginal)).rejects.toThrow("P5_CD_V0091_REAL_SOURCE_OR_FRAME_TIME_NOT_QUALIFIED");
    const guards=()=>admin.query("SELECT c.relname,t.tgname,t.tgenabled FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid WHERE t.tgname IN ('trg_flight_population_fids_immutable','trg_fids_query_response_immutable') ORDER BY t.tgname");
    const constraints=()=>admin.query("SELECT c.relname,k.conname,k.convalidated,pg_get_constraintdef(k.oid) AS definition FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid WHERE k.conrelid IN ('clean.flight_population'::regclass,'clean.fids_query_response'::regclass) AND k.contype='c' ORDER BY c.relname,k.conname");
    const originalGuards=(await guards()).rows,originalConstraints=(await constraints()).rows;
    // Corrupt-state refusal tests only, inside a disposable admin rollback.
    // Reenable the immutable UPDATE trigger before calling the real
    // restricted admission; retain every CHECK throughout. NULL member
    // response/availability/role are already forbidden by fids_complete.
    for(const bad of [
     {table:"flight_population",trigger:"trg_flight_population_fids_immutable",column:"canonical_flight_instance_id",value:null},
     {table:"flight_population",trigger:"trg_flight_population_fids_immutable",column:"dep_airport_icao",value:null},
     {table:"flight_population",trigger:"trg_flight_population_fids_immutable",column:"dep_scheduled_utc",value:end},
     {table:"flight_population",trigger:"trg_flight_population_fids_immutable",column:"available_at",value:new Date(ownCutoff+1000)},
     {table:"fids_query_response",trigger:"trg_fids_query_response_immutable",column:"response_hash",value:null}
    ]){
     const corrupt=await admin.connect();
     try{
      await corrupt.query("BEGIN");
      await corrupt.query("ALTER TABLE clean."+bad.table+" DISABLE TRIGGER "+bad.trigger);
      const changed=await corrupt.query("UPDATE clean."+bad.table+" SET "+bad.column+"=$1 WHERE population_query_id=$2::uuid"+
       (bad.table==="flight_population"?" AND analytic_identity_id=$3":"")+" RETURNING "+bad.column+" AS poisoned",bad.table==="flight_population"?[bad.value,qid2,flight]:[bad.value,qid2]);
      expect(changed.rowCount).toBe(1);expect(changed.rows[0].poisoned).toEqual(bad.value);
      await corrupt.query("ALTER TABLE clean."+bad.table+" ENABLE TRIGGER "+bad.trigger);
      await corrupt.query("SET LOCAL ROLE phase5_fids_prepare_prod_20261107");
      await expect(corrupt.query(exact.sql,exact.args)).rejects.toThrow(bad.table==="flight_population"?
       "P5_CD_V0091_SOURCE_MEMBER_NOT_NATIVE_OPERATING_LEG":"P5_CD_V0091_REAL_SOURCE_OR_FRAME_TIME_NOT_QUALIFIED");
     }finally{await corrupt.query("ROLLBACK");corrupt.release();}
    }
    const ambiguous=await admin.connect();
    try{
     await ambiguous.query("BEGIN");
     const added=await ambiguous.query("INSERT INTO clean.flight_snapshots(flight_instance_id,prediction_state,horizon,prediction_cutoff_utc,selected_t_milestone_utc,selected_t_version,population_query_id,fids_response_hash,frame_hash,config_hash,builder_version,created_at) SELECT flight_instance_id,prediction_state,horizon,prediction_cutoff_utc-interval '1 minute',selected_t_milestone_utc-interval '1 minute',selected_t_version,population_query_id,fids_response_hash,frame_hash,config_hash,'historical-ci-ambiguous',created_at FROM clean.flight_snapshots WHERE id=$1::bigint RETURNING id",[witness!.snapshotId]);
     expect(added.rowCount).toBe(1);
     await ambiguous.query("SET LOCAL ROLE phase5_fids_prepare_prod_20261107");
     await expect(ambiguous.query(exact.sql,exact.args)).rejects.toThrow("P5B_V0114_PERSISTED_T24_WITNESS_MISMATCH");
    }finally{await ambiguous.query("ROLLBACK");ambiguous.release();}
    expect((await guards()).rows).toEqual(originalGuards);expect((await constraints()).rows).toEqual(originalConstraints);
    expect((await admin.query("SELECT count(*)::int n FROM clean.flight_snapshots WHERE flight_instance_id=$1 AND horizon='T-24h'",[flight])).rows[0].n).toBe(1);
    expect((await admin.query("SELECT count(*)::int n FROM clean.phase5_cd_pre_task_v39 WHERE flight_instance_id=$1",[flight])).rows[0].n).toBe(0);
   }else{
    const shifted=[...args];shifted[4]=iso(t.getTime()+60000);
    await expect(c.query(oldSql,shifted)).rejects.toThrow("P5_CD_V0091_SOURCE_MEMBER_NOT_NATIVE_OPERATING_LEG");
   }
   expect((await executeP6PrivateEnrollmentBatch(c,[{entry,cutoff:ownCutoff}])).newlyRegistered).toBe(1);
   expect((await executeP6PrivateEnrollmentBatch(c,[{entry,cutoff:ownCutoff}])).alreadyRegistered).toBe(1);
   // The exact existing task would reject this wrong packet if ENSURE were
   // evaluated. Prove the MATERIALIZED clock + CASE short-circuit with the
   // actual restricted PG16 role and both original function overloads.
   const realClock=(await c.query("SELECT clock_timestamp() AS now")).rows[0].now as Date;
   expect(await executeP6PrivateEnrollmentBatch(c,[{entry:{...entry,packetSha256:sha("must not execute expired gate")},cutoff:realClock.getTime()}]))
    .toEqual({newlyRegistered:0,alreadyRegistered:0,expiredBeforeEnrollment:1,timeBoundDeferred:0});
   if(witnessed){
    const exact=makeP5CdReviewedSourceRegistrationCall(p,packetSha,"ENSURE");
    await expect(c.query(exact.sql,[...args,JSON.stringify({...witness!,receiptSha256:sha("invalid replay receipt")})])).rejects.toThrow("P5B_V0114_REVIEWED_RECEIPT_DIGEST");
    const changed={...witness!,t24SourceQueryDigestSha256:sha("changed replay anchor")};
    await expect(c.query(exact.sql,[...args,JSON.stringify({...changed,receiptSha256:digestP5Stage24ReviewedReceipt(changed)})])).rejects.toThrow("P5B_V0114_PERSISTED_T24_WITNESS_MISMATCH");
   }
   await expect(executeP6PrivateEnrollmentBatch(c,[{entry:{...entry,packetSha256:sha("different signed packet")},cutoff:ownCutoff}])).rejects.toThrow("P6_V0100_EXISTING_TASK_IDENTITY_OR_PACKET_CONFLICT");
  }finally{c.release(true);}}finally{await prep.end();}
  const claimed=(await admin.query("SELECT * FROM clean.phase5_cd_claim_due_v39('ci-conditional-later',1,90)")).rows;
  expect(claimed).toHaveLength(1);const c=claimed[0];expect(c.packet_sha256).toBe(packetSha);
  expect((await admin.query("SELECT clean.phase5_cd_mark_write_started_v39($1::bigint,$2,$3::bigint) ok",[c.task_id,c.lease_owner,c.lease_generation])).rows[0].ok).toBe(true);
  const fence={taskId:String(c.task_id),owner:String(c.lease_owner),generation:String(c.lease_generation),packetSha256:packetSha};
  process.env.V39_P5_E_SUPPLEMENT_CI="1";
  const oldProofEnv=Object.fromEntries(Object.keys(proofEnv).map(k=>[k,process.env[k]]));
  if(prepared)Object.assign(process.env,proofEnv);
  try{
   const options={realV0088QueueFenceCi:fence,amendmentENativeRouteBoundCi:true as const};
   if(!witnessed)await expect(persistP5V0079SingleBoundFlightPre(writer,p,options)).rejects.toThrow("MISSING_SIGNED_INDEPENDENT_STANDALONE_REVIEW");
   else{
    await expect(persistP5V0079SingleBoundFlightPre(writer,{...p,reviewedT24WitnessReceipt:undefined},options)).rejects.toThrow("LATER_HORIZON_REQUIRES_DURABLE_T24_AFTER_COMMIT_WITNESS");
    const wrong={...witness!,t24OriginalFidsSha256:sha("wrong historical original")};
    await expect(persistP5V0079SingleBoundFlightPre(writer,{...p,reviewedT24WitnessReceipt:{...wrong,receiptSha256:digestP5Stage24ReviewedReceipt(wrong)}},options)).rejects.toThrow("PERSISTED_T24_WITNESS_ORIGINAL_T_CHANGED");
   }
   const laterApproval=witnessed?{}:{independentlyApprovedStandaloneProtocolSha256:standalone};
   const fragmentsBefore=p7?(await admin.query("SELECT count(*)::int n FROM phase7_private.pre_fragment_v39")).rows[0].n:0;
   if(p7){
    // Reject before the snapshot INSERT, not merely by rolling it back.
    // Sequence allocation is nontransactional and would expose an attempted insert.
    const sequenceSql="SELECT pg_sequence_last_value(pg_get_serial_sequence('clean.flight_snapshots','id')::regclass)::text AS value";
    const sequenceBefore=(await admin.query(sequenceSql)).rows[0].value;
    expect(sequenceBefore).not.toBeNull();
    await expect(persistP5V0079SingleBoundFlightPre(writer,entry.permit,{...options,...laterApproval,phase7PrePreservation:{...p7,separatelyVerifiedFields:[]}})).rejects.toThrow(/unpreserved-present-field/);
    expect((await admin.query(sequenceSql)).rows[0].value).toBe(sequenceBefore);
    expect((await admin.query("SELECT count(*)::int n FROM clean.flight_snapshots WHERE flight_instance_id=$1 AND horizon=$2",[flight,horizon])).rows[0].n).toBe(0);
    expect((await admin.query("SELECT count(*)::int n FROM phase7_private.pre_fragment_v39")).rows[0].n).toBe(fragmentsBefore);
   }
   if(prepared){
    const bad=makeWire({...proofValue,preparedFragment:{...proofValue.preparedFragment!,packetSha256:sha("wrong reviewed derived bytes")}});
    await expect(persistP5V0079SingleBoundFlightPre(writer,entry.permit,{...options,...laterApproval,phase7PrePreservation:{...p7!,signedSeparateFieldProof:bad}})).rejects.toThrow("prepared-fragment-drift");
    expect((await admin.query("SELECT count(*)::int n FROM clean.flight_snapshots WHERE flight_instance_id=$1 AND horizon=$2",[flight,horizon])).rows[0].n).toBe(0);
   }
   const saved=await persistP5V0079SingleBoundFlightPre(writer,entry.permit,{...options,...laterApproval,...(p7?{phase7PrePreservation:{...p7,...(prepared?{signedSeparateFieldProof:entry.phase7FieldProof}:{})}}:{})});
   if(prepared){
    const z=(await admin.query("SELECT f.packet_bytes,f.packet_sha256,f.row_id::text AS row_id FROM phase7_private.pre_fragment_v39 f JOIN phase7_private.pre_source_link_v39 l ON l.row_id=f.row_id WHERE l.snapshot_id=$1",[saved.committedSnapshotId])).rows;
    expect(z).toEqual([{packet_bytes:Buffer.from(prepared.fragment.bytes),packet_sha256:prepared.fragment.packetSha256,row_id:prepared.fragment.rowId}]);
   }
   expect(saved).toMatchObject({horizon,identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",conditionalServiceCertifiedPhysicalLeg:false,authenticPersistedT24WitnessAnchoredForLaterHorizon:witnessed,missingT24ExplicitlyRecordedWithoutBackfill:!witnessed,postCommitDatabaseReadbackVerified:true,preSnapshotsInserted:1,providerCalls:0,...(p7?{phase7DerivedPreFragmentIndependentlyVerified:true}:{})});
   expect((await admin.query("SELECT clean.phase5_cd_ack_verified_v39($1::bigint,$2,$3::bigint,$4::bigint,$5) ok",[c.task_id,c.lease_owner,c.lease_generation,saved.committedSnapshotId,sha("CI conditional ACK "+horizon)])).rows[0].ok).toBe(true);
   const queued=(await admin.query("SELECT state,verified_snapshot_id::text AS snapshot,selected_native_t_utc,prediction_cutoff_utc FROM clean.phase5_cd_pre_task_v39 WHERE task_id=$1",[c.task_id])).rows[0];
   expect(queued).toEqual({state:"VERIFIED_ON_TIME",snapshot:saved.committedSnapshotId,selected_native_t_utc:t,prediction_cutoff_utc:new Date(ownCutoff)});
   const snapshots=(await admin.query("SELECT horizon,selected_t_milestone_utc,prediction_cutoff_utc,features_json FROM clean.flight_snapshots WHERE flight_instance_id=$1 AND horizon=$2",[flight,horizon])).rows;
   expect(snapshots).toEqual([{horizon,selected_t_milestone_utc:t,prediction_cutoff_utc:new Date(ownCutoff),features_json:[{name:"origin_icao",value:"WSSS"},{name:"destination_icao",value:"YSSY"},{name:"reported_pre_departure_status",value:"Boarding"}]}]);
   if(witnessed){
    // Independent persisted readback, not the permit or fixture object.
    // The synthetic original's own decoded-body integrity stays bound.
    const current=(await admin.query(
     "SELECT p.dep_scheduled_utc,r.raw_payload->'originalDecodedEntityBodyEvidence' AS body_evidence,b.decoded_original_body_sha256"+
     " FROM clean.flight_population p JOIN clean.fids_query_response r ON r.population_query_id=p.population_query_id"+
     " JOIN clean.phase5_fids_original_binding_v39 b ON b.population_query_id=r.population_query_id"+
     " WHERE p.analytic_identity_id=$1 AND p.population_query_id=$2",[flight,qid2])).rows;
    expect(current).toHaveLength(1);
    const observed=current[0],decoded=Buffer.from(observed.body_evidence.bodyBase64,"base64");
    expect(observed.body_evidence.bodyLengthBytes).toBe(decoded.length);
    expect(sha(decoded.toString("utf8"))).toBe(bodyHash);
    expect(observed.body_evidence.bodySha256).toBe(bodyHash);expect(observed.decoded_original_body_sha256).toBe(bodyHash);
    expect(JSON.parse(decoded.toString("utf8")).departures[0].departure.scheduledTime.utc).toBe(observed.dep_scheduled_utc.toISOString());
    expect(observed.dep_scheduled_utc.toISOString()).toBe(reportedT.toISOString());
    expect(observed.dep_scheduled_utc.getTime()-snapshots[0].selected_t_milestone_utc.getTime()).toBe(15*60_000);
    expect(observed.dep_scheduled_utc.getTime()).toBeLessThan(end.getTime());
    expect(queued.selected_native_t_utc.toISOString()).toBe(witness!.selectedTNativeUtc);
   }
   expect((await admin.query("SELECT count(*)::int n FROM clean.phase5_t24_postcommit_witness_v39 WHERE flight_instance_id=$1",[flight])).rows[0].n).toBe(Number(witnessed));
   if(process.env.V39_P5B_CONDITIONAL_POST_T6_CI==="1"&&horizon==="T-6h"){
    const source=new Pool({connectionString:"postgresql://phase5_p5_source_login_20261108:ci-only@localhost:5432/neondb?sslmode=disable",max:1});
    const scoped={connect:async()=>{const db=await source.connect();try{await db.query("SET ROLE phase5_fids_source_prod_20261107");return db;}catch(e){db.release(true);throw e;}}};
    const scope={manifestSha256:manifest,runDayIndex,airportIcao:"WSSS",reviewedFrameSha256:p.reviewedFrameSha256,
     queryDigestSha256:q2,rightsSha256:rights,protocolSha256:protocol,releaseSha256:h("5"),providerContractSha256:contract,
     slot:"MID_A",serviceWindowStartUtc:t.toISOString(),serviceWindowEndUtc:end.toISOString(),
     cohortStartUtc:iso(Math.floor(t.getTime()/60000)*60000),
     candidates:[{flightInstanceId:flight,expectedSelectedTNativeUtc:t.toISOString(),expectedPacketSha256:packetSha,boundSourceQueryDigests:[q2]}]};
    try{
     const actual=await auditP5ConditionalPostActualT6Batch(scoped,scope);
     expect(actual).toMatchObject({status:"ACTUAL_CONDITIONAL_T6_POST_CANDIDATE_BATCH_NO_GO",eligibleCount:1,independentT24WitnessVerified:false,packetBAnchorVerified:false,providerCalls:0,databaseWrites:0,phase6PaidGo:false});
     expect(actual.privateDecisions[0]).toMatchObject({snapshotId:saved.committedSnapshotId,originalPopulationQueryId:qid2,
      originalSourceResponseSha256:response,selectedScheduledDepartureUtc:t.toISOString(),reportedScheduledDepartureUtc:reportedT.toISOString(),
      predictionCutoffUtc:iso(ownCutoff),assessmentWatermarkUtc:iso(t.getTime()+7200000)});
     expect(JSON.stringify(actual)).not.toContain(flight);
     for(const altered of [{...scope,protocolSha256:sha("wrong conditional marker")},{...scope,rightsSha256:sha("wrong rights")},
      {...scope,slot:"HUB"},{...scope,queryDigestSha256:sha("wrong query"),candidates:[{...scope.candidates[0],boundSourceQueryDigests:[sha("wrong query")]}]}])
       expect((await auditP5ConditionalPostActualT6Batch(scoped,altered)).eligibleCount).toBe(0);
     await expect(auditP5ConditionalPostActualT6Batch(admin,scope)).rejects.toThrow("CONDITIONAL_POST_T6_RESTRICTED_SOURCE_SESSION");
     console.log("I147_T143_REAL_RESTRICTED_CONDITIONAL_POST_T6_READER_PASS");
     if(p7&&p7Scoped){
      const input={reader:p7Scoped,readerRole:P7SCOPED,contract:p7.contract,profile:p7.profile,
       scope:{independentConditionalPostPreservationReadApproved:true as const,existingPaidDispatchApproved:false as const,
        noProviderCredentialsInAudit:true as const,manifestSha256:manifest,rightsSha256:rights,
        expectedContractSha256:hashPhase7DurableCandidate(p7.contract),expectedProfileSha256:hashPhase7DurableCandidate(p7.profile)}};
      // Exact conditional reader readiness is required even when the source
      // has no eligible PRE. A native-only or owner connection is not enough.
      await expect(preflightPhase7ConditionalT6ScopedReader(p7Scoped,P7SCOPED,p7.contract)).resolves.toMatch(/^\d{4}-/);
      const emptyScope={...scope,candidates:[{...scope.candidates[0],flightInstanceId:"leg:g5a:"+sha("no actual PRE for conditional scoped-reader preflight")}]};
      const empty=await readP6ConditionalPostT6PreservationBatch(scoped,emptyScope,input);
      expect(empty).toMatchObject({candidateCount:1,sourceEligibleCount:0,verifiedPacketBGroupCount:0,unavailableCount:1,signedPacketCommitVerified:false,phase6PaidGo:false});
      await expect(readP6ConditionalPostT6PreservationBatch(scoped,emptyScope,{...input,reader:admin})).rejects.toThrow("READER_SCOPE_OR_CLOCK");
      const verified=await readP6ConditionalPostT6PreservationBatch(scoped,scope,input);
      expect(verified).toMatchObject({status:"ACTUAL_CONDITIONAL_POST_T6_AND_PACKET_B_GROUP_READ_NO_GO",candidateCount:1,
       verifiedPacketBGroupCount:1,unavailableCount:0,independentT24WitnessVerified:false,postIssuerCommissioned:false,
       physicalGateOutCertified:false,signedPacketCommitVerified:true,verifiedTaskPacketBindingCount:1,providerCalls:0,databaseWrites:0,postPacketsIssued:0,phase6PaidGo:false});
      expect(verified.privateDecisions[0].anchor).toMatchObject({snapshotId:saved.committedSnapshotId,flightInstanceId:flight,
       selectedNativeTUtc:t.toISOString(),sourceResponseSha256:response});
      expect(verified.privateDecisions[0].fragments.some(f=>f.packet.rows[0].horizon==="T-6h")).toBe(true);
      const taskProof=(await admin.query("SELECT packet_sha256,verified_receipt_sha256 FROM clean.phase5_cd_pre_task_v39 WHERE task_id=$1",[c.task_id])).rows[0];
      expect(taskProof.packet_sha256).toBe(packetSha);
      expect(verified.privateDecisions[0].verifiedTaskReceiptSha256).toBe(taskProof.verified_receipt_sha256);
      expect(JSON.stringify(verified)).not.toContain(taskProof.verified_receipt_sha256);
      await expect(readP6ConditionalPostT6PreservationBatch(scoped,{...scope,candidates:[{...scope.candidates[0],expectedPacketSha256:sha("wrong signed packet for same actual snapshot")}]},input)).rejects.toThrow("SIGNED_TASK_PACKET_OR_RECEIPT_MISMATCH");
      const census=async()=>{
       const c=await admin.connect();
       try{await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
        const meta=await readStudyPreservationMetadata(c,manifest);
        expect(JSON.stringify(meta)).not.toContain(flight);expect(JSON.stringify(meta)).not.toContain(qid2);
        expect(meta.trainingEligibilityCertified).toBe(false);
        return meta.cells.find((x:{day:number;horizon:string})=>x.day===runDayIndex&&x.horizon==="T-6h");
       }finally{await c.query("ROLLBACK");c.release();}
      };
      const preservedBefore=await census();expect(preservedBefore?.livePacketBMetadataLinks).toBeGreaterThanOrEqual(1);
      // Execute the new owner pilot's exact aggregate readback SQL against
      // the actual committed restricted Stage14/V0087/P7 fixture. Only the
      // fixture's manifest/window differ; the CLI pins exact Day5 or Day8.
      const pilotCensus=async()=>{
       const owner=await admin.connect();
       try{await owner.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
        const rows=(await owner.query(PILOT_PRESERVATION_SQL,[manifest,horizon,dispatch.toISOString(),runDayIndex])).rows;
        expect(rows).toHaveLength(1);expect(rows[0].query_digest).toBe(q2);
        return rows[0];
       }finally{await owner.query("ROLLBACK");owner.release();}
      };
      const pilotBefore=await pilotCensus();
      expect(pilotBefore).toMatchObject({reserved:true,reserved_units:2,bound:true,timely_bound:true,
       pre_rows:1,cutoff_safe_pre_rows:1,verified_pre_rows:1,durable_packet_b_rows:1,conditional_packet_b_rows:1,bound_member_observations:1,witnessed_packet_b_rows:0,uncertain_rows:0});
      expect(pilotBefore.evidence_expires_at_utc).toBeInstanceOf(Date);
      let postSettlementCensus:(()=>Promise<{anchor:Record<string,unknown>;derived:Record<string,unknown>}>)|undefined;
      if(witnessed&&process.env.V39_P5B_CONDITIONAL_POST_WITNESS_CI==="1"){
       // T154 is an exact SQL/retained-byte integration fixture. The T6 row
       // above comes from the actual restricted Stage14 commit. The earlier
       // T24 derived row and conditional bundle below are explicitly synthetic
       // prerequisites, validated by the deployed bundle validator; no claim
       // that this fixture waited real T24/T6/POST clocks or called a provider.
       const fragment=verified.privateDecisions[0].fragments.find(f=>f.packet.rows[0].horizon==="T-6h")!;
       const t24Row={...fragment.packet.rows[0],releaseRowId:randomUUID(),horizon:"T-24h" as const};
       const t24Packet=createPhase7DerivedReleasePacket(p7.contract,[t24Row]);
       const t24Bytes=serializePhase7DerivedReleasePacket(p7.contract,t24Packet);
       await admin.query("INSERT INTO phase7_private.pre_fragment_v39(row_id,group_id,horizon,cohort_bucket,split,contract_sha256,profile_sha256,research_expiry_utc,packet_sha256,packet_bytes) VALUES($1,$2,'T-24h',$3,$4,$5,$6,$7,$8,$9)",
        [t24Row.releaseRowId,fragment.groupId,t24Row.cohortBucket,t24Row.split,fragment.contractSha256,fragment.profileSha256,p7.contract.researchExpiryUtc,sha(t24Bytes),Buffer.from(t24Bytes)]);
       const conditionalPolicy=sha("T154 synthetic conditional policy");
       const packet=createPhase7DerivedReleasePacket(p7.contract,[t24Row,fragment.packet.rows[0]].map(r=>({...r,censoring:"censored" as const,qualityFlags:r.qualityFlags|P7_NO_VERIFIED_LABEL})),fragment.groupId as `${string}-${string}-${string}-${string}-${string}`);
       const packetDigest=sha(serializePhase7DerivedReleasePacket(p7.contract,packet));
       const bundle:P7ConditionalScheduleBundle={schema:"v39.phase7.conditional-schedule-derived-bundle.v1",packet,
        paired:{schema:"v39.phase7.paired-derived-association-reviewed.v1",packetSha256:packetDigest,reviewEvidenceSha256:sha("T154 synthetic association"),
         groups:[{groupId:fragment.groupId,split:t24Row.split,rows:packet.rows.map(r=>({horizon:r.horizon,releaseRowId:r.releaseRowId}))}],sourceMappingPersisted:false,approvedForUse:true},
        conditional:{schema:"v39.phase7.conditional-schedule-target.v1",policySha256:conditionalPolicy,derivedPacketSha256:packetDigest,
         targetName:"provider_schedule_revision_abs_ge_15_min",primaryHorizon:"T-6h",assessment:"FIRST_T_PLUS_2H",physicalGateOutCertified:false,
         rows:[{releaseRowId:fragment.packet.rows[0].releaseRowId,value:0,censoring:"observed"}]}};
       const durable=validateP7ConditionalScheduleBundle(p7.contract,bundle);
       const frozenDay8Scope=runDayIndex===8?readProspectivePilotScope("T-6h",undefined,8):null;
       if(frozenDay8Scope){
        expect(frozenDay8Scope.planSha256).toBe("5827f74d34db031728ad29b2ea1a98dd548affc82aeb234a4b2993ace5a16dfb");
        // Calendar fixtures retain the immutable public plan's actual start.
        // The restricted Stage14 fixture above intentionally uses prospective
        // CI clocks; it does not pretend a real Day8 provider run occurred.
        for(const day of [5,8]){
         const frozen=readProspectivePilotScope("T-6h",undefined,day);
         await admin.query("INSERT INTO clean.adb_phase6_calendar_day(run_day_index,budget_day_id,calendar_hash,config_hash,date_utc,utc_slot,time_class,window_shape,evaluation_partition,draw_type,slot_regions,anchor_icao,frozen_draw_seed,scheduled_start_utc,active_duration_minutes,frame_hash) VALUES($1,$2,$3,$4,$5::date,'04:00','CI_ONLY',$6,'train','NEW_TEMPLATE',$7::jsonb,'WSSS','CI_ONLY_T161',$8::timestamptz,240,$9)",
          [day,"CI_ONLY_T161_DAY"+day,sha("T161 synthetic calendar"),h("2"),frozen.serviceStartUtc.slice(0,10),day===8?"2x2h":"4h",JSON.stringify({HUB:"CI",MID_A:"CI",MID_B:"CI",REGIONAL:"CI"}),frozen.serviceStartUtc,h("3")]);
        }
       }
       postSettlementCensus=async()=>{
        const owner=new Client({connectionString:"postgresql://neondb_owner:ci-only-day-real@localhost:5432/neondb?sslmode=disable"});await owner.connect();
        try{
         await owner.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
         const who=(await owner.query("SELECT current_user actor,session_user login,current_setting('transaction_read_only') ro,clock_timestamp() at")).rows[0];
         expect(who).toMatchObject({actor:"neondb_owner",login:"neondb_owner",ro:"on"});
         if(frozenDay8Scope){
          expect((await owner.query("SELECT rolsuper FROM pg_roles WHERE rolname=current_user")).rows[0].rolsuper).toBe(false);
          const calendar=(await owner.query(CONDITIONAL_PILOT_CALENDAR_DAY_SQL,[runDayIndex])).rows;
          expect(calendar).toHaveLength(1);expect(calendar[0].scheduled_start_utc.toISOString()).toBe(frozenDay8Scope.serviceStartUtc);
          expect(calendar[0].calendar_hash).toBe(sha("T161 synthetic calendar"));
          const wrongCalendar=(await owner.query(CONDITIONAL_PILOT_CALENDAR_DAY_SQL,[5])).rows;
          expect(wrongCalendar).toHaveLength(1);expect(wrongCalendar[0].scheduled_start_utc.toISOString()).not.toBe(frozenDay8Scope.serviceStartUtc);
          expect((await owner.query(CONDITIONAL_PILOT_CALENDAR_DAY_SQL,[9])).rows).toHaveLength(0);
         }
         const args=[q2,packetSha,flight,t.toISOString(),p.reviewedFrameSha256,manifest,runDayIndex,dispatch.toISOString()];
         const anchors=(await owner.query(CONDITIONAL_PILOT_SETTLEMENT_ANCHOR_SQL,args)).rows;expect(anchors).toHaveLength(1);
         expect(anchors[0]).toMatchObject({query_digest:q2,source_run_id:"42363348763",source_retained:true,verified_task:true});
         const wrong=[...args];wrong[1]=sha("wrong original pre packet");const refused=(await owner.query(CONDITIONAL_PILOT_SETTLEMENT_ANCHOR_SQL,wrong)).rows;
         expect(refused).toHaveLength(1);expect(refused[0]).toMatchObject({verified_task:false,group_id:null});
         if(frozenDay8Scope){
          for(const wrongDay of [1,5,7,9]){const drift=[...args];drift[6]=wrongDay;expect((await owner.query(CONDITIONAL_PILOT_SETTLEMENT_ANCHOR_SQL,drift)).rows).toHaveLength(0);}
          const drift=[...args];drift[7]=iso(dispatch.getTime()+1);expect((await owner.query(CONDITIONAL_PILOT_SETTLEMENT_ANCHOR_SQL,drift)).rows).toHaveLength(0);
         }
         const rows=anchors[0].group_id?(await owner.query(CONDITIONAL_PILOT_DERIVED_GROUP_SQL,[[anchors[0].group_id],manifest])).rows:[];
         const derived=projectConditionalPilotDerivedGroup(rows,{day:runDayIndex,policySha256:conditionalPolicy,observedAtUtc:who.at.toISOString()});
         expect(JSON.stringify(derived)).not.toContain(fragment.groupId);expect(JSON.stringify(derived)).not.toContain(flight);
         return {anchor:anchors[0],derived};
        }finally{await owner.query("ROLLBACK");await owner.end();}
       };
       expect((await postSettlementCensus()).derived).toMatchObject({status:"CONDITIONAL_BUNDLE_NOT_PRESENT",durableConditionalBundleVerified:false,retainedPreRows:2});
       await admin.query("INSERT INTO phase7_private.derived_release_bundle_v39(packet_id,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes) VALUES($1,$2,$3,$4,$5,$6)",
        [durable.packetId,durable.bundleSha256,sha("T154 synthetic independently reviewed approval"),durable.rowCount,durable.researchExpiryUtc,Buffer.from(durable.bytes)]);
       expect((await postSettlementCensus()).derived).toMatchObject({status:"EXACT_RETAINED_CONDITIONAL_BUNDLE_VERIFIED",durableConditionalBundleVerified:true,retainedPreRows:2,conditionalObserved:1,physicalObserved:0,bodyHashesVerified:true});
       if(frozenDay8Scope){
        const owner=new Client({connectionString:"postgresql://neondb_owner:ci-only-day-real@localhost:5432/neondb?sslmode=disable"});await owner.connect();
        try{
         await owner.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
         expect((await owner.query(CONDITIONAL_PILOT_RETAINED_COHORT_SQL,[runDayIndex-1])).rows).toEqual([{group_id:fragment.groupId}]);
         for(const wrongCohort of [0,4,8])expect((await owner.query(CONDITIONAL_PILOT_RETAINED_COHORT_SQL,[wrongCohort])).rows.some(r=>r.group_id===fragment.groupId)).toBe(false);
         const actualRows=(await owner.query(CONDITIONAL_PILOT_DERIVED_GROUP_SQL,[[fragment.groupId],manifest])).rows;
         const at=(await owner.query("SELECT clock_timestamp() at")).rows[0].at.toISOString();
         expect(actualRows.every(r=>r.cohort_bucket===7)).toBe(true);
         expect(()=>projectConditionalPilotDerivedGroup(actualRows,{day:5,observedAtUtc:at})).toThrow("SETTLEMENT_EXACT_DERIVED_GROUP");
        }finally{await owner.query("ROLLBACK");await owner.end();}
        console.log("I164_T161_ACTUAL_RESTRICTED_DAY8_STAGE14_COHORT7_OWNER_SQL_PASS");
       }
       console.log("I157_T154_ACTUAL_OWNER_PG16_ORIGINAL_T6_LINK_AND_VALIDATED_CONDITIONAL_BYTES_PASS");
      }
      expect(JSON.stringify(verified)).not.toContain(flight);expect(JSON.stringify(verified)).not.toContain(response);
      const mixed=await readP6ConditionalPostT6PreservationBatch(scoped,{...scope,candidates:[...scope.candidates,{...scope.candidates[0],flightInstanceId:"leg:g5a:"+sha("absent same-frame CI flight")}]},input);
      expect(mixed).toMatchObject({candidateCount:2,sourceEligibleCount:1,verifiedPacketBGroupCount:1,unresolvedPacketBGroupCount:0,unavailableCount:1,phase6PaidGo:false});
      expect(mixed.privateDecisions.map(x=>x.flightInstanceId)).toEqual([flight]);
      // Real restricted custody and V0113 views on the same committed synthetic
      // T6 + Packet B. The historical T24 row is an explicitly CI-only
      // prerequisite; T074 separately proves the actual two-commit issuer.
      if(process.env.V39_P5B_CONDITIONAL_POST_WITNESS_CI==="1"){
       const pubLogin="phase6_private_publisher_login_ci_postwitness",readerLogin="phase6_private_reader_login_ci_postwitness";
       const pubPool=new Pool({connectionString:LOGIN_URL.replace(ROLE,pubLogin),max:1});
       const readPool=new Pool({connectionString:LOGIN_URL.replace(ROLE,readerLogin),max:2});
       const pub=await pubPool.connect(),reader=await readPool.connect();
       const metadata={connect:async()=>{const c=await readPool.connect();try{await c.query("SET ROLE phase6_private_frozen_reader_v39");return c;}catch(e){c.release(true);throw e;}}};
       try{
        await pub.query("SET ROLE phase6_private_frozen_publisher_v39");await reader.query("SET ROLE phase6_private_frozen_reader_v39");
        const observed=(await admin.query("SELECT clock_timestamp() AS at")).rows[0].at.getTime();
        const keys=generateKeyPairSync("ed25519"),fingerprint=createHash("sha256").update(keys.publicKey.export({type:"spki",format:"der"})).digest("hex");
        const v=verified.privateDecisions[0],trust={independentT24CustodyTrustApproved:true as const,runDayIndex,
         reviewedCodeSha:code,manifestSha256:manifest,rightsSha256:rights,releaseSha256:h("5"),policySha256:sha("CI custody policy"),
         reviewerFingerprintSha256:fingerprint,reviewerPublicKeyPem:keys.publicKey.export({type:"spki",format:"pem"}).toString(),
         expectedFrameSha256:p.reviewedFrameSha256,expectedConfigSha256:v.configSha256,expectedSelectedTVersion:v.selectedTVersion,
         maximumRetentionHours:48,policyValidFromUtc:iso(observed-3600000),policyValidUntilUtc:iso(observed+48*3600000)};
        const custodyScope={privateT24CustodyApproved:true as const,existingPaidDispatchApproved:false as const,adbAutoCollect:"0" as const,phase6ProcessArmed:"0" as const};
        if(witness){
         const packetBytes=Buffer.from(JSON.stringify({schema:"v39.phase6.private-t24-witness-candidate.v1",runDayIndex,manifestSha256:manifest,
          candidate:{schema:"v39.phase5.unsigned-t24-stage24-handoff.v1",status:"DURABLE_T24_RECEIPT_CANDIDATE_AWAITING_INDEPENDENT_REVIEW",
           receipt:witness,reviewedByIndependentAuthority:false,mayLaunchLaterPreAutomatically:false,providerCalls:0}}));
         const wt={...trust,flightInstanceId:flight},review={schema:P6_T24_CUSTODY_SCHEMA,audience:"HKcode22/ReplitTranvr:PHASE6_T24_WITNESS_CUSTODY_ONLY",
          logicalPath:p6T24WitnessCustodyPath(wt),runDayIndex,packetSha256:sha(packetBytes.toString("utf8")),receiptSha256:witness.receiptSha256,
          reviewedCodeSha:code,manifestSha256:manifest,rightsSha256:rights,releaseSha256:h("5"),policySha256:trust.policySha256,
          reviewedAtUtc:iso(observed),validUntilUtc:iso(observed+3600000),retentionNotAfterUtc:iso(observed+7200000),reviewerPublicKeyFingerprintSha256:fingerprint};
         const wire={review,signatureBase64:sign(null,p6T24WitnessCustodyPreimage(review),keys.privateKey).toString("base64")};
         await publishP6T24WitnessCustodyOnce({client:pub,trust:wt,wire,packetBytes,scope:{...custodyScope,expectedSessionLogin:pubLogin}});
        }
        const anchor={flightInstanceId:flight,selectedTNativeUtc:v.anchor.selectedNativeTUtc,predictionCutoffUtc:iso(ownCutoff),preIssuedAtUtc:v.anchor.preIssuedAtUtc,
         sourceExpiresAtUtc:v.anchor.sourceExpiresAtUtc,assessmentWatermarkUtc:v.assessmentWatermarkUtc,configSha256:v.configSha256,selectedTVersion:v.selectedTVersion,
         ...((reg.entries[0] as {expectedT24ReceiptSha256?:string}).expectedT24ReceiptSha256?{expectedT24ReceiptSha256:(reg.entries[0] as {expectedT24ReceiptSha256?:string}).expectedT24ReceiptSha256}:{})};
        const ws={independentConditionalPostWitnessReadApproved:true as const,existingPaidDispatchApproved:false as const,manifestSha256:manifest,
         rightsSha256:rights,releaseSha256:h("5"),reviewedCodeSha:code,expectedFrameSha256:p.reviewedFrameSha256,sourceQueryDigestSha256:q2,
         runDayIndex,sourceObservedDbClockUtc:verified.observedDbClockUtc,serviceWindowStartUtc:t.toISOString(),serviceWindowEndUtc:end.toISOString()};
        const custody={readerClient:reader,trust,scope:{...custodyScope,expectedSessionLogin:readerLogin}};
        const got=await readP6ConditionalPostT24WitnessPage(metadata,[anchor],ws,custody);
        expect(got).toMatchObject({status:"ACTUAL_CONDITIONAL_POST_T24_WITNESS_READ_NO_GO",candidateCount:1,verifiedT24WitnessCount:Number(witnessed),
         unresolvedT24WitnessCount:Number(!witnessed),scientificReviewStillRequired:true,standaloneLaterAuthorized:false,postIssuerCommissioned:false,physicalGateOutCertified:false,providerCalls:0,databaseWrites:0,phase6PaidGo:false});
        expect(JSON.stringify(got)).not.toContain(flight);
        if(witness){
         expect(got.privateDecisions[0].receiptSha256).toBe(witness.receiptSha256);
         const drift=await readP6ConditionalPostT24WitnessPage(metadata,[{...anchor,expectedT24ReceiptSha256:sha("wrong signed digest")}],ws,custody);
         expect(drift.verifiedT24WitnessCount).toBe(0);
         expect(drift.privateDecisions[0].status).toBe("T24_RECEIPT_OR_NATIVE_ANCHOR_MISMATCH");
        }else expect(got.privateDecisions[0].status).toBe("T24_SIGNED_WITNESS_BINDING_UNAVAILABLE");
        await expect(readP6ConditionalPostT24WitnessPage(admin,[anchor],ws,custody)).rejects.toThrow("CONDITIONAL_METADATA_ROLE_OR_ACL");
        await expect(readP6ConditionalPostT24WitnessPage(metadata,[{...anchor,configSha256:sha("changed config")}],ws,custody)).rejects.toThrow("CONDITIONAL_POST_WITNESS_ANCHOR");
        // F048: real restricted connection starts the actual transaction,
        // then simulate loss of BEGIN acknowledgement at the adapter.
        // Acknowledged cleanup can reuse the session; uncertain cleanup
        // must destroy it. Never return a witness receipt on either failure.
        for(const loseRollback of [false,true]){
         let rollbackCount=0;const releases:(boolean|Error|undefined)[]=[];
         const lostBegin={connect:async()=>{
          const c=await metadata.connect();
          return new Proxy(c,{get(target,key){
           if(key==="query")return async(sql:string,...args:unknown[])=>{
            if(sql==="BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"){
             await Reflect.apply(target.query,target,[sql,...args]);throw Error("CI_BEGIN_ACK_LOST");
            }
            if(sql==="ROLLBACK"){rollbackCount++;if(loseRollback)throw Error("CI_ROLLBACK_ACK_LOST");}
            return Reflect.apply(target.query,target,[sql,...args]);
           };
           if(key==="release")return (err?:boolean|Error)=>{releases.push(err);target.release(err);};
           const val=Reflect.get(target,key);return typeof val==="function"?val.bind(target):val;
          }});
         }};
         await expect(readP6ConditionalPostT24WitnessPage(lostBegin,[anchor],ws,custody)).rejects.toThrow(loseRollback?"ROLLBACK_UNACKNOWLEDGED":"CI_BEGIN_ACK_LOST");
         expect(rollbackCount).toBe(1);expect(releases).toEqual([loseRollback?true:undefined]);
        }
        const afterCleanup=await readP6ConditionalPostT24WitnessPage(metadata,[anchor],ws,custody);
        expect(afterCleanup.verifiedT24WitnessCount).toBe(Number(witnessed));
        console.log("S007_REAL_RESTRICTED_CONDITIONAL_T6_PACKET_B_SIGNED_T24_WITNESS_PASS");
       }finally{pub.release(true);reader.release(true);await Promise.all([pubPool.end(),readPool.end()]);}
      }
      await expect(readP6ConditionalPostT6PreservationBatch(scoped,scope,{...input,scope:{...input.scope,expectedProfileSha256:sha("wrong profile")}})).rejects.toThrow("EXACT_SEPARATE_READ_SCOPE");
      await expect(readP6ConditionalPostT6PreservationBatch(scoped,scope,{...input,reader:admin})).rejects.toThrow("READER_SCOPE_OR_CLOCK");
      // Original source still present, but the actual temporary mapping is
      // expired. Never plan a POST from a standalone T6 row without Packet B.
      const anchor=verified.privateDecisions[0].anchor;
      await expect(readPhase7PostScopedGroup(p7Scoped,P7SCOPED,p7.contract,p7.profile,anchor)).rejects.toMatchObject({code:"P0002"});
      await expect(readPhase7ConditionalT6ScopedGroup(p7Scoped,P7SCOPED,p7.contract,p7.profile,anchor,sha("wrong protocol"),packetSha)).rejects.toMatchObject({code:"P0002"});
      // F048/T146: exercise the real restricted session and simulate a lost
      // ROLLBACK acknowledgement at its adapter boundary. No positive receipt
      // and no reuse of the uncertain connection, on success or refusal.
      for(const protocolToRead of [protocol,sha("wrong protocol")]){
       let rollbackCount=0;const releases:(boolean|Error|undefined)[]=[];
       const lostRollback={connect:async()=>{
        const client=await p7Scoped!.connect();
        return new Proxy(client,{get(target,key){
         if(key==="query")return (sql:string,...args:unknown[])=>{
          if(sql==="ROLLBACK"){rollbackCount++;return Promise.reject(Error("CI_ROLLBACK_ACK_LOST"));}
          return Reflect.apply(target.query,target,[sql,...args]);
         };
         if(key==="release")return (err?:boolean|Error)=>{releases.push(err);target.release(err);};
         const val=Reflect.get(target,key);return typeof val==="function"?val.bind(target):val;
        }});
       }};
       const attempt=readPhase7ConditionalT6ScopedGroup(lostRollback,P7SCOPED,p7.contract,p7.profile,anchor,protocolToRead,packetSha);
       await expect(attempt).rejects.toThrow("ROLLBACK_UNACKNOWLEDGED");
       expect(rollbackCount).toBe(1);expect(releases).toEqual([true]);
      }
      // A fresh independent session remains usable after discarded sessions.
      await expect(readPhase7ConditionalT6ScopedGroup(p7Scoped,P7SCOPED,p7.contract,p7.profile,anchor,protocol,packetSha)).resolves.toMatchObject({fragments:expect.any(Array)});
      // Leave the fixture link expired for the existing due-only sweep below.
      // Never extend or resurrect a link, even in this regression.
      await admin.query("UPDATE phase7_private.pre_source_link_v39 SET expires_at_utc=clock_timestamp()-interval '1 second' WHERE snapshot_id=$1",[saved.committedSnapshotId]);
      const preservedAfter=await census();
      expect(preservedAfter?.livePacketBMetadataLinks).toBe(preservedBefore!.livePacketBMetadataLinks-1);
      expect(preservedAfter?.exactLivePreRows).toBe(preservedBefore!.exactLivePreRows);
      expect(preservedAfter?.exactLivePreWithoutLivePacketBMetadataLink).toBe(preservedBefore!.exactLivePreWithoutLivePacketBMetadataLink+1);
      const pilotAfter=await pilotCensus();
      expect(pilotAfter).toMatchObject({pre_rows:1,verified_pre_rows:1,durable_packet_b_rows:0,conditional_packet_b_rows:0,bound_member_observations:1,witnessed_packet_b_rows:0,evidence_expires_at_utc:null});
      if(postSettlementCensus){
       const after=await postSettlementCensus();expect(after.anchor.group_id).toBeNull();expect(after.derived).toMatchObject({status:"DERIVED_GROUP_ABSENT",durableConditionalBundleVerified:false});
       // Cohort-only retained inventory needs no expired source link and
       // cannot reconstruct attribution to an original paid operation.
       const groups=(await admin.query(CONDITIONAL_PILOT_RETAINED_COHORT_SQL,[runDayIndex-1])).rows;
       expect(groups).toHaveLength(1);const durableRows=(await admin.query(CONDITIONAL_PILOT_DERIVED_GROUP_SQL,[groups.map(r=>r.group_id),manifest])).rows;
       expect(projectConditionalPilotDerivedGroup(durableRows,{day:runDayIndex,observedAtUtc:(await admin.query("SELECT clock_timestamp() at")).rows[0].at.toISOString()})).toMatchObject({durableConditionalBundleVerified:true,conditionalObserved:1,physicalObserved:0});
       console.log("I157_T154_EXPIRED_SOURCE_LINK_NO_EXACT_ATTRIBUTION_DURABLE_COHORT_SURVIVES_PASS");
      }
      console.log("P5B_PROSPECTIVE_PILOT_ACTUAL_PG16_PRESERVATION_READBACK_PASS");
      console.log("S011_REAL_STUDY_PRE_PACKET_B_LIVE_LINK_METADATA_BEFORE_AFTER_EXPIRY_PASS");
      const absent=await readP6ConditionalPostT6PreservationBatch(scoped,scope,input);
      expect(absent).toMatchObject({candidateCount:1,sourceEligibleCount:1,verifiedPacketBGroupCount:0,unresolvedPacketBGroupCount:1,unavailableCount:1,postPacketsIssued:0,phase6PaidGo:false});
      expect(absent.privateDecisions).toEqual([]);
      expect(absent.privateUnresolvedGroups).toEqual([{flightInstanceId:flight,reason:"SCOPED_GROUP_UNAVAILABLE_OR_EXPIRED"}]);
      expect(JSON.stringify(absent)).not.toContain(flight);
      console.log("I149_T146_REAL_RESTRICTED_CONDITIONAL_T6_PACKET_B_GROUP_PASS");
     }
    }finally{await source.end();}
   }
   if(p7){
    // Durable Packet B fragment survives authorized temporary link sweep and real tombstone-gated raw FIDS expiry.
    const linked=(await admin.query("SELECT f.row_id,f.packet_bytes FROM phase7_private.pre_source_link_v39 l JOIN phase7_private.pre_fragment_v39 f ON f.row_id=l.row_id WHERE l.snapshot_id=$1",[saved.committedSnapshotId])).rows;
    expect(linked).toHaveLength(1);
    expect(linked[0].packet_bytes.toString("utf8")).not.toMatch(/WSSS|YSSY|leg:g5a:|CI300|Boarding/);
    await admin.query("UPDATE phase7_private.pre_source_link_v39 SET expires_at_utc=clock_timestamp()-interval '1 second' WHERE snapshot_id=$1",[saved.committedSnapshotId]);
    expect((await admin.query("SELECT phase7_private.sweep_due_pre_links_v39(10) n")).rows[0].n).toBe(1);
    await admin.query("INSERT INTO clean.retention_tombstone(surface,record_id,content_hash,expired_at,plan_hash) VALUES('primary','fids_query_response:'||$1::text||':raw_payload',$2,clock_timestamp(),$3)",[qid2,bodyHash,manifest]);
    await admin.query("UPDATE clean.fids_query_response SET raw_payload=NULL,raw_expired_at_utc=clock_timestamp() WHERE population_query_id=$1",[qid2]);
    expect((await admin.query("SELECT count(*)::int n FROM clean.fids_query_response WHERE population_query_id=$1 AND raw_payload IS NULL AND raw_expired_at_utc IS NOT NULL",[qid2])).rows[0].n).toBe(1);
    expect((await p7Reader!.query("SELECT count(*)::int n FROM phase7_private.pre_fragment_v39 WHERE row_id=$1",[linked[0].row_id])).rows[0].n).toBe(1);
   }
   // P0-D real PG16 worker interruption / lease expiry recovery: unstarted CLAIMED -> READY, WRITE_STARTED_UNKNOWN -> QUARANTINED.
   const crashFlight="leg:g5a:"+sha("CI crash recovery "+caseKey),crashPacket=sha("CI crash packet "+caseKey);
   await admin.query(
    "INSERT INTO clean.phase5_cd_pre_task_v39(manifest_sha256,flight_instance_id,horizon,selected_native_t_utc,prediction_cutoff_utc,packet_sha256,source_population_query_id,source_response_sha256,reviewed_source_rights_sha256,source_expires_at_utc,state)"+
    " VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,clock_timestamp()+interval '1 hour','READY')",
    [manifest,crashFlight,horizon,t,new Date(ownCutoff),crashPacket,qid2,response,rights]);
   const c1=(await admin.query("SELECT * FROM clean.phase5_cd_claim_due_v39('ci-crash-w1',1,90)")).rows;
   expect(c1).toHaveLength(1);expect(c1[0].flight_instance_id).toBe(crashFlight);
   await admin.query("UPDATE clean.phase5_cd_pre_task_v39 SET lease_until_utc=clock_timestamp()-interval '1 second' WHERE task_id=$1",[c1[0].task_id]);
   const r1=(await admin.query("SELECT * FROM clean.phase5_cd_reap_once_v39(16)")).rows;
   expect(r1.find((x:any)=>String(x.task_id)===String(c1[0].task_id))?.new_state).toBe("READY");
   const c2=(await admin.query("SELECT * FROM clean.phase5_cd_claim_due_v39('ci-crash-w2',1,90)")).rows;
   expect(c2).toHaveLength(1);expect(Number(c2[0].lease_generation)).toBeGreaterThan(Number(c1[0].lease_generation));
   expect((await admin.query("SELECT clean.phase5_cd_mark_write_started_v39($1::bigint,$2,$3::bigint) ok",[c2[0].task_id,c2[0].lease_owner,c2[0].lease_generation])).rows[0].ok).toBe(true);
   await admin.query("UPDATE clean.phase5_cd_pre_task_v39 SET lease_until_utc=clock_timestamp()-interval '1 second' WHERE task_id=$1",[c2[0].task_id]);
   const r2=(await admin.query("SELECT * FROM clean.phase5_cd_reap_once_v39(16)")).rows;
   expect(r2.find((x:any)=>String(x.task_id)===String(c2[0].task_id))?.new_state).toBe("QUARANTINED");
  }finally{delete process.env.V39_P5_E_SUPPLEMENT_CI;for(const [k,v] of Object.entries(oldProofEnv)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
  console.log("T070_CONDITIONAL_REGISTRY_V0100_V0087_STAGE14_P7_CRASH_RECOVERY_REAL_PG16_ACK_"+caseKey+"_CI_ONLY_NO_PROVIDER");
 });

 // Real upstream regression: future cutoff is deliberate. No virtual
 // clock, fabricated prior PRE, test-only production gate or backfill.
 // The existing Stage14/Packet B cases above exercise actual due commits;
 // this independent SOURCE/permit/proof case closes the earlier mock-SQL
 // gap without claiming those separate cases are the same flight.
 (CONDITIONAL_QUEUE&&P7&&process.env.V39_P5B_CONDITIONAL_POST_T6_CI==="1"?it:it.skip)("F005/F026/F027 actual restricted conditional SOURCE -> signed permit -> independent lane/proof -> exact prepared task",async()=>{
  if(!p7)throw Error("CI_P7_POLICY_REQUIRED");
  const policy={contract:p7.contract,profile:p7.profile,dispositions:p7.dispositions,review:p7.review,reviewSha256:p7.reviewSha256};
  const at=(await admin.query("SELECT clock_timestamp() AS at")).rows[0].at.getTime();
  const complete=process.env.V39_P5B_REAL_UPSTREAM_COMMIT_CI==="1";
  // Independent issuance still requires >900s of real remaining lead.
  // The installed, signed V0124 profile opens at 900s. Leave 60s
  // for preparation and wait only for this real database-clock boundary.
  const cutoff=at+(complete?960000:20*60000),native=new Date(cutoff+21600000),end=new Date(native.getTime()+4*3600000);
  const cohort=iso(Math.floor(native.getTime()/60000)*60000),dispatch=iso(at-60000);
  const fromLocal=iso(native.getTime()+8*3600000).slice(0,16),toLocal=iso(end.getTime()+8*3600000).slice(0,16);
  const id="a23e4567-e89b-42d3-a456-426614174006",queryDigest=sha("CI actual upstream source"),reservationDigest=sha("CI actual upstream reservation");
  const protocol=sha("CI upstream protocol"),standalone=sha("CI upstream standalone"),content=sha("CI upstream content review"),code="a".repeat(40);
  const flight=p5ConditionalStage14Id({carrier:"SQ",number:"79",origin:"WSSS",destination:"YSSY"},cohort);
  await admin.query("INSERT INTO clean.phase5_fids_utc_charge_budget_v39(manifest_sha256,charge_day_utc,daily_api_ceiling,daily_other_reserved_units) VALUES($1,$2,1900,100) ON CONFLICT DO NOTHING",[manifest,dispatch.slice(0,10)]);
  await admin.query("INSERT INTO clean.phase5_fids_allowed_query_v39(query_digest,manifest_sha256,run_day_index,query_key,slot_id,horizon,airport_icao,early_draw_sha256,reviewed_release_sha256,rights_review_sha256,provider_contract_sha256,github_run_id,service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,provider_api_version,fids_protocol_version,planned_dispatch_utc,planned_charge_utc_date,hard_latest_dispatch_utc,prediction_cutoff_utc,api_units_per_attempt,max_physical_attempts,state) VALUES($1,$2,1,'ci_actual_upstream','MID_B','T-6h','WSSS',$3,$4,$5,$6,'42363348764',$7,$8,$9,$10,'Asia/Singapore','1.15.4','v39',$11,$12::date,$13,$14,2,1,'ACTIVE')",
   [queryDigest,manifest,h("4"),h("5"),rights,contract,native,end,fromLocal,toLocal,dispatch,dispatch.slice(0,10),iso(at+60000),iso(cutoff)]);
  await admin.query("INSERT INTO clean.phase5_fids_physical_attempt_v39(reservation_sha256,query_digest,manifest_sha256,github_run_id,observed_selected_at_utc,charged_utc_date) VALUES($1,$2,$3,'42363348764',$4,$5::date)",[reservationDigest,queryDigest,manifest,iso(at-48*3600000),dispatch.slice(0,10)]);
  // Preserve the actual PG16 reservation/retrieval ordering at microsecond
  // precision. The JavaScript Date is suitable for the provider envelope,
  // not for writing back the original database evidence clock.
  const originalClock=(await admin.query("SELECT at,at::text AS exact_at FROM (SELECT clock_timestamp() AS at) c")).rows[0];
  const fetched=originalClock.at.toISOString(),fetchedExact=originalClock.exact_at;
  const departures=[{number:"SQ79",codeshareStatus:"IsOperator",isCargo:false,status:"Boarding",departure:{scheduledTime:{utc:native.toISOString()}},arrival:{airport:{icao:"YSSY"}}}],arrivals:unknown[]=[];
  const body=Buffer.from(JSON.stringify({departures,arrivals})),bodyHash=sha(body.toString("utf8"));
  const envelope=addCanonicalFidsEnvelopeHashV39({phase5PopulationIdentityVersion:"P5_CANONICAL_SHA256_V1",fidsRequestContract:{schema:"v39.fids-request-frame.application-intent.v1",endpointKind:"airport_local_fids",direction:"Departure",airportIcao:"WSSS",fromLocal,toLocal,openapiSha256:contract,withLeg:true,withCargo:false,withPrivate:false,withCancelled:true,withCodeshared:true,withLocation:false,phase5ConditionalService:{protocolSha256:protocol,cohortStartUtc:cohort}},payloadRepresentation:"RECONSTRUCTED_RESPONSE_JSON_NOT_VERBATIM_HTTP_BYTES",originalHttpWireBytesPreserved:false,originalDecodedEntityBodyPreserved:true,originalDecodedEntityBodyEvidence:{schema:"v39.fids-fetch-decoded-source-body.v1",representation:"FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE",bodySha256:bodyHash,bodyLengthBytes:body.length,bodyBase64:body.toString("base64")},departures,arrivals,fetchedAtUtc:fetched});
  const responseHash=sha(JSON.stringify(envelope));
  await admin.query("INSERT INTO clean.fids_query_response(population_query_id,source_airport_icao,query_direction,service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,fids_retrieval_utc,raw_persisted_at_utc,available_at,response_hash,raw_payload,provider_api_version,fids_protocol_version,openapi_sha256) VALUES($1,'WSSS','Departure',$2,$3,$4,$5,'Asia/Singapore',$6,$6,$6,$7,$8::jsonb,'1.15.4','v39',$9)",[id,native,end,fromLocal,toLocal,fetchedExact,responseHash,JSON.stringify(envelope),contract]);
  await admin.query("INSERT INTO clean.flight_population(source_airport_icao,dep_airport_icao,arr_airport_icao,dep_scheduled_utc,window_start_utc,window_end_utc,cutoff_utc,source_type,population_query_id,analytic_identity_id,canonical_flight_instance_id,population_role,scope_classification,available_at,response_hash,flight_number,query_direction,from_local,to_local,airport_iana_timezone,codeshare_resolution_status,fids_retrieval_utc,provider_api_version,fids_protocol_version,openapi_sha256) VALUES('WSSS','WSSS','YSSY',$1,$1,$2,$3,'fids',$4,$5,$5,'requested_airport_primary','unknown',clock_timestamp(),$6,'SQ79','Departure',$7,$8,'Asia/Singapore','g5a_conditional_operator_composite_no_native_id',$9,'1.15.4','v39',$10)",[native,end,iso(cutoff),id,flight,responseHash,fromLocal,toLocal,fetchedExact,contract]);
  // Diagnostic asserts exact clocks and frame before inserting through the
  // unchanged original-binding trigger, rather than loosening that trigger.
  const clocks=(await admin.query("SELECT r.fids_retrieval_utc>=a.committed_at_utc AS after_reservation,r.available_at>=r.fids_retrieval_utc AS available_after_fetch,r.from_local=q.from_local AND r.to_local=q.to_local AND r.service_window_start_utc=q.service_window_start_utc AND r.service_window_end_utc=q.service_window_end_utc AS frame_matches FROM clean.phase5_fids_physical_attempt_v39 a JOIN clean.phase5_fids_allowed_query_v39 q ON q.query_digest=a.query_digest CROSS JOIN clean.fids_query_response r WHERE a.reservation_sha256=$1 AND r.population_query_id=$2",[reservationDigest,id])).rows;
  expect(clocks).toEqual([{after_reservation:true,available_after_fetch:true,frame_matches:true}]);
  await admin.query("INSERT INTO clean.phase5_fids_original_binding_v39(population_query_id,reservation_sha256,query_digest,manifest_sha256,response_hash,decoded_original_body_sha256,rights_review_sha256,normalized_members_count,source_expires_at_utc) VALUES($1,$2,$3,$4,$5,$6,$7,1,$8::timestamptz+interval '22 hours')",[id,reservationDigest,queryDigest,manifest,responseHash,bodyHash,rights,fetchedExact]);
  const scope:P5SignedConditionalFeatureReadScope={source:{manifestSha256:manifest,queryDigestSha256:queryDigest,reviewedReleaseSha256:h("5"),rightsReviewSha256:rights,providerContractSha256:contract,earlyDrawSha256:h("4"),runDayIndex:1,slot:"MID_B",horizon:"T-6h",airportIcao:"WSSS",expectedSourceGithubRunId:"42363348764",maxPopulationStalenessSeconds:3600,plannedRequestUtc:dispatch},protocolSha256:protocol,ownerProspectiveSeparateTierApproved:true,frozenStudyStartUtc:cohort,policyEffectiveUtc:iso(at-3600000),minimumReviewLeadSeconds:900,expectedPopulationQueryId:id,expectedResponseSha256:responseHash,expectedLocalFrom:fromLocal,expectedLocalTo:toLocal,expectedServiceWindowStartUtc:native.toISOString(),expectedServiceWindowEndUtc:end.toISOString(),externalContentUseReviewSha256:content};
  const source=new Pool({connectionString:"postgresql://phase5_p5_source_login_20261108:ci-only@localhost:5432/neondb?sslmode=disable",max:2});
  const restricted={connect:async()=>{const c=await source.connect();try{await c.query("SET ROLE phase5_fids_source_prod_20261107");const release=c.release.bind(c);c.release=()=>release(true);return c;}catch(e){c.release(true);throw e;}}};
  try{
   const acl=await restricted.connect();
   try{
    const role=(await acl.query("SELECT current_user AS actor,session_user AS login,has_table_privilege(current_user,'clean.phase5_fids_physical_attempt_v39','SELECT') AS can_read,has_table_privilege(current_user,'clean.phase5_fids_physical_attempt_v39','INSERT,UPDATE,DELETE') AS can_write")).rows;
    expect(role).toEqual([{actor:"phase5_fids_source_prod_20261107",login:"phase5_p5_source_login_20261108",can_read:true,can_write:false}]);
   }finally{acl.release();}
   const read=await readP5SignedConditionalServiceReview(restricted,scope);
   expect(read.report.counts.conditionalCandidates).toBe(1);
   expect(read.memberReview.privateReviewProposals[0].flightInstanceId).toBe(flight);
   expect(read.conditionalFeatureReview.featureDraftCount).toBe(1);
   const member=read.memberReview.privateReviewProposals[0],draft=read.privateFeatureDrafts[0];
   const review={schema:"v39.phase5.external-conditional-pre-permit-review.v1",reviewedCodeSha:code,reviewedProtocolSha256:protocol,reviewedMemberEvidenceSha256:digestP5ConditionalPermitEvidence(member,draft,read.privateSourceBoundAtUtc),reviewedAtUtc:read.observedDbClockUtc,reviewedFrameSha256:h("3"),reviewedConfigSha256:h("2"),reviewedConditionalServiceEvidenceSha256:sha("CI independently reviewed service"),reviewedReportedScheduleEvidenceSha256:permit.independentlyReviewedNativeTEvidenceSha256,reviewedRunAndRetentionEvidenceSha256:sha("CI retention"),frozenBuilderSha256:permit.frozenBuilderSha256,builderFrozenAtUtc:permit.builderFrozenAtUtc,selectedTConfig:permit.selectedTConfig,reviewedConditionalScheduleSourceAndUse:true,nativeOperatingLegCertified:false,reviewedStandaloneLaterNoT24:{schema:"v39.phase5.standalone-later-asof-no-t24.v1",reviewedProtocolSha256:standalone,reviewedOriginalResponseSha256:responseHash,reviewedNativeTSemanticsSha256:permit.independentlyReviewedNativeTEvidenceSha256,missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",independentLaterAsOfAndMissingnessReviewAttested:true}};
   const reviewBytes=Buffer.from(JSON.stringify(review)),permitKey=generateKeyPairSync("ed25519"),laneKey=generateKeyPairSync("ed25519"),proofKey=generateKeyPairSync("ed25519");
   const fp=(k:typeof permitKey)=>createHash("sha256").update(k.publicKey.export({type:"spki",format:"der"})).digest("hex");
   const page:P5ConditionalReviewPage={schema:"v39.phase5.conditional-pre-external-review-page.v1",reviewedCodeSha:code,manifestSha256:manifest,rightsSha256:rights,protocolSha256:protocol,externalContentUseReviewSha256:content,queryDigestSha256:queryDigest,populationQueryId:id,responseSha256:responseHash,runDayIndex:1,horizon:"T-6h",sourceGithubRunId:"42363348764",reviews:[{flightInstanceId:flight,reviewArtifactBase64:reviewBytes.toString("base64"),reviewArtifactSha256:sha(reviewBytes.toString("utf8")),separatelyApprovedStandaloneProtocolSha256:standalone}]};
   const reviewWire={page,signatureBase64:sign(null,p5ConditionalReviewPagePreimage(page),permitKey.privateKey).toString("base64")};
   const reviewAuthority={expectedReviewerFingerprintSha256:fp(permitKey),reviewerPublicKeyPem:permitKey.publicKey.export({type:"spki",format:"pem"}).toString(),expectedReviewedCodeSha:code,forbiddenSignerFingerprints:[fp(laneKey),fp(proofKey)],independentlyApprovedStandaloneProtocolSha256:standalone};
   const referencePolicy={schema:"v39.phase7.pre-reference-link-purpose-policy.v1",manifestSha256:manifest,rightsSha256:rights,prePolicySha256:policy.reviewSha256,termsReviewSha256:policy.profile.termsReviewSha256,independentPurposeReviewSha256:sha("CI reference purpose review"),validFromUtc:iso(at-3600000),validUntilUtc:iso(at+24*3600000),scope:"SINGLE_ORIGINAL_MEMBER_LINK_ONLY",allowSubstituteCompilation:false,allowPerFlightTrainingLink:false,fields:policy.dispositions.filter(d=>d.disposition==="PURPOSE_BOUND_REFERENCE_LANE").map(d=>({field:d.field,kind:"airport_icao",purpose:"link",fieldReviewSha256:d.reviewSha256}))};
   const refBytes=Buffer.from(JSON.stringify(referencePolicy)),env={V39_P5_MANIFEST_SHA256:manifest,V39_P5_RIGHTS_SHA256:rights,P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256:policy.reviewSha256,P6_PHASE7_PRE_POLICY_BASE64:Buffer.from(JSON.stringify(policy)).toString("base64"),P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_APPROVED:"1",P6_PHASE7_PRE_PROOF_ISSUER_APPROVED:"1",P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:fp(laneKey),P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:fp(proofKey),P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64:Buffer.from(proofKey.publicKey.export({type:"spki",format:"pem"})).toString("base64"),P6_PHASE7_PRE_REFERENCE_LINK_POLICY_BASE64:refBytes.toString("base64"),P6_PHASE7_PRE_REFERENCE_LINK_POLICY_SHA256:sha(refBytes.toString("utf8"))};
   const reference=parseP7ReferenceLinkPolicy(env,policy.profile.termsReviewSha256,policy.dispositions);
   let realLaneReads=0,realProofReads=0;
   const port=createPhase7IndependentPreProofPort({env,policySha256:policy.reviewSha256,dispositions:policy.dispositions,preservationPolicy:policy,evidenceAuthorityPublicKey:laneKey.publicKey,proofSigningKey:proofKey.privateKey,forbiddenSignerFingerprints:[fp(permitKey)],reader:{
    async readExactLaneEvidence(p){
     const [laneSource]=await readP7ExactConditionalSelectedFeaturesPage(restricted,[p],scope);realLaneReads++;
     const lane=signP7ActualPreLaneReceipt({env,signer:laneKey.privateKey,termsReviewSha256:policy.profile.termsReviewSha256,dispositions:policy.dispositions,referencePolicy:reference},p,laneSource,[]);
     expect(lane.referenceLinkFields).toBe(2);
     const [proofSource]=await readP7ExactConditionalSelectedFeaturesPage(restricted,[p],scope);realProofReads++;
     return reconcileP7ActualSourceLaneReceipt({env,permit:p,dispositions:policy.dispositions,source:proofSource,archive:{wire:lane.privateWire,weatherArtifacts:[]}});
    },readDatabaseClockUtc:()=>readP7RestrictedSourceClock(restricted)}});
   // Exercise the actual optional standalone PRE publication handoff on the
   // same retained original and exact proof-attached task. The future
   // cutoff is deliberate: no synthetic prior PRE or advanced DB clock.
   const postKey=generateKeyPairSync("ed25519"),pub64=(k:typeof proofKey)=>Buffer.from(k.publicKey.export({type:"spki",format:"pem"})).toString("base64");
   const receiptPolicy:P6StandaloneT6SchedulePolicy={schema:"v39.phase6.standalone-t6-conditional-schedule-policy.v1",reviewedCodeSha:code,
    pairPolicy:{schema:"v39.phase5.conditional-schedule-pair-policy.v1",manifestSha256:manifest,protocolSha256:protocol,rightsSha256:rights,
     effectiveUtc:iso(at-3600000),expiresUtc:iso(at+24*3600000),preSignerSpkiSha256:fp(laneKey),postSignerSpkiSha256:fp(postKey),
     endpoint:"PROVIDER_SCHEDULE_REVISION_ABS_GE_15_MIN",approvedSeparateTier:true},
    standaloneNoT24ProtocolSha256:standalone,contractSha256:hashPhase7DurableCandidate(policy.contract),profileSha256:hashPhase7DurableCandidate(policy.profile),
    sourceFreezeReviewPolicySha256:sha("CI upstream source freeze"),missingT24ReviewPolicySha256:sha("CI upstream missingness"),
    independentReviewerSpkiSha256:fp(proofKey),researchExpiryUtc:policy.contract.researchExpiryUtc,firstRunDayIndex:1,lastRunDayIndex:31,
    independentSourceFreezeReviewRequired:true,independentT24MissingnessReviewRequired:true,physicalGateOutApproved:false,sourceMappingPersisted:false};
   const receiptBytes=Buffer.from(JSON.stringify(receiptPolicy)),receiptSha=sha(receiptBytes.toString("utf8"));
   const publisherLogin="phase6_private_publisher_login_ci_postwitness",readerLogin="phase6_private_reader_login_ci_postwitness";
   const stableEnv={...env,V39_P5_APPROVED_CODE_SHA:code,GITHUB_SHA:code,ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",
    P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",P6_CONDITIONAL_LATER_METADATA_READ_ENABLED:"1",
    P6_STANDALONE_T6_SCHEDULE_POLICY_SHA256:receiptSha,P6_STANDALONE_T6_SCHEDULE_POLICY_BASE64:receiptBytes.toString("base64"),
    P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:pub64(laneKey),P6_PHASE7_POST_OUTCOME_REVIEWER_PUBLIC_KEY_BASE64:pub64(postKey),
    P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256:fp(postKey),P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",
    P6_PHASE7_PRIVATE_REVIEW_PUBLISH_APPROVED:"1",P6_PHASE7_PRIVATE_REVIEW_READER_LOGIN:readerLogin,P6_PHASE7_PRIVATE_REVIEW_PUBLISHER_LOGIN:publisherLogin};
   const standaloneTrust=readP7StandaloneT6CustodyTrust(stableEnv)!;
   const trust={env:stableEnv,expectedReaderSessionLogin:readerLogin,expectedPublisherSessionLogin:publisherLogin,standalone:standaloneTrust};
   const pubPool=new Pool({connectionString:LOGIN_URL.replace(ROLE,publisherLogin),max:1}),readPool=new Pool({connectionString:LOGIN_URL.replace(ROLE,readerLogin),max:3});
   const metadata={connect:async()=>{const c=await readPool.connect();try{await c.query("SET ROLE phase6_private_frozen_reader_v39");return c;}catch(e){c.release(true);throw e;}}};
   let publishedTask:string|undefined,publicationCalls=0;
   let attached:Awaited<ReturnType<typeof resolveP7ConditionalPublicationPage>>;
   try{
    const publisher=await pubPool.connect();
    try{
     const reader=await metadata.connect();
     try{
      await publisher.query("SET ROLE phase6_private_frozen_publisher_v39");
      attached=await resolveP7ConditionalPublicationPage({pool:restricted,scope,requestedFlightIds:[flight],reviewWire,reviewAuthority,env:stableEnv,
       port:{...port,publishStandaloneT6PreReviews:async(_permits,taskPage)=>{
        publicationCalls++;
        const custody={readerClient:reader,scope:{privateT24CustodyApproved:true as const,existingPaidDispatchApproved:false as const,
         adbAutoCollect:"0" as const,phase6ProcessArmed:"0" as const,expectedSessionLogin:readerLogin}};
        const independent=await issueP5StandaloneT6IndependentReviews(restricted,metadata,scope,taskPage,reviewAuthority,stableEnv,standaloneTrust,proofKey.privateKey,custody);
        expect(independent).toHaveLength(1);
        const signed=await issueP5StandaloneT6FinalPreReviews(restricted,scope,taskPage,reviewAuthority,stableEnv,standaloneTrust,laneKey.privateKey,independent);
        expect(signed).toHaveLength(1);
        const row=signed[0],selector=standaloneT6PreReviewSelector(1,row.taskPacketSha256);
        expect((await readP7AvailableStandaloneT6Reviews(reader,trust,[selector])).size).toBe(0);
        const outcome=await publishP7PrivateSignedReviewOnce({client:publisher,reader,trust,selector,wire:row.wire});
        expect(outcome).toMatchObject({status:"P7_SIGNED_WIRE_COMMITTED_INDEPENDENT_READBACK_NO_GO",providerCalls:0,phase6PaidGo:false});
        const recovered=(await readP7AvailableStandaloneT6Reviews(reader,trust,[selector])).get(row.taskPacketSha256);
        expect(recovered).toEqual(row.wire);
        const auth=verifyP6StandaloneT6PreAndIndependentReviews(standaloneTrust,recovered!,await readP7RestrictedSourceClock(restricted));
        expect(auth.privatePreReceipt.stage14TaskPacketSha256).toBe(row.taskPacketSha256);
        const signedProof=JSON.parse(Buffer.from(taskPage.tasks[0].fieldProof.payloadBase64,"base64").toString("utf8"));
        expect(auth.privatePreReceipt.t6OriginalPacketSha256).toBe(signedProof.preparedFragment.packetSha256);
        await expect(publishP7PrivateSignedReviewOnce({client:publisher,reader,trust,selector,wire:row.wire})).rejects.toThrow("ALREADY_PRESENT_READ_ONLY_RECONCILE");
        expect((await readP7AvailableStandaloneT6Reviews(reader,trust,[selector])).get(row.taskPacketSha256)).toEqual(row.wire);
        publishedTask=row.taskPacketSha256;return {committedCount:1};
       }},readClock:()=>readP7RestrictedSourceClock(restricted)});
      // UV017 intentionally defers optional receipt publication until after
      // base PRE registry readback. This disposable-PG fixture tests the
      // actual restricted signed-receipt write/readback; the registry append
      // transport is represented ONLY here by a synthetic boundary receipt.
      // Never use this fixture as evidence of a real registry append.
      expect(attached).not.toBeNull();
      expect(attached!.packetCount).toBe(1);
      expect(attached!.standaloneReceiptAcknowledgedCount).toBe(0);
      expect(attached!.standaloneReceiptDeferredCount).toBe(1);
      expect(publicationCalls).toBe(0);
      const live=refreshP7ResolvedConditionalPageClock(attached!,await readP7RestrictedSourceClock(restricted));
      expect(live).not.toBeNull();
      const fixtureAppend={status:"REVIEWED_LATER_SHARD_AND_SIGNED_DAY_APPEND_ACTUAL_READBACK_NO_GO",automatedDelegatedDaySignatureIssued:true,
       runDayIndex:scope.source.runDayIndex,verifiedPacketCount:1,indexSha256:sha("CI synthetic registry-append boundary"),providerCalls:0,phase6PaidGo:false};
      await expect(publishP7StandaloneReceiptsAfterRegistry(live!,{...fixtureAppend,verifiedPacketCount:0})).rejects.toThrow("STANDALONE_BASE_REGISTRY_READBACK_REQUIRED");
      expect(publicationCalls).toBe(0);
      expect(await publishP7StandaloneReceiptsAfterRegistry(live!,fixtureAppend)).toEqual({committedCount:1,deferredCount:0});
      await expect(publishP7StandaloneReceiptsAfterRegistry(attached!,fixtureAppend)).rejects.toThrow("STANDALONE_RECEIPT_ALREADY_ATTEMPTED_NO_REPLAY");
      expect(publicationCalls).toBe(1);
     }finally{reader.release(true);}
    }finally{publisher.release(true);}
   }finally{await Promise.all([pubPool.end(),readPool.end()]);}
   const item=attached!.privateAttachedPackets[0],p=item.packet.prePermit;
   expect(publicationCalls).toBe(1);
   expect(publishedTask).toBe(item.packetSha256);
   console.log("F007_F026_F027_F042_REAL_PG16_STANDALONE_PRE_REVIEW_CUSTODY_NO_REPLAY_PASS");
   const proof=verifyPhase7SignedPreFieldProof(env,p,policy.reviewSha256,policy.dispositions,item.packet.phase7FieldProof);
   expect(realLaneReads).toBe(1);expect(realProofReads).toBe(1);
   expect(p.flightInstanceId).toBe(flight);expect(p.expectedSourceResponseSha256).toBe(responseHash);
   expect(proof.preparedFragment?.packetSha256).toMatch(/^[a-f0-9]{64}$/);
   expect(proof.fields.map(f=>f.field).sort()).toEqual(["destination_icao","origin_icao"]);
   expect(item.packetSha256).toBe(sha(item.packetBytes.toString("utf8")));
   expect(JSON.stringify(attached)).not.toContain(flight);
   // Carry the actual proof-attached bytes through the existing roster
   // verifier and restricted V0100/V0091 enrollment, rather than build a
   // second synthetic packet. The future cutoff is unchanged.
   const filePath="data-collection/phase5/frozen/conditional_ci_upstream_packet.json";
   const roster:P5CdFrozenRoster={schema:"v39.phase5.cd-existing-signed-pre-packet-roster.v1",reviewedCodeSha:code,manifestSha256:manifest,rightsSha256:rights,entries:[{filePath,packetSha256:item.packetSha256}]};
   const rosterBytes=Buffer.from(JSON.stringify(roster));
   const packets=verifyP5CdFrozenRoster(rosterBytes,roster,[{filePath,packetSha256:item.packetSha256,bytes:item.packetBytes}],
    {schema:"v39.phase5.cd-gh-pre-explicit-release.v1",releaseMode:"PHASE6_APPROVED",approvedCodeSha:code,rosterSha256:sha(rosterBytes.toString("utf8")),manifestSha256:manifest,rightsSha256:rights,
     conditionalPreScope:{protocolSha256:protocol,externalContentUseReviewSha256:content},independentlyApprovedStandaloneProtocolSha256:standalone,stop:false,providerCalls:0,scientificFreezeEstablishedByThisFunction:false});
   const entry=packets.get(item.packetSha256)!;
   expect(entry.permit).toEqual(p);
   const prep=new Pool({connectionString:"postgresql://phase5_p30_prepare_login_20261107:ci-only@localhost:5432/neondb?sslmode=disable",max:1});
   try{const c=await prep.connect();try{
    await c.query("SET ROLE phase5_fids_prepare_prod_20261107");
    const inputs=[{entry,cutoff}];
    expect(await executeP6PrivateEnrollmentBatch(c,inputs)).toMatchObject({newlyRegistered:1,alreadyRegistered:0,expiredBeforeEnrollment:0});
    expect(await executeP6PrivateEnrollmentBatch(c,inputs)).toMatchObject({newlyRegistered:0,alreadyRegistered:1,expiredBeforeEnrollment:0});
    await expect(executeP6PrivateEnrollmentBatch(c,[{entry:{...entry,packetSha256:sha("different upstream packet")},cutoff}])).rejects.toThrow("P6_V0100_EXISTING_TASK_IDENTITY_OR_PACKET_CONFLICT");
   }finally{c.release(true);}}finally{await prep.end();}
   const rows=(await admin.query("SELECT state,packet_sha256,selected_native_t_utc,prediction_cutoff_utc FROM clean.phase5_cd_pre_task_v39 WHERE flight_instance_id=$1 AND horizon='T-6h'",[flight])).rows;
   expect(rows).toEqual([{state:"READY",packet_sha256:item.packetSha256,selected_native_t_utc:native,prediction_cutoff_utc:new Date(cutoff)}]);
   expect((await admin.query("SELECT count(*)::int n FROM clean.flight_snapshots WHERE flight_instance_id=$1",[flight])).rows[0].n).toBe(0);
   console.log("F005_F007_F026_F027_REAL_UPSTREAM_EXACT_CUSTODY_TO_QUEUE_PASS");
   console.log("F005_F026_F027_REAL_PG16_SOURCE_INDEPENDENT_SIGNED_PRE_TASK_NO_PROVIDER_PASS");
   if(complete){
    // Use the exact installed prospective profile and the restricted PRE
    // actor. No retiming of the source, permit, packet, DB clock or task.
    const timingKey=generateKeyPairSync("ed25519"),fingerprint=fp(timingKey);
    const windows={"T-24h":900,"T-6h":900,"T-90m":300};
    const policyBytes=Buffer.from(JSON.stringify({schema:"v39.phase5.cd-prospective-pre-timing-policy.v1",manifestSha256:manifest,protocolSha256:protocol,earlyWindowSecondsByHorizon:windows,commitMarginMs:2000}));
    const policySha=sha(policyBytes.toString("utf8"));
    const timingReview:P5CdProspectivePreTimingReviewV1={schema:P5_CD_PROSPECTIVE_TIMING_REVIEW_SCHEMA,audience:P5_CD_PROSPECTIVE_TIMING_REVIEW_AUDIENCE,approved:true,profileSha256:policySha,manifestSha256:manifest,protocolSha256:protocol,earlyWindowSecondsByHorizon:windows,commitMarginMs:2000,reviewerFingerprintSha256:fingerprint};
    const timing=readP5CdProspectivePreTimingPolicyV1(policyBytes,policySha,manifest,protocol,{review:timingReview,signatureBase64:sign(null,p5CdProspectivePreTimingReviewPreimageV1(timingReview),timingKey.privateKey).toString("base64")},timingKey.publicKey.export({type:"spki",format:"pem"}).toString(),fingerprint);
    // Disposable owner fixture only. Existing immutable catalog and
    // exact restricted function are installed before any test rows.
    await admin.query("INSERT INTO clean.phase5_cd_pre_timing_profile_v39(manifest_sha256,protocol_sha256,policy_sha256,review_sha256,reviewer_fingerprint_sha256,t24_early_window_seconds,t6_early_window_seconds,t90_early_window_seconds,commit_margin_ms) VALUES($1,$2,$3,$4,$5,900,900,300,2000)",[manifest,protocol,policySha,timing.reviewSha256,fingerprint]);
    const prePool=new Pool({connectionString:"postgresql://phase5_p30_pre_login_20261107:ci-only@localhost:5432/neondb?sslmode=disable",max:2});
    const actor=p.expectedRestrictedPreWriterRole;
    expect(actor).toBe("phase5_fids_pre_writer_prod_20261107");
    // The original disposable fixture grants these same PRE-only rights to
    // its earlier synthetic login. This test uses the actual NOLOGIN group.
    await admin.query("GRANT USAGE ON SCHEMA clean,phase7_private TO phase5_fids_pre_writer_prod_20261107");
    await admin.query("GRANT SELECT ON clean.phase5_fids_allowed_query_v39,clean.phase5_fids_physical_attempt_v39,clean.phase5_fids_original_binding_v39,clean.fids_query_response,clean.flight_population,clean.flight_snapshots,clean.phase5_t24_postcommit_witness_v39 TO phase5_fids_pre_writer_prod_20261107");
    await admin.query("GRANT INSERT ON clean.flight_snapshots TO phase5_fids_pre_writer_prod_20261107; GRANT USAGE ON SEQUENCE clean.flight_snapshots_id_seq TO phase5_fids_pre_writer_prod_20261107");
    await admin.query("GRANT EXECUTE ON FUNCTION phase7_private.persist_bound_pre_fragment_v39(text,text,bigint,uuid,uuid,text,text,text,text,bytea,text,timestamptz,timestamptz,integer,timestamptz) TO phase5_fids_pre_writer_prod_20261107");
    const scopedPre={connect:async()=>{const c=await prePool.connect();try{await c.query("SET ROLE phase5_fids_pre_writer_prod_20261107");return c;}catch(e){c.release(true);throw e;}}};
    const previous=Object.fromEntries([...Object.keys(env),"V39_P5_E_SUPPLEMENT_CI"].map(k=>[k,process.env[k]]));
    try{
     Object.assign(process.env,env,{V39_P5_E_SUPPLEMENT_CI:"1"});
     const worker=await scopedPre.connect();
     try{
      const acl=(await worker.query("SELECT current_user AS actor,session_user AS login,has_table_privilege(current_user,'clean.phase5_cd_pre_timing_profile_v39','SELECT') AS raw_profile,has_table_privilege(current_user,'clean.phase5_cd_pre_task_v39','UPDATE') AS queue_write")).rows;
      expect(acl).toEqual([{actor,login:"phase5_p30_pre_login_20261107",raw_profile:false,queue_write:false}]);
      expect(await claimP5CdSignedRosterDueTasksV39(worker,"ci-upstream-exact", [item.packetSha256],["T-6h"],1,90)).toEqual([]);
      const dbNow=Date.parse(await readP7RestrictedSourceClock(restricted));
      const wait=Math.max(0,cutoff-900000-dbNow+100);
      expect(wait).toBeLessThanOrEqual(65000);
      if(wait)await new Promise<void>(resolve=>setTimeout(resolve,wait));
      const [task,...other]=await claimP5CdProspectiveSignedRosterDueTasksV39(worker,"ci-upstream-exact",[item.packetSha256],["T-6h"],timing,1,90);
      expect(other).toEqual([]);expect(task).toMatchObject({flightInstanceId:flight,packetSha256:item.packetSha256,sourcePopulationQueryId:id,sourceResponseSha256:responseHash});
      expect(await markP5CdStage14WriteStartedV39(worker,task)).toBe(true);
      const saved=await persistP5V0079SingleBoundFlightPre(scopedPre,p,{realV0088QueueFenceCi:{taskId:task.taskId,owner:task.leaseOwner,generation:task.leaseGeneration,packetSha256:item.packetSha256},amendmentENativeRouteBoundCi:true,disposableProspectiveTimingPolicy:timing,independentlyApprovedStandaloneProtocolSha256:standalone,phase7PrePreservation:{...p7,signedSeparateFieldProof:item.packet.phase7FieldProof}});
      expect(saved).toMatchObject({horizon:"T-6h",postCommitDatabaseReadbackVerified:true,flightPreCommittedBeforeOwnCutoff:true,phase7DerivedPreFragmentIndependentlyVerified:true,missingT24ExplicitlyRecordedWithoutBackfill:true,providerCalls:0});
      expect(await acknowledgeP5CdStage14PostCommitV39(worker,task,saved.committedSnapshotId,sha(JSON.stringify(saved)))).toBe(true);
      const durable=(await admin.query("SELECT t.state,t.packet_sha256,t.verified_snapshot_id::text AS snapshot,f.packet_sha256 AS fragment_sha,f.row_id::text AS row_id,s.created_at<s.prediction_cutoff_utc AS before_cutoff FROM clean.phase5_cd_pre_task_v39 t JOIN clean.flight_snapshots s ON s.id=t.verified_snapshot_id JOIN phase7_private.pre_source_link_v39 l ON l.snapshot_id=s.id JOIN phase7_private.pre_fragment_v39 f ON f.row_id=l.row_id WHERE t.task_id=$1",[task.taskId])).rows;
      expect(durable).toEqual([{state:"VERIFIED_ON_TIME",packet_sha256:item.packetSha256,snapshot:saved.committedSnapshotId,fragment_sha:proof.preparedFragment!.packetSha256,row_id:proof.preparedFragment!.rowId,before_cutoff:true}]);
      expect(await claimP5CdProspectiveSignedRosterDueTasksV39(worker,"ci-upstream-exact",[item.packetSha256],["T-6h"],timing,1,90)).toEqual([]);
      expect((await admin.query("SELECT count(*)::int n FROM clean.flight_snapshots WHERE flight_instance_id=$1",[flight])).rows[0].n).toBe(1);
      console.log("F005_F007_F010_F026_F027_F033_REAL_SAME_ORIGINAL_SIGNED_CUSTODY_STAGE14_PACKET_B_ACK_PASS");
      // The downstream reader must consume this same newly committed
      // snapshot, exact queue ACK and independently reviewed Packet B.
      // This is pre-watermark POST planning, not an outcome observation.
      if(!p7Scoped)throw Error("CI_REAL_CONDITIONAL_POST_SCOPED_READER_REQUIRED");
      const postScope={manifestSha256:manifest,runDayIndex:1,airportIcao:"WSSS",reviewedFrameSha256:p.reviewedFrameSha256,
       queryDigestSha256:queryDigest,rightsSha256:rights,protocolSha256:protocol,releaseSha256:h("5"),providerContractSha256:contract,
       slot:"MID_B" as const,serviceWindowStartUtc:native.toISOString(),serviceWindowEndUtc:end.toISOString(),cohortStartUtc:cohort,
       candidates:[{flightInstanceId:flight,expectedSelectedTNativeUtc:native.toISOString(),expectedPacketSha256:item.packetSha256,boundSourceQueryDigests:[queryDigest]}]};
      const postInput={reader:p7Scoped,readerRole:P7SCOPED,contract:p7.contract,profile:p7.profile,
       scope:{independentConditionalPostPreservationReadApproved:true as const,existingPaidDispatchApproved:false as const,noProviderCredentialsInAudit:true as const,manifestSha256:manifest,rightsSha256:rights,expectedContractSha256:hashPhase7DurableCandidate(p7.contract),expectedProfileSha256:hashPhase7DurableCandidate(p7.profile)}};
      const planned=await readP6ConditionalPostT6PreservationBatch(restricted,postScope,postInput);
      expect(planned).toMatchObject({status:"ACTUAL_CONDITIONAL_POST_T6_AND_PACKET_B_GROUP_READ_NO_GO",candidateCount:1,sourceEligibleCount:1,verifiedPacketBGroupCount:1,verifiedTaskPacketBindingCount:1,signedPacketCommitVerified:true,postIssuerCommissioned:false,physicalGateOutCertified:false,providerCalls:0,databaseWrites:0,postPacketsIssued:0,phase6PaidGo:false});
      expect(planned.privateDecisions[0]).toMatchObject({expectedSignedPacketSha256:item.packetSha256,verifiedTaskReceiptSha256:sha(JSON.stringify(saved)),originalPopulationQueryId:id,assessmentWatermarkUtc:iso(native.getTime()+7200000),anchor:{snapshotId:saved.committedSnapshotId,flightInstanceId:flight,sourceResponseSha256:responseHash,selectedNativeTUtc:native.toISOString()}});
      expect(planned.privateDecisions[0].fragments.filter(x=>x.packet.rows[0].horizon==="T-6h").map(x=>({packetSha256:x.packetSha256,rowId:x.packet.rows[0].releaseRowId}))).toEqual([{packetSha256:proof.preparedFragment!.packetSha256,rowId:proof.preparedFragment!.rowId}]);
      await expect(readP6ConditionalPostT6PreservationBatch(restricted,{...postScope,candidates:[{...postScope.candidates[0],expectedPacketSha256:sha("unrelated exact upstream packet")}]},postInput)).rejects.toThrow("SIGNED_TASK_PACKET_OR_RECEIPT_MISMATCH");
      expect(JSON.stringify(planned)).not.toContain(flight);
      console.log("F042_REAL_SAME_ORIGINAL_PRE_PACKET_B_TO_RESTRICTED_POST_PLANNING_PASS");
      // Independently reopen the durable signed PRE review after real
      // Stage14 commit and ACK. Exercise the actual publication admission
      // reader, not just the generic planning census. All clocks and stored
      // PRE bytes belong to the same original; no synthetic historical PRE.
      const postReviewPool=new Pool({connectionString:LOGIN_URL.replace(ROLE,readerLogin),max:1});
      try{
       const custodyReader=await postReviewPool.connect();
       try{
        await custodyReader.query("SET ROLE phase6_private_frozen_reader_v39");
        const selector=standaloneT6PreReviewSelector(1,item.packetSha256);
        const signed=(await readP7AvailableStandaloneT6Reviews(custodyReader,trust,[selector])).get(item.packetSha256);
        if(!signed)throw Error("CI_COMMITTED_STANDALONE_PRE_REVIEW_ABSENT");
        const preReview=verifyP6StandaloneT6PreAndIndependentReviews(standaloneTrust,signed,await readP7RestrictedSourceClock(restricted));
        const cfg=p.selectedTConfig;
        const publicationInput={trust:standaloneTrust,preReview,sourcePool:restricted,scopedReader:p7Scoped,scopedReaderRole:P7SCOPED,
         contract:p7.contract,profile:p7.profile,prePacketBytes:item.packetBytes,
         sourceScope:{queryDigestSha256:queryDigest,frameSha256:p.reviewedFrameSha256,configSha256:p.reviewedConfigSha256,
          selectedTVersion:cfg.milestone+":"+cfg.version+":"+cfg.artifactHash,releaseSha256:h("5"),providerContractSha256:contract,
          slot:"MID_B" as const,cohortStartUtc:cohort,serviceWindowStartUtc:native.toISOString(),serviceWindowEndUtc:end.toISOString()}};
        const publication=await readP6ActualStandaloneT6PreGroup(publicationInput);
        expect(publication).toMatchObject({status:"ACTUAL_STANDALONE_T6_PRE_GROUP_VERIFIED_NO_PAID_GO",providerCalls:0,databaseWrites:0,phase6PaidGo:false});
        expect(publication.privateTaskPacketSha256).toBe(item.packetSha256);
        expect(publication.privateTaskProof).toEqual({packetSha256:item.packetSha256,postCommitReceiptSha256:sha(JSON.stringify(saved))});
        expect(publication.privateAnchor).toMatchObject({snapshotId:saved.committedSnapshotId,flightInstanceId:flight,sourceResponseSha256:responseHash,selectedNativeTUtc:native.toISOString()});
        expect(publication.privateFragments).toHaveLength(1);
        expect(publication.privateFragments[0].packetSha256).toBe(proof.preparedFragment!.packetSha256);
        expect(publication.privateFragments[0].packet.rows[0].releaseRowId).toBe(proof.preparedFragment!.rowId);
        expect(JSON.stringify(publication)).not.toContain(flight);
        await expect(readP6ActualStandaloneT6PreGroup({...publicationInput,prePacketBytes:Buffer.concat([item.packetBytes,Buffer.from(" ")])})).rejects.toThrow("SIGNED_STAGE14_TASK_PACKET_DIGEST");
        await expect(readP6ActualStandaloneT6PreGroup({...publicationInput,sourceScope:{...publicationInput.sourceScope,configSha256:sha("different publication config")}})).rejects.toThrow("STANDALONE_PRE_TASK_PACKET");
        console.log("F007_F026_F027_F042_REAL_SAME_ORIGINAL_CUSTODY_STAGE14_ACK_STANDALONE_POST_PUBLICATION_ADMISSION_PASS");
       }finally{custodyReader.release(true);}
      }finally{await postReviewPool.end();}
     }finally{worker.release(true);}
    }finally{
     for(const [k,v] of Object.entries(previous)){if(v===undefined)delete process.env[k];else process.env[k]=v;}
     await prePool.end();
    }
   }
  }finally{await source.end();}
 },120000);

});
