"use strict";
const {createRequire}=require("node:module");
const {join}=require("node:path");
const {Client}=createRequire(join(process.cwd(),"package.json"))("pg");
const FIELDS=Object.freeze(["origin_icao","destination_icao","operating_carrier","scheduled_arrival_utc","provider_revised_departure_utc","reported_pre_departure_status","origin_metar_visibility_m","origin_metar_wind_kt","origin_taf_flight_category","destination_taf_flight_category","prior_aircraft_turnaround_minutes","prior_aircraft_adsb_not_ground_reported","prior_aircraft_adsb_position_age_seconds","prior_route_departure_delay_median_minutes","prior_airport_departure_delay_median_minutes","airport_congestion_1h"]);
const SECTIONS=[
  [
    "DATABASE_TABLE_AND_COLUMN_CATALOG",
    "SELECT c.table_schema,c.table_name,t.table_type,count(*)::int columns,\n jsonb_agg(jsonb_build_object('column',c.column_name,'type',c.data_type,'nullable',c.is_nullable='YES') ORDER BY c.ordinal_position) column_inventory\n FROM information_schema.columns c JOIN information_schema.tables t USING(table_schema,table_name)\n WHERE c.table_schema NOT IN ('pg_catalog','information_schema') AND c.table_schema NOT LIKE 'pg_toast%' AND c.table_schema NOT LIKE 'pg_temp%'\n GROUP BY 1,2,3 ORDER BY 1,2",
    []
  ],
  [
    "RESEARCH_ROLE_AND_GRANT_CATALOG",
    "SELECT r.rolname role,r.rolcanlogin login,r.rolinherit inherits,r.rolsuper superuser,r.rolcreaterole can_create_role,r.rolcreatedb can_create_db\n FROM pg_catalog.pg_roles r WHERE r.rolname ~ '^(phase[4567]_|p[4567]_|v39_|adb_|neondb_owner$)' ORDER BY 1",
    []
  ],
  [
    "RESEARCH_ROLE_MEMBERSHIPS",
    "SELECT member.rolname member,granted.rolname granted_role,m.admin_option FROM pg_catalog.pg_auth_members m\n JOIN pg_catalog.pg_roles member ON member.oid=m.member JOIN pg_catalog.pg_roles granted ON granted.oid=m.roleid\n WHERE member.rolname ~ '^(phase[4567]_|p[4567]_|v39_|adb_|neondb_owner$)' OR granted.rolname ~ '^(phase[4567]_|p[4567]_|v39_|adb_)' ORDER BY 1,2",
    []
  ],
  [
    "RESEARCH_EXPLICIT_TABLE_GRANTS",
    "SELECT table_schema,table_name,grantee,privilege_type,is_grantable FROM information_schema.table_privileges\n WHERE table_schema IN ('clean','phase6_private','phase7_private') AND grantee<>'neondb_owner' ORDER BY 1,2,3,4",
    []
  ],
  [
    "RESEARCH_EXPLICIT_FUNCTION_GRANTS",
    "SELECT routine_schema,routine_name,specific_name,grantee,privilege_type,is_grantable FROM information_schema.routine_privileges\n WHERE routine_schema IN ('clean','phase6_private','phase7_private') AND grantee<>'neondb_owner' ORDER BY 1,2,3,4",
    []
  ],
  [
    "ACTIVE_STUDY_PRE_FEATURE_COVERAGE",
    "WITH snapshots AS MATERIALIZED (\n SELECT DISTINCT s.id,q.run_day_index,s.horizon,s.features_json\n FROM clean.phase5_fids_allowed_query_v39 q\n JOIN clean.phase5_fids_original_binding_v39 b USING(manifest_sha256,query_digest)\n JOIN clean.phase5_cd_pre_task_v39 t ON t.manifest_sha256=q.manifest_sha256 AND t.horizon=q.horizon AND t.source_population_query_id=b.population_query_id::text AND t.source_response_sha256=b.response_hash AND t.state='VERIFIED_ON_TIME'\n JOIN clean.flight_snapshots s ON s.id=t.verified_snapshot_id AND s.horizon=t.horizon AND s.flight_instance_id=t.flight_instance_id AND s.population_query_id=b.population_query_id::text AND s.fids_response_hash=b.response_hash\n WHERE q.manifest_sha256=$1 AND s.prediction_state='PRE_DEPARTURE' AND s.created_at<s.prediction_cutoff_utc AND s.created_at<=transaction_timestamp()\n ), features AS (SELECT unnest($2::text[]) name)\n SELECT s.run_day_index,s.horizon,f.name feature,count(*)::int verified_snapshots,\n count(*) FILTER(WHERE x.n=1 AND x.present=1)::int stored_nonnull,\n count(*) FILTER(WHERE x.n=1 AND x.present=0)::int explicit_null,\n count(*) FILTER(WHERE x.n=0)::int absent_key,\n count(*) FILTER(WHERE x.n>1)::int duplicate_key,\n count(*) FILTER(WHERE jsonb_typeof(s.features_json) IS DISTINCT FROM 'array')::int unexpected_shape\n FROM snapshots s CROSS JOIN features f\n LEFT JOIN LATERAL (SELECT count(*)::int n,count(*) FILTER(WHERE a.value->'value' IS NOT NULL AND a.value->'value'<>'null'::jsonb)::int present\n FROM jsonb_array_elements(CASE WHEN jsonb_typeof(s.features_json)='array' THEN s.features_json ELSE '[]'::jsonb END) a WHERE a.value->>'name'=f.name) x ON true\n GROUP BY 1,2,3 ORDER BY 1,2,3",
    [
      "MANIFEST",
      "FIELDS"
    ]
  ],
  [
    "ACTIVE_STUDY_APPROVED_PACKET_B_FIELDS",
    "SELECT 'feature' kind,x.key field,x.value bucket_limit,p.valid_from_utc,p.valid_until_utc,p.research_expiry_utc,p.mapping_hours\n FROM phase7_private.pre_preservation_policy_v39 p CROSS JOIN LATERAL jsonb_each(p.feature_bucket_limits) x WHERE p.manifest_sha256=$1\n UNION ALL SELECT 'label',x.key,x.value,p.valid_from_utc,p.valid_until_utc,p.research_expiry_utc,p.mapping_hours\n FROM phase7_private.pre_preservation_policy_v39 p CROSS JOIN LATERAL jsonb_each(p.label_bucket_limits) x WHERE p.manifest_sha256=$1 ORDER BY 1,2",
    [
      "MANIFEST"
    ]
  ],
  [
    "PACKET_B_APPROVED_FIELD_COVERAGE",
    "WITH policy AS (\n SELECT contract_sha256,profile_sha256,feature_bucket_limits,label_bucket_limits FROM phase7_private.pre_preservation_policy_v39 WHERE manifest_sha256=$1\n ), fragment AS MATERIALIZED (\n SELECT f.row_id,f.cohort_bucket,f.split,f.horizon,convert_from(f.packet_bytes,'UTF8')::jsonb#>'{rows,0}' body,p.feature_bucket_limits,p.label_bucket_limits\n FROM phase7_private.pre_fragment_v39 f JOIN policy p ON f.contract_sha256=p.contract_sha256 AND f.profile_sha256=p.profile_sha256\n WHERE f.research_expiry_utc>transaction_timestamp()\n ), expanded AS (\n SELECT f.cohort_bucket,f.split,f.horizon,k.kind,x.key field,f.body->k.map->x.key stored,f.body->'missingness'->x.key missing_flag,f.body->>'censoring' censoring\n FROM fragment f CROSS JOIN LATERAL (VALUES ('feature','featureBuckets',f.feature_bucket_limits),('label','labelBuckets',f.label_bucket_limits)) k(kind,map,limits)\n CROSS JOIN LATERAL jsonb_each(k.limits) x\n )\n SELECT cohort_bucket,split,horizon,kind,field,count(*)::int fragments,\n count(*) FILTER(WHERE jsonb_typeof(stored)='number')::int numeric_present,\n count(*) FILTER(WHERE stored='null'::jsonb)::int explicit_null,\n count(*) FILTER(WHERE stored IS NULL)::int absent_key,\n count(*) FILTER(WHERE missing_flag='true'::jsonb)::int missing_marked,\n count(*) FILTER(WHERE censoring='not_due')::int not_due,\n count(*) FILTER(WHERE stored IS NOT NULL AND missing_flag IS DISTINCT FROM to_jsonb(stored='null'::jsonb))::int missingness_mismatch\n FROM expanded GROUP BY 1,2,3,4,5 ORDER BY 1,2,3,4,5",
    [
      "MANIFEST"
    ]
  ],
  [
    "GLOBAL_HISTORICAL_CANONICAL_FEATURE_INVENTORY",
    "SELECT feature_name,count(*)::int stored_rows,count(feature_value)::int nonnull_values,max(information_available_at) latest_available_utc,max(created_at) latest_created_utc\n FROM clean.historical_feature_store WHERE feature_name=ANY($1::text[]) GROUP BY 1 ORDER BY 1",
    [
      "FIELDS"
    ]
  ],
  [
    "GLOBAL_OPERATIONAL_OUTCOME_LINK_INVENTORY",
    "SELECT target,label_status,count(*)::int links,max(updated_at_utc) latest_updated_utc FROM clean.population_research_outcome_link GROUP BY 1,2 ORDER BY 1,2",
    []
  ],
  [
    "GLOBAL_OPERATIONAL_OUTCOME_INVENTORY",
    "SELECT target,label_status,count(*)::int rows FROM clean.flight_outcomes GROUP BY 1,2 ORDER BY 1,2",
    []
  ],
  [
    "RESEARCH_TIMESTAMPS",
    "SELECT 'clean.fids_query_response' surface,'raw_persisted_at_utc' clock,count(*)::bigint rows,count(*) FILTER(WHERE raw_persisted_at_utc>=transaction_timestamp()-interval '120 hours')::bigint recent,max(raw_persisted_at_utc) latest_utc FROM clean.fids_query_response\n UNION ALL SELECT 'clean.flight_population','created_at',count(*),count(*) FILTER(WHERE created_at>=transaction_timestamp()-interval '120 hours'),max(created_at) FROM clean.flight_population\n UNION ALL SELECT 'clean.flight_snapshots','created_at',count(*),count(*) FILTER(WHERE created_at>=transaction_timestamp()-interval '120 hours'),max(created_at) FROM clean.flight_snapshots\n UNION ALL SELECT 'clean.phase5_cd_pre_task_v39','updated_at_utc',count(*),count(*) FILTER(WHERE updated_at_utc>=transaction_timestamp()-interval '120 hours'),max(updated_at_utc) FROM clean.phase5_cd_pre_task_v39\n UNION ALL SELECT 'clean.phase5_fids_original_binding_v39','bound_at_utc',count(*),count(*) FILTER(WHERE bound_at_utc>=transaction_timestamp()-interval '120 hours'),max(bound_at_utc) FROM clean.phase5_fids_original_binding_v39\n UNION ALL SELECT 'phase7_private.derived_release_bundle_v39','created_at_utc',count(*),count(*) FILTER(WHERE created_at_utc>=transaction_timestamp()-interval '120 hours'),max(created_at_utc) FROM phase7_private.derived_release_bundle_v39\n UNION ALL SELECT 'clean.retention_tombstone','tombstoned_at_utc',count(*),count(*) FILTER(WHERE tombstoned_at_utc>=transaction_timestamp()-interval '120 hours'),max(tombstoned_at_utc) FROM clean.retention_tombstone ORDER BY 1",
    []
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
  if(!g.db||!g.owner||!g.primary||!g.ro)throw Error("DB_IDENTITY");
  stage="ACTIVE_MANIFEST";
  const a=await c.query("SELECT DISTINCT manifest_sha256 FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL");
  if(a.rowCount!==1||!/^[a-f0-9]{64}$/.test(a.rows[0].manifest_sha256))throw Error("ACTIVE_MANIFEST");
  const manifest=a.rows[0].manifest_sha256;
  for(const [name,sql,params] of SECTIONS){
   stage=name;
   const args=params.map(k=>k==="MANIFEST"?manifest:k==="FIELDS"?FIELDS:undefined);
   if(args.includes(undefined)||!/^\s*(SELECT|WITH)\b/i.test(sql)||sql.includes(";"))throw Error("READ_SCOPE");
   const r=await c.query(sql,args);
   console.log(JSON.stringify({status:name,at:g.at,rows:r.rows,scope:name.startsWith("GLOBAL")||name==="RESEARCH_TIMESTAMPS"?"global inventory, not exact study attribution":name==="PACKET_B_APPROVED_FIELD_COVERAGE"?"matching commissioned contract/profile, not unique manifest attribution":"catalog or active manifest scope",metadataNotScientificAcceptance:true,providerCalls:0,databaseWrites:0}));
  }
  console.log(JSON.stringify({status:"OWNER_DATABASE_AND_FEATURE_AUDIT_COMPLETE",at:g.at,sections:SECTIONS.length,canonicalFieldCount:FIELDS.length,actualRoleCatalogNotFullEffectiveAclProof:true,fragmentExactCreationClockUnavailableByDesign:true,providerCalls:0,databaseWrites:0}));
 }catch(e){console.error(JSON.stringify({status:"HOLD_OWNER_DATABASE_FEATURE_AUDIT",stage,code:/^[0-9A-Z]{5}$/.test(e?.code??"")?e.code:"READ_OR_IDENTITY_FAILED"}));process.exitCode=2;}
 finally{await c.query("ROLLBACK").catch(()=>{});await c.end().catch(()=>{});}
}
main().catch(()=>{console.error("HOLD_OWNER_DATABASE_FEATURE_AUDIT_SETUP");process.exitCode=2;});
