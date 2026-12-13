"use strict";
// F003/F010/C009 owner-private aggregate prewindow observation.
// No provider access, dispatch, signed review generation, or database writes.
const {createRequire}=require("node:module"),{resolve}=require("node:path");
const hold=()=>{throw Error("HOLD_P6_SOURCE_PREWINDOW_READONLY");};
const HORIZONS=["T-24h","T-6h","T-90m"],n=x=>Number.isSafeInteger(x)&&x>=0;
const instant=x=>{if(x===null)return null;const t=x instanceof Date?x.getTime():typeof x==="string"?Date.parse(x):NaN;if(!Number.isFinite(t))hold();return new Date(t).toISOString();};
const fields=["prepared","prearmed","reserved","bound","reserved_without_binding","stopped_unreserved","elapsed_unreserved","open_unreserved","future_unreserved","parent_lead_screen","unreserved_units","prearm_mismatch","elapsed_prearmed_unreserved","elapsed_never_prearmed_unreserved","future_prearmed_unreserved"];
const preservationFields=["bound_queries","queries_with_pre","queries_with_cutoff_safe_created_pre","source_linked_pre_rows","cutoff_safe_created_pre_rows","verified_task_linked_cutoff_safe_pre_rows"];
function summarize(day,at,rows,custody,budgets,stops,preservation=[]){
 if(!Number.isSafeInteger(day)||day<1||day>31||!Array.isArray(rows)||rows.length>3||!n(stops)||!custody||!Array.isArray(budgets))hold();
 const now=instant(at);if(now===null)hold();
 if(!["claims","revisions","live_revisions","foreign_revisions","source_registries","live_source_registries","foreign_source_registries"].every(k=>n(custody[k]))||
    custody.claims>1||custody.live_revisions>custody.revisions||custody.live_source_registries>custody.source_registries||
    custody.foreign_revisions>custody.revisions||custody.foreign_source_registries>custody.source_registries)hold();
 const headDeadline=instant(custody.head_deadline_utc);
 if((custody.revisions===0)!==(headDeadline===null))hold();
 const seen=new Set();
 const groups=rows.map(r=>{
  if(!HORIZONS.includes(r.horizon)||seen.has(r.horizon)||!fields.every(k=>n(r[k]))||
     r.prearmed>r.prepared||r.reserved>r.prepared||r.bound>r.reserved||r.reserved_without_binding!==r.reserved-r.bound||
     r.prepared!==r.reserved+r.stopped_unreserved+r.elapsed_unreserved+r.open_unreserved+r.future_unreserved||
     r.parent_lead_screen>r.future_unreserved||r.prearm_mismatch>r.prearmed||r.unreserved_units!==2*(r.open_unreserved+r.future_unreserved)||
     r.elapsed_prearmed_unreserved+r.elapsed_never_prearmed_unreserved!==r.elapsed_unreserved||
     r.future_prearmed_unreserved>r.future_unreserved||
     r.parent_lead_screen+r.future_prearmed_unreserved>r.future_unreserved||
     r.elapsed_prearmed_unreserved+r.future_prearmed_unreserved>r.prearmed||
     r.prearmed-r.elapsed_prearmed_unreserved-r.future_prearmed_unreserved>r.reserved+r.stopped_unreserved+r.open_unreserved)hold();
  seen.add(r.horizon);
  const first=instant(r.first_planned_utc),last=instant(r.last_planned_utc),next=instant(r.next_planned_utc),nextLatest=instant(r.next_hard_latest_utc);
  if(!first||!last||first>last||((next===null)!==(nextLatest===null))||((r.future_unreserved+r.open_unreserved===0)!==(next===null)))hold();
  return {horizon:r.horizon,...Object.fromEntries(fields.map(k=>[k,r[k]])),first_planned_utc:first,last_planned_utc:last,next_planned_utc:next,next_hard_latest_utc:nextLatest};
 });
 if(!Array.isArray(preservation)||preservation.length>3)hold();
 const preservationByHorizon=new Map();
 for(const p of preservation){
  const g=groups.find(x=>x.horizon===p.horizon);
  if(!g||preservationByHorizon.has(p.horizon)||!preservationFields.every(k=>n(p[k]))||p.bound_queries!==g.bound||p.bound_queries===0||
    p.queries_with_pre>p.bound_queries||p.queries_with_cutoff_safe_created_pre>p.queries_with_pre||p.queries_with_pre>p.source_linked_pre_rows||
    p.queries_with_cutoff_safe_created_pre>p.cutoff_safe_created_pre_rows||p.cutoff_safe_created_pre_rows>p.source_linked_pre_rows||
    p.verified_task_linked_cutoff_safe_pre_rows>p.cutoff_safe_created_pre_rows||
    (p.queries_with_pre===0)!==(p.source_linked_pre_rows===0)||(p.queries_with_cutoff_safe_created_pre===0)!==(p.cutoff_safe_created_pre_rows===0))hold();
  preservationByHorizon.set(p.horizon,Object.fromEntries(preservationFields.map(k=>[k,p[k]])));
 }
 for(const g of groups)if(g.bound>0&&!preservationByHorizon.has(g.horizon))hold();
 const budgetDates=new Set();
 const ledger=budgets.map(x=>{
  if(typeof x.charge_day_utc!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(x.charge_day_utc)||budgetDates.has(x.charge_day_utc)||!["future_units","open_units"].every(k=>n(x[k])))hold();
  budgetDates.add(x.charge_day_utc);
  const missing=x.remaining_units===null;
  if(!missing&&!n(x.remaining_units))hold();
  return {charge_day_utc:x.charge_day_utc,future_units:x.future_units,open_units:x.open_units,remaining_units:x.remaining_units,observed_envelope_fits:missing?null:x.remaining_units>=x.future_units+x.open_units};
 });
 const total=groups.reduce((s,x)=>s+x.unreserved_units,0);
 if(ledger.reduce((s,x)=>s+x.future_units+x.open_units,0)!==total)hold();
 // Ordinary maintenance must account for the existing 90-minute SOURCE
 // prearm lookahead, not only the acquisition minute. This is advisory
 // evidence from the same read-only snapshot, not a STOP bypass or a
 // release/adoption authorization (other days/lanes may still be active).
 const open=groups.reduce((s,x)=>s+x.open_unreserved,0);
 const elapsed=groups.reduce((s,x)=>s+x.elapsed_unreserved,0);
 const next=groups.map(x=>x.next_planned_utc).filter(x=>x!==null).sort()[0]??null;
 const withinLookahead=next!==null&&Date.parse(next)-Date.parse(now)<=90*60000;
 const maintenanceRisk={status:open>0||withinLookahead?"ORIGINAL_SOURCE_WINDOW_AT_RISK_AVOID_ORDINARY_PAUSE":
  groups.length!==HORIZONS.length?"INCOMPLETE_DAY_SCOPE_NO_SAFE_PAUSE_INFERENCE":
  "NO_IMMINENT_SOURCE_IN_THIS_DAY_NOT_PAUSE_AUTHORITY",
  openUnreserved:open,elapsedUnreserved:elapsed,nextOriginalPlannedUtc:next,
  lookaheadMinutes:90,withinLookahead,otherDayOrLaneClearanceVerified:false,
  automaticPauseOrResumeAuthorized:false};
 return {status:"P6_SOURCE_PREWINDOW_METADATA_READONLY",observedAtUtc:now,runDayIndex:day,horizons:HORIZONS.map(h=>groups.find(x=>x.horizon===h)??{horizon:h,prepared:null,disposition:"NO_PREPARED_ROWS_OBSERVED"}),
  signedCustody:{...Object.fromEntries(["claims","revisions","live_revisions","foreign_revisions","source_registries","live_source_registries","foreign_source_registries"].map(k=>[k,custody[k]])),headDeadlineUtc:headDeadline,earliestLiveRegistryDeadlineUtc:instant(custody.earliest_live_registry_deadline_utc),
   claimedMissingHead:custody.claims===1&&custody.revisions===0},
  preservation:HORIZONS.map(h=>{const g=groups.find(x=>x.horizon===h);return {horizon:h,...(preservationByHorizon.get(h)??(g?.bound===0?Object.fromEntries(preservationFields.map(k=>[k,0])):{disposition:"NO_PREPARED_ROWS_OBSERVED"}))};}),
  preservationLimits:{createdAtIsNotCommitProof:true,verifiedTaskLinkIsNotIndependentWitnessProof:true,trainingEligibilityCertified:false},
  physicalUtcBudgets:ledger,maintenanceRisk,unresolvedStops:stops,providerCalls:0,databaseWrites:0,
  parentLeadScreenOnly:true,signedBytesOrReviewVerified:false,childAdmissionOrPaidExecutionCertified:false,
  elapsedPrearmedNotProofOfHttpOrSpecificFailure:true,missingPrearmNotProofOfSchedulerCause:true};
}
const QUERY=`
SELECT q.horizon,count(*)::int prepared,count(g.prearm_sha256)::int prearmed,count(a.reservation_sha256)::int reserved,count(b.population_query_id)::int bound,
 count(*) FILTER(WHERE a.reservation_sha256 IS NOT NULL AND b.population_query_id IS NULL)::int reserved_without_binding,
 count(*) FILTER(WHERE a.reservation_sha256 IS NULL AND q.state='STOPPED')::int stopped_unreserved,
 count(*) FILTER(WHERE a.reservation_sha256 IS NULL AND q.state<>'STOPPED' AND q.hard_latest_dispatch_utc<transaction_timestamp())::int elapsed_unreserved,
 count(*) FILTER(WHERE a.reservation_sha256 IS NULL AND q.state<>'STOPPED' AND q.hard_latest_dispatch_utc<transaction_timestamp() AND g.prearm_sha256 IS NOT NULL)::int elapsed_prearmed_unreserved,
 count(*) FILTER(WHERE a.reservation_sha256 IS NULL AND q.state<>'STOPPED' AND q.hard_latest_dispatch_utc<transaction_timestamp() AND g.prearm_sha256 IS NULL)::int elapsed_never_prearmed_unreserved,
 count(*) FILTER(WHERE a.reservation_sha256 IS NULL AND q.state<>'STOPPED' AND q.planned_dispatch_utc>transaction_timestamp() AND g.prearm_sha256 IS NOT NULL)::int future_prearmed_unreserved,
 count(*) FILTER(WHERE a.reservation_sha256 IS NULL AND q.state<>'STOPPED' AND q.planned_dispatch_utc<=transaction_timestamp() AND q.hard_latest_dispatch_utc>=transaction_timestamp())::int open_unreserved,
 count(*) FILTER(WHERE a.reservation_sha256 IS NULL AND q.state<>'STOPPED' AND q.planned_dispatch_utc>transaction_timestamp())::int future_unreserved,
 count(*) FILTER(WHERE a.reservation_sha256 IS NULL AND b.population_query_id IS NULL AND g.prearm_sha256 IS NULL AND q.state='PREPARED' AND q.github_run_id='00000' AND q.planned_dispatch_utc BETWEEN transaction_timestamp()+interval '15 minutes' AND transaction_timestamp()+interval '90 minutes')::int parent_lead_screen,
 coalesce(sum(q.api_units_per_attempt) FILTER(WHERE a.reservation_sha256 IS NULL AND q.state<>'STOPPED' AND q.hard_latest_dispatch_utc>=transaction_timestamp()),0)::int unreserved_units,
 count(*) FILTER(WHERE g.prearm_sha256 IS NOT NULL AND (g.github_run_id<>q.github_run_id OR g.rights_review_sha256<>q.rights_review_sha256 OR g.early_draw_sha256<>q.early_draw_sha256))::int prearm_mismatch,
 min(q.planned_dispatch_utc) first_planned_utc,max(q.planned_dispatch_utc) last_planned_utc,
 min(q.planned_dispatch_utc) FILTER(WHERE a.reservation_sha256 IS NULL AND q.state<>'STOPPED' AND q.hard_latest_dispatch_utc>=transaction_timestamp()) next_planned_utc,
 min(q.hard_latest_dispatch_utc) FILTER(WHERE a.reservation_sha256 IS NULL AND q.state<>'STOPPED' AND q.hard_latest_dispatch_utc>=transaction_timestamp()) next_hard_latest_utc
FROM clean.phase5_fids_allowed_query_v39 q
LEFT JOIN clean.phase5_fids_physical_attempt_v39 a USING(manifest_sha256,query_digest)
LEFT JOIN clean.phase5_fids_github_prearm_v39 g USING(manifest_sha256,query_digest)
LEFT JOIN clean.phase5_fids_original_binding_v39 b USING(manifest_sha256,query_digest)
WHERE q.manifest_sha256=$1 AND q.run_day_index=$2 GROUP BY q.horizon`;
const CUSTODY=`SELECT
 (SELECT count(*)::int FROM phase6_private.signed_run_day_epoch_claim_v39 WHERE run_day_index=$2) claims,
 (SELECT count(*)::int FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=$2) revisions,
 (SELECT count(*)::int FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=$2 AND manifest_sha256=$1 AND retention_not_after_utc>transaction_timestamp()) live_revisions,
 (SELECT count(*)::int FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=$2 AND manifest_sha256<>$1) foreign_revisions,
 (SELECT retention_not_after_utc FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=$2 ORDER BY revision DESC LIMIT 1) head_deadline_utc,
 (SELECT count(*)::int FROM phase6_private.frozen_native_packet_v39 WHERE run_day_index=$2 AND kind='SOURCE_DAY_REGISTRY') source_registries,
 (SELECT count(*)::int FROM phase6_private.frozen_native_packet_v39 WHERE run_day_index=$2 AND kind='SOURCE_DAY_REGISTRY' AND manifest_sha256=$1 AND retention_not_after_utc>transaction_timestamp()) live_source_registries,
 (SELECT count(*)::int FROM phase6_private.frozen_native_packet_v39 WHERE run_day_index=$2 AND kind='SOURCE_DAY_REGISTRY' AND manifest_sha256<>$1) foreign_source_registries,
 (SELECT min(retention_not_after_utc) FROM phase6_private.frozen_native_packet_v39 WHERE run_day_index=$2 AND kind='SOURCE_DAY_REGISTRY' AND manifest_sha256=$1 AND retention_not_after_utc>transaction_timestamp()) earliest_live_registry_deadline_utc`;
// Current-day source-linked metadata only; no raw rows or identities leave
// the query. Lateral per-binding counts and EXISTS prevent task fan-out.
const PRESERVATION=`WITH bound AS (
 SELECT q.horizon,b.population_query_id,b.response_hash
 FROM clean.phase5_fids_allowed_query_v39 q
 JOIN clean.phase5_fids_original_binding_v39 b USING(manifest_sha256,query_digest)
 WHERE q.manifest_sha256=$1 AND q.run_day_index=$2
)
SELECT b.horizon,count(*)::int bound_queries,
 count(*) FILTER(WHERE p.pre_rows>0)::int queries_with_pre,
 count(*) FILTER(WHERE p.safe_rows>0)::int queries_with_cutoff_safe_created_pre,
 sum(p.pre_rows)::int source_linked_pre_rows,sum(p.safe_rows)::int cutoff_safe_created_pre_rows,
 sum(p.verified_rows)::int verified_task_linked_cutoff_safe_pre_rows
 FROM bound b CROSS JOIN LATERAL (
 SELECT count(*)::int pre_rows,
 count(*) FILTER(WHERE s.created_at<=s.prediction_cutoff_utc)::int safe_rows,
 count(*) FILTER(WHERE s.created_at<=s.prediction_cutoff_utc AND EXISTS(
  SELECT 1 FROM clean.phase5_cd_pre_task_v39 t
  WHERE t.manifest_sha256=$1 AND t.horizon=b.horizon AND t.state='VERIFIED_ON_TIME'
  AND t.verified_snapshot_id=s.id AND t.source_population_query_id::text=b.population_query_id::text
  AND t.source_response_sha256=b.response_hash AND t.flight_instance_id=s.flight_instance_id
  AND t.verified_receipt_sha256 IS NOT NULL
 ))::int verified_rows
 FROM clean.flight_snapshots s WHERE s.population_query_id=b.population_query_id::text
 AND s.fids_response_hash=b.response_hash AND s.horizon=b.horizon AND s.prediction_state='PRE_DEPARTURE'
 ) p GROUP BY b.horizon`;
const BUDGET=`WITH due AS (
 SELECT q.planned_charge_utc_date,coalesce(sum(q.api_units_per_attempt) FILTER(WHERE q.planned_dispatch_utc>transaction_timestamp()),0)::int future_units,
 coalesce(sum(q.api_units_per_attempt) FILTER(WHERE q.planned_dispatch_utc<=transaction_timestamp()),0)::int open_units
 FROM clean.phase5_fids_allowed_query_v39 q LEFT JOIN clean.phase5_fids_physical_attempt_v39 a USING(manifest_sha256,query_digest)
 WHERE q.manifest_sha256=$1 AND q.run_day_index=$2 AND q.state<>'STOPPED' AND a.reservation_sha256 IS NULL AND q.hard_latest_dispatch_utc>=transaction_timestamp() GROUP BY 1)
 SELECT due.planned_charge_utc_date::text charge_day_utc,due.future_units,due.open_units,
 (g.daily_api_ceiling-g.daily_other_reserved_units-g.physically_reserved_units)::int remaining_units
 FROM due LEFT JOIN clean.phase5_fids_utc_charge_budget_v39 g ON g.manifest_sha256=$1 AND g.charge_day_utc=due.planned_charge_utc_date ORDER BY 1`;
async function read(c,day){
 try{
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='20s'; SET LOCAL lock_timeout='2s'");
  const a=(await c.query("SELECT current_database()='neondb' db,current_user='neondb_owner' owner,session_user=current_user login,NOT pg_is_in_recovery() primary,current_setting('transaction_read_only')='on' ro,current_setting('server_version_num')::int version,transaction_timestamp() at")).rows[0];
  if(!a?.db||!a.owner||!a.login||!a.primary||!a.ro||a.version<160000||a.version>=170000)hold();
  const auth=(await c.query("SELECT manifest_sha256 FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL")).rows;
  if(auth.length!==1||! /^(?:[a-f0-9]{64})$/.test(auth[0].manifest_sha256))hold();
  const args=[auth[0].manifest_sha256,day];
  const rows=(await c.query(QUERY,args)).rows,custody=(await c.query(CUSTODY,args)).rows[0],budgets=(await c.query(BUDGET,args)).rows;
  const stops=(await c.query("SELECT count(*)::int n FROM clean.adb_incident_stop WHERE NOT resolved")).rows[0].n;
  const preservation=(await c.query(PRESERVATION,args)).rows;
  return summarize(day,a.at,rows,custody,budgets,stops,preservation);
 }finally{await c.query("ROLLBACK");}
}
module.exports={summarize,read};
if(require.main===module)(async()=>{
 let c;
 try{
  if(process.argv.length!==3||! /^(?:[1-9]|[12][0-9]|3[01])$/.test(process.argv[2])||process.env.GITHUB_ACTIONS==="true"||process.env.NODE_TLS_REJECT_UNAUTHORIZED==="0"||!process.env.DATABASE_URL)hold();
  const u=new URL(process.env.DATABASE_URL);
  if(!["postgres:","postgresql:"].includes(u.protocol)||!u.hostname.endsWith(".neon.tech")||u.pathname!=="/neondb"||decodeURIComponent(u.username)!=="neondb_owner"||!u.password)hold();
  u.hostname=u.hostname.replace(/-pooler(?=\.)/,"");u.searchParams.set("sslmode","verify-full");
  const {Client}=createRequire(resolve(process.cwd(),"package.json"))("pg");
  c=new Client({connectionString:u.toString(),connectionTimeoutMillis:8000,query_timeout:25000,options:"-c default_transaction_read_only=on"});
  await c.connect();console.log(JSON.stringify(await read(c,Number(process.argv[2])),null,2));
 }catch(e){console.error(JSON.stringify({status:"HOLD_P6_SOURCE_PREWINDOW_READONLY",sqlstate:/^[A-Z0-9]{5}$/.test(e?.code??"")?e.code:null,providerCalls:0,databaseWrites:0}));process.exitCode=2;}
 finally{await c?.end().catch(()=>{});}
})();
