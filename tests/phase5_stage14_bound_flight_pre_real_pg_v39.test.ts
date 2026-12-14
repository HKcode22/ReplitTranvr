import {assertP6ConditionalT24MetadataReader,P6_CONDITIONAL_T24_SNAPSHOTS_SQL,P6_CONDITIONAL_T24_WITNESSES_SQL} from "../server/lib/disruption/phase6LaterT24EvidenceBatchReadOnly_v39";
/**
 * True staged PRE writer integration on disposable PostgreSQL16:
 * B0062+staged V0079, one synthetic ORIGINAL, one primary operating member,
 * exact restricted SELECT+INSERT-only PRE writer with immutable deadline.
 * Optional Stage29 tests execute the real T24 PRE + Stage17 witness
 * through dedicated Stage28 SET-only logins and Stage27 NOLOGIN groups.
 * No real provider call or production migration/retention authority.
 */
import {beforeAll,afterAll,describe,it,expect} from "vitest";
import {readG3ScienceFunnel} from "../scripts/v39_phase6_gate3_owner_readonly_live_census_v39.mjs";
import {Pool} from "pg";
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {readP5CdProspectivePreTimingPolicyV1,p5CdProspectivePreTimingReviewPreimageV1,P5_CD_PROSPECTIVE_TIMING_REVIEW_SCHEMA,P5_CD_PROSPECTIVE_TIMING_REVIEW_AUDIENCE,type P5CdProspectivePreTimingPolicyV1,type P5CdProspectivePreTimingReviewV1} from "../server/lib/disruption/phase5CdDurableQueueClient_v39";
import {claimP5CdQueuedT24RosterTask} from "../server/lib/disruption/phase5CdGithubQueuedT24Witness_v39";
import {verifyP5Stage24WitnessedFrozenT,digestP5Stage24ReviewedReceipt} from "../server/lib/disruption/phase5T24WitnessedLaterHorizonGuard_v39";
import {makeP5Stage28DedicatedRolePool,P5_STAGE28_GROUPS}
 from "../server/lib/disruption/phase5Stage28DedicatedRolePool_v39";
import {persistP5V0079SingleBoundFlightPre,P5Stage14ConfirmedIdentityLockAbort,P5_STAGE14_STANDALONE_T24_ABSENCE_SQL,P5_STAGE24_REVIEWED_WITNESSED_T24_SQL,
 type P5Stage14SingleFlightPrePermit}
 from "../server/lib/disruption/phase5V0079SingleBoundFlightPreWriter_v39";
import {persistP5T24SeparateTransactionWitness,
 type P5Stage17T24WitnessPermit}
 from "../server/lib/disruption/phase5T24IndependentPostCommitWitness_v39";
import {persistP5ReviewedT24PreAndIndependentWitness,verifyP5T24PreWitnessCrossReview,draftP5UnsignedStage24ReceiptFromCommittedChain,
 type P5IndependentT24WitnessReview}
 from "../server/lib/disruption/phase5T24PreIndependentWitnessChain_v39";

const URL="postgresql://postgres:postgres@localhost:5432/neondb?sslmode=disable";
const STAGE29=process.env.V39_P5_STAGE29_RESTRICTED_GROUPS_REAL_PG16==="1";
const QUEUED_T24=process.env.V39_P5_CD_T24_QUEUE_REAL_PG16==="1";
const ROLE=STAGE29?P5_STAGE28_GROUPS.pre:"phase5_fids_pre_writer_ciuser01";
const WITNESS_ROLE=STAGE29?P5_STAGE28_GROUPS.witness:"phase5_fids_t24_witness_ciuser01";
const PRE_LOGIN=STAGE29?"phase5_stage29_pre_ci":ROLE;
const WITNESS_LOGIN=STAGE29?"phase5_stage29_witness_ci":WITNESS_ROLE;
const WITNESS_URL="postgresql://"+WITNESS_LOGIN+
 ":ci-only@localhost:5432/neondb?sslmode=disable";
const STAGE17=process.env.V39_P5_STAGE17_REAL_PG16==="1";
const CONDITIONAL_WITNESS=process.env.V39_P5B_CONDITIONAL_WITNESS_REAL_PG16==="1";
const witnessIt=STAGE17?it:it.skip;
const RW_URL="postgresql://"+PRE_LOGIN+":ci-only@localhost:5432/neondb?sslmode=disable";
const active=process.env.V39_P5_STAGE14_REAL_PG16==="1"?describe:describe.skip;
const h=(c:string)=>c.repeat(64);
const manifest=h("a"),query=h("b"),reservation=h("c");
const rights=h("d"),response=h("e"),contract=h("f");
const qid="a23e4567-e89b-42d3-a456-426614174000";
const payload=Buffer.from(JSON.stringify({departures:[{flight:"CI100"},{flight:"CI200"}]}));
const bodyHash=createHash("sha256").update(payload).digest("hex");
const iso=(n:number)=>new Date(n).toISOString();
active("Phase5 Stage14 one physical original flight PRE, disposable real PG16",()=>{
 let admin:Pool,rawWriter:Pool,rawWitness:Pool;
 let writer:Pick<Pool,"connect">;
 let witnessWriter:Pick<Pool,"connect">;
 let permit:P5Stage14SingleFlightPrePermit;
 let witnessPermit:P5Stage17T24WitnessPermit;
 let chainedT24SnapshotId:string|undefined;
 let queuedTaskId:string|undefined;let queuedOwner:string|undefined;
 let queuedGeneration:string|undefined;
 let prospectiveTiming:P5CdProspectivePreTimingPolicyV1|undefined;
 beforeAll(async()=>{
  if(process.env.GITHUB_ACTIONS!=="true"||
    process.env.V39_P5_STAGE14_REAL_PG16!=="1"||
    (STAGE29&&process.env.V39_P5_STAGE17_REAL_PG16!=="1")||
    (CONDITIONAL_WITNESS&&(!STAGE17||QUEUED_T24))||
    process.env.DATABASE_URL!==URL||
    process.env.AERODATABOX_API_KEY||
    process.env.V39_PHASE6_PROCESS_ARMED!=="0")
    throw Error("REFUSED_STAGE14_NOT_DISPOSABLE_NO_PROVIDER");
  admin=new Pool({connectionString:URL,max:2});
  const now=new Date((await admin.query("SELECT clock_timestamp() AS at")).rows[0].at).getTime();
  const cutoff=new Date(now+(QUEUED_T24?600_000:150_000));
  if(QUEUED_T24){
   const keys=generateKeyPairSync("ed25519"),fp=createHash("sha256").update(keys.publicKey.export({type:"spki",format:"der"})).digest("hex");
   const windows={"T-24h":900,"T-6h":900,"T-90m":300},protocol=h("9");
   const bytes=Buffer.from(JSON.stringify({schema:"v39.phase5.cd-prospective-pre-timing-policy.v1",manifestSha256:manifest,protocolSha256:protocol,earlyWindowSecondsByHorizon:windows,commitMarginMs:2000}));
   const digest=createHash("sha256").update(bytes).digest("hex");
   const review:P5CdProspectivePreTimingReviewV1={schema:P5_CD_PROSPECTIVE_TIMING_REVIEW_SCHEMA,audience:P5_CD_PROSPECTIVE_TIMING_REVIEW_AUDIENCE,approved:true,profileSha256:digest,manifestSha256:manifest,protocolSha256:protocol,earlyWindowSecondsByHorizon:windows,commitMarginMs:2000,reviewerFingerprintSha256:fp};
   prospectiveTiming=readP5CdProspectivePreTimingPolicyV1(bytes,digest,manifest,protocol,{review,signatureBase64:sign(null,p5CdProspectivePreTimingReviewPreimageV1(review),keys.privateKey).toString("base64")},keys.publicKey.export({type:"spki",format:"pem"}).toString(),fp);
   await admin.query("INSERT INTO clean.phase5_cd_pre_timing_profile_v39(manifest_sha256,protocol_sha256,policy_sha256,review_sha256,reviewer_fingerprint_sha256,t24_early_window_seconds,t6_early_window_seconds,t90_early_window_seconds,commit_margin_ms) VALUES($1,$2,$3,$4,$5,900,900,300,2000)",[manifest,protocol,digest,prospectiveTiming.reviewSha256,fp]);
  }
  const serviceStart=new Date(cutoff.getTime()+24*3600_000);
  const serviceEnd=new Date(serviceStart.getTime()+4*3600_000);
  const dispatch=new Date(now-15*60_000);
  const hardLatest=new Date(now-10*60_000);
  const builderFrozen=iso(now-2*86_400_000);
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
    [manifest,serviceStart.toISOString().slice(0,10),
      h("1"),h("2"),h("3"),h("4")]);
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
    "VALUES($1,$2,1,'stage14_ci_flight_pre','HUB','T-24h','WSSS',"+
    "$3,$4,$5,$6,'42363348762',$7,$8,'2027-01-01T00:00',"+
    "'2027-01-01T04:00','Asia/Singapore','1.15.4','v39',"+
    "$9,$10::date,$11,$12,2,1,'ACTIVE')",
    [query,manifest,h("4"),h("5"),rights,contract,
     serviceStart,serviceEnd,dispatch,
     dispatch.toISOString().slice(0,10),hardLatest,cutoff]);
  if(STAGE29){
   // The real V0080 physical-attempt trigger refuses a source request
   // unless a matching immutable GitHub-run prearm exists. This is a
   // DISPOSABLE fixture only, inserted by test admin (not a real GitHub
   // run or independent signed production release).
   const prearmSha=createHash("sha256").update([
    "phase5-v0080",manifest,query,"42363348762",h("4"),rights
   ].join("|")).digest("hex");
   await admin.query(
    "INSERT INTO clean.phase5_fids_github_prearm_v39("+
    "query_digest,manifest_sha256,github_run_id,early_draw_sha256,"+
    "rights_review_sha256,prearm_sha256) "+
    "VALUES($1,$2,'42363348762',$3,$4,$5)",
    [query,manifest,h("4"),rights,prearmSha]);
  }
  await admin.query(
    "INSERT INTO clean.phase5_fids_physical_attempt_v39"+
    "(reservation_sha256,query_digest,manifest_sha256,github_run_id,"+
    "observed_selected_at_utc,charged_utc_date)"+
    "VALUES($1,$2,$3,'42363348762',$4,$5::date)",
    [reservation,query,manifest,new Date(now-48*3600_000),
      dispatch.toISOString().slice(0,10)]);
  const original={
    ...(CONDITIONAL_WITNESS?{
     phase5PopulationIdentityVersion:"P5_CANONICAL_SHA256_V1",
     fidsRequestContract:{schema:"v39.fids-request-frame.application-intent.v1",endpointKind:"airport_local_fids",airportIcao:"WSSS",direction:"Departure",withLeg:true,withCargo:false,withPrivate:false,withCancelled:true,withCodeshared:true,withLocation:false,openapiSha256:contract,phase5ConditionalService:{protocolSha256:h("5"),cohortStartUtc:iso(Math.floor(serviceStart.getTime()/60000)*60000)}}
    }:{}),
    originalDecodedEntityBodyPreserved:true,
    originalHttpWireBytesPreserved:false,
    originalDecodedEntityBodyEvidence:{
      representation:"FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE",
      bodySha256:bodyHash,bodyBase64:payload.toString("base64"),
      bodyLengthBytes:payload.length
    }
  };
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
    [qid,serviceStart,serviceEnd,response,JSON.stringify(original),contract]);
  await admin.query(
    "INSERT INTO clean.flight_population"+
    "(source_airport_icao,dep_airport_icao,dep_scheduled_utc,"+
    "window_start_utc,window_end_utc,cutoff_utc,"+
    "source_type,population_query_id,analytic_identity_id,"+
    "canonical_flight_instance_id,population_role,scope_classification,"+
    "available_at,response_hash,flight_number,"+
    "query_direction,from_local,to_local,airport_iana_timezone,"+
    "codeshare_resolution_status,fids_retrieval_utc,"+
    "provider_api_version,fids_protocol_version,openapi_sha256)"+
    "VALUES('WSSS','WSSS',$1,$2,$3,$4,'fids',$5,'leg:ci:100',"+
    "'leg:ci:100','requested_airport_primary','confirmed_core',"+
    "clock_timestamp(),$6,'CI100','Departure',"+
    "'2027-01-01T00:00','2027-01-01T04:00','Asia/Singapore',"+
    "'confirmed_operating_leg',clock_timestamp(),'1.15.4','v39',$7)",
    [serviceStart,serviceStart,serviceEnd,cutoff,qid,response,contract]);
  // Reuse Phase4's conditional scheduled-service identity in a SECOND
  // eligible member of the same authentic (synthetic) FIDS original.
  // It remains separate from the confirmed native CI100 leg.
  await admin.query(
    "INSERT INTO clean.flight_population"+
    "(source_airport_icao,dep_airport_icao,arr_airport_icao,"+
    "dep_scheduled_utc,window_start_utc,window_end_utc,cutoff_utc,"+
    "source_type,population_query_id,analytic_identity_id,"+
    "canonical_flight_instance_id,population_role,scope_classification,"+
    "available_at,response_hash,flight_number,"+
    "query_direction,from_local,to_local,airport_iana_timezone,"+
    "codeshare_resolution_status,fids_retrieval_utc,"+
    "provider_api_version,fids_protocol_version,openapi_sha256)"+
    "VALUES('WSSS','WSSS','OMAA',$1,$2,$3,$4,'fids',$5,$6,"+
    "$6,'requested_airport_primary','unknown',"+
    "clock_timestamp(),$7,'CI200','Departure',"+
    "'2027-01-01T00:00','2027-01-01T04:00','Asia/Singapore',"+
    "'g5a_conditional_operator_composite_no_native_id',"+
    "clock_timestamp(),'1.15.4','v39',$8)",
    [serviceStart,serviceStart,serviceEnd,cutoff,qid,
     "leg:g5a:"+h("7"),response,contract]);
  await admin.query(
    "INSERT INTO clean.phase5_fids_original_binding_v39"+
    "(population_query_id,reservation_sha256,query_digest,manifest_sha256,"+
    "response_hash,decoded_original_body_sha256,rights_review_sha256,"+
    "normalized_members_count,source_expires_at_utc)"+
    "VALUES($1,$2,$3,$4,$5,$6,$7,2,clock_timestamp()+interval '1 hour')",
    [qid,reservation,query,manifest,response,bodyHash,rights]);
  if(STAGE29){
   // This CI database already has the exact Stage27 NOLOGIN groups.
   const found=(await admin.query(
     "SELECT rolname,rolcanlogin FROM pg_catalog.pg_roles "+
     "WHERE rolname=ANY($1::text[])",[[ROLE,WITNESS_ROLE]])).rows;
   if(found.length!==2||found.some(v=>v.rolcanlogin!==false))
     throw Error("REFUSED_STAGE29_EXACT_STAGE27_NOLOGIN_GROUPS_MISSING");
   await admin.query("CREATE ROLE "+PRE_LOGIN+
     " LOGIN NOINHERIT NOSUPERUSER NOCREATEROLE PASSWORD 'ci-only'");
   await admin.query("GRANT "+ROLE+" TO "+PRE_LOGIN+
     " WITH SET TRUE, INHERIT FALSE, ADMIN FALSE");
  }else{
   await admin.query("CREATE ROLE "+ROLE+
     " LOGIN PASSWORD 'ci-only' NOSUPERUSER NOCREATEDB NOCREATEROLE");
   await admin.query("GRANT USAGE ON SCHEMA clean TO "+ROLE);
   await admin.query("GRANT SELECT ON clean.phase5_fids_allowed_query_v39,"+
     "clean.phase5_fids_physical_attempt_v39,"+
     "clean.phase5_fids_original_binding_v39,"+
     "clean.fids_query_response,clean.flight_population,"+
     "clean.flight_snapshots TO "+ROLE);
   await admin.query("GRANT INSERT ON clean.flight_snapshots TO "+ROLE);
   await admin.query("GRANT USAGE ON SEQUENCE clean.flight_snapshots_id_seq TO "+ROLE);
  }
  rawWriter=new Pool({connectionString:RW_URL,max:2});
  writer=STAGE29?makeP5Stage28DedicatedRolePool(rawWriter,{
    group:"pre",reviewedDedicatedLogin:PRE_LOGIN,
    forbiddenApplicationLogin:"phase5_stage29_app_runtime_ci"
   }):rawWriter;
  if(STAGE17){
   if(STAGE29){
    await admin.query("CREATE ROLE "+WITNESS_LOGIN+
      " LOGIN NOINHERIT NOSUPERUSER NOCREATEROLE PASSWORD 'ci-only'");
    await admin.query("GRANT "+WITNESS_ROLE+" TO "+WITNESS_LOGIN+
      " WITH SET TRUE, INHERIT FALSE, ADMIN FALSE");
   }else{
    await admin.query("CREATE ROLE "+WITNESS_ROLE+
      " LOGIN PASSWORD 'ci-only' NOSUPERUSER NOCREATEDB NOCREATEROLE");
    await admin.query("GRANT USAGE ON SCHEMA clean TO "+WITNESS_ROLE);
    await admin.query("GRANT SELECT ON clean.flight_snapshots,"+
      "clean.phase5_fids_allowed_query_v39,"+
      "clean.phase5_fids_physical_attempt_v39,"+
      "clean.phase5_fids_original_binding_v39,"+
      "clean.fids_query_response,clean.flight_population,"+
      "clean.phase5_t24_postcommit_witness_v39 TO "+WITNESS_ROLE);
    await admin.query("GRANT INSERT ON "+
      "clean.phase5_t24_postcommit_witness_v39 TO "+WITNESS_ROLE);
   }
   rawWitness=new Pool({connectionString:WITNESS_URL,max:2});
   witnessWriter=STAGE29?makeP5Stage28DedicatedRolePool(rawWitness,{
     group:"witness",reviewedDedicatedLogin:WITNESS_LOGIN,
     forbiddenApplicationLogin:"phase5_stage29_app_runtime_ci"
    }):rawWitness;
  }
  permit={
    manifestSha256:manifest,queryDigestSha256:query,
    expectedSourcePopulationQueryId:qid,expectedSourceResponseSha256:response,
    runDayIndex:1,slot:"HUB",horizon:"T-24h",airportIcao:"WSSS",
    flightInstanceId:"leg:ci:100",expectedGithubSourceRunId:"42363348762",
    expectedReviewedReleaseSha256:h("5"),
    expectedReviewedSourceRightsSha256:rights,
    expectedProviderContractSha256:contract,
    expectedEarlyDrawSha256:h("4"),
    reviewedFrameSha256:h("3"),reviewedConfigSha256:h("2"),
    independentlyReviewedOperatingLegEvidenceSha256:h("8"),
    independentlyReviewedNativeTEvidenceSha256:h("7"),
    independentlyReviewedRunAndRetentionEvidenceSha256:h("9"),
    frozenBuilderSha256:h("c"),builderFrozenAtUtc:builderFrozen,
    selectedTConfig:{
     milestone:"departure.scheduledTime.utc",version:"ci-only-native-T",
     artifactHash:h("6"),verifiedProviderNativeSchedule:true,
     semanticsEvidenceSha256:h("7")
    },selectedTNativeUtc:serviceStart.toISOString(),
    maxPopulationStalenessSeconds:3600,
    expectedRestrictedPreWriterRole:ROLE,
    externalNativeTPhysicalLegAndSourceUseReviewed:true
  };
  if(QUEUED_T24){
   if(!STAGE29||!STAGE17||process.env.V39_P5_CD_V0088_STAGE14_CI!=="1")
    throw Error("REFUSED_QUEUE_T24_CI_WITHOUT_DISTINCT_WITNESS_REAL_V0088");
   const packet=createHash("sha256").update("reviewed-ci-t24-packet-v0087").digest("hex");
   await admin.query(
    "INSERT INTO clean.phase5_cd_pre_task_v39("+
    "manifest_sha256,flight_instance_id,horizon,selected_native_t_utc,"+
    "prediction_cutoff_utc,packet_sha256,source_population_query_id,"+
    "source_response_sha256,reviewed_source_rights_sha256,source_expires_at_utc)"+
    " VALUES($1,$2,'T-24h',$3,$4,$5,$6,$7,$8,clock_timestamp()+INTERVAL '2 hours')",
    [manifest,permit.flightInstanceId,permit.selectedTNativeUtc,
     iso(Date.parse(permit.selectedTNativeUtc)-86_400_000),
     packet,qid,response,rights]);
   expect((await admin.query(
    "SELECT count(*)::integer n FROM clean.phase5_cd_pre_task_v39"
   )).rows[0].n).toBe(1);
  }
 });
 afterAll(async()=>{
  if(rawWitness)await rawWitness.end();
  if(rawWriter)await rawWriter.end();
  if(admin)await admin.end();
 });
 (QUEUED_T24?it.skip:it)("F026 real PG16 exact identity lock refusal rolls back before any PRE write",async()=>{
  const blocker=await admin.connect();
  try{
   await blocker.query("BEGIN");
   await blocker.query("SELECT pg_advisory_xact_lock(hashtext('p5-one-flight-pre'),hashtext($1))",[permit.flightInstanceId+"|"+permit.horizon]);
   const before=(await admin.query("SELECT count(*)::int n FROM clean.flight_snapshots")).rows[0].n;
   await expect(persistP5V0079SingleBoundFlightPre(writer,permit)).rejects.toBeInstanceOf(P5Stage14ConfirmedIdentityLockAbort);
   expect((await admin.query("SELECT count(*)::int n FROM clean.flight_snapshots")).rows[0].n).toBe(before);
  }finally{try{await blocker.query("ROLLBACK");}finally{blocker.release();}}
  // Original following test uses the actual role and same permit to prove
  // no leaked transaction or lock; this fixture is not a production replay.
 },15000);
 it("commits one source-bound T24 PRE and, where commissioned, its independent second-transaction witness",async()=>{
  if(STAGE17){
   const reviewedWitness:P5IndependentT24WitnessReview={
    flightInstanceId:permit.flightInstanceId,
    sourcePopulationQueryId:qid,
    expectedSourceResponseSha256:response,
    expectedSourceQueryDigestSha256:query,
    expectedFrameSha256:permit.reviewedFrameSha256,
    expectedConfigSha256:permit.reviewedConfigSha256,
    expectedSelectedTVersion:permit.selectedTConfig.milestone+":"+
     permit.selectedTConfig.version+":"+permit.selectedTConfig.artifactHash,
    selectedTNativeUtc:permit.selectedTNativeUtc,
    expectedT24CutoffUtc:iso(
     Date.parse(permit.selectedTNativeUtc)-24*3600_000),
    expectedWitnessOnlyRole:WITNESS_ROLE
   };
   let queueFence:Parameters<
    typeof persistP5ReviewedT24PreAndIndependentWitness>[4];
   if(QUEUED_T24){
    const packet=createHash("sha256").update("reviewed-ci-t24-packet-v0087").digest("hex");
    const actor=await writer.connect();
    let task;
    try{
     expect((await admin.query("SELECT task_id FROM clean.phase5_cd_claim_due_v39('cd-t24-legacy-ci',1,90)")).rows).toHaveLength(0);
     const claimed=await claimP5CdQueuedT24RosterTask(actor,"cd-t24-ci-owner",packet,manifest,prospectiveTiming);
     expect(claimed).toHaveLength(1);
     task=claimed[0];expect(task.state).toBe("CLAIMED");
    }finally{actor.release();}
    queuedTaskId=task.taskId;queuedOwner=task.leaseOwner;
    queuedGeneration=task.leaseGeneration;
    expect((await admin.query(
     "SELECT clean.phase5_cd_mark_write_started_v39($1::bigint,$2,$3::bigint) AS ok",
     [queuedTaskId,queuedOwner,queuedGeneration]
    )).rows[0].ok).toBe(true);
    queueFence={realV0088QueueFenceCi:{
     taskId:queuedTaskId!,owner:queuedOwner!,
     generation:queuedGeneration!,packetSha256:task.packetSha256
    },disposableProspectiveTimingPolicy:prospectiveTiming};
   }
   const chain=await persistP5ReviewedT24PreAndIndependentWitness(
    writer,witnessWriter,permit,reviewedWitness,queueFence);
   if(QUEUED_T24){
    const receipt=createHash("sha256").update(
     "real-t24-v0081-ci-receipt").digest("hex");
    expect((await admin.query(
     "SELECT clean.phase5_cd_ack_verified_v39($1::bigint,$2,$3::bigint,"+
     "$4::bigint,$5) AS ok",
     [queuedTaskId,queuedOwner,queuedGeneration,
      chain.committedSnapshotId,receipt]
    )).rows[0].ok).toBe(true);
    const done=(await admin.query(
     "SELECT state,verified_snapshot_id::text id"+
     " FROM clean.phase5_cd_pre_task_v39 WHERE task_id=$1",
     [queuedTaskId])).rows[0];
    expect(done).toEqual({
     state:"VERIFIED_ON_TIME",id:chain.committedSnapshotId
    });
    const receiptV2=chain.unsignedStage24ReceiptCandidate.receipt;
    expect(receiptV2.schema).toBe("v39.phase5.stage24.externally-reviewed-stage17-receipt.v2");
    const lead=Date.parse(receiptV2.frozenT24CutoffUtc)-Date.parse(receiptV2.witnessDbObservedAtUtc);
    expect(lead).toBeGreaterThan(180_000);expect(lead).toBeLessThanOrEqual(900_000);
    const row=(await admin.query("SELECT w.snapshot_id::text AS snapshot_id,s.id::text AS joined_snapshot_id,w.flight_instance_id,w.selected_t_version,w.fids_response_hash,w.source_query_digest,w.frame_hash,w.config_hash,w.selected_t_native_utc,w.t24_cutoff_utc,w.post_pre_commit_db_observed_at_utc,s.population_query_id AS source_t24_population_query_id,s.prediction_state AS snapshot_prediction_state,s.horizon AS snapshot_horizon FROM clean.phase5_t24_postcommit_witness_v39 w JOIN clean.flight_snapshots s ON s.id=w.snapshot_id WHERE w.snapshot_id=$1",[chain.committedSnapshotId])).rows[0];
    const expected={flightInstanceId:permit.flightInstanceId,selectedTNativeUtc:permit.selectedTNativeUtc,expectedSelectedTVersion:receiptV2.expectedSelectedTVersion,expectedFrameSha256:permit.reviewedFrameSha256,expectedConfigSha256:permit.reviewedConfigSha256,cutoffUtc:iso(Date.parse(permit.selectedTNativeUtc)-21600000),horizon:"T-6h" as const};
    expect(verifyP5Stage24WitnessedFrozenT(row,receiptV2,expected).snapshotId).toBe(chain.committedSnapshotId);
    const legacy={...receiptV2,schema:"v39.phase5.stage24.externally-reviewed-stage17-receipt.v1" as const};
    legacy.receiptSha256=digestP5Stage24ReviewedReceipt(legacy);
    expect(()=>verifyP5Stage24WitnessedFrozenT(row,legacy,expected)).toThrow("REVIEWED_WITNESS_NOT_DURABLE_BEFORE_T24_CUTOFF");
    const witnessActor=await witnessWriter.connect();
    try{
     expect((await witnessActor.query("SELECT clean.phase5_cd_t24_witness_profile_v39($1,$2) AS profile",[chain.committedSnapshotId,h("0")])).rows[0].profile).toBeNull();
     expect((await witnessActor.query("SELECT clean.phase5_cd_t24_witness_profile_v39($1,$2) AS profile",[chain.committedSnapshotId,manifest])).rows[0].profile).toBe([prospectiveTiming!.policySha256,prospectiveTiming!.reviewSha256,prospectiveTiming!.reviewerFingerprintSha256].join(":"));
     await expect(witnessActor.query("SELECT * FROM clean.phase5_cd_pre_timing_profile_v39")).rejects.toThrow(/permission denied/);
    }finally{witnessActor.release();}
    console.log("F033_S024_REAL_PG16_PROSPECTIVE_T24_STAGE14_STAGE17_STAGE24_ACK_PASS");
    console.log("P5_REAL_V0087_QUEUED_T24_STAGE14_V0081_WITNESS_ACK_PASS");
    // Actual production census SQL against B0062 text snapshot identity,
    // UUID original binding, genuine V0080/87 rows and committed Stage14.
    const census=await admin.connect();
    try{
     await census.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
     const at=(await census.query("SELECT clock_timestamp() AS at")).rows[0].at;
     const report=await readG3ScienceFunnel(census,manifest,1,1,at);
     expect(report.source).toEqual([expect.objectContaining({runDayIndex:1,horizon:"T-24h",slot:"HUB",registered:1,prearmed:1,reserved:1,bound:1})]);
     expect(report.tasks).toEqual([expect.objectContaining({runDayIndex:1,horizon:"T-24h",slot:"HUB",tasks:1,verified:1,verifiedExactSnapshot:1,quarantined:0})]);
     expect(report.cutoffSafeCreatedAtNotIndependentCommitEvidence).toBe(true);
    }finally{try{await census.query("ROLLBACK");}finally{census.release();}}
    console.log("F026_OWNER_CENSUS_REAL_PG16_EXACT_TYPED_JOIN_PASS");
   }
   chainedT24SnapshotId=chain.committedSnapshotId;
   expect(chain.preCommittedAndReadBackBeforeCutoff).toBe(true);
   expect(chain.witnessCommittedAndReadBackBeforeCutoff).toBe(true);
   expect(chain.phase5ScientificFreezePassed).toBe(false);
   expect(chain.phase6PaidGo).toBe(false);
  }else{
   const result=await persistP5V0079SingleBoundFlightPre(writer,permit);
   expect(result.preSnapshotsInserted).toBe(1);
   expect(result.flightPreCommittedBeforeOwnCutoff).toBe(true);
   expect(result.postCommitDatabaseReadbackVerified).toBe(true);
   expect(/^[1-9][0-9]{0,17}$/.test(result.committedSnapshotId)).toBe(true);
   expect(Date.parse(result.postCommitDbClockAtUtc)).toBeLessThan(
    Date.parse(result.cutoffUtc));
   expect(result.providerCalls).toBe(0);
   expect(result.alertCreates).toBe(0);
   expect(result.externalNativeTIndependentlyAuthenticatedByThisFunction).toBe(false);
   expect(result.phase5FreezePassed).toBe(false);
   expect(result.phase6PaidGo).toBe(false);
  }
  const q=await admin.query(
    "SELECT prediction_state,horizon,population_query_id,"+
    "fids_response_hash,population_member_id IS NOT NULL AS member_linked,"+
    "created_at<=prediction_cutoff_utc AS timely"+
    " FROM clean.flight_snapshots");
  expect(q.rows).toHaveLength(1);
  expect(q.rows[0]).toEqual({
    prediction_state:"PRE_DEPARTURE",horizon:"T-24h",
    population_query_id:qid,fids_response_hash:response,
    member_linked:true,timely:true
  });
 });

 witnessIt("commits a second independent witness transaction before cutoff with native commit tracking OFF",async()=>{
  const snap=(await admin.query(
   "SELECT id::text AS id FROM clean.flight_snapshots"+
   " WHERE flight_instance_id='leg:ci:100' AND horizon='T-24h'"
  )).rows;
  expect(snap).toHaveLength(1);
  // Stage14 returned the exact durable ID; this real PG fixture's separate
  // transaction proves the same ID was independently witnessed.
  expect(chainedT24SnapshotId).toBe(snap[0].id);
  witnessPermit={
   expectedSnapshotId:snap[0].id,
   flightInstanceId:permit.flightInstanceId,
   sourcePopulationQueryId:qid,
   expectedSourceResponseSha256:response,
   expectedSourceQueryDigestSha256:query,
   expectedFrameSha256:permit.reviewedFrameSha256,
   expectedConfigSha256:permit.reviewedConfigSha256,
   expectedSelectedTVersion:permit.selectedTConfig.milestone+":"+
     permit.selectedTConfig.version+":"+permit.selectedTConfig.artifactHash,
   selectedTNativeUtc:permit.selectedTNativeUtc,
   expectedT24CutoffUtc:iso(
     Date.parse(permit.selectedTNativeUtc)-24*3600_000),
   expectedWitnessOnlyRole:WITNESS_ROLE
  };
  const tracking=(await admin.query(
   "SELECT current_setting('track_commit_timestamp') AS tracking")).rows[0];
  expect(tracking.tracking).toBe("off");
  // PRE and its witness were already written by the real two-pool chain
  // in the first test. Never replay the successful witness just to inspect it.
  const receipt=(await admin.query(
   "SELECT snapshot_id::text AS snapshot_id,"+
   "post_pre_commit_db_observed_at_utc,"+
   "t24_cutoff_utc FROM clean.phase5_t24_postcommit_witness_v39"
  )).rows;
  expect(receipt).toHaveLength(1);
  expect(receipt[0].snapshot_id).toBe(chainedT24SnapshotId);
  expect(new Date(receipt[0].post_pre_commit_db_observed_at_utc).getTime())
   .toBeLessThan(new Date(receipt[0].t24_cutoff_utc).getTime());
   const saved=(await admin.query(
   "SELECT w.flight_instance_id,w.population_query_id,"+
   "w.source_query_digest,w.post_pre_commit_db_observed_at_utc,"+
   "w.t24_cutoff_utc FROM clean.phase5_t24_postcommit_witness_v39 w"
  )).rows;
  expect(saved).toHaveLength(1);
  expect(saved[0].source_query_digest).toBe(query);
  expect(saved[0].population_query_id).toBe(qid);
 });
 witnessIt("F008/F048: real restricted witness BEGIN and rollback acknowledgement loss never reuses an uncertain session",async()=>{
  // The original witness is already durable. Fault injection is before
  // any witness INSERT and executes real BEGIN on a restricted PG16 actor.
  const before=(await admin.query("SELECT count(*)::int n FROM clean.phase5_t24_postcommit_witness_v39")).rows[0].n;
  for(const loseRollback of [false,true]){
   let rollbacks=0;const releases:(boolean|Error|undefined)[]=[];
   const faulty={connect:async()=>{
    const client=await witnessWriter.connect();
    return new Proxy(client,{get(target,k){
     if(k==="query")return async(sql:string,...args:unknown[])=>{
      if(sql.startsWith("BEGIN TRANSACTION")){
       await Reflect.apply(target.query,target,[sql,...args]);throw Error("CI_WITNESS_BEGIN_ACK_LOST");
      }
      if(sql==="ROLLBACK"){
       rollbacks++;if(loseRollback)throw Error("CI_WITNESS_ROLLBACK_ACK_LOST");
      }
      return Reflect.apply(target.query,target,[sql,...args]);
     };
     if(k==="release")return (err?:boolean|Error)=>{releases.push(err);target.release(err);};
     const v=Reflect.get(target,k);return typeof v==="function"?v.bind(target):v;
    }});
   }};
   await expect(persistP5T24SeparateTransactionWitness(faulty,witnessPermit)).rejects.toThrow(
    loseRollback?"WITNESS_ROLLBACK_UNACKNOWLEDGED_QUARANTINE":"CI_WITNESS_BEGIN_ACK_LOST");
   expect(rollbacks).toBe(1);expect(releases).toEqual([loseRollback?true:undefined]);
   expect((await admin.query("SELECT count(*)::int n FROM clean.phase5_t24_postcommit_witness_v39")).rows[0].n).toBe(before);
  }
  console.log("F008_F048_REAL_PG16_WITNESS_BEGIN_ROLLBACK_ACK_NO_REPLAY_PASS");
 });
 witnessIt("F033/F008: Stage17 refuses a regressed clock from Stage14 readback before any witness INSERT",async()=>{
  const prior=(await admin.query("SELECT clock_timestamp() AS at")).rows[0].at as Date;
  const before=(await admin.query("SELECT count(*)::int n FROM clean.phase5_t24_postcommit_witness_v39")).rows[0].n;
  let inserts=0,rollbacks=0;
  const faulty={connect:async()=>{
   const client=await witnessWriter.connect();
   return new Proxy(client,{get(target,key){
    if(key==="query")return async(sql:string,...args:unknown[])=>{
     if(sql.startsWith("INSERT INTO clean.phase5_t24_postcommit_witness_v39"))inserts++;
     if(sql==="ROLLBACK")rollbacks++;
     const result=await Reflect.apply(target.query,target,[sql,...args]);
     if(sql.startsWith("SELECT current_database() AS db,current_user AS actor,"))
      return {...result,rows:result.rows.map((row:Record<string,unknown>)=>({...row,now:new Date(prior.getTime()-1000)}))};
     return result;
    };
    const value=Reflect.get(target,key);return typeof value==="function"?value.bind(target):value;
   }});
  }};
  await expect(persistP5T24SeparateTransactionWitness(faulty,witnessPermit,prior.toISOString())).rejects.toThrow("PRE_TO_WITNESS_CLOCK_REGRESSION");
  expect(inserts).toBe(0);expect(rollbacks).toBe(1);
  expect((await admin.query("SELECT count(*)::int n FROM clean.phase5_t24_postcommit_witness_v39")).rows[0].n).toBe(before);
  console.log("F033_F008_REAL_PG16_PRE_TO_WITNESS_CLOCK_REGRESSION_REFUSED");
 });
 witnessIt("refuses replay or wrong database role and cannot rewrite witness",async()=>{
  await expect(persistP5T24SeparateTransactionWitness(
   witnessWriter,witnessPermit,undefined,prospectiveTiming))
   .rejects.toThrow("EXISTING_IMMUTABLE_T24_WITNESS_NO_RETRY");
  await expect(persistP5T24SeparateTransactionWitness(
   admin,witnessPermit))
   .rejects.toThrow("NOT_STRICTLY_INDEPENDENT_WITNESS_ONLY_ROLE");
  await expect(admin.query(
   "UPDATE clean.phase5_t24_postcommit_witness_v39"+
   " SET source_query_digest=source_query_digest"+
   " WHERE snapshot_id=$1",
   [witnessPermit.expectedSnapshotId]))
   .rejects.toThrow("P5_T24_WITNESS_IMMUTABLE_NEVER_UPDATE_OR_DELETE");
  const total=(await admin.query(
   "SELECT count(*)::integer AS n"+
   " FROM clean.phase5_t24_postcommit_witness_v39")).rows[0].n;
  expect(total).toBe(1);
 });
 witnessIt("fails closed on changed T24 anchor and wrong source digest without a new witness",async()=>{
  await expect(persistP5T24SeparateTransactionWitness(
   witnessWriter,{...witnessPermit,selectedTNativeUtc:
    iso(Date.parse(witnessPermit.selectedTNativeUtc)+60_000)}))
   .rejects.toThrow("FROZEN_T24_ANCHOR_SHIFTED");
  await expect(persistP5T24SeparateTransactionWitness(
   witnessWriter,{...witnessPermit,
    expectedSourceResponseSha256:h("0")},undefined,prospectiveTiming))
   .rejects.toThrow("PRE_SNAPSHOT_PROVENANCE_OR_T_CHANGED");
  expect((await admin.query(
    "SELECT count(*)::integer n FROM clean.phase5_t24_postcommit_witness_v39"
  )).rows[0].n).toBe(1);
 });

 (QUEUED_T24?it.skip:it)("refuses to relabel or duplicate an existing PRE, including a proposed different cutoff",async()=>{
  // Observe the real PG query without changing an existing snapshot or
  // the independent committed witness. The guard must search all cutoffs
  // for the exact stable flight/horizon, not only the proposed cutoff.
  let inspected=0;
  const observed:Pick<Pool,"connect">={connect:(async()=>{
   const client=await writer.connect();
   const query=client.query.bind(client);
   const release=client.release.bind(client);
   client.query=((sql:any,params?:any[])=>{
    if(typeof sql==="string"&&sql.startsWith("SELECT id FROM clean.flight_snapshots WHERE flight_instance_id=$1")&&sql.includes("prediction_state='PRE_DEPARTURE'")){
     inspected++;
     expect(sql).not.toContain("prediction_cutoff_utc=");
     expect(params).toEqual([permit.flightInstanceId,permit.horizon]);
    }
    return query(sql,params);
   }) as typeof client.query;
   client.release=((...args:Parameters<typeof client.release>)=>{
    client.query=query as typeof client.query;
    client.release=release;
    return release(...args);
   }) as typeof client.release;
   return client;
  }) as Pool["connect"]};
  await expect(persistP5V0079SingleBoundFlightPre(observed,permit))
   .rejects.toThrow("EXISTING_PRE_NEVER_OVERWRITE_OR_RETCON");
  expect(inspected).toBe(1);
  const q=await admin.query("SELECT count(*)::integer AS n FROM clean.flight_snapshots");
  expect(q.rows[0].n).toBe(1);
 });
 (QUEUED_T24?it.skip:it)("rejects unauthorized production role, absent native evidence and late cutoff",async()=>{
  await expect(persistP5V0079SingleBoundFlightPre(admin,permit))
    .rejects.toThrow("WRONG_RESTRICTED_PRE_ONLY_DB_ROLE");
  await expect(persistP5V0079SingleBoundFlightPre(writer,{
    ...permit,externalNativeTPhysicalLegAndSourceUseReviewed:false as any
  })).rejects.toThrow("INDEPENDENT_PERMIT");
  // A previous T24 snapshot created_at=now() is not evidence of its
  // durable transaction commit time. Lower horizons must HOLD until a
  // separately authenticated T24 post-COMMIT witness is in a real ledger.
  await expect(persistP5V0079SingleBoundFlightPre(writer,{
    ...permit,horizon:"T-6h"
  })).rejects.toThrow("LATER_HORIZON_REQUIRES_DURABLE_T24_AFTER_COMMIT_WITNESS");
  await expect(persistP5V0079SingleBoundFlightPre(writer,{
    ...permit,horizon:"T-90m"
  })).rejects.toThrow("LATER_HORIZON_REQUIRES_DURABLE_T24_AFTER_COMMIT_WITNESS");
  const now=Date.now();
  await expect(persistP5V0079SingleBoundFlightPre(writer,{
    ...permit,selectedTNativeUtc:iso(now-15*60_000)
  })).rejects.toThrow("MISSED_OWN_FLIGHT_PRE_CUTOFF_NO_BACKFILL");
  const q=await admin.query("SELECT count(*)::integer AS n FROM clean.flight_snapshots");
  expect(q.rows[0].n).toBe(1);
 });

 (QUEUED_T24?it.skip:it)("reuses Phase4 conditional service records only under an explicit separately reviewed protocol",async()=>{
  const conditional:P5Stage14SingleFlightPrePermit={
   ...permit,flightInstanceId:"leg:g5a:"+h("7"),
   identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",
   externalNativeTPhysicalLegAndSourceUseReviewed:undefined,
   externalConditionalScheduleSourceAndUseReviewed:true,
   reviewedProtocolAmendmentSha256:h("5"),
   reviewedStableServiceKeySha256:h("7"),
   ...(CONDITIONAL_WITNESS?{requireProspectiveConditionalSourceMarker:true as const}:{}),
   expectedOperatorFlightNumber:"CI200",
   expectedDestinationIcao:"OMAA",
  };
  // A conditional record may not masquerade as a confirmed native leg.
  await expect(persistP5V0079SingleBoundFlightPre(writer,{
   ...permit,flightInstanceId:conditional.flightInstanceId
  })).rejects.toThrow("PHYSICAL_OPERATING_LEG_SOURCE_PROVENANCE_NOT_QUALIFIED");
  await expect(persistP5V0079SingleBoundFlightPre(writer,{
   ...conditional,reviewedProtocolAmendmentSha256:undefined
  })).rejects.toThrow("CONDITIONAL_PROTOCOL_OR_STABLE_SERVICE_KEY_UNAPPROVED");
  await expect(persistP5V0079SingleBoundFlightPre(writer,{
   ...conditional,externalNativeTPhysicalLegAndSourceUseReviewed:true
  })).rejects.toThrow("CONDITIONAL_PROTOCOL_OR_STABLE_SERVICE_KEY_UNAPPROVED");
  await expect(persistP5V0079SingleBoundFlightPre(writer,{
   ...conditional,expectedDestinationIcao:"SKBO"
  })).rejects.toThrow("CONDITIONAL_SOURCE_SERVICE_SCOPE_NOT_QUALIFIED");

  const result=await persistP5V0079SingleBoundFlightPre(writer,conditional);
  expect(result.identityEvidenceTier).toBe("CONDITIONAL_QUERY_FILTERED_SERVICE");
  expect(result.conditionalServiceCertifiedPhysicalLeg).toBe(false);
  expect(result.externalPhysicalOperatingLegIndependentlyAuthenticatedByThisFunction)
    .toBe(false);
  expect(result.sourceOriginalCommittedBeforeFlightCutoff).toBe(true);
  expect(result.flightPreCommittedBeforeOwnCutoff).toBe(true);
  expect(result.providerCalls).toBe(0);
  expect(result.phase6PaidGo).toBe(false);
  const rows=(await admin.query(
   "SELECT flight_instance_id,population_query_id,fids_response_hash,"+
   "horizon,prediction_state FROM clean.flight_snapshots ORDER BY flight_instance_id"
  )).rows;
  expect(rows).toHaveLength(2);
  expect(rows[0].flight_instance_id).toBe("leg:ci:100");
  expect(rows[1].flight_instance_id).toBe(conditional.flightInstanceId);
  expect(rows[1].population_query_id).toBe(qid);
  expect(rows[1].fids_response_hash).toBe(response);
  expect(rows[1].prediction_state).toBe("PRE_DEPARTURE");
  if(CONDITIONAL_WITNESS){
   const review:P5IndependentT24WitnessReview={flightInstanceId:conditional.flightInstanceId,sourcePopulationQueryId:qid,
    expectedSourceResponseSha256:response,expectedSourceQueryDigestSha256:query,expectedFrameSha256:conditional.reviewedFrameSha256,
    expectedConfigSha256:conditional.reviewedConfigSha256,selectedTNativeUtc:conditional.selectedTNativeUtc,expectedT24CutoffUtc:result.cutoffUtc,
    expectedSelectedTVersion:conditional.selectedTConfig.milestone+":"+conditional.selectedTConfig.version+":"+conditional.selectedTConfig.artifactHash,
    expectedWitnessOnlyRole:WITNESS_ROLE,reviewedConditionalProtocolSha256:h("5")};
   verifyP5T24PreWitnessCrossReview(conditional,review);
   await expect(persistP5T24SeparateTransactionWitness(witnessWriter,{...review,expectedSnapshotId:result.committedSnapshotId,reviewedConditionalProtocolSha256:h("9")})).rejects.toThrow("CONDITIONAL_WITNESS_SOURCE_PROTOCOL_MISMATCH");
   const witnessed=await persistP5T24SeparateTransactionWitness(witnessWriter,{...review,expectedSnapshotId:result.committedSnapshotId});
   expect(witnessed.witnessCommittedAndReadBackBeforeOwnCutoff).toBe(true);
   const receipt=draftP5UnsignedStage24ReceiptFromCommittedChain(conditional,review,result,witnessed);
   expect(receipt.receipt.flightInstanceId).toBe(conditional.flightInstanceId);
   expect(receipt.reviewedByIndependentAuthority).toBe(false);
   expect((await admin.query("SELECT count(*)::int AS n FROM clean.phase5_t24_postcommit_witness_v39 WHERE flight_instance_id=$1",[conditional.flightInstanceId])).rows[0].n).toBe(1);
   // T067: actual independent read-only login sees only conditional T24
   // metadata after real writer/witness commits; cannot access base tables.
   if(process.env.V39_P5B_CONDITIONAL_METADATA_REAL_PG16==="1"){
    const login="phase6_private_reader_login_ci_t24meta";
    await admin.query("CREATE ROLE "+login+" LOGIN NOINHERIT PASSWORD 'ci-only'");
    await admin.query("GRANT phase6_private_frozen_reader_v39 TO "+login+" WITH SET TRUE, INHERIT FALSE, ADMIN FALSE");
    const reader=new Pool({connectionString:"postgresql://"+login+":ci-only@localhost:5432/neondb?sslmode=disable",max:1});
    try{
     const c=await reader.connect();
     try{
      await c.query("SET ROLE phase6_private_frozen_reader_v39");
      await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
      expect(await assertP6ConditionalT24MetadataReader(c,login)).toMatch(/^\d{4}-/);
      const ids=[conditional.flightInstanceId,permit.flightInstanceId],args=[ids,5];
      const snap=await c.query(P6_CONDITIONAL_T24_SNAPSHOTS_SQL,args),wit=await c.query(P6_CONDITIONAL_T24_WITNESSES_SQL,args);
      expect(snap.rows).toEqual([{flight_instance_id:conditional.flightInstanceId,snapshot_id:result.committedSnapshotId}]);
      expect(wit.rows).toHaveLength(1);
      expect(wit.rows[0]).toMatchObject({flight_instance_id:conditional.flightInstanceId,snapshot_id:result.committedSnapshotId,joined_snapshot_id:result.committedSnapshotId,snapshot_horizon:"T-24h"});
      expect((await c.query(P6_CONDITIONAL_T24_SNAPSHOTS_SQL,[["leg:g5a:"+h("0")],3])).rows).toEqual([]);
      await c.query("ROLLBACK");
      await expect(c.query("SELECT * FROM clean.flight_snapshots LIMIT 1")).rejects.toThrow(/permission denied/);
      await expect(c.query("SELECT * FROM clean.phase5_t24_postcommit_witness_v39 LIMIT 1")).rejects.toThrow(/permission denied/);
      await expect(c.query("DELETE FROM phase6_private.conditional_t24_snapshot_meta_v39")).rejects.toThrow(/permission denied/);
     }finally{await c.query("ROLLBACK").catch(()=>{});c.release(true);}
    }finally{await reader.end();}
   }
  }
  await expect(persistP5V0079SingleBoundFlightPre(writer,conditional))
   .rejects.toThrow("EXISTING_PRE_NEVER_OVERWRITE_OR_RETCON");
 });
 it("writes genuine later-only T6 in disposable PG16 with no T24 and independent source-as-of approval",async()=>{
  if(STAGE29&&!QUEUED_T24)return; // Exercise the actual queue in the queued variant.
  const hasV0081=(await admin.query(
   "SELECT to_regclass('clean.phase5_t24_postcommit_witness_v39') AS obj"
  )).rows[0]?.obj;
  // Stage14's original V0079-only CI fixture has no V0081 ledger.
  // Stage17 CI includes the real V0081 installation and exercises this path.
  if(!hasV0081)return;
  // The test's synthetic Stage14 login was originally commissioned before
  // V0081. This extra SELECT is for disposable Stage17 CI only, never PROD.
  if(!STAGE29)await admin.query(
   "GRANT SELECT ON clean.phase5_t24_postcommit_witness_v39 TO "+ROLE);
  const dbNow=new Date((await admin.query(
   "SELECT clock_timestamp() AS at")).rows[0].at).getTime();
  const ownCutoff=dbNow+150_000, t=new Date(ownCutoff+6*3600_000);
  const end=new Date(t.getTime()+4*3600_000);
  const q2=h("1"),r2=h("0"),qid2="a23e4567-e89b-42d3-a456-426614174001";
  const flight="leg:ci:300";
  const dispatch=new Date(dbNow-15*60_000);
  const chargeDay=dispatch.toISOString().slice(0,10);
  // A real PG16 suite can cross the UTC dispatch-date boundary between
  // the original setup and this later-only fixture. Seed that exact date;
  // preserve the same-day budget row when both fixtures share a date.
  await admin.query(
   "INSERT INTO clean.phase5_fids_utc_charge_budget_v39"+
   "(manifest_sha256,charge_day_utc,daily_api_ceiling,daily_other_reserved_units)"+
   " VALUES($1,$2::date,1900,100) ON CONFLICT(manifest_sha256,charge_day_utc) DO NOTHING",
   [manifest,chargeDay]);
  await admin.query(
   "INSERT INTO clean.phase5_fids_allowed_query_v39"+
   "(query_digest,manifest_sha256,run_day_index,query_key,slot_id,horizon,"+
   "airport_icao,early_draw_sha256,reviewed_release_sha256,"+
   "rights_review_sha256,provider_contract_sha256,github_run_id,"+
   "service_window_start_utc,service_window_end_utc,from_local,to_local,"+
   "airport_iana_timezone,provider_api_version,fids_protocol_version,"+
   "planned_dispatch_utc,planned_charge_utc_date,hard_latest_dispatch_utc,"+
   "prediction_cutoff_utc,api_units_per_attempt,max_physical_attempts,state)"+
   " VALUES($1,$2,1,'stage14_ci_later_only','MID_A','T-6h','WSSS',"+
   "$3,$4,$5,$6,'42363348763',$7,$8,'2027-01-01T00:00',"+
   "'2027-01-01T04:00','Asia/Singapore','1.15.4','v39',"+
   "$9,$10::date,$11,$12,2,1,'ACTIVE')",
   [q2,manifest,h("4"),h("5"),rights,contract,t,end,dispatch,
    chargeDay,
    new Date(dbNow-10*60_000),new Date(ownCutoff)]);
  if(STAGE29){
   const prearmSha=createHash("sha256").update([
    "phase5-v0080",manifest,q2,"42363348763",h("4"),rights
   ].join("|")).digest("hex");
   await admin.query(
    "INSERT INTO clean.phase5_fids_github_prearm_v39("+
    "query_digest,manifest_sha256,github_run_id,early_draw_sha256,"+
    "rights_review_sha256,prearm_sha256) "+
    "VALUES($1,$2,'42363348763',$3,$4,$5)",
    [q2,manifest,h("4"),rights,prearmSha]);
  }
  await admin.query(
   "INSERT INTO clean.phase5_fids_physical_attempt_v39"+
   "(reservation_sha256,query_digest,manifest_sha256,github_run_id,"+
   "observed_selected_at_utc,charged_utc_date)"+
   " VALUES($1,$2,$3,'42363348763',$4,$5::date)",
   [r2,q2,manifest,new Date(dbNow-48*3600_000),
    chargeDay]);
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
    originalDecodedEntityBodyPreserved:true,
    originalHttpWireBytesPreserved:false,
    originalDecodedEntityBodyEvidence:{
     representation:"FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE",
     bodySha256:bodyHash,bodyBase64:payload.toString("base64"),
     bodyLengthBytes:payload.length}
   }),contract]);
  await admin.query(
   "INSERT INTO clean.flight_population"+
   "(source_airport_icao,dep_airport_icao,dep_scheduled_utc,"+
   "window_start_utc,window_end_utc,cutoff_utc,"+
   "source_type,population_query_id,analytic_identity_id,"+
   "canonical_flight_instance_id,population_role,scope_classification,"+
   "available_at,response_hash,flight_number,"+
   "query_direction,from_local,to_local,airport_iana_timezone,"+
   "codeshare_resolution_status,fids_retrieval_utc,"+
   "provider_api_version,fids_protocol_version,openapi_sha256)"+
   " VALUES('WSSS','WSSS',$1,$2,$3,$4,'fids',$5,$6,"+
   "$6,'requested_airport_primary','confirmed_core',"+
   "clock_timestamp(),$7,'CI300','Departure',"+
   "'2027-01-01T00:00','2027-01-01T04:00','Asia/Singapore',"+
   "'confirmed_operating_leg',clock_timestamp(),'1.15.4','v39',$8)",
   [t,t,end,new Date(ownCutoff),qid2,flight,response,contract]);
  await admin.query(
   "INSERT INTO clean.phase5_fids_original_binding_v39"+
   "(population_query_id,reservation_sha256,query_digest,manifest_sha256,"+
   "response_hash,decoded_original_body_sha256,rights_review_sha256,"+
   "normalized_members_count,source_expires_at_utc)"+
   " VALUES($1,$2,$3,$4,$5,$6,$7,1,clock_timestamp()+interval '1 hour')",
   [qid2,r2,q2,manifest,response,bodyHash,rights]);
  const protocol=h("a");
  const signed:P5Stage14SingleFlightPrePermit={
   ...permit,horizon:"T-6h",slot:"MID_A",queryDigestSha256:q2,
   expectedSourcePopulationQueryId:qid2,flightInstanceId:flight,
   expectedGithubSourceRunId:"42363348763",selectedTNativeUtc:t.toISOString(),
   reviewedStandaloneLaterNoT24:{
    schema:"v39.phase5.standalone-later-asof-no-t24.v1",
    reviewedProtocolSha256:protocol,
    reviewedOriginalResponseSha256:response,
    reviewedNativeTSemanticsSha256:
     permit.independentlyReviewedNativeTEvidenceSha256,
    missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",
    independentLaterAsOfAndMissingnessReviewAttested:true
   }
  };
  let fence:Parameters<typeof persistP5V0079SingleBoundFlightPre>[2]={};
  if(QUEUED_T24){
   // Admin fixture only: real V0087 task + V0088/89 fence and ACK, not a
   // newly commissioned production V0091 or signed GH runtime.
   const packet=createHash("sha256").update(JSON.stringify(signed)).digest("hex");
   await admin.query(
    "INSERT INTO clean.phase5_cd_pre_task_v39("+
    "manifest_sha256,flight_instance_id,horizon,selected_native_t_utc,"+
    "prediction_cutoff_utc,packet_sha256,source_population_query_id,"+
    "source_response_sha256,reviewed_source_rights_sha256,source_expires_at_utc)"+
    " SELECT $1,$2,'T-6h',$3,$4,$5,population_query_id::text,$7,$8,source_expires_at_utc"+
    " FROM clean.phase5_fids_original_binding_v39 WHERE population_query_id=$6::uuid",
    [manifest,flight,signed.selectedTNativeUtc,iso(ownCutoff),packet,qid2,response,rights]);
   const rows=(await admin.query(
    "SELECT task_id::text,lease_owner,lease_generation::text,packet_sha256,state"+
    " FROM clean.phase5_cd_claim_due_v39('cd-later-ci-owner',1,100)"
   )).rows;
   expect(rows).toHaveLength(1);
   expect(rows[0].state).toBe("CLAIMED");
   expect(rows[0].packet_sha256).toBe(packet);
   const x=rows[0];
   expect((await admin.query(
    "SELECT clean.phase5_cd_mark_write_started_v39($1::bigint,$2,$3::bigint) AS ok",
    [x.task_id,x.lease_owner,x.lease_generation])).rows[0].ok).toBe(true);
   fence={realV0088QueueFenceCi:{taskId:x.task_id,owner:x.lease_owner,
    generation:x.lease_generation,packetSha256:x.packet_sha256}};
  }
  await expect(persistP5V0079SingleBoundFlightPre(writer,signed,fence))
   .rejects.toThrow("MISSING_SIGNED_INDEPENDENT_STANDALONE_REVIEW");
  await expect(persistP5V0079SingleBoundFlightPre(writer,signed,{
    ...fence,independentlyApprovedStandaloneProtocolSha256:h("f")
   })).rejects.toThrow("MISSING_SIGNED_INDEPENDENT_STANDALONE_REVIEW");
  // The combined absence probe must preserve both old predicates under
  // actual PG16, including an existing T24/witness and an absent identity.
  for(const id of [flight,permit.flightInstanceId,"leg:ci:never-observed"]){
   const oldT24=await admin.query("SELECT id FROM clean.flight_snapshots WHERE flight_instance_id=$1 AND horizon='T-24h' LIMIT 2",[id]);
   const oldWitness=await admin.query(P5_STAGE24_REVIEWED_WITNESSED_T24_SQL,[id]);
   const combined=await admin.query(P5_STAGE14_STANDALONE_T24_ABSENCE_SQL,[id]);
   expect(combined.rows).toEqual([{has_t24:oldT24.rows.length>0,has_witness:oldWitness.rows.length>0}]);
  }
  const statements:string[]=[];
  const trackedWriter={async connect(){
   const c=await writer.connect(),query=c.query.bind(c);
   const tracked=Object.create(c);
   tracked.query=(sql:any,...args:any[])=>{if(typeof sql==="string")statements.push(sql);return (query as any)(sql,...args);};
   tracked.release=c.release.bind(c);
   return tracked;
  }};
  const result=await persistP5V0079SingleBoundFlightPre(trackedWriter,signed,{
    ...fence,independentlyApprovedStandaloneProtocolSha256:protocol
   });
  expect(statements.filter(x=>x===P5_STAGE14_STANDALONE_T24_ABSENCE_SQL)).toHaveLength(1);
  expect(statements).not.toContain(P5_STAGE24_REVIEWED_WITNESSED_T24_SQL);
  expect(statements.some(x=>x.startsWith("SELECT id FROM clean.flight_snapshots WHERE flight_instance_id=$1")&&x.includes("horizon='T-24h'"))).toBe(false);
  expect(result.horizon).toBe("T-6h");
  expect(result.laterPreEvidenceTier).toBe(
    "STANDALONE_ASOF_LATER_MISSING_T24");
  expect(result.authenticPersistedT24WitnessAnchoredForLaterHorizon).toBe(false);
  expect(result.missingT24ExplicitlyRecordedWithoutBackfill).toBe(true);
  expect(result.postCommitDatabaseReadbackVerified).toBe(true);
  expect(result.providerCalls).toBe(0);
  const exists=(await admin.query(
   "SELECT horizon FROM clean.flight_snapshots"+
   " WHERE flight_instance_id=$1",[flight])).rows;
  expect(exists.map(x=>x.horizon)).toEqual(["T-6h"]);
  expect((await admin.query(
   "SELECT count(*)::integer AS n FROM clean.phase5_t24_postcommit_witness_v39 WHERE flight_instance_id=$1",
   [flight])).rows[0].n).toBe(0);
  if(QUEUED_T24){
   const x=fence.realV0088QueueFenceCi!;
   const receipt=createHash("sha256").update("real-later-no-t24-v0088-ci-receipt").digest("hex");
   expect((await admin.query(
    "SELECT clean.phase5_cd_ack_verified_v39($1::bigint,$2,$3::bigint,$4::bigint,$5) AS ok",
    [x.taskId,x.owner,x.generation,result.committedSnapshotId,receipt])).rows[0].ok).toBe(true);
   const done=(await admin.query(
    "SELECT state,verified_snapshot_id::text id FROM clean.phase5_cd_pre_task_v39 WHERE task_id=$1",
    [x.taskId])).rows[0];
   expect(done).toEqual({state:"VERIFIED_ON_TIME",id:result.committedSnapshotId});
   console.log("P5_REAL_V0087_QUEUED_STANDALONE_LATER_WITHOUT_T24_STAGE14_ACK_PASS");
  }else{
   await expect(persistP5V0079SingleBoundFlightPre(writer,signed,{
    independentlyApprovedStandaloneProtocolSha256:protocol
   })).rejects.toThrow("EXISTING_PRE_NEVER_OVERWRITE_OR_RETCON");
  }
 });

});
