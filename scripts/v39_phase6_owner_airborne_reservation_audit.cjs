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
];
async function main(){
 if(!process.env.DATABASE_URL||process.env.NODE_TLS_REJECT_UNAUTHORIZED==="0")throw Error("DB_OR_TLS");
 const u=new URL(process.env.DATABASE_URL);u.searchParams.set("sslmode","verify-full");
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
   console.log(JSON.stringify({status:name,at:g.at,rows:r.rows,aggregateOnly:true,sourceAttributionNotProvenByAirborneCounts:true,priorDatabaseRefusalCauseNotProvenByCurrentBudget:true,providerCalls:0,databaseWrites:0}));
  }
  console.log(JSON.stringify({status:"AIRBORNE_AND_RESERVATION_AUDIT_COMPLETE",at:g.at,sections:SECTIONS.length,providerCalls:0,databaseWrites:0}));
 }catch(e){console.error(JSON.stringify({status:"HOLD_AIRBORNE_AND_RESERVATION_AUDIT",stage,code:/^[0-9A-Z]{5}$/.test(e?.code??"")?e.code:"READ_OR_IDENTITY_FAILED"}));process.exitCode=2;}
 finally{await c.query("ROLLBACK").catch(()=>{});await c.end().catch(()=>{});}
}
main().catch(()=>{console.error("HOLD_AIRBORNE_AND_RESERVATION_AUDIT_SETUP");process.exitCode=2;});
