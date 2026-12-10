// Owner-only read-only aggregate diagnostic of the exact existing PAUSED_CODE_ONLY
// cutover guard. No admission modification, task mutation, STOP resolution, replay,
// provider request, raw identifiers or release authority.
"use strict";
const horizons=new Set(["T-24h","T-6h","T-90m"]);
const states=new Set(["READY","CLAIMED","WRITE_STARTED_UNKNOWN","VERIFIED_ON_TIME","MISSED","QUARANTINED"]);
const dispositions=new Set(["VERIFIED_LINKED","VERIFIED_LINK_MISSING_OR_UNSAFE","MISSED_NO_REF","MISSED_WITH_REF","READY_CUSTODY_INCONSISTENT","READY_EXPIRED_REAPER_ELIGIBLE","READY_UNSTARTED_DUE_SOON","READY_UNSTARTED_FUTURE","CLAIMED_LEASE_EXPIRED","CLAIMED_LEASE_ACTIVE","UNKNOWN_LEASE_EXPIRED","UNKNOWN_LEASE_ACTIVE","QUARANTINED_EXPIRED_ISOLATED","QUARANTINED_SNAPSHOT_EXISTS","QUARANTINED_PROOF_INCONSISTENT","QUARANTINED_CLOCK_NOT_ELAPSED","QUARANTINED_SOURCE_STILL_LIVE","QUARANTINED_LIVE_SOURCE_ISOLATED"]);
const n=x=>Number.isSafeInteger(x)&&x>=0;
function summarizeCustody(rows,unresolvedStops){
 if(!Array.isArray(rows)||!n(unresolvedStops))throw Error("INVALID_AGGREGATE");
 const group=new Map(),seen=new Set(),counts={};let total=0;
 for(const x of rows){
  if(!x||!horizons.has(x.horizon)||!states.has(x.state)||!dispositions.has(x.disposition)||
   !n(x.tasks)||x.tasks===0||x.quarantined_expired_isolated+x.quarantined_live_source_isolated>x.tasks||!["tasks_with_snapshot_ref","linked_cutoff_safe_verified","quarantined_expired_isolated","quarantined_live_source_isolated"].every(k=>n(x[k])&&x[k]<=x.tasks))
   throw Error("INVALID_GROUP");
  const key=x.horizon+"|"+x.state,full=key+"|"+x.disposition;
  if(seen.has(full))throw Error("DUPLICATE_GROUP");
  seen.add(full);
  const g=group.get(key)??{horizon:x.horizon,state:x.state,tasks:0,tasks_with_snapshot_ref:0,linked_cutoff_safe_verified:0,quarantined_expired_isolated:0,quarantined_live_source_isolated:0};
  for(const k of ["tasks","tasks_with_snapshot_ref","linked_cutoff_safe_verified","quarantined_expired_isolated","quarantined_live_source_isolated"])g[k]+=x[k];
  group.set(key,g);counts[x.disposition]=(counts[x.disposition]??0)+x.tasks;total+=x.tasks;
 }
 // Exact parity with the existing PAUSED_CODE_ONLY state/count predicate.
 // This is diagnostic parity only: the actual cutover separately checks its
 // authenticated clocks, pin state, fresh quiescence and exact CI.
 const groups=[...group.values()];
 const accepted=g=>(g.state==="VERIFIED_ON_TIME"&&g.tasks_with_snapshot_ref===g.tasks&&g.linked_cutoff_safe_verified===g.tasks)||
  (g.state==="MISSED"&&g.tasks_with_snapshot_ref===0&&g.linked_cutoff_safe_verified===0)||
  (g.state==="QUARANTINED"&&g.tasks_with_snapshot_ref===0&&g.linked_cutoff_safe_verified===0&&g.quarantined_expired_isolated+g.quarantined_live_source_isolated===g.tasks);
 const blocked=groups.filter(g=>!accepted(g));
 return {unresolvedStops,totalTasks:total,groups,dispositionCounts:counts,blockingGroups:blocked,
  existingPausedTaskPredicatePass:unresolvedStops===0&&blocked.length===0,
  diagnosticOnly:true,providerCalls:0,productionWrites:0,phase6PaidGo:false};
}
const TASK_SQL=String.raw`
WITH facts AS (
 SELECT t.horizon,t.state,t.prediction_cutoff_utc,t.source_expires_at_utc,
  t.lease_owner,t.lease_generation,t.lease_until_utc,t.first_write_started_at_utc,t.verified_snapshot_id,
  t.verified_at_utc,t.verified_receipt_sha256,transaction_timestamp() at,
  (t.state='VERIFIED_ON_TIME' AND s.id IS NOT NULL AND s.created_at<=s.prediction_cutoff_utc
   AND s.prediction_state='PRE_DEPARTURE') linked_verified,
  CASE WHEN t.state IN ('READY','QUARANTINED','WRITE_STARTED_UNKNOWN','CLAIMED')
   THEN EXISTS(SELECT 1 FROM clean.flight_snapshots candidate WHERE candidate.flight_instance_id=t.flight_instance_id
    AND candidate.horizon=t.horizon AND candidate.prediction_state='PRE_DEPARTURE')
   ELSE false END has_candidate
 FROM clean.phase5_cd_pre_task_v39 t
 LEFT JOIN clean.flight_snapshots s ON s.id=t.verified_snapshot_id
  AND s.population_query_id=t.source_population_query_id::text
  AND s.fids_response_hash=t.source_response_sha256 AND s.horizon=t.horizon
  AND s.flight_instance_id=t.flight_instance_id
 WHERE t.manifest_sha256=$1
), q AS (
 SELECT *, (state='QUARANTINED' AND prediction_cutoff_utc<at
 AND lease_until_utc<=at AND first_write_started_at_utc IS NOT NULL
 AND first_write_started_at_utc<=lease_until_utc AND verified_snapshot_id IS NULL
 AND verified_at_utc IS NULL AND verified_receipt_sha256 IS NULL AND NOT has_candidate) isolated
 FROM facts
), classified AS (
 SELECT *, CASE
  WHEN state='VERIFIED_ON_TIME' THEN CASE WHEN linked_verified AND verified_snapshot_id IS NOT NULL THEN 'VERIFIED_LINKED' ELSE 'VERIFIED_LINK_MISSING_OR_UNSAFE' END
  WHEN state='MISSED' THEN CASE WHEN verified_snapshot_id IS NULL THEN 'MISSED_NO_REF' ELSE 'MISSED_WITH_REF' END
  WHEN state='READY' THEN CASE
    WHEN first_write_started_at_utc IS NOT NULL OR lease_owner IS NOT NULL OR lease_until_utc IS NOT NULL OR verified_snapshot_id IS NOT NULL OR verified_at_utc IS NOT NULL OR verified_receipt_sha256 IS NOT NULL OR has_candidate THEN 'READY_CUSTODY_INCONSISTENT'
    WHEN prediction_cutoff_utc<=at+INTERVAL '2 seconds' OR source_expires_at_utc<=at THEN 'READY_EXPIRED_REAPER_ELIGIBLE'
    WHEN prediction_cutoff_utc<=at+INTERVAL '180 seconds' THEN 'READY_UNSTARTED_DUE_SOON'
    ELSE 'READY_UNSTARTED_FUTURE' END
  WHEN state='CLAIMED' THEN CASE WHEN lease_until_utc<=at THEN 'CLAIMED_LEASE_EXPIRED' ELSE 'CLAIMED_LEASE_ACTIVE' END
  WHEN state='WRITE_STARTED_UNKNOWN' THEN CASE WHEN lease_until_utc<=at THEN 'UNKNOWN_LEASE_EXPIRED' ELSE 'UNKNOWN_LEASE_ACTIVE' END
  WHEN state='QUARANTINED' THEN CASE
    WHEN isolated AND source_expires_at_utc<=at THEN 'QUARANTINED_EXPIRED_ISOLATED'
    WHEN isolated AND source_expires_at_utc>at AND lease_owner IS NOT NULL AND lease_generation>0
     AND first_write_started_at_utc<=prediction_cutoff_utc THEN 'QUARANTINED_LIVE_SOURCE_ISOLATED'
    WHEN has_candidate THEN 'QUARANTINED_SNAPSHOT_EXISTS'
    WHEN first_write_started_at_utc IS NULL OR lease_until_utc IS NULL OR first_write_started_at_utc>lease_until_utc OR verified_snapshot_id IS NOT NULL OR verified_at_utc IS NOT NULL OR verified_receipt_sha256 IS NOT NULL THEN 'QUARANTINED_PROOF_INCONSISTENT'
    WHEN prediction_cutoff_utc>=at OR lease_until_utc>at THEN 'QUARANTINED_CLOCK_NOT_ELAPSED'
    ELSE 'QUARANTINED_SOURCE_STILL_LIVE' END
 END disposition FROM q
)
SELECT horizon,state,disposition,count(*)::int tasks,
 count(*) FILTER (WHERE verified_snapshot_id IS NOT NULL)::int tasks_with_snapshot_ref,
 count(*) FILTER (WHERE linked_verified)::int linked_cutoff_safe_verified,
 count(*) FILTER (WHERE isolated AND source_expires_at_utc<=at)::int quarantined_expired_isolated,
 count(*) FILTER (WHERE isolated AND source_expires_at_utc>at AND lease_owner IS NOT NULL AND lease_generation>0
  AND first_write_started_at_utc<=prediction_cutoff_utc)::int quarantined_live_source_isolated
FROM classified GROUP BY 1,2,3 ORDER BY 1,2,3
`;
async function main(){
 let stage="ADMISSION",c;
 try{
  if(!process.env.DATABASE_URL||process.env.NODE_TLS_REJECT_UNAUTHORIZED==="0")throw Error("NO_OWNER_DSN_OR_TLS");
  const {createRequire}=require("node:module"),{join}=require("node:path");
  const {Client}=createRequire(join(process.cwd(),"package.json"))("pg");
  const url=new URL(process.env.DATABASE_URL);url.searchParams.set("sslmode","verify-full");
  c=new Client({connectionString:url.toString(),connectionTimeoutMillis:8000,query_timeout:30000});
  await c.connect();
  await c.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='25s'");
  stage="IDENTITY";
  const g=(await c.query("SELECT current_database()='neondb' db,current_user='neondb_owner' owner,NOT pg_is_in_recovery() primary,current_setting('transaction_read_only')='on' ro,transaction_timestamp() at")).rows[0];
  if(!g?.db||!g.owner||!g.primary||!g.ro)throw Error("UNEXPECTED_DB_IDENTITY");
  const a=await c.query("SELECT DISTINCT manifest_sha256 FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL");
  if(a.rowCount!==1||!/^[a-f0-9]{64}$/.test(a.rows[0].manifest_sha256))throw Error("NO_EXACT_ACTIVE_MANIFEST");
  stage="CUSTODY";
  const tasks=await c.query(TASK_SQL,[a.rows[0].manifest_sha256]);
  const stops=await c.query("SELECT count(*)::int n FROM clean.adb_incident_stop WHERE NOT resolved");
  if(stops.rowCount!==1)throw Error("STOP_CENSUS_INVALID");
  const report=summarizeCustody(tasks.rows,stops.rows[0].n);
  stage="ROLLBACK";
  await c.query("ROLLBACK");
  await c.end();c=null;
  console.log(JSON.stringify({status:"PHASE6B_CUTOVER_CUSTODY_DIAGNOSIS_READONLY",observedAtUtc:g.at,...report,dispositions:tasks.rows},null,2));
 }catch(e){
  console.error(JSON.stringify({status:"PHASE6B_CUTOVER_CUSTODY_DIAGNOSTIC_HOLD",stage,code:/^[A-Z0-9]{5}$/.test(e?.code??"")?e.code:"READ_OR_IDENTITY_FAILED",providerCalls:0,productionWrites:0}));
  process.exitCode=2;
 }finally{if(c){await c.query("ROLLBACK").catch(()=>{});await c.end().catch(()=>{});}}
}
module.exports={summarizeCustody,TASK_SQL};
if(require.main===module)void main();
