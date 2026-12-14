"use strict";
const {createRequire}=require("node:module");
const {join}=require("node:path");
const {Client}=createRequire(join(process.cwd(),"package.json"))("pg");
const SECTIONS=[
  [
    "AIRBORNE_ALL_TIME_AND_LAST_120H",
    "\nSELECT 'raw_airborne_events' surface,count(*)::bigint total_rows,count(*) FILTER(WHERE created_at>=transaction_timestamp()-interval '120 hours')::bigint recent_rows,max(created_at) latest_created_utc,max(event_timestamp) latest_event_utc,max(available_at) latest_available_utc,count(DISTINCT flight_instance_id)::bigint distinct_linked_flights FROM clean.raw_airborne_events\nUNION ALL SELECT 'clean_airborne_points',count(*),count(*) FILTER(WHERE created_at>=transaction_timestamp()-interval '120 hours'),max(created_at),max(event_timestamp),max(available_at),count(DISTINCT flight_instance_id) FROM clean.clean_airborne_points\nUNION ALL SELECT 'flight_airborne_snapshots',count(*),count(*) FILTER(WHERE created_at>=transaction_timestamp()-interval '120 hours'),max(created_at),max(event_timestamp),max(available_at),count(DISTINCT flight_instance_id) FROM clean.flight_airborne_snapshots\nUNION ALL SELECT 'flight_trajectory',count(*),count(*) FILTER(WHERE created_at>=transaction_timestamp()-interval '120 hours'),max(created_at),max(last_point_utc),NULL::timestamptz,count(DISTINCT flight_instance_id) FROM clean.flight_trajectory\nUNION ALL SELECT 'airborne_eligibility_evidence',count(*),count(*) FILTER(WHERE created_at>=transaction_timestamp()-interval '120 hours'),max(created_at),max(evidence_observed_utc),max(evidence_available_at),count(DISTINCT flight_instance_id) FROM clean.airborne_eligibility_evidence\nUNION ALL SELECT 'airborne_quarantine',count(*),count(*) FILTER(WHERE quarantined_at>=transaction_timestamp()-interval '120 hours'),max(quarantined_at),NULL::timestamptz,NULL::timestamptz,count(DISTINCT flight_instance_id) FROM clean.airborne_quarantine ORDER BY 1",
    false
  ],
  [
    "AIRBORNE_SNAPSHOT_CLOCK_AND_ETA_FIELD_COVERAGE",
    "\nSELECT count(*)::bigint snapshots,count(*) FILTER(WHERE prediction_cutoff_utc IS NOT NULL AND event_timestamp<=prediction_cutoff_utc AND available_at<=prediction_cutoff_utc)::bigint asof_clock_screen,\n count(*) FILTER(WHERE prediction_cutoff_utc IS NULL OR available_at IS NULL)::bigint missing_clock,\n count(*) FILTER(WHERE eta_provider IS NOT NULL)::bigint provider_eta_reference_present,\n count(*) FILTER(WHERE eta_model_reference IS NOT NULL)::bigint model_eta_reference_present,\n count(*) FILTER(WHERE latitude IS NOT NULL AND longitude IS NOT NULL AND altitude IS NOT NULL)::bigint position_altitude_present,\n count(*) FILTER(WHERE created_at>=transaction_timestamp()-interval '120 hours')::bigint recent_rows FROM clean.flight_airborne_snapshots",
    false
  ],
  [
    "AIRBORNE_ELIGIBILITY_AND_MOVEMENT_EVIDENCE",
    "\nSELECT verified,count(*)::bigint evidence_rows,count(*) FILTER(WHERE created_at>=transaction_timestamp()-interval '120 hours')::bigint recent_rows,count(DISTINCT flight_instance_id)::bigint distinct_flights,max(evidence_available_at) latest_available_utc FROM clean.airborne_eligibility_evidence GROUP BY verified ORDER BY verified",
    false
  ],
  [
    "ACTIVE_STUDY_SOURCE_RESERVATION_COVERAGE",
    "\nWITH q AS (\n SELECT a.run_day_index,a.horizon,a.planned_charge_utc_date,a.state,a.planned_dispatch_utc,a.hard_latest_dispatch_utc,a.last_reserved_attempt,\n p.rest_category,p.query_digest IS NOT NULL partition_present,\n EXISTS(SELECT 1 FROM clean.phase5_fids_github_prearm_v39 x WHERE x.manifest_sha256=a.manifest_sha256 AND x.query_digest=a.query_digest) prearmed,\n EXISTS(SELECT 1 FROM clean.phase5_fids_physical_attempt_v39 x WHERE x.manifest_sha256=a.manifest_sha256 AND x.query_digest=a.query_digest) reserved,\n EXISTS(SELECT 1 FROM clean.phase5_fids_original_binding_v39 x WHERE x.manifest_sha256=a.manifest_sha256 AND x.query_digest=a.query_digest) bound\n FROM clean.phase5_fids_allowed_query_v39 a LEFT JOIN clean.phase5_fids_exact_query_partition_v39 p USING(manifest_sha256,query_digest)\n WHERE a.manifest_sha256=$1 AND a.planned_dispatch_utc>=transaction_timestamp()-interval '120 hours' AND a.planned_dispatch_utc<=transaction_timestamp()+interval '48 hours'\n) SELECT run_day_index,horizon,planned_charge_utc_date,rest_category,state,count(*)::int prepared,count(*) FILTER(WHERE prearmed)::int prearmed,count(*) FILTER(WHERE reserved)::int reserved,count(*) FILTER(WHERE bound)::int bound,count(*) FILTER(WHERE NOT partition_present)::int missing_partition,count(*) FILTER(WHERE prearmed AND NOT reserved AND hard_latest_dispatch_utc<transaction_timestamp())::int elapsed_prearmed_unreserved,count(*) FILTER(WHERE NOT reserved AND last_reserved_attempt<>0)::int reservation_state_without_ledger,count(*) FILTER(WHERE reserved AND NOT bound)::int reserved_unbound\nFROM q GROUP BY 1,2,3,4,5 ORDER BY 1,2,3,4,5",
    true
  ],
  [
    "ACTIVE_STUDY_FIDS_UTC_CATEGORY_CAPACITY",
    "\nWITH q AS (SELECT a.planned_charge_utc_date,p.rest_category,count(*)::int queries,sum(a.api_units_per_attempt)::bigint prepared_units FROM clean.phase5_fids_allowed_query_v39 a LEFT JOIN clean.phase5_fids_exact_query_partition_v39 p USING(manifest_sha256,query_digest) WHERE a.manifest_sha256=$1 GROUP BY 1,2)\nSELECT b.charge_day_utc,b.category,b.planned_units,b.physically_reserved_units,b.planned_units-b.physically_reserved_units remaining_units,coalesce(q.queries,0) prepared_queries,coalesce(q.prepared_units,0) prepared_query_units,cap.ceiling_units cycle_category_cap\nFROM clean.phase5_fids_utc_rest_category_budget_v39 b LEFT JOIN q ON q.planned_charge_utc_date=b.charge_day_utc AND q.rest_category=b.category LEFT JOIN clean.phase5_fids_cycle_rest_category_cap_v39 cap ON cap.manifest_sha256=b.manifest_sha256 AND cap.category=b.category\nWHERE b.manifest_sha256=$1 AND b.charge_day_utc BETWEEN (transaction_timestamp() AT TIME ZONE 'UTC')::date-5 AND (transaction_timestamp() AT TIME ZONE 'UTC')::date+2 ORDER BY 1,2",
    true
  ],
  [
    "ACTIVE_STUDY_FIDS_CYCLE_AND_UTC_BUDGET",
    "\nSELECT 'cycle' scope,NULL::date budget_date,cycle_api_ceiling ceiling,physically_reserved_units reserved,other_category_reserved_units other_reserved,protected_api_floor_units protected_floor,cycle_api_ceiling-physically_reserved_units-other_category_reserved_units-protected_api_floor_units remaining FROM clean.phase5_fids_cycle_budget_v39 WHERE manifest_sha256=$1\nUNION ALL SELECT 'utc',charge_day_utc,daily_api_ceiling,physically_reserved_units,daily_other_reserved_units,NULL::int,daily_api_ceiling-physically_reserved_units-daily_other_reserved_units FROM clean.phase5_fids_utc_charge_budget_v39 WHERE manifest_sha256=$1 AND charge_day_utc BETWEEN (transaction_timestamp() AT TIME ZONE 'UTC')::date-5 AND (transaction_timestamp() AT TIME ZONE 'UTC')::date+2 ORDER BY 1,2",
    true
  ],
  [
    "ACTIVE_STUDY_FIDS_DAY_BUDGET",
    "\nSELECT run_day_index,budget_day_utc,daily_api_ceiling,daily_source_reserved_units,daily_other_reserved_units,daily_api_ceiling-daily_source_reserved_units-daily_other_reserved_units remaining FROM clean.phase5_fids_day_budget_v39 WHERE manifest_sha256=$1 ORDER BY run_day_index",
    true
  ]
,
["SOURCE_RESERVATION_INSTALLED_TRIGGER_CATALOG","SELECT t.tgname trigger_name,t.tgenabled enabled,p.proname function_name,n.nspname function_schema,encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex') function_sha256 FROM pg_catalog.pg_trigger t JOIN pg_catalog.pg_proc p ON p.oid=t.tgfoid JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE t.tgrelid IN ('clean.phase5_fids_physical_attempt_v39'::regclass,'clean.phase5_other_rest_physical_reservation_v39'::regclass) AND NOT t.tgisinternal ORDER BY 1",false],
["SOURCE_FAILED_RUN_CLOCK_AND_RETENTION_SCREEN","WITH incident(run_id,runner_reservation_start) AS (VALUES ('48474573177','2026-12-10T06:00:38.675Z'::timestamptz),('48474570475','2026-12-10T06:00:19.035Z'::timestamptz),('48474568396','2026-12-10T06:00:57.135Z'::timestamptz),('48474565817','2026-12-10T06:00:02.108Z'::timestamptz),('48470991754','2026-12-10T05:45:20.453Z'::timestamptz),('48470989174','2026-12-10T05:45:56.080Z'::timestamptz),('48470986794','2026-12-10T05:45:01.310Z'::timestamptz),('48470984723','2026-12-10T05:45:37.386Z'::timestamptz),('48468960797','2026-12-10T05:30:01.107Z'::timestamptz),('48468958053','2026-12-10T05:30:38.488Z'::timestamptz),('48468955658','2026-12-10T05:30:18.885Z'::timestamptz),('48468953522','2026-12-10T05:30:56.708Z'::timestamptz))\nSELECT i.run_id,i.runner_reservation_start,q.run_day_index,q.horizon,q.state,q.planned_dispatch_utc,q.hard_latest_dispatch_utc,\n CASE WHEN q.query_digest IS NULL THEN NULL ELSE i.runner_reservation_start BETWEEN q.planned_dispatch_utc AND q.hard_latest_dispatch_utc END runner_clock_inside_signed_window,\n CASE WHEN q.query_digest IS NULL THEN NULL ELSE (i.runner_reservation_start AT TIME ZONE 'UTC')::date=q.planned_charge_utc_date END runner_charge_day_matches,\n EXISTS(SELECT 1 FROM clean.phase5_fids_github_prearm_v39 p WHERE p.manifest_sha256=$1 AND p.query_digest=q.query_digest AND p.github_run_id=i.run_id) exact_prearm,\n EXISTS(SELECT 1 FROM clean.phase5_fids_physical_attempt_v39 p WHERE p.manifest_sha256=$1 AND p.query_digest=q.query_digest AND p.github_run_id=i.run_id) exact_reservation,\n EXISTS(SELECT 1 FROM clean.phase5_fids_original_binding_v39 b WHERE b.manifest_sha256=$1 AND b.query_digest=q.query_digest) original_bound,\n (SELECT count(*)::int FROM clean.fids_query_response r WHERE r.raw_persisted_at_utc<=i.runner_reservation_start-interval '24 hours' AND r.raw_expired_at_utc>i.runner_reservation_start) recorded_hard_due_cleared_later,\n (SELECT count(*)::int FROM clean.fids_query_response r WHERE r.raw_persisted_at_utc<=i.runner_reservation_start-interval '24 hours' AND r.raw_expired_at_utc IS NULL AND r.raw_payload IS NOT NULL) currently_live_hard_due_at_incident_screen,\n (SELECT count(*)::int FROM clean.adb_incident_stop s WHERE s.cause='deletion' AND s.occurred_at_utc<=i.runner_reservation_start AND NOT s.resolved) deletion_stop_still_unresolved\nFROM incident i LEFT JOIN clean.phase5_fids_allowed_query_v39 q ON q.manifest_sha256=$1 AND q.github_run_id=i.run_id ORDER BY i.runner_reservation_start",true],
["SOURCE_CURRENT_HARD_RETENTION_GUARD_SCREEN","SELECT count(*) FILTER(WHERE raw_payload IS NOT NULL AND raw_persisted_at_utc<=transaction_timestamp()-interval '24 hours')::int hard_due_live_originals,\n count(*) FILTER(WHERE raw_payload IS NOT NULL AND raw_expired_at_utc IS NOT NULL)::int invalid_live_cleared_markers,\n (SELECT count(*)::int FROM clean.adb_incident_stop WHERE cause='deletion' AND NOT resolved) unresolved_deletion_stops\nFROM clean.fids_query_response",false],
["SOURCE_V0093_CURRENT_CYCLE_CATEGORY_GUARD","WITH caps AS (SELECT c.category,c.ceiling_units,coalesce(sum(b.planned_units),0)::bigint planned_across_cycle FROM clean.phase5_fids_cycle_rest_category_cap_v39 c LEFT JOIN clean.phase5_fids_utc_rest_category_budget_v39 b ON b.manifest_sha256=c.manifest_sha256 AND b.category=c.category WHERE c.manifest_sha256=$1 GROUP BY 1,2)\nSELECT category,ceiling_units,planned_across_cycle,planned_across_cycle>ceiling_units over_cap,(SELECT count(*)::int FROM caps) cycle_category_count FROM caps ORDER BY 1",true],
["SOURCE_V0093_CURRENT_GRID_GUARD","WITH d AS (SELECT charge_day_utc,count(*)::int category_count,coalesce(sum(planned_units) FILTER(WHERE category NOT IN ('FIDS_BASE_UNITS','FIDS_SPLIT_UNITS')),0)::bigint other_planned,coalesce(sum(planned_units) FILTER(WHERE category='FIDS_BASE_UNITS'),0)::bigint base_planned,coalesce(sum(planned_units) FILTER(WHERE category='FIDS_SPLIT_UNITS'),0)::bigint split_planned FROM clean.phase5_fids_utc_rest_category_budget_v39 WHERE manifest_sha256=$1 GROUP BY 1),\nq AS (SELECT a.planned_charge_utc_date,count(*)::bigint total,count(p.query_digest)::bigint mapped,2*count(*) FILTER(WHERE p.rest_category='FIDS_BASE_UNITS') base_units,2*count(*) FILTER(WHERE p.rest_category='FIDS_SPLIT_UNITS') split_units,count(*) FILTER(WHERE p.query_digest IS NOT NULL AND (p.manifest_sha256 IS DISTINCT FROM a.manifest_sha256 OR p.reviewed_provider_range_sha256 IS DISTINCT FROM r.reviewed_provider_range_sha256)) invalid_partitions FROM clean.phase5_fids_allowed_query_v39 a JOIN clean.phase5_fids_seven_rest_release_v39 r ON r.manifest_sha256=a.manifest_sha256 LEFT JOIN clean.phase5_fids_exact_query_partition_v39 p ON p.query_digest=a.query_digest WHERE a.manifest_sha256=$1 GROUP BY 1)\nSELECT u.charge_day_utc,r.budget_release_mode,d.category_count,d.other_planned,d.base_planned,d.split_planned,coalesce(q.total,0) prepared,coalesce(q.mapped,0) mapped,coalesce(q.invalid_partitions,0) invalid_partitions,\n (d.category_count=7 AND d.other_planned=u.daily_other_reserved_units AND d.other_planned+d.base_planned+d.split_planned<=u.daily_api_ceiling) daily_budget_shape_ok,\n (coalesce(q.total,0)=coalesce(q.mapped,0) AND coalesce(q.invalid_partitions,0)=0 AND CASE r.budget_release_mode WHEN 'EXACT_SOURCE_GRID' THEN coalesce(q.base_units,0)=d.base_planned AND coalesce(q.split_units,0)=d.split_planned WHEN 'COST_UPPER_BOUND' THEN coalesce(q.base_units,0)<=d.base_planned AND coalesce(q.split_units,0)<=d.split_planned ELSE false END) current_grid_ok\nFROM clean.phase5_fids_utc_charge_budget_v39 u LEFT JOIN d USING(charge_day_utc) LEFT JOIN q ON q.planned_charge_utc_date=u.charge_day_utc LEFT JOIN clean.phase5_fids_seven_rest_release_v39 r ON r.manifest_sha256=u.manifest_sha256 WHERE u.manifest_sha256=$1 ORDER BY 1",true],
["ADSB_ORIGINAL_ROSTER_IDENTITY_FIELD_PRESENCE","WITH originals AS MATERIALIZED (SELECT q.run_day_index,q.horizon,r.raw_payload FROM clean.phase5_fids_original_binding_v39 b JOIN clean.phase5_fids_allowed_query_v39 q USING(manifest_sha256,query_digest) JOIN clean.fids_query_response r ON r.population_query_id=b.population_query_id AND r.response_hash=b.response_hash WHERE b.manifest_sha256=$1 AND b.source_expires_at_utc>transaction_timestamp() AND r.raw_persisted_at_utc>transaction_timestamp()-interval '24 hours' AND r.raw_expired_at_utc IS NULL AND r.raw_payload IS NOT NULL),\nmembers AS (SELECT run_day_index,horizon,x.kind,a.value flight FROM originals o CROSS JOIN LATERAL (VALUES ('departures'),('arrivals')) x(kind) CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(o.raw_payload->x.kind)='array' THEN o.raw_payload->x.kind ELSE '[]'::jsonb END) a)\nSELECT run_day_index,horizon,kind,count(*)::bigint live_raw_member_rows,count(*) FILTER(WHERE nullif(flight->>'callSign','') IS NOT NULL)::bigint candidate_callsign_field_present,count(*) FILTER(WHERE nullif(flight#>>'{aircraft,reg}','') IS NOT NULL)::bigint candidate_registration_field_present,count(*) FILTER(WHERE lower(coalesce(flight#>>'{aircraft,modeS}',''))~'^[a-f0-9]{6}$')::bigint candidate_modes_field_present,count(*) FILTER(WHERE lower(coalesce(flight#>>'{aircraft,modeS}',''))~'^[a-f0-9]{6}$' AND nullif(flight->>'callSign','') IS NOT NULL)::bigint candidate_modes_and_callsign_present\nFROM members GROUP BY 1,2,3 ORDER BY 1,2,3",true]
];
// These are optional, versioned surfaces: absence is NOT a zero-row census.
// Select only aggregate operational state; never export scope bytes, flight
// identities, area identities, provider payloads or candidate coordinates.
const ADSB_SECTIONS=[
 ["ADSB_LIVE_SCOPE_CENSUS",["scope"],`SELECT count(*)::int scope_rows,
 count(*) FILTER(WHERE manifest_sha256=$1)::int current_manifest_rows,
 count(*) FILTER(WHERE manifest_sha256=$1 AND enabled)::int enabled_current_manifest_rows,
 count(*) FILTER(WHERE manifest_sha256=$1 AND enabled AND valid_from_utc<=transaction_timestamp() AND transaction_timestamp()<valid_until_utc)::int currently_valid_enabled_rows,
 max(valid_until_utc) FILTER(WHERE manifest_sha256=$1) latest_scope_end_utc FROM phase6_private.adsb_live_scope_v39`,true],
 ["ADSB_RESERVATION_OUTCOME_CENSUS",["request"],`SELECT result,count(*)::bigint reservations,
 count(*) FILTER(WHERE reserved_at_utc>=transaction_timestamp()-interval '120 hours')::bigint recent_reservations,
 min(slot_start_utc) earliest_slot_utc,max(slot_start_utc) latest_slot_utc,
 max(finished_at_utc) latest_finish_utc,max(retry_not_before_utc) latest_backoff_utc
 FROM phase6_private.adsb_study_request_v39 WHERE manifest_sha256=$1 GROUP BY result ORDER BY result`,true],
 ["ADSB_CANDIDATE_BATCH_CENSUS",["request","batch"],`SELECT count(*)::bigint recorded_batches,coalesce(sum(b.candidate_count),0)::bigint recorded_candidate_count,max(b.committed_at_utc) latest_batch_commit_utc
 FROM phase6_private.adsb_candidate_batch_v39 b JOIN phase6_private.adsb_study_request_v39 r ON r.receipt_sha256=b.request_receipt_sha256 WHERE r.manifest_sha256=$1`,true],
 ["ADSB_CANDIDATE_RETENTION_CENSUS",["request","candidate"],`SELECT count(*)::bigint retained_rows,
 count(*) FILTER(WHERE c.expires_at_utc>transaction_timestamp())::bigint live_rows,
 count(*) FILTER(WHERE c.expires_at_utc<=transaction_timestamp())::bigint due_rows,
 count(DISTINCT c.flight_instance_id) FILTER(WHERE c.expires_at_utc>transaction_timestamp())::bigint live_distinct_flights,
 max(c.observation_utc) latest_observation_utc,max(c.available_at_utc) latest_available_utc,min(c.expires_at_utc) earliest_expiry_utc
 FROM phase6_private.adsb_conditional_candidate_v39 c JOIN phase6_private.adsb_study_request_v39 r ON r.receipt_sha256=c.request_receipt_sha256 WHERE r.manifest_sha256=$1`,true],
 ["ADSB_EXPIRY_RECEIPT_CENSUS",["expiry"],`SELECT count(*)::bigint receipt_rows,max(observed_at_utc) latest_expiry_observed_utc,coalesce(sum(deleted_candidates),0)::bigint recorded_deleted_candidates FROM phase6_private.adsb_live_expiry_receipt_v39`,false]
];
async function main(){
 if(!process.env.DATABASE_URL||process.env.NODE_TLS_REJECT_UNAUTHORIZED==="0")throw Error("DB_OR_TLS");
 const u=new URL(process.env.DATABASE_URL);
 if(!["postgres:","postgresql:"].includes(u.protocol)||!u.hostname.endsWith(".neon.tech")||
   u.pathname!=="/neondb"||decodeURIComponent(u.username)!=="neondb_owner"||u.hash||
   (u.port!==""&&u.port!=="5432")||[...u.searchParams.keys()].some(k=>!["sslmode","channel_binding"].includes(k)))throw Error("DB_SCOPE");
 u.searchParams.set("sslmode","verify-full");
 const c=new Client({connectionString:u.toString(),connectionTimeoutMillis:8000,query_timeout:35000});
 let stage="DB_IDENTITY";
 try{
  await c.connect();await c.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='25s'");
  const g=(await c.query("SELECT current_database()='neondb' db,current_user='neondb_owner' owner,NOT pg_is_in_recovery() primary,current_setting('transaction_read_only')='on' ro,transaction_timestamp() at")).rows[0];
  if(!g?.db||!g.owner||!g.primary||!g.ro)throw Error("DB_IDENTITY");
  stage="ACTIVE_MANIFEST";
  const a=await c.query("SELECT DISTINCT manifest_sha256 FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL");
  if(a.rowCount!==1||!/^[a-f0-9]{64}$/.test(a.rows[0].manifest_sha256))throw Error("ACTIVE_MANIFEST");
  for(const [name,sql,manifest] of SECTIONS){
   stage=name;
   if(!/^\s*(SELECT|WITH)\b/i.test(sql)||sql.includes(";"))throw Error("READ_SCOPE");
   const r=await c.query(sql,manifest?[a.rows[0].manifest_sha256]:[]);
   console.log(JSON.stringify({status:name,at:g.at,rows:r.rows,aggregateOnly:true,sourceAttributionNotProvenByAirborneCounts:true,priorDatabaseRefusalCauseNotProvenByCurrentBudget:true,runnerClockNotDatabaseClock:true,recordedExpiryOverlapNotHistoricalPayloadProof:true,rawAircraftFieldPresenceNotVerifiedOperatingLegLink:true,providerCalls:0,databaseWrites:0}));
  }
  stage="ADSB_LIVE_SURFACE_CATALOG";
  const catalog=(await c.query(`SELECT
   to_regclass('phase6_private.adsb_live_scope_v39') IS NOT NULL AS scope,
   to_regclass('phase6_private.adsb_study_request_v39') IS NOT NULL AS request,
   to_regclass('phase6_private.adsb_candidate_batch_v39') IS NOT NULL AS batch,
   to_regclass('phase6_private.adsb_conditional_candidate_v39') IS NOT NULL AS candidate,
   to_regclass('phase6_private.adsb_live_expiry_receipt_v39') IS NOT NULL AS expiry`)).rows[0];
  console.log(JSON.stringify({status:stage,at:g.at,rows:[catalog],aggregateOnly:true,providerCalls:0,databaseWrites:0}));
  let executed=0;
  for(const [name,required,sql,manifest] of ADSB_SECTIONS){
   stage=name;
   const missing=required.filter(k=>catalog[k]!==true);
   if(missing.length){console.log(JSON.stringify({status:name,at:g.at,unavailableSurfaces:missing,rows:null,providerCalls:0,databaseWrites:0}));continue;}
   if(!/^\s*(SELECT|WITH)\b/i.test(sql)||sql.includes(";"))throw Error("READ_SCOPE");
   const r=await c.query(sql,manifest?[a.rows[0].manifest_sha256]:[]);
   console.log(JSON.stringify({status:name,at:g.at,rows:r.rows,aggregateOnly:true,scopeRowNotIndependentApproval:true,reservationNotProofOfHttpRequest:true,candidateNotQualifiedScientificObservation:true,providerCalls:0,databaseWrites:0}));
   executed++;
  }
  console.log(JSON.stringify({status:"AIRBORNE_AND_RESERVATION_AUDIT_COMPLETE",at:g.at,sections:SECTIONS.length,adsbSectionsExecuted:executed,adsbSectionsUnavailable:ADSB_SECTIONS.length-executed,providerCalls:0,databaseWrites:0}));
 }catch(e){console.error(JSON.stringify({status:"HOLD_AIRBORNE_AND_RESERVATION_AUDIT",stage,code:/^[0-9A-Z]{5}$/.test(e?.code??"")?e.code:"READ_OR_IDENTITY_FAILED"}));process.exitCode=2;}
 finally{await c.query("ROLLBACK").catch(()=>{});await c.end().catch(()=>{});}
}
main().catch(()=>{console.error("HOLD_AIRBORNE_AND_RESERVATION_AUDIT_SETUP");process.exitCode=2;});
