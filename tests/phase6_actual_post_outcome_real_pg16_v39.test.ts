/** Real PostgreSQL16 schema + restricted SOURCE-role observation only.
 * All rows are synthetic historical clock fixtures in a disposable DB.
 * No production migration, charge, provider, or independently verified label.
 */
import {describe,it,expect} from "vitest";
import {Pool,Client} from "pg";
import {publishP7PrivateSignedReviewOnce,readP7PrivateSignedReviews,postRecoveryReviewSelector} from "../server/lib/disruption/phase7PrivateSignedReviewTransport_v39";
import {exerciseNativePostPublication} from "./phase6_native_post_real_publication_fixture_v39";
import {createHash,generateKeyPairSync} from "node:crypto";
import {discoverPhase7CommittedPostScope,issuePhase7CommittedPostRecoveryReceipt,phase7CommittedPostAuditIdentity,recoverPhase7CommittedPost} from "../server/lib/disruption/phase7CommittedPostRecovery_v39";
import type {Phase7PostConsumer} from "../server/lib/disruption/phase7PostPreservationBridge_v39";
import {addCanonicalFidsEnvelopeHashV39} from "../server/lib/disruption/fidsEnvelopeCanonical_v39";
import {p5V0083FuturePostReservationSha256,auditP5FuturePostActualPriorPre,auditP5FuturePostActualPriorPreBatch,type P5ReviewedFuturePostOneGet} from "../server/lib/disruption/phase5V0083FuturePostOriginalDb_v39";
import {readP6CommittedPostOutcomeObservability} from "../server/lib/disruption/phase6ActualPostOutcomeObservability_v39";
import {readP6ActualConditionalPostOriginal,matchP6ActualConditionalPostService} from "../server/lib/disruption/phase6ConditionalScheduleReceiptProducer_v39";
import {p5ConditionalStage14Id} from "../server/lib/disruption/phase5ConditionalServiceIdentity_v39";
import type {P6ConditionalPreReceipt} from "../server/lib/disruption/phase6ConditionalScheduleReceipts_v39";
import {readP6PostSourceQueryHints} from "../server/lib/disruption/phase6NativePostSignedPublication_v39.mjs";
const URL="postgresql://postgres:postgres@localhost:5432/neondb?sslmode=disable";
const SOURCE="phase5_fids_source_prod_20261107",LOGIN="phase5_p5_source_login_20261108";
const h=(s:string)=>s.repeat(64),sha=(s:string|Buffer)=>createHash("sha256").update(s).digest("hex");
const active=process.env.P6_POST_OUTCOME_DISPOSABLE_PG16==="1"?describe:describe.skip;
active("actual V0079 + POST original on disposable PostgreSQL16",()=>{
 it("reads actual retained PRE partition and POST original without writes or paid source; no silent anchor-only matching",async()=>{
  if(process.env.GITHUB_ACTIONS!=="true"||process.env.DATABASE_URL!==URL||process.env.V39_DATABASE_RUNTIME_URL!==URL||
     process.env.ADB_AUTO_COLLECT!=="0"||process.env.V39_PHASE6_PROCESS_ARMED!=="0"||
     process.env.AERODATABOX_API_KEY||process.env.V39_P5_SOURCE_DATABASE_URL||process.env.P5_V39_OTHER_REST_RESERVE_DATABASE_URL)
   throw Error("HOLD_P6_POST_TEST_DISPOSABLE_ONLY");
  const db=new Pool({connectionString:URL,max:1});
  let login:Pool|undefined;
  try{
   const who=(await db.query("SELECT current_database() AS db,current_user AS role,current_setting('server_version_num')::int AS ver,clock_timestamp() AS t")).rows[0];
   expect(who.db).toBe("neondb");expect(who.role).toBe("postgres");expect(who.ver).toBeGreaterThanOrEqual(160000);expect(who.ver).toBeLessThan(170000);
   const now=new Date(who.t).getTime(),base=Math.floor(now/60000)*60000,iso=(n:number)=>new Date(n).toISOString();
   const from=base-180*60000,to=base-60*60000,t=base-120*60000,cutoff=t-6*3600000,
    source=iso(cutoff-120000),member=iso(cutoff-110000),issued=iso(cutoff-1000);
   const local=(n:number)=>iso(n+8*3600000).slice(0,16);
   // This actual-clock fixture is independent of UTC midnight (the paid
   // dispatch bounds have to remain on one date, even during CI at midnight).
   const midnight=Date.parse(iso(now).slice(0,10)+"T00:00:00.000Z");
   const dispatch=Math.max(midnight,base-60000),latest=Math.min(midnight+86400000-1000,dispatch+180000);
   const retrieved=iso(Math.max(dispatch,now-1000)),available=iso(now);
   const p:P5ReviewedFuturePostOneGet={schema:"v39.phase5.future-post-reviewed-outcome-one-get.v1",
    manifestSha256:sha("ci-post-actual-manifest"),requestSha256:h("b"),githubRunId:"1234567890",reviewedSourceRightsSha256:sha("ci-post-actual-rights"),
    reviewedProviderPriceSha256:h("d"),reviewedCategoryBudgetSha256:h("e"),reviewedRequestContextSha256:h("f"),
    reviewedProviderContractSha256:h("9"),reviewedFrameSha256:h("8"),runDayIndex:1,slot:"HUB",airportIcao:"WSSS",
    flightInstanceId:"leg:ci:post:001",expectedSelectedTNativeUtc:iso(t),plannedSourceFromUtc:iso(from),plannedSourceToUtc:iso(to),
    fromLocal:local(from),toLocal:local(to),airportIanaTimezone:"Asia/Singapore",
    postDispatchEarliestUtc:iso(dispatch),postDispatchHardLatestUtc:iso(latest),expectedApiUnitsPerGet:2,
    independentFuturePostRequestAndRightsReview:true};
   const reservation=p5V0083FuturePostReservationSha256(p),preId="a23e4567-e89b-42d3-a456-426614174010",postId="b23e4567-e89b-42d3-a456-426614174010";
   const mkFlight=(id:string,n:string)=>({id,number:n,codeshareStatus:"IsOperator",departure:{airport:{icao:"WSSS"},
    scheduledTime:{utc:iso(t)},revisedTime:{utc:iso(t+31*60000)},runwayTime:{utc:iso(t+42*60000)},quality:["Live"]},
    arrival:{airport:{icao:"YSSY"}},status:"Departed"});
   function envelope(departures:unknown[],fetchedAtUtc:string,post:boolean){
    const body=Buffer.from(JSON.stringify({departures,arrivals:[]}));
    return addCanonicalFidsEnvelopeHashV39({airport:p.airportIcao,fromLocal:p.fromLocal,toLocal:p.toLocal,ianaTimezone:p.airportIanaTimezone,
     fidsRequestContract:{schema:"v39.fids-request-frame.application-intent.v1",direction:"Departure",airportIcao:p.airportIcao,
      fromLocal:p.fromLocal,toLocal:p.toLocal,openapiSha256:p.reviewedProviderContractSha256,...(post?{phase5PostReservationSha256:reservation}:{})},
     ...(post?{phase5PostReservationSha256:reservation,phase5PostPurpose:"FUTURE_POST_SOURCE_OBSERVATION_NOT_AN_ACTUAL_PHYSICAL_LABEL"}:{}),
     payloadRepresentation:"RECONSTRUCTED_RESPONSE_JSON_NOT_VERBATIM_HTTP_BYTES",originalHttpWireBytesPreserved:false,originalDecodedEntityBodyPreserved:true,
     originalDecodedEntityBodyEvidence:{schema:"v39.fids-fetch-decoded-source-body.v1",representation:"FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE",
      bodySha256:sha(body),bodyLengthBytes:body.length,bodyBase64:body.toString("base64")},departures,arrivals:[],fetchedAtUtc});
   }
   const f1=mkFlight("native-ci-001","SQ78"),f2=mkFlight("native-ci-002","SQ79");
   const preRaw=envelope([f1,f2],source,false),postRaw=envelope([f1],retrieved,true),
    preHash=sha(JSON.stringify(preRaw)),postHash=sha(JSON.stringify(postRaw)),query=h("1"),preReservation=h("2"),rights=p.reviewedSourceRightsSha256;
   const q=(s:string,args?:unknown[])=>db.query(s,args);
   await q("INSERT INTO clean.phase5_fids_cycle_budget_v39(manifest_sha256,cycle_api_ceiling,other_category_reserved_units,protected_api_floor_units) VALUES($1,50000,100,100)",[p.manifestSha256]);
   await q("INSERT INTO clean.phase5_fids_day_budget_v39(manifest_sha256,run_day_index,budget_day_utc,calendar_hash,config_hash,frame_hash,early_draw_sha256,daily_api_ceiling,daily_other_reserved_units) VALUES($1,1,$2::date,$3,$4,$5,$6,1900,100)",
    [p.manifestSha256,iso(t).slice(0,10),h("3"),h("4"),p.reviewedFrameSha256,h("5")]);
   await q("INSERT INTO clean.phase5_fids_utc_charge_budget_v39(manifest_sha256,charge_day_utc,daily_api_ceiling,daily_other_reserved_units) VALUES($1,$2::date,1900,100)",[p.manifestSha256,source.slice(0,10)]);
   await q("INSERT INTO clean.phase5_fids_allowed_query_v39(query_digest,manifest_sha256,run_day_index,query_key,slot_id,horizon,airport_icao,early_draw_sha256,reviewed_release_sha256,rights_review_sha256,provider_contract_sha256,github_run_id,service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,provider_api_version,fids_protocol_version,planned_dispatch_utc,planned_charge_utc_date,hard_latest_dispatch_utc,prediction_cutoff_utc,api_units_per_attempt,max_physical_attempts,state) VALUES($1,$2,1,'synthetic_post_ci','HUB','T-6h','WSSS',$3,$4,$5,$6,'1234567890',$7,$8,$9,$10,'Asia/Singapore','ci','ci',$11,$12::date,$13,$14,2,1,'ACTIVE')",
    [query,p.manifestSha256,h("5"),h("6"),rights,p.reviewedProviderContractSha256,p.plannedSourceFromUtc,p.plannedSourceToUtc,p.fromLocal,p.toLocal,
     iso(cutoff-900000),iso(cutoff-900000).slice(0,10),iso(cutoff-180000),iso(cutoff)]);
   // Physical ledger row is a test fixture only. Use the actual staged FK
   // and original-binding trigger, not a hand-created schema substitute.
   const charge=iso(cutoff-900000).slice(0,10);
   if(charge!==source.slice(0,10))await q("INSERT INTO clean.phase5_fids_utc_charge_budget_v39(manifest_sha256,charge_day_utc,daily_api_ceiling,daily_other_reserved_units) VALUES($1,$2::date,1900,100)",[p.manifestSha256,charge]);
   await q("INSERT INTO clean.phase5_fids_physical_attempt_v39(reservation_sha256,query_digest,manifest_sha256,github_run_id,observed_selected_at_utc,charged_utc_date,committed_at_utc) VALUES($1,$2,$3,'1234567890',$4,$5::date,$6)",
    [preReservation,query,p.manifestSha256,iso(cutoff-1800000),charge,iso(cutoff-180000)]);
   for(const [qid,raw,hash,fetch,at] of [[preId,preRaw,preHash,source,source],[postId,postRaw,postHash,retrieved,available]] as const)
    await q("INSERT INTO clean.fids_query_response(population_query_id,source_airport_icao,query_direction,service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,fids_retrieval_utc,raw_persisted_at_utc,available_at,response_hash,raw_payload,provider_api_version,fids_protocol_version,openapi_sha256) VALUES($1,'WSSS','Departure',$2,$3,$4,$5,'Asia/Singapore',$6,$7,$7,$8,$9::jsonb,'ci','ci',$10)",
     [qid,p.plannedSourceFromUtc,p.plannedSourceToUtc,p.fromLocal,p.toLocal,fetch,at,hash,JSON.stringify(raw),p.reviewedProviderContractSha256]);
   for(const [qid,hash,batch,flight,num,key,at,fetch] of [
    [preId,preHash,preReservation,p.flightInstanceId,"SQ78",f1.id,member,source],
    [preId,preHash,preReservation,"leg:ci:post:002","SQ79",f2.id,member,source],
    [postId,postHash,reservation,p.flightInstanceId,"SQ78",f1.id,available,retrieved]] as const)
    await q("INSERT INTO clean.flight_population(batch_id,source_airport_icao,dep_airport_icao,arr_airport_icao,dep_scheduled_utc,window_start_utc,window_end_utc,cutoff_utc,source_type,population_query_id,analytic_identity_id,canonical_flight_instance_id,population_role,scope_classification,available_at,response_hash,flight_number,provider_record_key,query_direction,from_local,to_local,airport_iana_timezone,codeshare_resolution_status,fids_retrieval_utc,provider_api_version,fids_protocol_version,openapi_sha256) VALUES($1,'WSSS','WSSS','YSSY',$2,$3,$4,$5,'fids',$6,$7,$7,'requested_airport_primary','confirmed_core',$8,$9,$10,$11,'Departure',$12,$13,'Asia/Singapore','confirmed_operating_leg',$14,'ci','ci',$15)",
     [batch,iso(t),p.plannedSourceFromUtc,p.plannedSourceToUtc,iso(cutoff),qid,flight,at,hash,num,key,p.fromLocal,p.toLocal,fetch,p.reviewedProviderContractSha256]);
   await q("INSERT INTO clean.phase5_fids_original_binding_v39(population_query_id,reservation_sha256,query_digest,manifest_sha256,response_hash,decoded_original_body_sha256,rights_review_sha256,normalized_members_count,source_expires_at_utc) VALUES($1,$2,$3,$4,$5,$6,$7,2,$8)",
    [preId,preReservation,query,p.manifestSha256,preHash,preRaw.originalDecodedEntityBodyEvidence.bodySha256,rights,iso(now+3*3600000)]);
   for(const fid of [p.flightInstanceId,"leg:ci:post:002"])
    await q("INSERT INTO clean.flight_snapshots(flight_instance_id,prediction_state,horizon,prediction_cutoff_utc,selected_t_milestone_utc,selected_t_version,population_query_id,fids_response_hash,schedule_version,frame_hash,config_hash,features_json,missingness_flags,builder_version,provenance_json,created_at) VALUES($1,'PRE_DEPARTURE','T-6h',$2,$3,'ci-native',$4,$5,NULL,$6,$7,'[]'::jsonb,'{}'::jsonb,'ci','{}'::jsonb,$8)",
     [fid,iso(cutoff),iso(t),preId,preHash,p.reviewedFrameSha256,h("4"),issued]);
   await q("CREATE ROLE "+SOURCE+" NOLOGIN NOINHERIT");
   await q("CREATE ROLE "+LOGIN+" LOGIN NOINHERIT PASSWORD 'ci-post-only'");
   await q("GRANT "+SOURCE+" TO "+LOGIN+" WITH INHERIT FALSE, SET TRUE");
   await q("GRANT USAGE ON SCHEMA clean TO "+SOURCE);
   await q("GRANT SELECT ON clean.flight_snapshots,clean.flight_population,clean.fids_query_response,clean.phase5_fids_original_binding_v39,clean.phase5_fids_allowed_query_v39 TO "+SOURCE);
   login=new Pool({connectionString:"postgresql://"+LOGIN+":ci-post-only@localhost:5432/neondb?sslmode=disable",max:1});
   const restricted={connect:async()=>{const c=await login!.connect();await c.query("SET ROLE "+SOURCE);return c;}};
   const scope={packet:p,populationQueryId:postId,responseSha256:postHash,normalizedMembers:1,reservationSha256:reservation};
   const report=await readP6CommittedPostOutcomeObservability(restricted as any,scope);
   expect(report.byHorizon["T-6h"]).toMatchObject({retainedCutoffSafePre:2,matchedNativePost:1,postAbsent:1,actualGateOutNumericCandidates:0});
   expect(report.uniqueRetainedPreFlights).toBe(2);
   expect(report.pairedHorizonObservability).toMatchObject({retainedUniqueFlightCandidates:2,retainedT6UniquePre:2,retainedT90UniquePre:0,t6OnlyAmongRetainedHorizons:2,retainedConsistentT6T90Pairs:0,actualPhysicalLabelPairsCertified:0});
   // F048: the actual restricted session performs BEGIN/ROLLBACK before
   // the adapter loses the acknowledgement. Never return a positive audit
   // or recycle an uncertain session, even when the data read succeeded.
   for(const beginLost of [false,true])for(const rollbackLost of [false,true]){
    let rollbackCount=0,completedClockReads=0;const releases:(boolean|Error|undefined)[]=[];
    const faulted={connect:async()=>{
     const c=await restricted.connect();
     return new Proxy(c,{get(target,key){
      if(key==="query")return async(sql:string,...args:unknown[])=>{
       if(sql==="ROLLBACK")rollbackCount++;
       if(sql==="SELECT clock_timestamp() AS now")completedClockReads++;
       const result=await Reflect.apply(target.query,target,[sql,...args]);
       if(beginLost&&sql==="BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY")throw Error("CI_POST_BEGIN_ACK_LOST");
       if(rollbackLost&&sql==="ROLLBACK")throw Error("CI_POST_ROLLBACK_ACK_LOST");
       return result;
      };
      if(key==="release")return (error?:boolean|Error)=>{releases.push(error);target.release(error);};
      const value=Reflect.get(target,key);return typeof value==="function"?value.bind(target):value;
     }});
    }};
    const attempt=readP6CommittedPostOutcomeObservability(faulted as any,scope);
    if(rollbackLost)await expect(attempt).rejects.toThrow("ROLLBACK_UNACKNOWLEDGED");
    else if(beginLost)await expect(attempt).rejects.toThrow("CI_POST_BEGIN_ACK_LOST");
    else expect((await attempt).uniqueRetainedPreFlights).toBe(2);
    expect(rollbackCount).toBe(1);expect(releases).toEqual([rollbackLost]);
    expect(completedClockReads).toBe(beginLost?0:1);
    // Same real restricted fault port, now through original-reservation
    // discovery. It must not return a receipt or recycle uncertain state.
    rollbackCount=0;releases.length=0;completedClockReads=0;
    const discovery=discoverPhase7CommittedPostScope(faulted as any,p);
    if(rollbackLost)await expect(discovery).rejects.toThrow("DISCOVERY_ROLLBACK_UNACKNOWLEDGED");
    else if(beginLost)await expect(discovery).rejects.toThrow("CI_POST_BEGIN_ACK_LOST");
    else expect(await discovery).toEqual(scope);
    expect(rollbackCount).toBe(1);expect(releases).toEqual([rollbackLost]);
   }
   console.log("F048_ACTUAL_POST_DISCOVERY_RESTRICTED_TRANSACTION_CLEANUP_PASS");
   expect((await readP6CommittedPostOutcomeObservability(restricted as any,scope)).uniqueRetainedPreFlights).toBe(2);
   console.log("F048_ACTUAL_POST_RESTRICTED_TRANSACTION_CLEANUP_AND_FINAL_CLOCK_PASS");
   // Exercise the real restricted SQL recovery lookup and receipt validation.
   // The signer and consumer are disposable CI fixtures, not production proof.
   expect(await discoverPhase7CommittedPostScope(restricted as any,p)).toEqual(scope);
   await expect(discoverPhase7CommittedPostScope(restricted as any,{...p,githubRunId:"1234567891"})).rejects.toThrow("DISCOVERY_NO_UNIQUE_LIVE_ORIGINAL_NO_REPLAY");
   const {privateKey,publicKey}=generateKeyPairSync("ed25519");
   const recoveryEnv={V39_P5_MANIFEST_SHA256:p.manifestSha256,V39_P5_RIGHTS_SHA256:rights,
    P6_PHASE7_POST_RECOVERY_REVIEWER_APPROVED:"1",P6_PHASE7_POST_PRESERVATION_POLICY_SHA256:sha("ci-recovery-policy"),
    P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256:sha(publicKey.export({type:"spki",format:"der"})),
    P6_PHASE7_POST_OUTCOME_REVIEWER_PUBLIC_KEY_BASE64:Buffer.from(publicKey.export({type:"spki",format:"pem"})).toString("base64")};
   const recoveryReceipt=await issuePhase7CommittedPostRecoveryReceipt({env:recoveryEnv,source:restricted as any,scope,
    priorAudit:{sha256:phase7CommittedPostAuditIdentity(report),observedAtUtc:report.privateObservedDbClockUtc},signer:privateKey});
   expect(JSON.stringify(recoveryReceipt)).not.toContain("payloadBase64");
   // End-to-end actual SOURCE audit -> independent signature -> real private
   // publisher -> separate reader -> no-GET consumer, all disposable.
   const readerLogin="phase6_private_reader_login_ci_epoch",publisherLogin="phase6_private_publisher_login_ci_epoch";
   const reader=new Client({connectionString:"postgresql://"+readerLogin+":ci-only-day-read@localhost:5432/neondb?sslmode=disable"});
   const publisher=new Client({connectionString:"postgresql://"+publisherLogin+":ci-only-day-pub@localhost:5432/neondb?sslmode=disable"});
   const code="c".repeat(40),selector=postRecoveryReviewSelector(scope);
   const trust={expectedReaderSessionLogin:readerLogin,expectedPublisherSessionLogin:publisherLogin,env:{...recoveryEnv,
    ADB_AUTO_COLLECT:"0",GITHUB_SHA:code,V39_P5_POST_APPROVED_CODE_SHA:code,P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",P6_PHASE7_PRIVATE_REVIEW_PUBLISH_APPROVED:"1"}};
   let stored:unknown;
   try{
    await reader.connect();await publisher.connect();await reader.query("SET ROLE phase6_private_frozen_reader_v39");await publisher.query("SET ROLE phase6_private_frozen_publisher_v39");
    expect(await publishP7PrivateSignedReviewOnce({client:publisher,reader,trust,selector,wire:recoveryReceipt.privateWire})).toMatchObject({status:"P7_SIGNED_WIRE_COMMITTED_INDEPENDENT_READBACK_NO_GO",providerCalls:0});
    stored=(await readP7PrivateSignedReviews(reader,trust,[selector])).get(selector.scopeSha256);
    expect(stored).toEqual(recoveryReceipt.privateWire);
    await expect(publishP7PrivateSignedReviewOnce({client:publisher,reader,trust,selector,wire:recoveryReceipt.privateWire})).rejects.toThrow("ALREADY_PRESENT_READ_ONLY_RECONCILE");
    expect((await readP7PrivateSignedReviews(reader,trust,[selector])).get(selector.scopeSha256)).toEqual(stored);
   }finally{await Promise.allSettled([reader.end(),publisher.end()])}
   let consumed=0;
   const recoveryConsumer:Phase7PostConsumer={policySha256:recoveryEnv.P6_PHASE7_POST_PRESERVATION_POLICY_SHA256,
    preflight:async()=>{},preserveCommitted:async(s,a)=>{
     expect(s).toEqual(scope);expect(a.uniqueRetainedPreFlights).toBe(2);consumed++;
     return {independentlyReadBack:true,sourceMappingPersisted:false,providerCalls:0,verifiedGroupCount:2,heldGroupCount:0,excludedAmbiguousGroupCount:0,accountedRetainedFlightCount:2};
    }};
   const recovered=await recoverPhase7CommittedPost({env:recoveryEnv,scope,wire:stored,source:restricted as any,consumer:recoveryConsumer});
   expect(recovered).toMatchObject({status:"COMMITTED_POST_RECOVERY_INDEPENDENT_READBACK_NO_GET",verifiedGroupCount:2,paidReservations:0,providerCalls:0,phase6PaidGo:false});
   expect(consumed).toBe(1);
   const hint=await readP6PostSourceQueryHints({sourcePool:restricted,trust:{manifestSha256:p.manifestSha256},runDayIndex:1,queryDigests:[query],frameSha256:p.reviewedFrameSha256});
   expect(hint.hintCount).toBe(1);
   expect(hint.privateHints[0].committedPreHintCount).toBe(2);
   // The actual same-flight V0083 admission and the batched native
   // producer must agree against the real SOURCE role and original schema.
   const prior=await auditP5FuturePostActualPriorPre(restricted as any,p,[query]);
   expect(prior.observedValidHorizons).toEqual(["T-6h"]);
   expect(prior.boundSourceRegistryValidHorizonCount).toBe(1);
   const batchScope={manifestSha256:p.manifestSha256,runDayIndex:1,airportIcao:p.airportIcao,
    reviewedFrameSha256:p.reviewedFrameSha256,candidates:[p.flightInstanceId,"leg:ci:post:002","leg:ci:post:missing"].map(flightInstanceId=>({
     flightInstanceId,expectedSelectedTNativeUtc:p.expectedSelectedTNativeUtc,boundSourceQueryDigests:[query]}))};
   const batch=await auditP5FuturePostActualPriorPreBatch(restricted as any,batchScope);
   expect(batch).toMatchObject({candidateCount:3,eligibleCount:2,unavailableCount:1,providerCalls:0,databaseWrites:0});
   expect(batch.privateDecisions[0]).toMatchObject({status:"VALID_ACTUAL_PRE_FOR_POST_REVIEW",pre:prior});
   await expect(auditP5FuturePostActualPriorPre(restricted as any,p,[h("0")])).rejects.toThrow("NO_VALID_PRE_FROM_EXACT_SIGNED_SOURCE_REGISTRY");
   console.log("P6_POST_ACTUAL_SINGLETON_AND_BATCH_SOURCE_ADMISSION_PG16_PASS");
   expect(report.providerCalls).toBe(0);expect(report.databaseWrites).toBe(0);
   console.log("P6_POST_ACTUAL_PARTITION_RESTRICTED_PG16=PASS SYNTHETIC_ONLY PROVIDER_CALLS=0");
   await exerciseNativePostPublication(p,restricted,query);
   // Extend the same real schema and scoped SOURCE connection to the
   // preferred primary/update comparison. No T24 fabrication after the
   // original 23h source binding expires. Explicitly separate historical
   // committed cutoff evidence from currently retained observation.
   const cutoff90=t-90*60000,source90=iso(cutoff90-120000),member90=iso(cutoff90-110000),issued90=iso(cutoff90-1000),
    pre90Id="c23e4567-e89b-42d3-a456-426614174010",query90=h("7"),reservation90=h("0"),
    raw90=envelope([f1],source90,false),hash90=sha(JSON.stringify(raw90)),charge90=iso(cutoff90-900000).slice(0,10);
   await q("INSERT INTO clean.phase5_fids_utc_charge_budget_v39(manifest_sha256,charge_day_utc,daily_api_ceiling,daily_other_reserved_units) VALUES($1,$2::date,1900,100) ON CONFLICT(manifest_sha256,charge_day_utc) DO NOTHING",[p.manifestSha256,charge90]);
   await q("INSERT INTO clean.phase5_fids_allowed_query_v39(query_digest,manifest_sha256,run_day_index,query_key,slot_id,horizon,airport_icao,early_draw_sha256,reviewed_release_sha256,rights_review_sha256,provider_contract_sha256,github_run_id,service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,provider_api_version,fids_protocol_version,planned_dispatch_utc,planned_charge_utc_date,hard_latest_dispatch_utc,prediction_cutoff_utc,api_units_per_attempt,max_physical_attempts,state) VALUES($1,$2,1,'synthetic_post_ci_t90','HUB','T-90m','WSSS',$3,$4,$5,$6,'1234567890',$7,$8,$9,$10,'Asia/Singapore','ci','ci',$11,$12::date,$13,$14,2,1,'ACTIVE')",
    [query90,p.manifestSha256,h("5"),h("6"),rights,p.reviewedProviderContractSha256,p.plannedSourceFromUtc,p.plannedSourceToUtc,p.fromLocal,p.toLocal,
     iso(cutoff90-900000),charge90,iso(cutoff90-180000),iso(cutoff90)]);
   await q("INSERT INTO clean.phase5_fids_physical_attempt_v39(reservation_sha256,query_digest,manifest_sha256,github_run_id,observed_selected_at_utc,charged_utc_date,committed_at_utc) VALUES($1,$2,$3,'1234567890',$4,$5::date,$6)",
    [reservation90,query90,p.manifestSha256,iso(cutoff90-1800000),charge90,iso(cutoff90-180000)]);
   await q("INSERT INTO clean.fids_query_response(population_query_id,source_airport_icao,query_direction,service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,fids_retrieval_utc,raw_persisted_at_utc,available_at,response_hash,raw_payload,provider_api_version,fids_protocol_version,openapi_sha256) VALUES($1,'WSSS','Departure',$2,$3,$4,$5,'Asia/Singapore',$6,$6,$6,$7,$8::jsonb,'ci','ci',$9)",
    [pre90Id,p.plannedSourceFromUtc,p.plannedSourceToUtc,p.fromLocal,p.toLocal,source90,hash90,JSON.stringify(raw90),p.reviewedProviderContractSha256]);
   await q("INSERT INTO clean.flight_population(batch_id,source_airport_icao,dep_airport_icao,arr_airport_icao,dep_scheduled_utc,window_start_utc,window_end_utc,cutoff_utc,source_type,population_query_id,analytic_identity_id,canonical_flight_instance_id,population_role,scope_classification,available_at,response_hash,flight_number,provider_record_key,query_direction,from_local,to_local,airport_iana_timezone,codeshare_resolution_status,fids_retrieval_utc,provider_api_version,fids_protocol_version,openapi_sha256) VALUES($1,'WSSS','WSSS','YSSY',$2,$3,$4,$5,'fids',$6,$7,$7,'requested_airport_primary','confirmed_core',$8,$9,'SQ78',$10,'Departure',$11,$12,'Asia/Singapore','confirmed_operating_leg',$13,'ci','ci',$14)",
    [reservation90,iso(t),p.plannedSourceFromUtc,p.plannedSourceToUtc,iso(cutoff90),pre90Id,p.flightInstanceId,member90,hash90,f1.id,p.fromLocal,p.toLocal,source90,p.reviewedProviderContractSha256]);
   // An already expired raw source is refused by V0079; don't fake a
   // historical successful binding or extend its technical lifetime.
   const bind90="INSERT INTO clean.phase5_fids_original_binding_v39(population_query_id,reservation_sha256,query_digest,manifest_sha256,response_hash,decoded_original_body_sha256,rights_review_sha256,normalized_members_count,source_expires_at_utc) VALUES($1,$2,$3,$4,$5,$6,$7,1,$8)";
   const bindScope=[pre90Id,reservation90,query90,p.manifestSha256,hash90,raw90.originalDecodedEntityBodyEvidence.bodySha256,rights];
   await expect(q(bind90,[...bindScope,iso(now-1000)])).rejects.toThrow("P5_ORIGINAL_SOURCE_FRAME_CLOCK_RIGHTS_HOLD");
   await q(bind90,[...bindScope,iso(now+3*3600000)]);
   await q("INSERT INTO clean.flight_snapshots(flight_instance_id,prediction_state,horizon,prediction_cutoff_utc,selected_t_milestone_utc,selected_t_version,population_query_id,fids_response_hash,schedule_version,frame_hash,config_hash,features_json,missingness_flags,builder_version,provenance_json,created_at) VALUES($1,'PRE_DEPARTURE','T-90m',$2,$3,'ci-native',$4,$5,NULL,$6,$7,'[]'::jsonb,'{}'::jsonb,'ci','{}'::jsonb,$8)",
    [p.flightInstanceId,iso(cutoff90),iso(t),pre90Id,hash90,p.reviewedFrameSha256,h("4"),issued90]);
   const paired=await readP6CommittedPostOutcomeObservability(restricted as any,scope);
   expect(paired.byHorizon["T-90m"]).toMatchObject({retainedCutoffSafePre:1,matchedNativePost:1,actualGateOutNumericCandidates:0});
   expect(paired.pairedHorizonObservability).toMatchObject({retainedUniqueFlightCandidates:2,retainedT6UniquePre:2,retainedT90UniquePre:1,retainedT24UniquePre:0,
    retainedConsistentT6T90Pairs:1,sameNativeReportedPostT6T90PairsAfterScheduledT:1,t6OnlyAmongRetainedHorizons:1,
    retainedConsistentT6T24Pairs:0,actualPhysicalLabelPairsCertified:0,fullStudyDenominatorCertified:false});
   // A later change in the retained denominator must never be silently settled.
   await expect(recoverPhase7CommittedPost({env:recoveryEnv,scope,wire:recoveryReceipt.privateWire,source:restricted as any,consumer:recoveryConsumer})).rejects.toThrow("LIVE_AUDIT_DRIFT");
   expect(consumed).toBe(1);
   console.log("P7_COMMITTED_POST_RECOVERY_REAL_SOURCE_SQL_CI_SIGNER_AND_CONSUMER_ONLY_NO_GET_PASS");
   const priorPaired=await auditP5FuturePostActualPriorPre(restricted as any,p,[query,query90]);
   expect(priorPaired.observedValidHorizons).toEqual(["T-6h","T-90m"]);
   expect(priorPaired.missingPreHorizons).toEqual(["T-24h"]);
   expect(priorPaired.boundSourceRegistryValidHorizonCount).toBe(2);
   expect(paired.physicalGateOutLabels).toBe(0);
   expect(paired.providerCalls).toBe(0);expect(paired.databaseWrites).toBe(0);
   console.log("P6_ACTUAL_SCHEMA_PAIRED_T6_T90_WITH_MISSING_T24_AND_EXPIRED_BINDING_REFUSAL_PASS_NO_PROVIDER_NO_PHYSICAL_LABEL");

   // F029/F030/F042: use the same real restricted SOURCE role and actual
   // retained-original schema for a distinct synthetic ID-less POST. The
   // comparison PRE metadata below is a fixture, not a committed PRE claim.
   // No mocking of the POST original reader, matcher, clock or SQL.
   const cohort=iso(t-86400000),conditionalFlight=p5ConditionalStage14Id({carrier:"SQ",number:"80",origin:"WSSS",destination:"YSSY"},cohort);
   const cp:P5ReviewedFuturePostOneGet={...p,requestSha256:sha("ci conditional post request"),
    githubRunId:"1234567891",flightInstanceId:conditionalFlight};
   const cr=p5V0083FuturePostReservationSha256(cp),cid="d23e4567-e89b-42d3-a456-426614174010";
   const moved=iso(t+20*60000),conditionalMember={number:"SQ80",codeshareStatus:"IsOperator",isCargo:false,
    airline:{icao:"SIA"},departure:{airport:{icao:"WSSS"},scheduledTime:{utc:moved}},arrival:{airport:{icao:"YSSY"}},status:"Departed"};
   const body=Buffer.from(JSON.stringify({departures:[conditionalMember],arrivals:[]}));
   const conditionalRaw=addCanonicalFidsEnvelopeHashV39({airport:cp.airportIcao,fromLocal:cp.fromLocal,toLocal:cp.toLocal,ianaTimezone:cp.airportIanaTimezone,
    fidsRequestContract:{schema:"v39.fids-request-frame.application-intent.v1",endpointKind:"airport_local_fids",direction:"Departure",airportIcao:cp.airportIcao,
     fromLocal:cp.fromLocal,toLocal:cp.toLocal,openapiSha256:cp.reviewedProviderContractSha256,phase5PostReservationSha256:cr,
     withLeg:true,withCargo:false,withPrivate:false,withCancelled:true,withCodeshared:true,withLocation:false},
    phase5PostReservationSha256:cr,phase5PostPurpose:"FUTURE_POST_SOURCE_OBSERVATION_NOT_AN_ACTUAL_PHYSICAL_LABEL",
    payloadRepresentation:"RECONSTRUCTED_RESPONSE_JSON_NOT_VERBATIM_HTTP_BYTES",originalHttpWireBytesPreserved:false,originalDecodedEntityBodyPreserved:true,
    originalDecodedEntityBodyEvidence:{schema:"v39.fids-fetch-decoded-source-body.v1",representation:"FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE",
     bodySha256:sha(body),bodyLengthBytes:body.length,bodyBase64:body.toString("base64")},departures:[conditionalMember],arrivals:[],fetchedAtUtc:retrieved});
   const ch=sha(JSON.stringify(conditionalRaw));
   await q("INSERT INTO clean.fids_query_response(population_query_id,source_airport_icao,query_direction,service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,fids_retrieval_utc,raw_persisted_at_utc,available_at,response_hash,raw_payload,provider_api_version,fids_protocol_version,openapi_sha256) VALUES($1,'WSSS','Departure',$2,$3,$4,$5,'Asia/Singapore',$6,$7,$7,$8,$9::jsonb,'ci','ci',$10)",
    [cid,cp.plannedSourceFromUtc,cp.plannedSourceToUtc,cp.fromLocal,cp.toLocal,retrieved,available,ch,JSON.stringify(conditionalRaw),cp.reviewedProviderContractSha256]);
   await q("INSERT INTO clean.flight_population(batch_id,source_airport_icao,dep_airport_icao,arr_airport_icao,dep_scheduled_utc,window_start_utc,window_end_utc,cutoff_utc,source_type,population_query_id,analytic_identity_id,canonical_flight_instance_id,population_role,scope_classification,available_at,response_hash,flight_number,query_direction,from_local,to_local,airport_iana_timezone,codeshare_resolution_status,fids_retrieval_utc,provider_api_version,fids_protocol_version,openapi_sha256) VALUES($1,'WSSS','WSSS','YSSY',$2,$3,$4,$5,'fids',$6,$7,$7,'requested_airport_primary','unknown',$8,$9,'SQ80','Departure',$10,$11,'Asia/Singapore','g5a_conditional_operator_composite_no_native_id',$12,'ci','ci',$13)",
    [cr,moved,cp.plannedSourceFromUtc,cp.plannedSourceToUtc,iso(cutoff),cid,conditionalFlight,available,ch,cp.fromLocal,cp.toLocal,retrieved,cp.reviewedProviderContractSha256]);
   const cs={packet:cp,populationQueryId:cid,responseSha256:ch,normalizedMembers:1,reservationSha256:cr};
   const comparison:Pick<P6ConditionalPreReceipt,"observation"|"sourceScope">={
    observation:{schema:"v39.phase5.conditional-schedule-receipt.v1",lane:"PRE",manifestSha256:cp.manifestSha256,protocolSha256:sha("ci conditional protocol"),
     rightsSha256:rights,runDayIndex:1,serviceKey:conditionalFlight,operatorFlightNumber:"SQ80",originIcao:"WSSS",destinationIcao:"YSSY",
     sourceQueryId:"e23e4567-e89b-42d3-a456-426614174010",sourceResponseSha256:sha("ci pre fixture response"),sourceBodySha256:sha("ci pre fixture body"),
     sourceAvailableUtc:source,sourceExpiresUtc:iso(now+3*3600000),sourcePlannedUtc:iso(cutoff-900000),reviewedAtUtc:issued,
     scheduledDepartureUtc:iso(t),firstScheduledDepartureUtc:iso(t),horizon:"T-6h",preIssueReceiptSha256:null,preIssuedUtc:null,postReservationSha256:null,
     positiveOperatorUnique:true,nativeOperatingLegCertified:false},
    sourceScope:{queryDigestSha256:query,frameSha256:cp.reviewedFrameSha256,configSha256:h("4"),selectedTVersion:"ci-conditional",
     releaseSha256:h("6"),providerContractSha256:cp.reviewedProviderContractSha256,slot:"HUB",cohortStartUtc:cohort,
     serviceWindowStartUtc:cp.plannedSourceFromUtc,serviceWindowEndUtc:cp.plannedSourceToUtc}};
   const actual=await readP6ActualConditionalPostOriginal(restricted,cs);
   expect(matchP6ActualConditionalPostService(actual,comparison)).toEqual({scheduledDepartureUtc:moved,sourceBodySha256:sha(body)});
   expect(Date.parse(moved)-Date.parse(comparison.observation.scheduledDepartureUtc)).toBe(20*60000);
   expect(()=>matchP6ActualConditionalPostService(actual,{...comparison,observation:{...comparison.observation,serviceKey:"leg:g5a:"+sha("foreign service")}})).toThrow("POST_MISSING_OR_AMBIGUOUS_SERVICE");
   expect(()=>matchP6ActualConditionalPostService(actual,{...comparison,observation:{...comparison.observation,destinationIcao:"YMML"}})).toThrow("POST_SERVICE_EVIDENCE");
   expect(()=>matchP6ActualConditionalPostService({...actual,row:actual.row},comparison)).toThrow("ACTUAL_POST_READ_REQUIRED");
   await expect(readP6ActualConditionalPostOriginal(restricted,{...cs,responseSha256:sha("foreign body")})).rejects.toThrow("POST_SOURCE_CLOCK_OR_COUNT");
   await expect(readP6ActualConditionalPostOriginal(restricted,{...cs,normalizedMembers:2})).rejects.toThrow("COMMITTED_ORIGINAL_OR_SCOPE_DRIFT");
   console.log("F029_F030_F042_ACTUAL_CONDITIONAL_POST_ORIGINAL_IDLESS_MATCH_REAL_PG16_PASS_NO_PROVIDER_NO_PHYSICAL_LABEL");

  }finally{await Promise.allSettled([db.end(),login?.end()]);}
 },60000);
});
