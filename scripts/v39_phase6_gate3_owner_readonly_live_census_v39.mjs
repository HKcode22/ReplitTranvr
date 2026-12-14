/** Phase 6 G3: EXACT existing PG16 owner, READ-ONLY physical release census.
 * No consumer access to source packets, original bodies, URLs in output,
 * mutation, SQL function application, scheduler or paid-provider operation.
 * Standalone by design: run from a verified Git blob without changing main.
 */
import pg from "pg";
import {execFileSync} from "node:child_process";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
const fail=x=>{throw Error("HOLD_P6_GATE3_READONLY_"+x);};
const expectedRelayBlob="66e10596b138a9c6d0b2872586d8448126dc26fc";
const sha=/^[0-9a-f]{40}$/;
const maxKinds=24;
function endpoint(env){
 if(env.NODE_TLS_REJECT_UNAUTHORIZED==="0")fail("TLS_DISABLED");
 let u;try{u=new URL(env.DATABASE_URL||"");}catch{fail("OWNER_URL_NOT_AVAILABLE");}
 if(!["postgres:","postgresql:"].includes(u.protocol)||!u.hostname.endsWith(".neon.tech")||
   decodeURIComponent(u.username)!=="neondb_owner"||!u.password||
   u.pathname!=="/neondb"||!["require","verify-full"].includes(u.searchParams.get("sslmode")))
  fail("EXACT_EXISTING_NEON_OWNER_URL_REQUIRED");
 u.searchParams.set("sslmode","verify-full");
 return u.toString();
}
function relay(){
 const blob=execFileSync("gh",["api","repos/HKcode22/TravnrClockRelay/contents/relay.mjs?ref=main","--jq",".sha"],{
  encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:15000}).trim();
 return {relayCompatibilityOnMain:blob===expectedRelayBlob};
}
const date=x=>x instanceof Date?x.toISOString():typeof x==="string"&&Number.isFinite(Date.parse(x))?new Date(x).toISOString():null;
export function projectG3ReadOnlyCounts(rows,at){
 if(!Array.isArray(rows)||rows.length>maxKinds||!date(at))fail("INVALID_COUNT_SHAPE");
 const seen=new Set(),groups=[];
 for(const r of rows){
  if(typeof r?.kind!=="string"||!/^[A-Z0-9_]{3,64}$/.test(r.kind)||
    seen.has(r.kind)||![r.count,r.due,r.within_one_hour].every(n=>Number.isSafeInteger(n)&&n>=0)||
    r.due>r.count||r.within_one_hour>r.count-r.due||
    (r.earliest_deadline!==null&&!date(r.earliest_deadline)))
   fail("GROUP_OR_DEADLINE_INVALID");
  seen.add(r.kind);
  groups.push({kind:r.kind,count:r.count,due:r.due,
   withinOneHour:r.within_one_hour,earliestSignedDeadlineUtc:date(r.earliest_deadline)});
 }
 return {groups,privatePacketRows:groups.reduce((s,r)=>s+r.count,0),
  duePackets:groups.reduce((s,r)=>s+r.due,0),
  nearDeadlinePackets:groups.reduce((s,r)=>s+r.withinOneHour,0)};
}

/** Optional bounded owner science funnel. Identity matching stays INSIDE
 * PostgreSQL; only aggregate counts and original scheduling clocks leave.
 * Never infer an actual independent commit/witness from created_at alone.
 * No mutation, requeue, provider access or policy activation. */
const horizons=["T-24h","T-6h","T-90m"],slots=["HUB","MID_A","MID_B","REGIONAL"];
function scienceRange(first,last){
 if(!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||first<1||last>31||last<first||last-first>6)
  fail("SCIENCE_DAY_RANGE");
}
const sourceFunnelSql=`
WITH q AS (
 SELECT q.run_day_index,q.horizon,q.slot_id,q.planned_dispatch_utc,q.hard_latest_dispatch_utc,q.state,q.github_run_id,
 CASE WHEN tz.name IS NULL THEN false ELSE
  q.from_local=to_char(q.service_window_start_utc AT TIME ZONE tz.name,'YYYY-MM-DD"T"HH24:MI')
  AND q.to_local=to_char(q.service_window_end_utc AT TIME ZONE tz.name,'YYYY-MM-DD"T"HH24:MI')
  AND q.from_local<q.to_local END geometry_matches,
 (date_trunc('minute',q.service_window_start_utc)<>q.service_window_start_utc
  OR date_trunc('minute',q.service_window_end_utc)<>q.service_window_end_utc) subminute_frame,
 tz.name IS NULL unknown_zone,
 EXISTS(SELECT 1 FROM clean.phase5_fids_github_prearm_v39 g WHERE g.query_digest=q.query_digest AND g.manifest_sha256=q.manifest_sha256) prearmed,
 EXISTS(SELECT 1 FROM clean.phase5_fids_physical_attempt_v39 a WHERE a.query_digest=q.query_digest AND a.manifest_sha256=q.manifest_sha256) reserved,
 EXISTS(SELECT 1 FROM clean.phase5_fids_original_binding_v39 b WHERE b.query_digest=q.query_digest AND b.manifest_sha256=q.manifest_sha256) bound
 FROM clean.phase5_fids_allowed_query_v39 q
 LEFT JOIN (SELECT DISTINCT name FROM pg_timezone_names) tz ON tz.name=q.airport_iana_timezone
 WHERE q.manifest_sha256=$1 AND q.run_day_index BETWEEN $2 AND $3
)
SELECT run_day_index,horizon,slot_id,count(*)::int registered,
 count(*) FILTER(WHERE NOT geometry_matches)::int geometry_mismatches,
 count(*) FILTER(WHERE subminute_frame)::int subminute_frames,
 count(*) FILTER(WHERE unknown_zone)::int unknown_timezones,
 count(*) FILTER(WHERE prearmed)::int prearmed,
 count(*) FILTER(WHERE reserved)::int reserved,
 count(*) FILTER(WHERE bound)::int bound,
 count(*) FILTER(WHERE NOT reserved AND hard_latest_dispatch_utc<=$4::timestamptz)::int elapsed_unreserved,
 count(*) FILTER(WHERE state='PREPARED' AND github_run_id='00000' AND NOT prearmed AND NOT reserved AND NOT bound
 AND planned_dispatch_utc BETWEEN $4::timestamptz+interval '15 minutes' AND $4::timestamptz+interval '90 minutes'
 AND hard_latest_dispatch_utc>$4::timestamptz)::int upcoming_unarmed_90m,
 min(planned_dispatch_utc) planned_first,max(planned_dispatch_utc) planned_last,
 min(planned_dispatch_utc) FILTER(WHERE NOT reserved AND planned_dispatch_utc>$4::timestamptz) next_unreserved
 FROM q GROUP BY run_day_index,horizon,slot_id ORDER BY run_day_index,horizon,slot_id`;
const taskFunnelSql=`
WITH q AS (
 SELECT q.run_day_index,q.horizon,q.slot_id,q.query_digest,t.task_id,t.state,
 s.exact_snapshots,s.ack_snapshot
 FROM clean.phase5_fids_allowed_query_v39 q
 JOIN clean.phase5_fids_original_binding_v39 b ON b.query_digest=q.query_digest AND b.manifest_sha256=q.manifest_sha256
 JOIN clean.phase5_cd_pre_task_v39 t ON t.manifest_sha256=q.manifest_sha256 AND t.horizon=q.horizon
 AND t.source_population_query_id=b.population_query_id::text AND t.source_response_sha256=b.response_hash
 CROSS JOIN LATERAL (
 SELECT count(*)::int exact_snapshots,count(*) FILTER(WHERE f.id=t.verified_snapshot_id)::int ack_snapshot
 FROM clean.flight_snapshots f
 WHERE f.flight_instance_id=t.flight_instance_id AND f.horizon=t.horizon AND f.prediction_state='PRE_DEPARTURE'
 AND f.population_query_id=b.population_query_id::text AND f.fids_response_hash=t.source_response_sha256
 AND f.selected_t_milestone_utc=t.selected_native_t_utc AND f.prediction_cutoff_utc=t.prediction_cutoff_utc
 AND f.created_at<t.prediction_cutoff_utc
 ) s
 WHERE q.manifest_sha256=$1 AND q.run_day_index BETWEEN $2 AND $3
)
SELECT run_day_index,horizon,slot_id,count(*)::int tasks,
 count(DISTINCT query_digest)::int bound_queries_with_tasks,
 count(DISTINCT query_digest) FILTER(WHERE state='VERIFIED_ON_TIME' AND exact_snapshots=1 AND ack_snapshot=1)::int bound_queries_with_verified_exact_snapshot,
 count(*) FILTER(WHERE state='VERIFIED_ON_TIME')::int verified,
 count(*) FILTER(WHERE state='MISSED')::int missed,
 count(*) FILTER(WHERE state='QUARANTINED')::int quarantined,
 count(*) FILTER(WHERE state IN ('READY','CLAIMED','WRITE_STARTED_UNKNOWN'))::int unfinished,
 count(*) FILTER(WHERE state='VERIFIED_ON_TIME' AND exact_snapshots=1 AND ack_snapshot=1)::int verified_exact_snapshot,
 count(*) FILTER(WHERE state='QUARANTINED' AND exact_snapshots=1)::int quarantined_unique_snapshot,
 count(*) FILTER(WHERE state='QUARANTINED' AND exact_snapshots=0)::int quarantined_no_snapshot,
 count(*) FILTER(WHERE state='QUARANTINED' AND exact_snapshots>1)::int quarantined_ambiguous_snapshot
 FROM q GROUP BY run_day_index,horizon,slot_id ORDER BY run_day_index,horizon,slot_id`;
function scienceGroup(r,first,last,seen){
 if(!Number.isSafeInteger(r?.run_day_index)||r.run_day_index<first||r.run_day_index>last||
    !horizons.includes(r.horizon)||!slots.includes(r.slot_id))fail("SCIENCE_GROUP_SCOPE");
 const key=[r.run_day_index,r.horizon,r.slot_id].join("|");
 if(seen.has(key))fail("SCIENCE_GROUP_DUPLICATE");seen.add(key);
 return {runDayIndex:r.run_day_index,horizon:r.horizon,slot:r.slot_id};
}
const safeCount=x=>Number.isSafeInteger(x)&&x>=0;
export function projectG3ScienceFunnel(sourceRows,taskRows,first,last){
 scienceRange(first,last);
 const max=(last-first+1)*12;
 if(!Array.isArray(sourceRows)||!Array.isArray(taskRows)||sourceRows.length>max||taskRows.length>max)
  fail("SCIENCE_GROUP_BOUND");
 const sourceSeen=new Set(),taskSeen=new Set();
 const source=sourceRows.map(r=>{
  const group=scienceGroup(r,first,last,sourceSeen),counts=[r.registered,r.prearmed,r.reserved,r.bound,r.elapsed_unreserved,r.upcoming_unarmed_90m,r.geometry_mismatches,r.unknown_timezones,r.subminute_frames];
  const plannedFirst=date(r.planned_first),plannedLast=date(r.planned_last),next=r.next_unreserved===null?null:date(r.next_unreserved);
  if(!counts.every(safeCount)||r.registered<1||r.prearmed>r.registered||r.reserved>r.registered||
     r.bound>r.reserved||r.elapsed_unreserved+r.reserved>r.registered||
     r.geometry_mismatches>r.registered||r.subminute_frames>r.registered||r.unknown_timezones>r.geometry_mismatches||
     r.upcoming_unarmed_90m+r.elapsed_unreserved+r.reserved>r.registered||
     !plannedFirst||!plannedLast||plannedFirst>plannedLast||
     (r.next_unreserved!==null&&(!next||next<plannedFirst||next>plannedLast)))
   fail("SCIENCE_SOURCE_COUNTS");
  return {...group,registered:r.registered,prearmed:r.prearmed,reserved:r.reserved,bound:r.bound,
   signedLocalGeometryMismatches:r.geometry_mismatches,unknownPostgresTimezone:r.unknown_timezones,subminuteLocalProjection:r.subminute_frames,
   elapsedUnreserved:r.elapsed_unreserved,upcomingUnarmed90m:r.upcoming_unarmed_90m,
   plannedFirstUtc:plannedFirst,plannedLastUtc:plannedLast,nextUnreservedUtc:next};
 });
 const keyOf=x=>[x.runDayIndex,x.horizon,x.slot].join("|");
 const sourceByGroup=new Map(source.map(x=>[keyOf(x),x]));
 const tasks=taskRows.map(r=>{
  const group=scienceGroup(r,first,last,taskSeen),src=sourceByGroup.get(keyOf(group)),counts=[r.tasks,r.verified,r.missed,r.quarantined,r.unfinished,
   r.bound_queries_with_tasks,r.bound_queries_with_verified_exact_snapshot,
   r.verified_exact_snapshot,r.quarantined_unique_snapshot,r.quarantined_no_snapshot,r.quarantined_ambiguous_snapshot];
  if(!src||!counts.every(safeCount)||r.tasks<1||
     r.bound_queries_with_tasks<1||r.bound_queries_with_tasks>src.bound||r.bound_queries_with_tasks>r.tasks||
     r.bound_queries_with_verified_exact_snapshot>r.bound_queries_with_tasks||
     r.bound_queries_with_verified_exact_snapshot>r.verified_exact_snapshot||
     (r.verified_exact_snapshot>0)!==(r.bound_queries_with_verified_exact_snapshot>0)||
     r.tasks!==r.verified+r.missed+r.quarantined+r.unfinished||r.verified_exact_snapshot>r.verified||
     r.quarantined!==r.quarantined_unique_snapshot+r.quarantined_no_snapshot+r.quarantined_ambiguous_snapshot)
   fail("SCIENCE_TASK_COUNTS");
  return {...group,tasks:r.tasks,verified:r.verified,missed:r.missed,quarantined:r.quarantined,unfinished:r.unfinished,
   boundQueriesWithPreTasks:r.bound_queries_with_tasks,boundQueriesWithVerifiedExactSnapshot:r.bound_queries_with_verified_exact_snapshot,
   verifiedExactSnapshot:r.verified_exact_snapshot,quarantinedUniqueSnapshot:r.quarantined_unique_snapshot,
   quarantinedNoSnapshot:r.quarantined_no_snapshot,quarantinedAmbiguousSnapshot:r.quarantined_ambiguous_snapshot};
 });
 const tasksByGroup=new Map(tasks.map(x=>[keyOf(x),x]));
 return {firstRunDayIndex:first,lastRunDayIndex:last,source:source.map(x=>{
   const taskGroup=tasksByGroup.get(keyOf(x)),withTasks=taskGroup?.boundQueriesWithPreTasks??0;
   return {...x,boundQueriesWithPreTasks:withTasks,boundQueriesWithoutPreTasks:x.bound-withTasks,
    boundQueriesWithVerifiedExactSnapshot:taskGroup?.boundQueriesWithVerifiedExactSnapshot??0};
  }),tasks,
  sourceQueryCountsNotFlightCounts:true,localGeometryOnlyNotProviderCoverageProof:true,taskCountsLimitedToExactRetainedSourceBindings:true,
  cutoffSafeCreatedAtNotIndependentCommitEvidence:true,quarantineReconciliationAuthorized:false};
}
export async function readG3ScienceFunnel(c,manifest,first,last,observedAt,observeStage=()=>{}){
 scienceRange(first,last);
 if(!/^[a-f0-9]{64}$/.test(manifest??"")||!date(observedAt))fail("SCIENCE_MANIFEST_OR_CLOCK");
 observeStage("SOURCE_FUNNEL");const source=await c.query(sourceFunnelSql,[manifest,first,last,date(observedAt)]);
 observeStage("TASK_FUNNEL");const tasks=await c.query(taskFunnelSql,[manifest,first,last]);
 observeStage("FUNNEL_PROJECTION");return projectG3ScienceFunnel(source.rows,tasks.rows,first,last);
}
const stages=new Set(["ARGUMENTS","ENDPOINT","RELAY_METADATA","CONNECT","READONLY_TRANSACTION","DB_IDENTITY","AUTHORIZATION","PRIVATE_PACKET_COUNTS","PRIVATE_INDEX_COUNTS","DELETION_STOP","EXPIRY_PROFILE","PHASE7_CATALOG","PHASE7_COUNTS","SOURCE_FUNNEL","TASK_FUNNEL","FUNNEL_PROJECTION","ALL_STOPS","OUTPUT"]);
let stage="ARGUMENTS";
export function projectG3ReadOnlyFailure(stage,error){
 const code=error?.code;
 const category=typeof code==="string"&&/^[0-9A-Z]{5}$/.test(code)?code:"READ_OR_IDENTITY_FAILED";
 return {status:"HOLD_P6_GATE3_READONLY",stage:stages.has(stage)?stage:"UNKNOWN_STAGE",code:category,providerCalls:0,databaseWrites:0};
}
async function main(){
 const args=process.argv.slice(2);let science=null;
 if(args.length){
  if(args.length!==3||args[0]!=="--science"||!args.slice(1).every(x=>/^\d{1,2}$/.test(x)))fail("READONLY_SCIENCE_ARGUMENTS");
  science={first:Number(args[1]),last:Number(args[2])};scienceRange(science.first,science.last);
 }
 stage="ENDPOINT";const url=endpoint(process.env);
 stage="RELAY_METADATA";const r=relay();
 const c=new pg.Client({connectionString:url,connectionTimeoutMillis:8000,
  query_timeout:20000,application_name:"p6_gate3_nonpaid_owner_readonly_census"});
 let tx=false;
 try{
  stage="CONNECT";await c.connect();
  stage="READONLY_TRANSACTION";await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");tx=true;
  await c.query("SET LOCAL statement_timeout='15000ms'");
  stage="DB_IDENTITY";
  const id=(await c.query("SELECT current_database() db,current_user actor,session_user login,pg_is_in_recovery() replica,current_setting('server_version_num')::int ver,current_setting('transaction_read_only') ro,clock_timestamp() observed")).rows[0];
  if(id?.db!=="neondb"||id.actor!=="neondb_owner"||id.login!==id.actor||
     id.replica!==false||id.ver<160000||id.ver>=170000||id.ro!=="on"||
     !date(id.observed))fail("EXACT_READONLY_PG16_OWNER");
  stage="AUTHORIZATION";
  const auth=(await c.query("SELECT enabled,revoked_at_utc IS NULL active,code_sha,manifest_sha256 FROM clean.adb_phase6_authorization WHERE singleton_key")).rows;
  if(auth.length!==1||!sha.test(auth[0].code_sha)||!/^[0-9a-f]{64}$/.test(auth[0].manifest_sha256))
   fail("AUTH_NOT_SINGLETON");
  stage="PRIVATE_PACKET_COUNTS";
  const kinds=(await c.query("SELECT kind,count(*)::integer AS count,count(*) FILTER(WHERE retention_not_after_utc<=statement_timestamp())::integer AS due,count(*) FILTER(WHERE retention_not_after_utc>statement_timestamp() AND retention_not_after_utc<=statement_timestamp()+interval '1 hour')::integer AS within_one_hour,min(retention_not_after_utc) earliest_deadline FROM phase6_private.frozen_native_packet_v39 GROUP BY kind ORDER BY kind")).rows;
  const group=projectG3ReadOnlyCounts(kinds,id.observed);
  stage="PRIVATE_INDEX_COUNTS";
  const indexes=(await c.query("SELECT count(*)::integer rows,count(*) FILTER(WHERE retention_not_after_utc<=statement_timestamp())::integer due,count(DISTINCT run_day_index)::integer days FROM phase6_private.signed_run_day_index_revision_v39")).rows[0];
  stage="DELETION_STOP";
  const stop=(await c.query("SELECT count(*)::integer n FROM clean.adb_incident_stop WHERE cause='deletion' AND NOT resolved")).rows[0];
  stage="EXPIRY_PROFILE";
  const s=(await c.query("SELECT clean.phase6_private_epoch_expiry_status_v39($1) v",[auth[0].manifest_sha256])).rows[0].v;
  if(!["v39.phase6.private-epoch-expiry-status.v1","v39.phase6.private-epoch-expiry-status.v2"].includes(s?.schema)||
     s.providerCalls!==0||s.databaseWrites!==0||s.phase6PaidGo!==false)
   fail("EXISTING_EXPIRY_PROFILE_UNRECOGNIZED");
  stage="PHASE7_CATALOG";
  const p7=(await c.query("SELECT to_regclass('phase7_private.pre_fragment_v39') IS NOT NULL pre,to_regclass('phase7_private.derived_release_bundle_v39') IS NOT NULL derived")).rows[0];
  let durable=null;
  if(p7.pre&&p7.derived){
  stage="PHASE7_COUNTS";
   const n=(await c.query("SELECT (SELECT count(*)::integer FROM phase7_private.pre_fragment_v39) fragments,(SELECT count(*)::integer FROM phase7_private.derived_release_bundle_v39) bundles")).rows[0];
   durable={fragments:n.fragments,bundles:n.bundles};
  }
  const funnel=science?await readG3ScienceFunnel(c,auth[0].manifest_sha256,science.first,science.last,id.observed,x=>{stage=x;}):null;
  stage="ALL_STOPS";
  const allStops=(await c.query("SELECT count(*)::int n FROM clean.adb_incident_stop WHERE NOT resolved")).rows[0].n;
  if(!safeCount(allStops))fail("STOP_COUNT");
  stage="OUTPUT";
  console.log(JSON.stringify({status:"P6_GATE3_OWNER_READONLY_ACTUAL_CENSUS_NO_GO",
   observedDbClockUtc:date(id.observed),productionDatabase:"neondb",
   sourceAuthorizationEnabled:auth[0].enabled===true&&auth[0].active===true,
   existingSourceReviewCodeSha40:auth[0].code_sha,  // public Git code identity, NOT secret
   ...r,...group,indexes,unresolvedDeletionStops:stop.n,unresolvedAllDatabaseStops:allStops,
   privateExpiryProfile:s.schema.endsWith(".v2")?"V0108":"V0105",
   sourceBearingDeadlineClassificationProductionVerified:s.schema.endsWith(".v2"),
   phase7DurableTablesPresent:p7.pre&&p7.derived,
   phase7DurableAggregateCounts:durable,
   ...(funnel?{scienceFunnel:funnel}:{}),
   noProviderDataRead:true,noOriginalOrFlightIdentityRead:!science,noOriginalOrFlightIdentityReturned:true,
   providerCalls:0,databaseWrites:0,productionInstallExecuted:false,paidGo:false}));
 }finally{if(tx)await c.query("ROLLBACK").catch(()=>{});await c.end().catch(()=>{});}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 await main().catch(e=>{const m=String(e?.message??"");
  console.error(JSON.stringify({...projectG3ReadOnlyFailure(stage,e),reason:/^HOLD_P6_GATE3_READONLY_[A-Z0-9_]+$/.test(m)?m:"HOLD_P6_GATE3_READONLY_REDACTED_NO_SIDE_EFFECTS"}));
  process.exitCode=2;
 });
