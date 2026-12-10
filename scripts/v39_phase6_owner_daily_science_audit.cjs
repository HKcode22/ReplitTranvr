"use strict";
const {createRequire}=require("node:module");
const {join}=require("node:path");
const {Client}=createRequire(join(process.cwd(),"package.json"))("pg");
async function main(){
 if(!process.env.DATABASE_URL||process.env.NODE_TLS_REJECT_UNAUTHORIZED==="0")throw Error("DB_OR_TLS");
 const url=new URL(process.env.DATABASE_URL);url.searchParams.set("sslmode","verify-full");
 const c=new Client({connectionString:url.toString(),connectionTimeoutMillis:8000,query_timeout:35000});
 let stage="DB_IDENTITY";
 try{
  await c.connect();
  await c.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='25s'");
  const g=(await c.query("SELECT current_database()='neondb' db,current_user='neondb_owner' owner,NOT pg_is_in_recovery() primary,current_setting('transaction_read_only')='on' ro,transaction_timestamp() at")).rows[0];
  if(!g.db||!g.owner||!g.primary||!g.ro)throw Error("DB_IDENTITY");
  const a=await c.query("SELECT DISTINCT manifest_sha256 FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL");
  if(a.rowCount!==1||!/^[a-f0-9]{64}$/.test(a.rows[0].manifest_sha256))throw Error("ACTIVE_MANIFEST");
  const m=a.rows[0].manifest_sha256;
  stage="SOURCE_COUNTS";
  const q=await c.query(`
   WITH x AS (
    SELECT q.run_day_index,q.horizon,q.planned_dispatch_utc,q.hard_latest_dispatch_utc,
     EXISTS(SELECT 1 FROM clean.phase5_fids_physical_attempt_v39 a WHERE a.manifest_sha256=q.manifest_sha256 AND a.query_digest=q.query_digest) reserved,
     EXISTS(SELECT 1 FROM clean.phase5_fids_original_binding_v39 b WHERE b.manifest_sha256=q.manifest_sha256 AND b.query_digest=q.query_digest) bound
    FROM clean.phase5_fids_allowed_query_v39 q WHERE q.manifest_sha256=$1 AND q.run_day_index BETWEEN 1 AND 31
   ) SELECT run_day_index,horizon,count(*)::int prepared_queries,
      count(*) FILTER (WHERE reserved)::int reserved_queries,count(*) FILTER(WHERE bound)::int bound_queries,
      count(*) FILTER(WHERE reserved AND NOT bound)::int reserved_without_original,
      count(*) FILTER(WHERE NOT reserved AND hard_latest_dispatch_utc<transaction_timestamp())::int elapsed_unreserved,
      count(*) FILTER(WHERE NOT reserved AND planned_dispatch_utc<=transaction_timestamp() AND hard_latest_dispatch_utc>=transaction_timestamp())::int currently_open_unreserved,
      count(*) FILTER(WHERE NOT reserved AND planned_dispatch_utc>transaction_timestamp())::int future_unreserved
   FROM x GROUP BY 1,2 ORDER BY 1,2`,[m]);
  stage="PREPARED_SCHEDULE_AND_RECENT_ADDITIONS";
  const schedule=await c.query(`
    WITH x AS (
     SELECT q.run_day_index,q.horizon,q.planned_dispatch_utc,q.hard_latest_dispatch_utc,
      EXISTS(SELECT 1 FROM clean.phase5_fids_physical_attempt_v39 a WHERE a.manifest_sha256=q.manifest_sha256 AND a.query_digest=q.query_digest) reserved,
      EXISTS(SELECT 1 FROM clean.phase5_fids_original_binding_v39 b WHERE b.manifest_sha256=q.manifest_sha256 AND b.query_digest=q.query_digest) bound
     FROM clean.phase5_fids_allowed_query_v39 q WHERE q.manifest_sha256=$1
    ) SELECT run_day_index,horizon,min(planned_dispatch_utc) first_planned_utc,max(planned_dispatch_utc) last_planned_utc,
      min(planned_dispatch_utc AT TIME ZONE 'America/Los_Angeles')::text first_planned_california,
      max(planned_dispatch_utc AT TIME ZONE 'America/Los_Angeles')::text last_planned_california,
      count(DISTINCT planned_dispatch_utc)::int planned_slots,count(*)::int prepared_queries,
      count(*) FILTER(WHERE reserved)::int reserved_queries,count(*) FILTER(WHERE bound)::int bound_queries,
      count(*) FILTER(WHERE NOT reserved AND hard_latest_dispatch_utc<transaction_timestamp())::int elapsed_unreserved,
      count(*) FILTER(WHERE NOT reserved AND hard_latest_dispatch_utc>=transaction_timestamp())::int remaining_unreserved
    FROM x GROUP BY 1,2 ORDER BY min(planned_dispatch_utc),1,2`,[m]);
  const upcoming=await c.query(`
    WITH x AS (
     SELECT q.run_day_index,q.horizon,q.planned_dispatch_utc,q.hard_latest_dispatch_utc,
      EXISTS(SELECT 1 FROM clean.phase5_fids_physical_attempt_v39 a WHERE a.manifest_sha256=q.manifest_sha256 AND a.query_digest=q.query_digest) reserved,
      EXISTS(SELECT 1 FROM clean.phase5_fids_original_binding_v39 b WHERE b.manifest_sha256=q.manifest_sha256 AND b.query_digest=q.query_digest) bound
     FROM clean.phase5_fids_allowed_query_v39 q WHERE q.manifest_sha256=$1
       AND q.hard_latest_dispatch_utc>=transaction_timestamp()
       AND q.planned_dispatch_utc<transaction_timestamp()+interval '48 hours'
    ) SELECT run_day_index,horizon,planned_dispatch_utc,
     (planned_dispatch_utc AT TIME ZONE 'America/Los_Angeles')::text california_time,
     min(hard_latest_dispatch_utc) earliest_hard_latest_utc,
     count(*)::int prepared_queries,count(*) FILTER(WHERE reserved)::int reserved_queries,
     count(*) FILTER(WHERE bound)::int bound_queries,
     count(*) FILTER(WHERE NOT reserved)::int unreserved_queries
    FROM x GROUP BY 1,2,3 ORDER BY 3,1,2`,[m]);
  console.log(JSON.stringify({status:"P6_FULL_PREPARED_SCHEDULE_READONLY",at:g.at,timezone:"America/Los_Angeles",allPreparedBlocks:schedule.rows,upcoming48Hours:upcoming.rows,preparedIsNotSignedAdmission:true,providerCalls:0,databaseWrites:0}));
  const recent=await c.query(`
    SELECT q.run_day_index,q.horizon,
     count(DISTINCT b.query_digest) FILTER(WHERE b.bound_at_utc>=transaction_timestamp()-interval '15 minutes')::int original_bindings_last_15m,
     count(DISTINCT b.query_digest) FILTER(WHERE b.bound_at_utc>=transaction_timestamp()-interval '1 hour')::int original_bindings_last_1h,
     count(DISTINCT b.query_digest) FILTER(WHERE b.bound_at_utc>=transaction_timestamp()-interval '24 hours')::int original_bindings_last_24h,
     max(b.bound_at_utc) latest_original_binding_utc,
     count(DISTINCT s.id) FILTER(WHERE s.created_at>=transaction_timestamp()-interval '15 minutes')::int pre_created_last_15m,
     count(DISTINCT s.id) FILTER(WHERE s.created_at>=transaction_timestamp()-interval '1 hour')::int pre_created_last_1h,
     count(DISTINCT s.id) FILTER(WHERE s.created_at>=transaction_timestamp()-interval '24 hours')::int pre_created_last_24h,
     count(DISTINCT s.id) FILTER(WHERE s.created_at>=transaction_timestamp()-interval '24 hours' AND s.created_at<=s.prediction_cutoff_utc AND t.state='VERIFIED_ON_TIME')::int verified_pre_created_last_24h,
     max(s.created_at) latest_pre_creation_utc
    FROM clean.phase5_fids_allowed_query_v39 q
    JOIN clean.phase5_fids_original_binding_v39 b USING(manifest_sha256,query_digest)
    LEFT JOIN clean.flight_snapshots s ON s.population_query_id=b.population_query_id::text AND s.fids_response_hash=b.response_hash
       AND s.horizon=q.horizon AND s.prediction_state='PRE_DEPARTURE'
    LEFT JOIN clean.phase5_cd_pre_task_v39 t ON t.manifest_sha256=q.manifest_sha256 AND t.verified_snapshot_id=s.id
       AND t.flight_instance_id=s.flight_instance_id AND t.horizon=s.horizon
    WHERE q.manifest_sha256=$1
    GROUP BY 1,2 ORDER BY 1,2`,[m]);
  console.log(JSON.stringify({status:"P6_RECENT_DATABASE_ADDITIONS_READONLY",at:g.at,rows:recent.rows,creationTimeIsNotIndependentCommitProof:true,windowsOverlapNotAdditive:true,providerCalls:0,databaseWrites:0}));
  stage="NEXT_PREPARED_WINDOWS";
  const next=await c.query(`
    SELECT q.run_day_index,q.horizon,q.planned_dispatch_utc,
     min(q.hard_latest_dispatch_utc) earliest_hard_latest_utc,
     count(*)::int unreserved_queries
    FROM clean.phase5_fids_allowed_query_v39 q
    WHERE q.manifest_sha256=$1 AND q.hard_latest_dispatch_utc>=transaction_timestamp()
      AND NOT EXISTS (SELECT 1 FROM clean.phase5_fids_physical_attempt_v39 a WHERE a.manifest_sha256=q.manifest_sha256 AND a.query_digest=q.query_digest)
    GROUP BY 1,2,3 ORDER BY 3,1,2 LIMIT 12`,[m]);
  stage="DURABLE_PRE";
  const pre=await c.query(`
    SELECT t.horizon,t.state,count(*)::int tasks,
    count(*) FILTER(WHERE t.state='VERIFIED_ON_TIME' AND s.id IS NOT NULL AND s.created_at<=s.prediction_cutoff_utc AND s.prediction_state='PRE_DEPARTURE')::int linked_cutoff_safe_verified
    FROM clean.phase5_cd_pre_task_v39 t
    LEFT JOIN clean.flight_snapshots s ON s.id=t.verified_snapshot_id AND s.population_query_id=t.source_population_query_id::text AND s.fids_response_hash=t.source_response_sha256 AND s.horizon=t.horizon AND s.flight_instance_id=t.flight_instance_id
    WHERE t.manifest_sha256=$1 GROUP BY 1,2 ORDER BY 1,2`,[m]);
  stage="ALL_STUDY_DURABLE_PRE_AND_WITNESS";
  const durable=await c.query(`
    SELECT q.run_day_index,q.horizon,
      CASE WHEN s.flight_instance_id ~ '^leg:g5a:[a-f0-9]{64}$' THEN 'CONDITIONAL_COMPOSITE' ELSE 'OTHER_IDENTITY' END AS identity_class,
      count(DISTINCT s.id)::int source_linked_pre_rows,
      count(DISTINCT s.flight_instance_id)::int distinct_flight_instances,
      count(DISTINCT s.flight_instance_id) FILTER(WHERE s.created_at<=s.prediction_cutoff_utc AND t.state='VERIFIED_ON_TIME')::int distinct_verified_flight_instances,
      count(DISTINCT s.id) FILTER(WHERE s.created_at<=s.prediction_cutoff_utc)::int cutoff_safe_created_rows,
      count(DISTINCT s.id) FILTER(WHERE t.state='VERIFIED_ON_TIME' AND t.verified_snapshot_id=s.id AND s.created_at<=s.prediction_cutoff_utc)::int verified_queue_linked_rows,
      count(DISTINCT s.id) FILTER(WHERE q.horizon='T-24h' AND w.snapshot_id IS NOT NULL AND w.flight_instance_id=s.flight_instance_id
       AND w.population_query_id=s.population_query_id AND w.fids_response_hash=s.fids_response_hash
       AND w.source_query_digest=q.query_digest AND w.t24_cutoff_utc=s.prediction_cutoff_utc
       AND w.selected_t_native_utc=s.selected_t_milestone_utc AND w.selected_t_version=s.selected_t_version
       AND w.frame_hash=s.frame_hash AND w.config_hash=s.config_hash
       AND s.created_at<=s.prediction_cutoff_utc AND w.post_pre_commit_db_observed_at_utc>=s.created_at)::int exact_t24_witness_linked_rows,
      min(extract(epoch FROM (s.prediction_cutoff_utc-s.created_at)))::int min_pre_creation_margin_seconds,
      max(extract(epoch FROM (s.prediction_cutoff_utc-s.created_at)))::int max_pre_creation_margin_seconds
    FROM clean.phase5_fids_allowed_query_v39 q
    JOIN clean.phase5_fids_original_binding_v39 b USING(manifest_sha256,query_digest)
    JOIN clean.flight_snapshots s ON s.population_query_id=b.population_query_id::text AND s.fids_response_hash=b.response_hash AND s.horizon=q.horizon AND s.prediction_state='PRE_DEPARTURE'
    LEFT JOIN clean.phase5_cd_pre_task_v39 t ON t.manifest_sha256=q.manifest_sha256 AND t.verified_snapshot_id=s.id AND t.flight_instance_id=s.flight_instance_id AND t.horizon=s.horizon
    LEFT JOIN clean.phase5_t24_postcommit_witness_v39 w ON w.snapshot_id=s.id
    WHERE q.manifest_sha256=$1 AND q.run_day_index BETWEEN 1 AND 31
    GROUP BY 1,2,3 ORDER BY 1,2,3`,[m]);
  console.log(JSON.stringify({status:"P6_ALL_STUDY_DURABLE_PRE_WITNESS_READONLY",at:g.at,rows:durable.rows,createdAtNotIndependentCommitClockProof:true,witnessDatabaseLinkNotExternalSignatureVerification:true,providerCalls:0,databaseWrites:0}));

  stage="ORIGINAL_STORAGE_AND_MEMBERS";
  const storage=await c.query(`
   SELECT q.run_day_index,q.horizon,count(*)::int original_bindings,
    COALESCE(sum(b.normalized_members_count),0)::bigint original_member_observations,
    count(*) FILTER(WHERE r.population_query_id IS NOT NULL AND r.raw_payload IS NOT NULL AND r.raw_expired_at_utc IS NULL AND b.source_expires_at_utc>transaction_timestamp() AND r.response_hash=b.response_hash)::int live_original_payloads,
    count(*) FILTER(WHERE r.raw_expired_at_utc IS NOT NULL AND r.response_hash IS NULL AND r.raw_payload IS NULL)::int expired_original_metadata,
    count(*) FILTER(WHERE r.population_query_id IS NULL OR (r.raw_expired_at_utc IS NULL AND r.response_hash IS DISTINCT FROM b.response_hash))::int response_link_mismatches
   FROM clean.phase5_fids_allowed_query_v39 q
   JOIN clean.phase5_fids_original_binding_v39 b USING(manifest_sha256,query_digest)
   LEFT JOIN clean.fids_query_response r ON r.population_query_id=b.population_query_id
   WHERE q.manifest_sha256=$1 GROUP BY 1,2 ORDER BY 1,2`,[m]);
  console.log(JSON.stringify({status:"P6_STUDY_ORIGINAL_STORAGE_READONLY",at:g.at,rows:storage.rows,memberObservationsNotDistinctFlights:true,expiredPayloadNotRecoverableHere:true,providerCalls:0,databaseWrites:0}));
  stage="DURABLE_RESEARCH_STORAGE";
  const fragments=await c.query(`SELECT split,horizon,count(*)::int rows,count(*) FILTER(WHERE research_expiry_utc>transaction_timestamp())::int unexpired FROM phase7_private.pre_fragment_v39 GROUP BY 1,2 ORDER BY 1,2`);
  const bundles=await c.query(`SELECT count(*)::int rows,count(*) FILTER(WHERE research_expiry_utc>transaction_timestamp())::int unexpired,(SELECT count(*)::int FROM phase7_private.pre_source_link_v39) links,(SELECT count(*)::int FROM phase7_private.pre_preservation_policy_v39) policies FROM phase7_private.derived_release_bundle_v39`);
  console.log(JSON.stringify({status:"P7_DURABLE_RESEARCH_STORAGE_GLOBAL_READONLY",at:g.at,fragments:fragments.rows,bundles:bundles.rows[0],globalNotExactActiveStudyAttribution:true,notTrainingCertification:true,providerCalls:0,databaseWrites:0}));
  stage="LIVE_STUDY_PACKET_B_LINKS";
  const liveLinks=await c.query(`
    SELECT q.run_day_index,q.horizon,count(DISTINCT s.id)::int live_source_linked_pre,
     count(DISTINCT s.id) FILTER(WHERE s.created_at<s.prediction_cutoff_utc)::int cutoff_safe_created,
     count(DISTINCT s.id) FILTER(WHERE s.created_at<s.prediction_cutoff_utc
       AND s.created_at<=transaction_timestamp()
       AND s.prediction_cutoff_utc=s.selected_t_milestone_utc-(CASE q.horizon WHEN 'T-24h' THEN interval '24 hours' WHEN 'T-6h' THEN interval '6 hours' WHEN 'T-90m' THEN interval '90 minutes' END)
       AND b.bound_at_utc<=s.created_at AND r.available_at<=fp.available_at AND fp.available_at<=s.created_at
       AND fp.provider_content_expired_at_utc IS NULL AND fp.population_role='requested_airport_primary'
       AND fp.source_type='fids' AND fp.query_direction='Departure'
       AND fp.source_airport_icao=q.airport_icao AND fp.dep_airport_icao=q.airport_icao
       AND l.expires_at_utc>transaction_timestamp() AND l.expires_at_utc<=least(r.raw_persisted_at_utc+interval '24 hours',b.source_expires_at_utc)
       AND f.horizon=s.horizon AND f.cohort_bucket=q.run_day_index-1
       AND f.split=(CASE WHEN q.run_day_index<=20 THEN 'train' WHEN q.run_day_index<=25 THEN 'validation' ELSE 'test' END)
       AND f.research_expiry_utc>transaction_timestamp() AND f.research_expiry_utc=pol.research_expiry_utc
       AND l.expires_at_utc<=f.research_expiry_utc AND l.expires_at_utc<=pol.valid_until_utc
       AND pol.valid_from_utc<=s.created_at AND pol.valid_until_utc>transaction_timestamp())::int exact_live_linked_pre_metadata
    FROM clean.phase5_fids_allowed_query_v39 q
    JOIN clean.phase5_fids_original_binding_v39 b USING(manifest_sha256,query_digest)
    JOIN clean.fids_query_response r ON r.population_query_id=b.population_query_id AND r.response_hash=b.response_hash
    JOIN clean.flight_snapshots s ON s.population_query_id=b.population_query_id::text AND s.fids_response_hash=b.response_hash
      AND s.horizon=q.horizon AND s.prediction_state='PRE_DEPARTURE'
    LEFT JOIN clean.flight_population fp ON fp.population_query_id=b.population_query_id AND fp.population_member_id=s.population_member_id
      AND fp.canonical_flight_instance_id=s.flight_instance_id AND fp.response_hash=b.response_hash
    LEFT JOIN phase7_private.pre_source_link_v39 l ON l.snapshot_id=s.id
    LEFT JOIN phase7_private.pre_fragment_v39 f ON f.row_id=l.row_id
    LEFT JOIN phase7_private.pre_preservation_policy_v39 pol ON pol.manifest_sha256=q.manifest_sha256
      AND pol.rights_sha256=b.rights_review_sha256 AND pol.contract_sha256=f.contract_sha256 AND pol.profile_sha256=f.profile_sha256
    WHERE q.manifest_sha256=$1 AND b.rights_review_sha256=q.rights_review_sha256 AND r.raw_payload IS NOT NULL
      AND r.raw_expired_at_utc IS NULL AND b.bound_at_utc<=transaction_timestamp()
      AND least(r.raw_persisted_at_utc+interval '24 hours',b.source_expires_at_utc)>transaction_timestamp()
    GROUP BY 1,2 ORDER BY 1,2`,[m]);
  console.log(JSON.stringify({status:"P6_LIVE_STUDY_PACKET_B_LINK_METADATA_READONLY",at:g.at,rows:liveLinks.rows,expiredLinksNotReconstructed:true,metadataNotIndependentAcceptance:true,providerCalls:0,databaseWrites:0}));
  stage="ALL_OTHER_REST_RESERVATIONS";
  const other=await c.query(`
    SELECT rest_category,count(*)::int reservations,COALESCE(sum(approved_api_units),0)::bigint reserved_units,
      count(*) FILTER(WHERE reserved_at_utc>=transaction_timestamp()-interval '1 hour')::int last_hour,
      count(*) FILTER(WHERE reserved_at_utc>=transaction_timestamp()-interval '24 hours')::int last_24h,
      max(reserved_at_utc) latest_reserved_utc
    FROM clean.phase5_other_rest_physical_reservation_v39 WHERE manifest_sha256=$1
    GROUP BY 1 ORDER BY 1`,[m]);
  console.log(JSON.stringify({status:"P6_ALL_OTHER_REST_RESERVATIONS_READONLY",at:g.at,rows:other.rows,reservationNotBillingProof:true,providerCalls:0,databaseWrites:0}));
  stage="STUDY_POST_RESERVATIONS_AND_MARKERS";
  const post=await c.query(`
    SELECT count(*)::int outcome_reservations,COALESCE(sum(a.approved_api_units),0)::bigint reserved_units,
     count(*) FILTER(WHERE o.n=1 AND o.good=1)::int exact_live_original_markers,
     count(*) FILTER(WHERE o.n=0)::int no_current_marker,
     count(*) FILTER(WHERE o.n>0 AND (o.n<>1 OR o.good<>1))::int ambiguous_marker_metadata
    FROM clean.phase5_other_rest_physical_reservation_v39 a
    LEFT JOIN LATERAL (
     SELECT count(*)::int n,count(*) FILTER(WHERE q.fids_retrieval_utc>=a.reserved_at_utc
      AND q.response_hash ~ '^[a-f0-9]{64}$'
      AND q.raw_payload->>'phase5PostPurpose'='FUTURE_POST_SOURCE_OBSERVATION_NOT_AN_ACTUAL_PHYSICAL_LABEL'
      AND q.raw_payload->>'originalDecodedEntityBodyPreserved'='true'
      AND q.raw_payload#>>'{originalDecodedEntityBodyEvidence,bodySha256}' ~ '^[a-f0-9]{64}$'
      AND q.raw_payload#>>'{originalDecodedEntityBodyEvidence,representation}'='FETCH_DECODED_RESPONSE_BODY_BYTES_NOT_HTTP_WIRE')::int good
     FROM clean.fids_query_response q WHERE q.raw_payload->>'phase5PostReservationSha256'=a.reservation_sha256
    ) o ON true
    WHERE a.manifest_sha256=$1 AND a.rest_category='OUTCOME_REST_UNIT_BUDGET'`,[m]);
  console.log(JSON.stringify({status:"P6_POST_ORIGINAL_METADATA_READONLY",at:g.at,rows:post.rows,missingMarkerMayBeExpired:true,originalMarkerIsNotScientificLabel:true,providerCalls:0,databaseWrites:0}));
  stage="PRE_TASK_REASON_CENSUS";
  const reason=await c.query(`
    WITH tasks AS (
      SELECT t.horizon,t.state::text AS state,to_jsonb(t) AS body
      FROM clean.phase5_cd_pre_task_v39 t
      WHERE t.manifest_sha256=$1 AND t.state IN ('MISSED','QUARANTINED')
    ), codes AS (
      SELECT t.horizon,t.state,e.key AS field,
       CASE WHEN e.value IS NULL OR e.value='' THEN 'EMPTY'
        WHEN e.value ~ '^(HOLD|REFUSED|MISSED|QUARANTINED|UNKNOWN|EXPIRED|LEASE|CUTOFF|WRITE|CLAIM|ACK|SOURCE|WITNESS|PERMIT|REJECTED|TIMEOUT|NO|PRE|POST|TASK|REAP|VERIFIED|READY|DUE|DB|COMMIT|LATE|RETRY|FENCED|INVALID|MISSING|FAILED|STALE|UNVERIFIED|UNSIGNED)_[A-Z0-9_]{1,64}$'
        THEN e.value ELSE 'REDACTED_NONSTANDARD_REASON' END AS reason
      FROM tasks t CROSS JOIN LATERAL jsonb_each_text(t.body) e
      WHERE e.key ~ '(^|_)(reason|error|failure|hold|quarantine|miss|terminal|diagnostic|outcome)(_|$)'
        AND e.key !~ '(time|date|hash|sha|digest|id|url|message|detail|payload|key|token|secret)'
    )
    SELECT horizon,state,field,reason,count(*)::int tasks
    FROM codes GROUP BY 1,2,3,4 ORDER BY 1,2,3,4
  `,[m]);
  console.log(JSON.stringify({status:"P6_PRE_TASK_REASON_CENSUS_READONLY",observedAtUtc:g.at,reasonCounts:reason.rows,reasonCountsMayOverlapAcrossFields:true,emptyReasonsDoNotEstablishCause:true,providerCalls:0,databaseWrites:0,paidDispatches:0}));
  stage="STOP";
  const stops=(await c.query("SELECT count(*)::int n FROM clean.adb_incident_stop WHERE NOT resolved")).rows[0].n;
  console.log(JSON.stringify({status:"P6_CURRENT_OWNER_SOURCE_PRE_AND_NEXT_WINDOWS_READONLY",observedAtUtc:g.at,allPreparedStudyDays:q.rows,nextPreparedUnreservedWindows:next.rows,allActiveManifestPreTasks:pre.rows,unresolvedStops:stops,preparedWindowIsNotSignedDispatchAdmission:true,reservationIsNotHttpOrBillingProof:true,verifiedTaskCountIsNotTrainingCertification:true,providerCalls:0,databaseWrites:0,paidDispatches:0},null,2));
 }catch(e){console.error(JSON.stringify({status:"HOLD_OWNER_CENSUS",stage,code:/^[0-9A-Z]{5}$/.test(e?.code??"")?e.code:"READ_OR_IDENTITY_FAILED"}));process.exitCode=2;}
 finally{await c.query("ROLLBACK").catch(()=>{});await c.end().catch(()=>{});}
}
main().catch(()=>{console.error("HOLD_OWNER_CENSUS_SETUP");process.exitCode=2;});
