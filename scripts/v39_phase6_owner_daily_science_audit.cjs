"use strict";
const {createRequire}=require("node:module");
const {join}=require("node:path");

// Optional owner-supplied observation boundary, not an executable provenance
// claim. Read the same active-manifest, per-query prepared metadata at one
// transaction clock; do not reclassify earlier losses as a new release's.
async function readReleaseWindowExposure(c,manifest,observedAt,start){
 if(typeof start!=="string"||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z$/.test(start)||
    !Number.isFinite(Date.parse(start))||new Date(start).toISOString()!==start||
    !Number.isFinite(new Date(observedAt).getTime())||Date.parse(start)>new Date(observedAt).getTime()||
    !/^[a-f0-9]{64}$/.test(manifest??""))throw Error("OWNER_RELEASE_OBSERVATION_BOUNDARY");
 const result=await c.query(`
  WITH x AS (
   SELECT q.run_day_index,q.horizon,q.planned_dispatch_utc,q.hard_latest_dispatch_utc,
    CASE WHEN q.hard_latest_dispatch_utc<$2::timestamptz THEN 'BEFORE_BOUNDARY'
         WHEN q.planned_dispatch_utc>=$2::timestamptz THEN 'ON_OR_AFTER_BOUNDARY'
         ELSE 'CROSSES_BOUNDARY' END exposure,
    CASE WHEN q.hard_latest_dispatch_utc<transaction_timestamp() THEN 'ELAPSED'
         WHEN q.planned_dispatch_utc>transaction_timestamp() THEN 'FUTURE'
         ELSE 'OPEN' END window_state,
    EXISTS(SELECT 1 FROM clean.phase5_fids_physical_attempt_v39 a WHERE a.manifest_sha256=q.manifest_sha256 AND a.query_digest=q.query_digest) reserved,
    EXISTS(SELECT 1 FROM clean.phase5_fids_original_binding_v39 b WHERE b.manifest_sha256=q.manifest_sha256 AND b.query_digest=q.query_digest) bound
   FROM clean.phase5_fids_allowed_query_v39 q
   WHERE q.manifest_sha256=$1 AND q.run_day_index BETWEEN 1 AND 31
  )
  SELECT exposure,window_state,run_day_index,horizon,count(*)::int prepared,
   count(*) FILTER(WHERE reserved)::int reserved,
   count(*) FILTER(WHERE bound)::int bound,
   count(*) FILTER(WHERE NOT reserved)::int unreserved,
   count(*) FILTER(WHERE reserved AND NOT bound)::int reserved_without_original,
   count(*) FILTER(WHERE bound AND NOT reserved)::int binding_without_reservation
  FROM x GROUP BY 1,2,3,4 ORDER BY 1,2,3,4`,[manifest,start]);
 const counts={beforeBoundary:0,crossingBoundary:0,afterBoundaryElapsed:0,afterBoundaryOpen:0,afterBoundaryFuture:0,
  afterBoundaryElapsedUnreserved:0,afterBoundaryElapsedBound:0};
 for(const row of result.rows){
  if(!["BEFORE_BOUNDARY","CROSSES_BOUNDARY","ON_OR_AFTER_BOUNDARY"].includes(row.exposure)||
     !["ELAPSED","OPEN","FUTURE"].includes(row.window_state)||
     !["prepared","reserved","bound","unreserved","reserved_without_original","binding_without_reservation"].every(k=>Number.isSafeInteger(row[k])&&row[k]>=0)||
     row.reserved+row.unreserved!==row.prepared||row.reserved-row.reserved_without_original+row.binding_without_reservation!==row.bound)
   throw Error("OWNER_RELEASE_EXPOSURE_COUNTS");
  if(row.exposure==="BEFORE_BOUNDARY")counts.beforeBoundary+=row.prepared;
  else if(row.exposure==="CROSSES_BOUNDARY")counts.crossingBoundary+=row.prepared;
  else if(row.window_state==="ELAPSED"){
   counts.afterBoundaryElapsed+=row.prepared;counts.afterBoundaryElapsedUnreserved+=row.unreserved;counts.afterBoundaryElapsedBound+=row.bound;
  }else if(row.window_state==="OPEN")counts.afterBoundaryOpen+=row.prepared;
  else counts.afterBoundaryFuture+=row.prepared;
 }
 return {status:"P6_OWNER_RELEASE_WINDOW_EXPOSURE_READONLY",observedAtUtc:new Date(observedAt).toISOString(),observationStartUtc:start,
  exposureStatus:counts.afterBoundaryElapsed+counts.afterBoundaryOpen===0?"NO_POST_BOUNDARY_PREPARED_WINDOW_DUE":"POST_BOUNDARY_PREPARED_WINDOWS_DUE",
  counts,rows:result.rows,ownerBoundaryNotVerifiedExecutableProvenance:true,preparedNotSignedAdmission:true,
  elapsedUnreservedNotAutomaticallyEngineeringFailure:true,futureUnreservedNotFailure:true,
  reservationNotHttpOrBillingProof:true,scientificOutcomeEligibilityNotEstablishedBySchedule:true,providerCalls:0,databaseWrites:0};
}

// W063/H063 F003/F010, F015/W067/S040: one exact current exposure census.
// Prearm is an immutable separate ledger, not a physical reservation or GET.
// A global V0104 guard observation is current evidence only, not proof of
// which row caused a historical refusal. Never return raw payload or IDs.
async function readSourceWindowAttribution(c,manifest,observedAt,start){
 const iso=x=>typeof x==="string"&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
 const at=new Date(observedAt).toISOString();
 if(!iso(start)||start>at||!/^[a-f0-9]{64}$/.test(manifest??""))throw Error("OWNER_SOURCE_ATTRIBUTION_BOUNDARY");
 const w=(await c.query(`
 WITH q AS (
  SELECT q.run_day_index,q.horizon,q.airport_icao,q.slot_id,q.planned_dispatch_utc,q.hard_latest_dispatch_utc,
    CASE WHEN q.hard_latest_dispatch_utc<transaction_timestamp() THEN 'ELAPSED'
         WHEN q.planned_dispatch_utc>transaction_timestamp() THEN 'FUTURE' ELSE 'OPEN' END window_state,
    EXISTS(SELECT 1 FROM clean.phase5_fids_github_prearm_v39 g WHERE g.manifest_sha256=q.manifest_sha256 AND g.query_digest=q.query_digest) prearmed,
    EXISTS(SELECT 1 FROM clean.phase5_fids_physical_attempt_v39 p WHERE p.manifest_sha256=q.manifest_sha256 AND p.query_digest=q.query_digest) reserved,
    EXISTS(SELECT 1 FROM clean.phase5_fids_original_binding_v39 b WHERE b.manifest_sha256=q.manifest_sha256 AND b.query_digest=q.query_digest) bound
  FROM clean.phase5_fids_allowed_query_v39 q
  WHERE q.manifest_sha256=$1 AND q.planned_dispatch_utc>=$2::timestamptz
 )
 SELECT run_day_index,horizon,airport_icao,slot_id,planned_dispatch_utc,hard_latest_dispatch_utc,window_state,
   count(*)::int prepared,
   count(*) FILTER(WHERE NOT prearmed AND NOT reserved AND NOT bound)::int never_prearmed,
   count(*) FILTER(WHERE prearmed AND NOT reserved AND NOT bound)::int prearmed_without_reservation,
   count(*) FILTER(WHERE prearmed AND reserved AND NOT bound)::int reserved_without_original,
   count(*) FILTER(WHERE prearmed AND reserved AND bound)::int bound_original,
   count(*) FILTER(WHERE (reserved AND NOT prearmed) OR (bound AND NOT reserved))::int inconsistent_chain
 FROM q GROUP BY 1,2,3,4,5,6,7 ORDER BY 5,1,2,3,4`,[manifest,start])).rows;
 const r=(await c.query(`
 SELECT count(*) FILTER (WHERE raw_payload IS NOT NULL AND raw_persisted_at_utc<=transaction_timestamp()-interval '24 hours')::int hard_due_live_payloads,
 count(*) FILTER (WHERE raw_payload IS NOT NULL AND raw_expired_at_utc IS NOT NULL)::int invalid_expired_live_payloads,
 count(*) FILTER (WHERE raw_payload IS NOT NULL AND (raw_expired_at_utc IS NOT NULL OR raw_persisted_at_utc<=transaction_timestamp()-interval '24 hours'))::int v0104_blocking_rows,
 (SELECT count(*)::int FROM clean.adb_incident_stop WHERE cause='deletion' AND NOT resolved) unresolved_deletion_stops
 FROM clean.fids_query_response`)).rows;
 const fields=["prepared","never_prearmed","prearmed_without_reservation","reserved_without_original","bound_original","inconsistent_chain"];
 const counts=Object.fromEntries(["ELAPSED","OPEN","FUTURE"].map(state=>[state,Object.fromEntries(fields.map(k=>[k,0]))]));
 const rows=w.map(x=>{
  const plan=new Date(x.planned_dispatch_utc).toISOString(),end=new Date(x.hard_latest_dispatch_utc).toISOString();
  if(!Number.isSafeInteger(x.run_day_index)||x.run_day_index<1||x.run_day_index>31||!["T-24h","T-6h","T-90m"].includes(x.horizon)||
     !/^[A-Z]{4}$/.test(x.airport_icao??"")||!["HUB","MID_A","MID_B","REGIONAL"].includes(x.slot_id)||
     plan<start||end<plan||!Object.hasOwn(counts,x.window_state)||x.window_state!==(end<at?"ELAPSED":plan>at?"FUTURE":"OPEN")||
     !fields.every(k=>Number.isSafeInteger(x[k])&&x[k]>=0)||x.prepared!==fields.slice(1).reduce((s,k)=>s+x[k],0))
   throw Error("OWNER_SOURCE_ATTRIBUTION_COUNTS");
  for(const k of fields)counts[x.window_state][k]+=x[k];
  return {run_day_index:x.run_day_index,horizon:x.horizon,airport_icao:x.airport_icao,slot_id:x.slot_id,planned_dispatch_utc:plan,hard_latest_dispatch_utc:end,window_state:x.window_state,...Object.fromEntries(fields.map(k=>[k,x[k]]))};
 });
 const keys=["hard_due_live_payloads","invalid_expired_live_payloads","v0104_blocking_rows","unresolved_deletion_stops"];
 if(r.length!==1||!keys.every(k=>Number.isSafeInteger(r[0][k])&&r[0][k]>=0)||
    r[0].v0104_blocking_rows<Math.max(r[0].hard_due_live_payloads,r[0].invalid_expired_live_payloads)||
    r[0].v0104_blocking_rows>r[0].hard_due_live_payloads+r[0].invalid_expired_live_payloads)throw Error("OWNER_SOURCE_RETENTION_GUARD_COUNTS");
 return {status:"P6_SOURCE_WINDOW_ATTRIBUTION_AND_CURRENT_RETENTION_GUARD_READONLY",observedAtUtc:at,observationStartUtc:start,counts,rows,
  currentGlobalV0104Guard:Object.fromEntries(keys.map(k=>[k,r[0][k]])),currentGuardNotHistoricalCausation:true,prearmNotReservation:true,
  reservationNotProviderHttpOrBillingProof:true,preparedNotSignedDispatchAdmission:true,providerCalls:0,databaseWrites:0};
}

// Read ONLY unexpired derived bytes in the database engine, never return a
// packet, group identifier, source mapping, flight record or provider payload.
// Storage integrity is necessary evidence, not independent scientific or
// source-rights certification. Expired mappings are not reconstructed.
async function readDurableStorageIntegrity(c,manifest,observedAt){
 if(!/^[a-f0-9]{64}$/.test(manifest??"")||!Number.isFinite(new Date(observedAt).getTime()))throw Error("OWNER_DURABLE_INTEGRITY_SCOPE");
 const fragments=(await c.query(`
  WITH f AS MATERIALIZED (
   SELECT x.*,convert_from(x.packet_bytes,'UTF8')::jsonb body,
    EXISTS(SELECT 1 FROM phase7_private.pre_source_link_v39 l WHERE l.row_id=x.row_id AND l.expires_at_utc>transaction_timestamp()) live_mapping
   FROM phase7_private.pre_fragment_v39 x WHERE x.research_expiry_utc>transaction_timestamp()
  ), checked AS (
   SELECT cohort_bucket,split,horizon,live_mapping,
    encode(sha256(packet_bytes),'hex')=packet_sha256 hash_ok,
    coalesce(body->>'schema'='v39.phase6.phase7-derived-release-packet.v1'
      AND CASE WHEN jsonb_typeof(body->'rows')='array' THEN jsonb_array_length(body->'rows')=1 ELSE false END
      AND body#>>'{rows,0,releaseRowId}'=row_id::text AND body#>>'{rows,0,horizon}'=horizon
      AND body#>>'{rows,0,cohortBucket}'=cohort_bucket::text AND body#>>'{rows,0,split}'=split
      AND body#>>'{rows,0,censoring}'='not_due',false) row_ok,
    EXISTS(SELECT 1 FROM phase7_private.pre_preservation_policy_v39 p WHERE p.manifest_sha256=$1
      AND p.contract_sha256=f.contract_sha256 AND p.profile_sha256=f.profile_sha256
      AND p.research_expiry_utc=f.research_expiry_utc AND p.contract_version=f.body->>'contractVersion'
      AND p.feature_dictionary_sha256=f.body->>'featureDictionarySha256') active_policy_metadata_match
   FROM f
  )
  SELECT cohort_bucket,split,horizon,count(*)::int unexpired,
   count(*) FILTER(WHERE hash_ok)::int digest_verified,
   count(*) FILTER(WHERE row_ok)::int row_binding_verified,
   count(*) FILTER(WHERE active_policy_metadata_match)::int active_policy_metadata_matched,
   count(*) FILTER(WHERE live_mapping)::int live_mapping,
   count(*) FILTER(WHERE NOT live_mapping)::int without_live_mapping,
   count(*) FILTER(WHERE hash_ok AND row_ok AND active_policy_metadata_match)::int storage_verified_policy_metadata_matched
  FROM checked GROUP BY 1,2,3 ORDER BY 1,2,3`,[manifest])).rows;
 const bundles=(await c.query(`
  WITH b AS MATERIALIZED (
   SELECT x.*,convert_from(x.payload_bytes,'UTF8')::jsonb body FROM phase7_private.derived_release_bundle_v39 x
   WHERE x.research_expiry_utc>transaction_timestamp()
  ), checked AS (
   SELECT CASE
    WHEN body->>'schema'='v39.phase7.durable-derived-bundle.v1' AND body#>>'{continuous,targetName}'='gate_out_delay_minutes' THEN 'PHYSICAL_GATE_OUT'
    WHEN body->>'schema'='v39.phase7.conditional-schedule-derived-bundle.v1' AND body#>>'{conditional,targetName}'='provider_schedule_revision_abs_ge_15_min' AND body#>>'{paired,schema}'='v39.phase7.standalone-t6-receipt-pair-association.v1' THEN 'STANDALONE_CONDITIONAL_T6'
    WHEN body->>'schema'='v39.phase7.conditional-schedule-derived-bundle.v1' AND body#>>'{conditional,targetName}'='provider_schedule_revision_abs_ge_15_min' AND body#>>'{paired,schema}'='v39.phase7.paired-derived-association-reviewed.v1' THEN 'WITNESSED_CONDITIONAL'
    ELSE 'UNRECOGNIZED' END bundle_kind,
    encode(sha256(payload_bytes),'hex')=bundle_sha256 hash_ok,
    coalesce(body#>>'{packet,packetId}'=packet_id::text
      AND CASE WHEN jsonb_typeof(body#>'{packet,rows}')='array' THEN jsonb_array_length(body#>'{packet,rows}')=row_count ELSE false END,false) row_ok
   FROM b
  )
  SELECT bundle_kind,count(*)::int unexpired,count(*) FILTER(WHERE hash_ok)::int digest_verified,
   count(*) FILTER(WHERE row_ok)::int row_binding_verified,
   count(*) FILTER(WHERE hash_ok AND row_ok AND bundle_kind<>'UNRECOGNIZED')::int storage_verified_recognized
  FROM checked GROUP BY 1 ORDER BY 1`)).rows;
 function count(x){return Number.isSafeInteger(x)&&x>=0;}
 const unique=new Set();
 for(const r of fragments){
  const k=[r.cohort_bucket,r.split,r.horizon].join("|");
  if(unique.has(k)||!Number.isSafeInteger(r.cohort_bucket)||r.cohort_bucket<0||r.cohort_bucket>4095||
     !["train","validation","test"].includes(r.split)||!["T-24h","T-6h","T-90m"].includes(r.horizon)||
     !["unexpired","digest_verified","row_binding_verified","active_policy_metadata_matched","live_mapping","without_live_mapping","storage_verified_policy_metadata_matched"].every(k=>count(r[k])&&r[k]<=r.unexpired)||
     r.live_mapping+r.without_live_mapping!==r.unexpired||
     r.storage_verified_policy_metadata_matched>Math.min(r.digest_verified,r.row_binding_verified,r.active_policy_metadata_matched))
   throw Error("OWNER_DURABLE_INTEGRITY_COUNTS");
  unique.add(k);
 }
 unique.clear();
 for(const r of bundles){
  if(unique.has(r.bundle_kind)||!["PHYSICAL_GATE_OUT","STANDALONE_CONDITIONAL_T6","WITNESSED_CONDITIONAL","UNRECOGNIZED"].includes(r.bundle_kind)||
     !["unexpired","digest_verified","row_binding_verified","storage_verified_recognized"].every(k=>count(r[k])&&r[k]<=r.unexpired)||
     r.storage_verified_recognized>Math.min(r.digest_verified,r.row_binding_verified)||
     r.bundle_kind==="UNRECOGNIZED"&&r.storage_verified_recognized!==0)throw Error("OWNER_DURABLE_INTEGRITY_COUNTS");
  unique.add(r.bundle_kind);
 }
 // Explicit allowlist even on an unexpected SQL adapter response.
 const project=(r,keys)=>Object.fromEntries(keys.map(k=>[k,r[k]]));
 const fkeys=["cohort_bucket","split","horizon","unexpired","digest_verified","row_binding_verified","active_policy_metadata_matched","live_mapping","without_live_mapping","storage_verified_policy_metadata_matched"];
 const bkeys=["bundle_kind","unexpired","digest_verified","row_binding_verified","storage_verified_recognized"];
 return {status:"P7_DURABLE_STORAGE_INTEGRITY_READONLY",observedAtUtc:new Date(observedAt).toISOString(),
  fragments:fragments.map(r=>project(r,fkeys)),bundles:bundles.map(r=>project(r,bkeys)),
  activePolicyMetadataMatchNotExactStudyAttribution:true,expiredMappingsNotReconstructed:true,
  byteIntegrityNotScientificTrainingCertification:true,providerCalls:0,databaseWrites:0};
}

// Fixed catalog names only; absent surfaces are unknown, not zero.
// Probe ledgers and evidence are not certified durable training features.
async function readProbeSurfaceInventory(c,observedAt){
 if(!Number.isFinite(new Date(observedAt).getTime()))throw Error("OWNER_PROBE_CLOCK");
 const names=["adb_anchor_probe","adb_probe_budget_day","adb_probe_reconciliation_evidence"];
 const rows=[];
 for(const name of names){
  const catalog=(await c.query("SELECT to_regclass($1) IS NOT NULL present",["clean."+name])).rows;
  if(catalog.length!==1||typeof catalog[0].present!=="boolean")throw Error("OWNER_PROBE_CATALOG");
  if(!catalog[0].present){rows.push({surface:name,rows:null});continue;}
  const count=(await c.query("SELECT count(*)::int n FROM clean."+name)).rows;
  if(count.length!==1||!Number.isSafeInteger(count[0].n)||count[0].n<0)throw Error("OWNER_PROBE_COUNTS");
  rows.push({surface:name,rows:count[0].n});
 }
 return {status:"P6_PROBE_SURFACE_INVENTORY_READONLY",observedAtUtc:new Date(observedAt).toISOString(),rows,
  probeMetadataNotDurablePredictorOrLabelProof:true,globalNotExactStudyAttribution:true,providerCalls:0,databaseWrites:0};
}

// Explain a genuine heartbeat POST missing-index incident using the same
// actual database transaction. A surviving claim alone never establishes
// retirement authorization or historical completion. No provider bytes read.
async function readPostDayCustodyInventory(c,manifest,observedAt){
 if(!/^[a-f0-9]{64}$/.test(manifest??"")||!Number.isFinite(new Date(observedAt).getTime()))throw Error("OWNER_POST_CUSTODY_SCOPE");
 const day=(await c.query(`
  WITH d AS (
   SELECT DISTINCT run_day_index FROM clean.phase5_fids_allowed_query_v39 WHERE manifest_sha256=$1
  ), i AS (
   SELECT run_day_index,count(*)::int revisions,count(*) FILTER(WHERE retention_not_after_utc>transaction_timestamp())::int live_revisions,
    max(retention_not_after_utc) latest_index_retention_utc FROM phase6_private.signed_run_day_index_revision_v39
   WHERE manifest_sha256=$1 GROUP BY 1
  ), p AS (
   SELECT run_day_index,count(*)::int packets,count(*) FILTER(WHERE kind='POST_PACKET')::int post_packets,
    count(*) FILTER(WHERE kind='POST_PACKET' AND retention_not_after_utc>transaction_timestamp())::int live_post_packets
   FROM phase6_private.frozen_native_packet_v39 WHERE manifest_sha256=$1 GROUP BY 1
  )
  SELECT d.run_day_index,c.first_committed_at_utc IS NOT NULL claim_present,coalesce(i.revisions,0) index_revisions,
   coalesce(i.live_revisions,0) live_index_revisions,i.latest_index_retention_utc,coalesce(p.packets,0) retained_packets,
   coalesce(p.post_packets,0) retained_post_packets,coalesce(p.live_post_packets,0) live_post_packets
  FROM d LEFT JOIN phase6_private.signed_run_day_epoch_claim_v39 c USING(run_day_index)
  LEFT JOIN i USING(run_day_index) LEFT JOIN p USING(run_day_index) ORDER BY 1`,[manifest])).rows;
 const ledger=(await c.query(`SELECT
  (SELECT count(*)::int FROM clean.phase5_other_rest_reviewed_call_v39 WHERE manifest_sha256=$1 AND rest_category='OUTCOME_REST_UNIT_BUDGET') reviewed_calls,
  (SELECT count(*)::int FROM clean.phase5_other_rest_physical_reservation_v39 WHERE manifest_sha256=$1 AND rest_category='OUTCOME_REST_UNIT_BUDGET') reservations`,[manifest])).rows;
 const count=x=>Number.isSafeInteger(x)&&x>=0;
 const keys=["run_day_index","claim_present","index_revisions","live_index_revisions","latest_index_retention_utc","retained_packets","retained_post_packets","live_post_packets"];
 if(new Set(day.map(x=>x.run_day_index)).size!==day.length||day.some(x=>!Number.isSafeInteger(x.run_day_index)||x.run_day_index<1||x.run_day_index>31||
    typeof x.claim_present!=="boolean"||!keys.slice(2).filter(k=>k!=="latest_index_retention_utc").every(k=>count(x[k]))||
    x.live_index_revisions>x.index_revisions||x.live_post_packets>x.retained_post_packets||x.retained_post_packets>x.retained_packets||
    (x.latest_index_retention_utc!==null&&!Number.isFinite(new Date(x.latest_index_retention_utc).getTime())))||
    ledger.length!==1||!count(ledger[0].reviewed_calls)||!count(ledger[0].reservations))throw Error("OWNER_POST_CUSTODY_COUNTS");
 return {status:"P6_POST_DAY_CUSTODY_INVENTORY_READONLY",observedAtUtc:new Date(observedAt).toISOString(),
  rows:day.map(x=>({...Object.fromEntries(keys.map(k=>[k,x[k]])),
   custody:x.live_index_revisions>0?"LIVE_REVISION_METADATA_PRESENT":x.claim_present?"CLAIM_WITHOUT_LIVE_REVISION":"NO_LIVE_REVISION_OR_CLAIM"})),
  studyOutcomeLedger:{reviewedCalls:ledger[0].reviewed_calls,reservations:ledger[0].reservations},
  retirementAndHistoricalCompletionNotInferredFromClaim:true,indexMetadataNotSignatureOrDispatchProof:true,
  outcomeLedgerNotDayAttributed:true,providerCalls:0,databaseWrites:0};
}

async function main(){
 const {Client}=createRequire(join(process.cwd(),"package.json"))("pg");
 if(!process.env.DATABASE_URL||process.env.NODE_TLS_REJECT_UNAUTHORIZED==="0")throw Error("DB_OR_TLS");
 const url=new URL(process.env.DATABASE_URL);
 if(!["postgres:","postgresql:"].includes(url.protocol)||!url.hostname.endsWith(".neon.tech")||
   url.pathname!=="/neondb"||decodeURIComponent(url.username)!=="neondb_owner"||url.hash||
   (url.port!==""&&url.port!=="5432")||[...url.searchParams.keys()].some(k=>!["sslmode","channel_binding"].includes(k)))throw Error("DB_SCOPE");
 url.searchParams.set("sslmode","verify-full");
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
  if(process.env.P6_OWNER_RELEASE_OBSERVATION_START_UTC!==undefined){
   stage="RELEASE_WINDOW_EXPOSURE";
   console.log(JSON.stringify(await readReleaseWindowExposure(c,m,g.at,process.env.P6_OWNER_RELEASE_OBSERVATION_START_UTC)));
   stage="SOURCE_WINDOW_ATTRIBUTION_AND_RETENTION_GUARD";
   console.log(JSON.stringify(await readSourceWindowAttribution(c,m,g.at,process.env.P6_OWNER_RELEASE_OBSERVATION_START_UTC)));
  }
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
  stage="SOURCE_TO_PRE_FUNNEL_AND_LATENCY";
  // One prepared query per input row; aggregate PRE tasks BEFORE joining
  // them back to the query denominator. No individual identities or raw
  // provider content leave the database. Counts are not scientific approval.
  const funnel=await c.query(`
   WITH x AS MATERIALIZED (
    SELECT q.query_digest,q.run_day_index,q.horizon,q.slot_id,q.airport_icao,q.planned_dispatch_utc,q.hard_latest_dispatch_utc,
     a.committed_at_utc reserved_at,b.population_query_id,b.response_hash,b.bound_at_utc,b.normalized_members_count,
     b.source_expires_at_utc
    FROM clean.phase5_fids_allowed_query_v39 q
    LEFT JOIN clean.phase5_fids_physical_attempt_v39 a USING(manifest_sha256,query_digest)
    LEFT JOIN clean.phase5_fids_original_binding_v39 b USING(manifest_sha256,query_digest)
    WHERE q.manifest_sha256=$1 AND q.planned_dispatch_utc>=transaction_timestamp()-interval '120 hours'
     AND q.planned_dispatch_utc<=transaction_timestamp()
   ), task_counts AS (
    SELECT x.query_digest,count(t.task_id)::int tasks,
     count(t.task_id) FILTER(WHERE t.state='MISSED')::int missed,
     count(t.task_id) FILTER(WHERE t.state='QUARANTINED')::int quarantined,
     count(t.task_id) FILTER(WHERE t.state IN ('READY','CLAIMED','WRITE_STARTED_UNKNOWN') AND t.prediction_cutoff_utc<=transaction_timestamp())::int elapsed_unsettled,
     count(t.task_id) FILTER(WHERE t.state='VERIFIED_ON_TIME' AND s.id IS NOT NULL AND s.created_at<s.prediction_cutoff_utc AND s.prediction_state='PRE_DEPARTURE')::int verified_cutoff_safe,
     min(extract(epoch FROM (t.prediction_cutoff_utc-t.created_at_utc)))::int min_enrollment_margin_seconds,
     (min(extract(epoch FROM (s.prediction_cutoff_utc-s.created_at))) FILTER(WHERE t.state='VERIFIED_ON_TIME' AND s.id IS NOT NULL))::int min_verified_creation_margin_seconds
    FROM x JOIN clean.phase5_cd_pre_task_v39 t ON t.manifest_sha256=$1
      AND t.horizon=x.horizon AND t.source_population_query_id=x.population_query_id::text AND t.source_response_sha256=x.response_hash
    LEFT JOIN clean.flight_snapshots s ON s.id=t.verified_snapshot_id AND s.horizon=t.horizon
      AND s.flight_instance_id=t.flight_instance_id AND s.population_query_id=x.population_query_id::text AND s.fids_response_hash=x.response_hash
    GROUP BY x.query_digest
   )
   SELECT (x.planned_dispatch_utc AT TIME ZONE 'America/Los_Angeles')::date dispatch_date_pacific,
    x.run_day_index,x.horizon,x.slot_id,x.airport_icao,count(*)::int prepared_due,
    count(*) FILTER(WHERE x.reserved_at IS NOT NULL)::int reserved,
    count(*) FILTER(WHERE x.bound_at_utc IS NOT NULL)::int bound,
    count(*) FILTER(WHERE x.reserved_at IS NULL AND x.hard_latest_dispatch_utc<transaction_timestamp())::int elapsed_unreserved,
    count(*) FILTER(WHERE x.reserved_at IS NULL AND x.hard_latest_dispatch_utc>=transaction_timestamp())::int open_unreserved,
    count(*) FILTER(WHERE x.reserved_at IS NOT NULL AND x.bound_at_utc IS NULL)::int reserved_without_binding,
    count(*) FILTER(WHERE x.reserved_at IS NULL AND x.bound_at_utc IS NOT NULL)::int anomalous_binding_without_reservation,
    count(*) FILTER(WHERE x.bound_at_utc IS NOT NULL AND x.normalized_members_count=0)::int bound_empty_population,
    count(*) FILTER(WHERE x.bound_at_utc IS NOT NULL AND x.normalized_members_count>0 AND coalesce(t.tasks,0)=0)::int nonempty_originals_without_tasks,
    count(*) FILTER(WHERE x.bound_at_utc IS NOT NULL AND coalesce(t.verified_cutoff_safe,0)>0)::int originals_with_verified_pre,
    coalesce(sum(x.normalized_members_count),0)::bigint original_member_observations,
    coalesce(sum(t.tasks),0)::bigint registered_tasks,coalesce(sum(t.missed),0)::bigint missed_tasks,
    coalesce(sum(t.quarantined),0)::bigint quarantined_tasks,coalesce(sum(t.elapsed_unsettled),0)::bigint elapsed_unsettled_tasks,
    coalesce(sum(t.verified_cutoff_safe),0)::bigint verified_cutoff_safe,
    round((percentile_cont(0.5) WITHIN GROUP(ORDER BY extract(epoch FROM (x.reserved_at-x.planned_dispatch_utc))) FILTER(WHERE x.reserved_at IS NOT NULL))::numeric,1) median_reservation_offset_seconds,
    round((percentile_cont(0.95) WITHIN GROUP(ORDER BY extract(epoch FROM (x.bound_at_utc-x.reserved_at))) FILTER(WHERE x.reserved_at IS NOT NULL AND x.bound_at_utc IS NOT NULL))::numeric,1) p95_reservation_to_binding_seconds,
    min(t.min_enrollment_margin_seconds) min_enrollment_margin_seconds,min(t.min_verified_creation_margin_seconds) min_verified_creation_margin_seconds
   FROM x LEFT JOIN task_counts t USING(query_digest)
   GROUP BY 1,2,3,4,5 ORDER BY 1,2,3,4,5`,[m]);
  console.log(JSON.stringify({status:"P6_SOURCE_TO_PRE_FUNNEL_AND_LATENCY_READONLY",at:g.at,windowHours:120,rows:funnel.rows,
   memberObservationsNotDistinctFlights:true,missingTasksNotProofOfEligibleFlights:true,reservationsNotHttpOrBillingProof:true,creationTimeNotIndependentCommitProof:true,
   providerCalls:0,databaseWrites:0}));
  stage="PRIVATE_RETENTION_DEADLINE_PRESSURE";
  const pressure=await c.query(`
   SELECT kind,count(*)::int rows,
    count(*) FILTER(WHERE retention_not_after_utc<=transaction_timestamp())::int due_now,
    count(*) FILTER(WHERE retention_not_after_utc>transaction_timestamp() AND retention_not_after_utc<=transaction_timestamp()+interval '15 minutes')::int due_next_15m,
    count(*) FILTER(WHERE retention_not_after_utc>transaction_timestamp()+interval '15 minutes' AND retention_not_after_utc<=transaction_timestamp()+interval '1 hour')::int due_15_to_60m,
    min(retention_not_after_utc) earliest_deadline_utc
   FROM phase6_private.frozen_native_packet_v39 WHERE manifest_sha256=$1 GROUP BY kind ORDER BY kind`,[m]);
  const expiry=(await c.query("SELECT clean.phase5_primary_fids_expiry_status_v39() primary_status,clean.phase6_private_epoch_expiry_status_v39($1) private_status",[m])).rows[0];
  console.log(JSON.stringify({status:"P6_RETENTION_DEADLINE_PRESSURE_READONLY",at:g.at,rows:pressure.rows,
   primary:expiry.primary_status,private:expiry.private_status,
   duePacketCountIsNotHardDeadlineClassification:true,zeroDueDoesNotProveHistoricalCompliance:true,providerCalls:0,databaseWrites:0}));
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
  stage="OTHER_REST_REVIEWED_WINDOWS";
  // Review records, not reservations or a provider invocation. Keep the
  // five frozen categories separate and show absent review as absent,
  // never as zero expected paid demand. Historical attempts stay immutable.
  const otherWindows=await c.query(`
    WITH categories(rest_category) AS (VALUES
      ('FIDS_RETRY_UNIT_BUDGET'),('VALIDATION_UNIT_BUDGET'),
      ('OUTCOME_REST_UNIT_BUDGET'),('HISTORY_BOOTSTRAP_UNIT_BUDGET'),
      ('DIAGNOSTIC_UNIT_BUDGET')
    ), reviewed AS (
      SELECT q.rest_category,q.earliest_dispatch_utc,q.hard_latest_dispatch_utc,
        r.request_sha256 IS NOT NULL AS reserved
      FROM clean.phase5_other_rest_reviewed_call_v39 q
      LEFT JOIN clean.phase5_other_rest_physical_reservation_v39 r
        ON r.request_sha256=q.request_sha256
      WHERE q.manifest_sha256=$1
    )
    SELECT c.rest_category,count(x.rest_category)::int reviewed_calls,
      count(*) FILTER(WHERE x.reserved)::int reserved_calls,
      count(*) FILTER(WHERE NOT x.reserved AND x.hard_latest_dispatch_utc<transaction_timestamp())::int elapsed_unreserved,
      count(*) FILTER(WHERE NOT x.reserved AND x.earliest_dispatch_utc<=transaction_timestamp() AND x.hard_latest_dispatch_utc>=transaction_timestamp())::int currently_open_unreserved,
      count(*) FILTER(WHERE NOT x.reserved AND x.earliest_dispatch_utc>transaction_timestamp())::int future_unreserved,
      min(x.earliest_dispatch_utc) FILTER(WHERE NOT x.reserved AND x.earliest_dispatch_utc>transaction_timestamp()) AS next_future_reviewed_dispatch_utc,
      min(x.hard_latest_dispatch_utc) FILTER(WHERE NOT x.reserved AND x.earliest_dispatch_utc<=transaction_timestamp() AND x.hard_latest_dispatch_utc>=transaction_timestamp()) AS earliest_current_reviewed_deadline_utc
    FROM categories c LEFT JOIN reviewed x USING(rest_category)
    GROUP BY c.rest_category ORDER BY c.rest_category`,[m]);
  console.log(JSON.stringify({status:"P6_OTHER_REST_REVIEWED_WINDOWS_READONLY",at:g.at,rows:otherWindows.rows,reviewedWindowNotSignedDispatchAdmission:true,absentReviewNotZeroExpectedDemand:true,reservationNotBillingProof:true,providerCalls:0,databaseWrites:0}));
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

  // Rolling five-day audit; aggregate metadata only, same read-only snapshot.
  stage="P6_SIGNED_CALENDAR_ALL_COHORTS_READONLY";
  {const result=await c.query("\nWITH calendar AS (\n SELECT DISTINCT d.run_day_index,d.scheduled_start_utc\n FROM clean.adb_phase6_calendar_day d JOIN clean.adb_phase6_authorization a ON a.calendar_hash=d.calendar_hash\n WHERE a.manifest_sha256=$1 AND a.enabled AND a.revoked_at_utc IS NULL\n), horizons(horizon) AS (VALUES ('T-24h'),('T-6h'),('T-90m'))\nSELECT d.run_day_index,d.scheduled_start_utc service_start_utc,\n to_char(d.scheduled_start_utc AT TIME ZONE 'America/Los_Angeles','YYYY-MM-DD HH24:MI:SS') service_start_california,\n (d.scheduled_start_utc AT TIME ZONE 'America/Los_Angeles')::date BETWEEN\n  (transaction_timestamp() AT TIME ZONE 'America/Los_Angeles')::date-4 AND\n  (transaction_timestamp() AT TIME ZONE 'America/Los_Angeles')::date AS service_in_five_local_dates,\n h.horizon,count(q.query_digest)::int prepared_queries,\n CASE WHEN count(q.query_digest)=0 THEN 'NO_PREPARED_QUERY_EXPECTED_DENOMINATOR_NOT_ESTABLISHED'\n ELSE 'PREPARED_NOT_SIGNED_ADMISSION_PROOF' END preparation_state\nFROM calendar d CROSS JOIN horizons h LEFT JOIN clean.phase5_fids_allowed_query_v39 q\n ON q.manifest_sha256=$1 AND q.run_day_index=d.run_day_index AND q.horizon=h.horizon\nGROUP BY d.run_day_index,d.scheduled_start_utc,h.horizon ORDER BY 1,5",[m]);
   console.log(JSON.stringify({status:"P6_SIGNED_CALENDAR_ALL_COHORTS_READONLY",at:g.at,windowStartUtc:new Date(new Date(g.at).getTime()-120*3600000).toISOString(),rows:result.rows,"missingPreparationIsNotZeroExpectedQueries":true,providerCalls:0,databaseWrites:0}));}

  stage="P6_ROLLING_FIVE_DAY_SOURCE_COVERAGE_READONLY";
  {const result=await c.query("\nWITH x AS (\n SELECT q.run_day_index,q.horizon,q.planned_dispatch_utc,q.hard_latest_dispatch_utc,\n  EXISTS(SELECT 1 FROM clean.phase5_fids_physical_attempt_v39 a WHERE a.manifest_sha256=q.manifest_sha256 AND a.query_digest=q.query_digest) reserved,\n  EXISTS(SELECT 1 FROM clean.phase5_fids_original_binding_v39 b WHERE b.manifest_sha256=q.manifest_sha256 AND b.query_digest=q.query_digest) bound\n FROM clean.phase5_fids_allowed_query_v39 q WHERE q.manifest_sha256=$1\n AND q.planned_dispatch_utc>=least(transaction_timestamp()-interval '120 hours',\n (((transaction_timestamp() AT TIME ZONE 'America/Los_Angeles')::date-4)::timestamp AT TIME ZONE 'America/Los_Angeles'))\n AND q.planned_dispatch_utc<=transaction_timestamp()\n)\nSELECT to_char(planned_dispatch_utc AT TIME ZONE 'America/Los_Angeles','YYYY-MM-DD') dispatch_date_california,\n run_day_index,horizon,count(*)::int prepared_due,\n count(*) FILTER(WHERE planned_dispatch_utc>=transaction_timestamp()-interval '120 hours')::int in_rolling_120h,\n count(*) FILTER(WHERE reserved)::int reserved,count(*) FILTER(WHERE bound)::int bound,\n count(*) FILTER(WHERE reserved AND NOT bound)::int reserved_without_original,\n count(*) FILTER(WHERE NOT reserved AND hard_latest_dispatch_utc<transaction_timestamp())::int elapsed_unreserved,\n count(*) FILTER(WHERE NOT reserved AND hard_latest_dispatch_utc>=transaction_timestamp())::int open_unreserved,\n count(*) FILTER(WHERE bound AND NOT reserved)::int binding_without_reservation\nFROM x GROUP BY 1,2,3 ORDER BY 1,2,3",[m]);
   console.log(JSON.stringify({status:"P6_ROLLING_FIVE_DAY_SOURCE_COVERAGE_READONLY",at:g.at,windowStartUtc:new Date(new Date(g.at).getTime()-120*3600000).toISOString(),rows:result.rows,"scope":"union of past 120h and five Pacific local calendar dates; planned dispatch basis","unpreparedCohortsInCalendarSection":true,"reservedWithoutOriginalNotProofOfFailureOrCharge":true,providerCalls:0,databaseWrites:0}));}

  stage="P6_ORIGINAL_STORAGE_EXHAUSTIVE_BUCKETS_READONLY";
  {const result=await c.query("\nWITH x AS (\n SELECT q.run_day_index,q.horizon,\n CASE WHEN r.population_query_id IS NULL THEN 'RESPONSE_ROW_MISSING'\n WHEN r.raw_expired_at_utc IS NOT NULL AND r.response_hash IS NULL AND r.raw_payload IS NULL THEN 'EXPIRED_METADATA_ONLY'\n WHEN r.raw_expired_at_utc IS NOT NULL AND r.raw_payload IS NOT NULL THEN 'MARKED_EXPIRED_PAYLOAD_PRESENT'\n WHEN r.raw_expired_at_utc IS NULL AND r.response_hash IS DISTINCT FROM b.response_hash THEN 'RESPONSE_LINK_MISMATCH'\n WHEN r.raw_payload IS NOT NULL AND r.raw_expired_at_utc IS NULL AND least(r.raw_persisted_at_utc+interval '24 hours',b.source_expires_at_utc)<=transaction_timestamp() THEN 'PAYLOAD_PRESENT_PAST_STORED_EXPIRY'\n WHEN r.raw_payload IS NOT NULL AND r.raw_expired_at_utc IS NULL AND least(r.raw_persisted_at_utc+interval '24 hours',b.source_expires_at_utc)>transaction_timestamp() THEN 'LIVE_PAYLOAD'\n ELSE 'UNCLASSIFIED_STORAGE_STATE' END storage_state\n FROM clean.phase5_fids_original_binding_v39 b JOIN clean.phase5_fids_allowed_query_v39 q USING(manifest_sha256,query_digest)\n LEFT JOIN clean.fids_query_response r ON r.population_query_id=b.population_query_id\n WHERE b.manifest_sha256=$1\n)\nSELECT run_day_index,horizon,storage_state,count(*)::int original_bindings FROM x GROUP BY 1,2,3 ORDER BY 1,2,3",[m]);
   console.log(JSON.stringify({status:"P6_ORIGINAL_STORAGE_EXHAUSTIVE_BUCKETS_READONLY",at:g.at,windowStartUtc:new Date(new Date(g.at).getTime()-120*3600000).toISOString(),rows:result.rows,"storedExpiryScreenNotFullRetentionDeadlineAudit":true,providerCalls:0,databaseWrites:0}));}

  stage="P6_ALL_TASK_CUSTODY_AND_FIVE_DAY_CUTOFFS_READONLY";
  {const result=await c.query("\nWITH task_scope AS (\n SELECT t.task_id,t.horizon,t.state,t.prediction_cutoff_utc,t.source_expires_at_utc,t.lease_until_utc,t.updated_at_utc,\n CASE WHEN scope.days=1 THEN scope.run_day_index ELSE NULL END run_day_index,scope.days source_day_matches,\n EXISTS(SELECT 1 FROM clean.flight_snapshots s WHERE s.flight_instance_id=t.flight_instance_id\n AND s.horizon=t.horizon AND s.population_query_id=t.source_population_query_id\n AND s.fids_response_hash=t.source_response_sha256 AND s.prediction_cutoff_utc=t.prediction_cutoff_utc\n AND s.prediction_state='PRE_DEPARTURE') any_exact_snapshot,\n EXISTS(SELECT 1 FROM clean.flight_snapshots s WHERE s.id=t.verified_snapshot_id\n AND s.flight_instance_id=t.flight_instance_id AND s.horizon=t.horizon AND s.population_query_id=t.source_population_query_id\n AND s.fids_response_hash=t.source_response_sha256 AND s.prediction_cutoff_utc=t.prediction_cutoff_utc\n AND s.prediction_state='PRE_DEPARTURE' AND s.created_at<s.prediction_cutoff_utc AND s.created_at<=transaction_timestamp()) verified_cutoff_safe\n FROM clean.phase5_cd_pre_task_v39 t LEFT JOIN LATERAL (\n SELECT count(DISTINCT q.run_day_index)::int days,min(q.run_day_index) run_day_index\n FROM clean.phase5_fids_original_binding_v39 b JOIN clean.phase5_fids_allowed_query_v39 q USING(manifest_sha256,query_digest)\n WHERE b.manifest_sha256=t.manifest_sha256 AND b.population_query_id::text=t.source_population_query_id\n AND b.response_hash=t.source_response_sha256 AND q.horizon=t.horizon\n ) scope ON true WHERE t.manifest_sha256=$1\n)\nSELECT run_day_index,horizon,state,source_day_matches,\n to_char(prediction_cutoff_utc AT TIME ZONE 'America/Los_Angeles','YYYY-MM-DD') cutoff_date_california,\n count(*)::int tasks,\n count(*) FILTER(WHERE prediction_cutoff_utc>=transaction_timestamp()-interval '120 hours' AND prediction_cutoff_utc<=transaction_timestamp())::int cutoffs_last_120h,\n count(*) FILTER(WHERE updated_at_utc>=transaction_timestamp()-interval '120 hours')::int updated_last_120h,\n count(*) FILTER(WHERE prediction_cutoff_utc<=transaction_timestamp())::int cutoff_elapsed,\n count(*) FILTER(WHERE source_expires_at_utc<=transaction_timestamp())::int source_expired,\n count(*) FILTER(WHERE state IN ('CLAIMED','WRITE_STARTED_UNKNOWN') AND lease_until_utc<=transaction_timestamp())::int active_lease_expired,\n count(*) FILTER(WHERE any_exact_snapshot)::int exact_snapshot_present,\n count(*) FILTER(WHERE state='VERIFIED_ON_TIME' AND verified_cutoff_safe)::int verified_cutoff_safe,\n count(*) FILTER(WHERE state='WRITE_STARTED_UNKNOWN' AND any_exact_snapshot)::int unknown_with_snapshot_requires_reconciliation,\n count(*) FILTER(WHERE state='WRITE_STARTED_UNKNOWN' AND NOT any_exact_snapshot)::int unknown_without_snapshot_not_replay_authority\nFROM task_scope GROUP BY 1,2,3,4,5 ORDER BY 1,2,3,4,5",[m]);
   console.log(JSON.stringify({status:"P6_ALL_TASK_CUSTODY_AND_FIVE_DAY_CUTOFFS_READONLY",at:g.at,windowStartUtc:new Date(new Date(g.at).getTime()-120*3600000).toISOString(),rows:result.rows,"exactSnapshotPresenceNotCommitProof":true,"unknownWriteNeverReplay":true,providerCalls:0,databaseWrites:0}));}

  stage="P7_GLOBAL_COHORT_GROUP_COVERAGE_READONLY";
  {const result=await c.query("\nWITH f AS (\n SELECT f.cohort_bucket,f.split,f.group_id,count(*)::int horizons_stored,\n count(*) FILTER(WHERE f.research_expiry_utc>transaction_timestamp())::int horizons_unexpired,\n count(*) FILTER(WHERE f.research_expiry_utc>transaction_timestamp() AND l.expires_at_utc>transaction_timestamp())::int horizons_with_live_mapping\n FROM phase7_private.pre_fragment_v39 f LEFT JOIN phase7_private.pre_source_link_v39 l ON l.row_id=f.row_id GROUP BY 1,2,3\n)\nSELECT cohort_bucket,split,count(*)::int distinct_research_groups,\n sum(horizons_stored)::int stored_fragments,sum(horizons_unexpired)::int unexpired_fragments,\n sum(horizons_with_live_mapping)::int unexpired_fragments_with_live_mapping,\n count(*) FILTER(WHERE horizons_unexpired=1)::int groups_one_horizon,\n count(*) FILTER(WHERE horizons_unexpired=2)::int groups_two_horizons,\n count(*) FILTER(WHERE horizons_unexpired=3)::int groups_three_horizons,\n count(*) FILTER(WHERE horizons_unexpired=0)::int groups_no_unexpired_horizon\nFROM f GROUP BY 1,2 ORDER BY 1,2");
   console.log(JSON.stringify({status:"P7_GLOBAL_COHORT_GROUP_COVERAGE_READONLY",at:g.at,windowStartUtc:new Date(new Date(g.at).getTime()-120*3600000).toISOString(),rows:result.rows,"globalCohortBucketsNotExactActiveStudyAttribution":true,"notTrainingCertification":true,providerCalls:0,databaseWrites:0}));}

  stage="P7_GLOBAL_COHORT_HORIZON_COVERAGE_READONLY";
  {const result=await c.query("\nSELECT f.cohort_bucket,f.split,f.horizon,count(*)::int stored_fragments,\n count(*) FILTER(WHERE f.research_expiry_utc>transaction_timestamp())::int unexpired_fragments,\n count(*) FILTER(WHERE f.research_expiry_utc>transaction_timestamp() AND l.expires_at_utc>transaction_timestamp())::int live_mapping_fragments,\n count(*) FILTER(WHERE f.research_expiry_utc>transaction_timestamp() AND (l.row_id IS NULL OR l.expires_at_utc<=transaction_timestamp()))::int retained_without_live_mapping\nFROM phase7_private.pre_fragment_v39 f LEFT JOIN phase7_private.pre_source_link_v39 l ON l.row_id=f.row_id\nGROUP BY 1,2,3 ORDER BY 1,2,3");
   console.log(JSON.stringify({status:"P7_GLOBAL_COHORT_HORIZON_COVERAGE_READONLY",at:g.at,windowStartUtc:new Date(new Date(g.at).getTime()-120*3600000).toISOString(),rows:result.rows,"globalCohortBucketsNotExactActiveStudyAttribution":true,"expiredMappingNotMissingDerivedData":true,"preFragmentsNotDueForLabelsByStorageContract":true,"notTrainingCertification":true,providerCalls:0,databaseWrites:0}));}

  stage="P7_GLOBAL_LIVE_RELEASE_TARGET_INVENTORY_READONLY";
  {const result=await c.query("\nWITH live AS MATERIALIZED (\n SELECT packet_id,convert_from(payload_bytes,'UTF8')::jsonb body FROM phase7_private.derived_release_bundle_v39\n WHERE research_expiry_utc>transaction_timestamp()\n), targets AS (\n SELECT l.packet_id,CASE WHEN l.body->>'schema'='v39.phase7.conditional-schedule-derived-bundle.v1'\n AND l.body#>>'{conditional,targetName}'='provider_schedule_revision_abs_ge_15_min' THEN 'CONDITIONAL_SCHEDULE_REVISION'\n WHEN l.body->>'schema'='v39.phase7.durable-derived-bundle.v1' AND l.body#>>'{continuous,targetName}'='gate_out_delay_minutes'\n THEN 'PHYSICAL_GATE_OUT_DELAY' ELSE 'UNRECOGNIZED_TARGET' END target,r.value target_row,l.body\n FROM live l CROSS JOIN LATERAL jsonb_array_elements(CASE\n WHEN l.body->>'schema'='v39.phase7.conditional-schedule-derived-bundle.v1' THEN l.body#>'{conditional,rows}'\n WHEN l.body->>'schema'='v39.phase7.durable-derived-bundle.v1' THEN l.body#>'{continuous,rows}'\n ELSE '[]'::jsonb END) r\n), classified AS (\n SELECT t.packet_id,t.target,t.target_row->>'releaseRowId' release_row_id,\n CASE WHEN p.value->>'split' IN ('train','validation','test') THEN p.value->>'split' ELSE 'UNATTRIBUTED' END split,\n CASE WHEN p.value->>'horizon' IN ('T-24h','T-6h','T-90m') THEN p.value->>'horizon' ELSE 'UNATTRIBUTED' END horizon,\n CASE WHEN t.target_row->>'censoring' IN ('observed','censored','missing','not_due') THEN t.target_row->>'censoring' ELSE 'UNRECOGNIZED' END censoring,\n jsonb_typeof(t.target_row->'value')='number' numeric_value\n FROM targets t LEFT JOIN LATERAL jsonb_array_elements(t.body#>'{packet,rows}') p ON p.value->>'releaseRowId'=t.target_row->>'releaseRowId'\n)\nSELECT target,split,horizon,censoring,count(*)::int target_rows,count(DISTINCT release_row_id)::int distinct_release_rows,\n count(DISTINCT release_row_id) FILTER(WHERE target<>'UNRECOGNIZED_TARGET' AND censoring='observed' AND numeric_value)::int stored_observed_numeric_targets,\n count(DISTINCT packet_id)::int bundles\nFROM classified GROUP BY 1,2,3,4 ORDER BY 1,2,3,4");
   console.log(JSON.stringify({status:"P7_GLOBAL_LIVE_RELEASE_TARGET_INVENTORY_READONLY",at:g.at,windowStartUtc:new Date(new Date(g.at).getTime()-120*3600000).toISOString(),rows:result.rows,"source":"unexpired derived bundles only; aggregate stored target metadata","distinctReleaseRowsNotDistinctFlights":true,"globalNotExactActiveStudyAttribution":true,"storedTargetsNotIndependentAcceptanceOrModelReadiness":true,providerCalls:0,databaseWrites:0}));}

  stage="DURABLE_STORAGE_INTEGRITY";
  console.log(JSON.stringify(await readDurableStorageIntegrity(c,m,g.at)));
  stage="PROBE_SURFACE_INVENTORY";
  console.log(JSON.stringify(await readProbeSurfaceInventory(c,g.at)));
  stage="POST_DAY_CUSTODY_INVENTORY";
  console.log(JSON.stringify(await readPostDayCustodyInventory(c,m,g.at)));
  stage="STOP";
  const stops=(await c.query("SELECT count(*)::int n FROM clean.adb_incident_stop WHERE NOT resolved")).rows[0].n;
  console.log(JSON.stringify({status:"P6_CURRENT_OWNER_SOURCE_PRE_AND_NEXT_WINDOWS_READONLY",observedAtUtc:g.at,allPreparedStudyDays:q.rows,nextPreparedUnreservedWindows:next.rows,allActiveManifestPreTasks:pre.rows,unresolvedStops:stops,preparedWindowIsNotSignedDispatchAdmission:true,reservationIsNotHttpOrBillingProof:true,verifiedTaskCountIsNotTrainingCertification:true,providerCalls:0,databaseWrites:0,paidDispatches:0},null,2));
 }catch(e){console.error(JSON.stringify({status:"HOLD_OWNER_CENSUS",stage,code:/^[0-9A-Z]{5}$/.test(e?.code??"")?e.code:"READ_OR_IDENTITY_FAILED"}));process.exitCode=2;}
 finally{await c.query("ROLLBACK").catch(()=>{});await c.end().catch(()=>{});}
}
module.exports={readReleaseWindowExposure,readSourceWindowAttribution,readDurableStorageIntegrity,readProbeSurfaceInventory,readPostDayCustodyInventory};
if(require.main===module)main().catch(()=>{console.error("HOLD_OWNER_CENSUS_SETUP");process.exitCode=2;});
