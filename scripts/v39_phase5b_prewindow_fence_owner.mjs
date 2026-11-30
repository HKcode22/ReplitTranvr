#!/usr/bin/env node
/** I171: remote prewindow exclusion evidence for a paused code successor.
 * No local custody is reconstructed. No dispatch, provider call, mutation,
 * signing or paid authority. The old exact runtime must be fenced by the
 * coordinated main/pin cutover before a separately reviewed fresh launch.
 */
import {createRequire} from "node:module";
import {spawnSync} from "node:child_process";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
export const FENCE_OLD_MAIN="c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027";
export const FENCE_ALLOWED_ACTOR_RUNS=Object.freeze([
 {id:46258965012,headSha:"b7ca27f81d85525a0f473b25859748b5b68ab854",workflow:"phase5-one-signed-day-source-child-dispatch.yml"},
 {id:46351875770,headSha:FENCE_OLD_MAIN,workflow:"phase5-one-signed-day-source-child-dispatch.yml"}
]);
export const FENCE_MANIFEST="a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e";
export const FENCE_CALENDAR="55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b";
const ROOT="repos/HKcode22/ReplitTranvr",START="2026-11-29T03:45:00Z";
const SOURCE="phase5-one-signed-day-source-child-dispatch.yml",POST="phase5-one-signed-future-post-v0083-main-manual.yml";
const DAYS=["2026-11-30T16:00:00.000Z","2026-12-01T20:00:00.000Z","2026-12-02T00:00:00.000Z","2026-12-03T04:00:00.000Z"];
const hold=x=>{throw Error("HOLD_P5B_PREWINDOW_FENCE_"+x)};
const CODE=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const ID=x=>Number.isSafeInteger(x)&&x>0;
const COUNT=x=>Number.isSafeInteger(x)&&x>=0;
const ms=x=>{const n=x instanceof Date?x.getTime():Date.parse(x);if(!Number.isSafeInteger(n))hold("CLOCK");return n;};
const iso=x=>new Date(ms(x)).toISOString();
/** Original Day5 T24 is elapsed; next prearm opens Nov30 08:15Z.
 * Otherwise wait out ALL original Day5 windows and final POST observation.
 * Keep ten minutes before original Day8 nonpaid preparation. No retiming.
 */
export function prewindowFenceTime(at){
 if(!Number.isSafeInteger(at))return false;
 return at>=Date.parse("2026-11-29T20:05:00Z")&&at<Date.parse("2026-11-30T08:10:00Z")||
  at>=Date.parse("2026-11-30T22:25:00Z")&&at<Date.parse("2026-12-01T15:50:00Z");
}
export const FENCE_COUNTS_SQL=`SELECT
 (SELECT count(*)::int FROM clean.phase5_fids_allowed_query_v39 WHERE manifest_sha256=$1 AND run_day_index BETWEEN 5 AND 8) prepared,
 (SELECT count(*)::int FROM clean.phase5_fids_physical_attempt_v39 a LEFT JOIN clean.phase5_fids_allowed_query_v39 q USING(manifest_sha256,query_digest) WHERE a.manifest_sha256=$1 AND (q.run_day_index BETWEEN 5 AND 8 OR q.query_digest IS NULL)) source_attempts,
 (SELECT count(*)::int FROM clean.phase5_fids_github_prearm_v39 a LEFT JOIN clean.phase5_fids_allowed_query_v39 q USING(manifest_sha256,query_digest) WHERE a.manifest_sha256=$1 AND (q.run_day_index BETWEEN 5 AND 8 OR q.query_digest IS NULL)) prearms,
 (SELECT count(*)::int FROM clean.phase5_fids_original_binding_v39 a LEFT JOIN clean.phase5_fids_allowed_query_v39 q USING(manifest_sha256,query_digest) WHERE a.manifest_sha256=$1 AND (q.run_day_index BETWEEN 5 AND 8 OR q.query_digest IS NULL)) originals,
 (SELECT count(*)::int FROM clean.phase5_other_rest_physical_reservation_v39 WHERE manifest_sha256=$1) other_attempts,
 (SELECT count(*)::int FROM phase6_private.signed_run_day_index_revision_v39 WHERE manifest_sha256=$1 AND run_day_index BETWEEN 5 AND 8) private_indexes,
 (SELECT count(*)::int FROM phase6_private.frozen_native_packet_v39 WHERE manifest_sha256=$1 AND run_day_index BETWEEN 5 AND 8) private_packets,
 (SELECT count(*)::int FROM clean.adb_incident_stop WHERE NOT resolved) unresolved_stops`;
export async function readPrewindowFenceDatabase(client){
 let open=false;
 const rollback=async()=>{open=false;try{await client.query("ROLLBACK");}catch{hold("ROLLBACK_UNKNOWN");}};
 try{
  open=true;await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await client.query("SET LOCAL statement_timeout='20000ms'; SET LOCAL lock_timeout='2000ms'");
  const who=(await client.query("SELECT current_database() db,current_user actor,session_user login,current_setting('server_version_num')::int ver,current_setting('transaction_read_only') ro,pg_is_in_recovery() replica,clock_timestamp() at")).rows;
  const w=who[0];
  if(who.length!==1||w.db!=="neondb"||w.actor!=="neondb_owner"||w.login!=="neondb_owner"||w.ver<160000||w.ver>=170000||w.ro!=="on"||w.replica!==false||!prewindowFenceTime(ms(w.at)))hold("OWNER_OR_ORIGINAL_CLOCK");
  const auth=(await client.query("SELECT manifest_sha256,calendar_hash FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL")).rows;
  if(auth.length!==1||auth[0].manifest_sha256!==FENCE_MANIFEST||auth[0].calendar_hash!==FENCE_CALENDAR)hold("EXACT_AUTHORIZATION");
  const days=(await client.query("SELECT run_day_index,scheduled_start_utc,calendar_hash FROM clean.adb_phase6_calendar_day WHERE run_day_index BETWEEN 5 AND 8 ORDER BY run_day_index")).rows;
  if(days.length!==4||days.some((d,i)=>d.run_day_index!==i+5||iso(d.scheduled_start_utc)!==DAYS[i]||d.calendar_hash!==FENCE_CALENDAR))hold("ORIGINAL_CALENDAR");
  const rows=(await client.query(FENCE_COUNTS_SQL,[FENCE_MANIFEST])).rows,counts=rows[0];
  const keys=["prepared","source_attempts","prearms","originals","other_attempts","private_indexes","private_packets","unresolved_stops"];
  if(rows.length!==1||Object.keys(counts??{}).length!==keys.length||keys.some(k=>!COUNT(counts[k])))hold("COUNTS");
  if(keys.some(k=>counts[k]!==0))hold("PRIOR_CONSUMPTION_OR_CUSTODY_NO_REPLACEMENT");
  const after=(await client.query("SELECT clock_timestamp() at")).rows;
  if(after.length!==1||ms(after[0].at)<ms(w.at)||ms(after[0].at)-ms(w.at)>60000||!prewindowFenceTime(ms(after[0].at)))hold("DB_FRESHNESS");
  await rollback();
  return {observedAtUtc:iso(after[0].at),counts,databaseReadOnly:true,databaseWrites:0,providerCalls:0};
 }finally{if(open)await rollback();}
}
async function list(get,workflow,through){
 const rows=[];let total;
 for(let page=1;page<=10;page++){
  const path=ROOT+"/actions/workflows/"+workflow+"/runs?branch=main&event=workflow_dispatch&created="+encodeURIComponent(START+".."+new Date(through).toISOString())+"&per_page=100&page="+page;
  const x=await get(path);
  if(!COUNT(x?.total_count)||x.total_count>1000||total!==undefined&&x.total_count!==total||!Array.isArray(x.workflow_runs)||x.workflow_runs.length!==Math.min(100,Math.max(0,x.total_count-rows.length)))hold("HISTORY_PAGE");
  total=x.total_count;rows.push(...x.workflow_runs);if(rows.length===total)break;
 }
 if(rows.length!==total||new Set(rows.map(r=>r.id)).size!==rows.length||rows.some(r=>!ID(r.id)||r.head_branch!=="main"||r.path!==".github/workflows/"+workflow||r.event!=="workflow_dispatch"||r.run_attempt!==1||r.status!=="completed"||r.conclusion!=="success"||ms(r.created_at)<ms(START)||ms(r.created_at)>through))hold("HISTORY_IDENTITY_OR_ACTIVE");
 return rows;
}
async function nonpaidActor(get,r,workflow){
 // Only the two independently read, exact actor-only SOURCE runs are
 // admitted into this history. Their immutable heads differ because the
 // second owner preflight happened after the reviewed release advanced.
 const allowed=FENCE_ALLOWED_ACTOR_RUNS.find(x=>x.id===r.id);
 if(!allowed||allowed.workflow!==workflow||r.head_sha!==allowed.headSha||r.actor?.login!=="HKcode22"||r.triggering_actor?.login!=="HKcode22")hold("UNKNOWN_ORIGINAL_CHILD");
 const x=await get(ROOT+"/actions/runs/"+r.id+"/jobs?filter=all&per_page=100");
 const paid=workflow===SOURCE?"exact-private-source-existing-one-get-child":"exact-signed-one-v0083-future-post";
 const actor=workflow===SOURCE?paid:"exact-main-post-actors-only";
 if(!ID(x?.total_count)||x.total_count>5||!Array.isArray(x.jobs)||x.jobs.length!==x.total_count||new Set(x.jobs.map(j=>j.id)).size!==x.jobs.length||x.jobs.some(j=>!ID(j.id)||j.run_id!==r.id||j.head_sha!==r.head_sha||j.run_attempt!==1||j.status!=="completed"))hold("ACTOR_JOB_SET");
 const a=x.jobs.filter(j=>j.name===actor);
 if(a.length!==1||a[0].conclusion!=="success"||x.jobs.some(j=>j.name!==actor&&(j.conclusion!=="skipped"||j.steps!=null&&(!Array.isArray(j.steps)||j.steps.length))))hold("PAID_OR_UNKNOWN_CHILD_NO_REPLACEMENT");
 const steps=a[0].steps,has=(n,c)=>Array.isArray(steps)&&steps.filter(s=>s.name===n&&s.status==="completed"&&s.conclusion===c).length===1;
 if(workflow===SOURCE){
  if(!has("Admission for real actor preflight ONLY (no paid capability)","success")||!has("Reject unfinished release BEFORE accessing provider or SQL","skipped")||
   !Array.isArray(steps)||steps.filter(s=>/^Authenticate real private PG(?:16|\*\*\*6) signed index and query, then ORIGINAL one-physical-GET child$/.test(s.name)&&s.status==="completed"&&s.conclusion==="skipped").length!==1)hold("SOURCE_ACTOR_ONLY_STEPS");
 }else if(!has("Verify exact disarmed POST actor admission","success")||!has("Preflight actual independent POST reviewer no observation","success"))hold("POST_ACTOR_ONLY_STEPS");
 return r.id;
}
/** GET-only GitHub and read-only DB capabilities. Snapshot evidence is not
 * a lock or a cutover; caller must immediately reverify exact main/pins and
 * perform the existing reviewed prewindow release before admitting new work.
 */
export async function auditPrewindowFence(expectedMain,{get,readDatabase,now=Date.now}){
 if(!CODE(expectedMain)||typeof get!=="function"||typeof readDatabase!=="function")hold("ARGUMENTS");
 const start=now();if(!prewindowFenceTime(start))hold("ORIGINAL_WINDOW_UNSAFE");
 const main=async()=>{if((await get(ROOT+"/git/ref/heads/main"))?.object?.sha!==expectedMain)hold("MAIN_DRIFT");};
 if((await get("user"))?.login!=="HKcode22")hold("OWNER");
 await main();
 const history=async through=>{
  const ids=[];
  for(const w of [SOURCE,POST])for(const r of await list(get,w,through))ids.push(await nonpaidActor(get,r,w));
  return ids.sort((a,b)=>a-b);
 };
  const a=await history(start),db=await readDatabase(),b=await history(now());
 if(JSON.stringify(a)!==JSON.stringify(FENCE_ALLOWED_ACTOR_RUNS.map(x=>x.id).sort((x,y)=>x-y)))hold("KNOWN_ACTOR_HISTORY_MISMATCH");
 await main();
 const end=now();
 if(JSON.stringify(a)!==JSON.stringify(b)||db?.databaseReadOnly!==true||db.databaseWrites!==0||db.providerCalls!==0||
  !db.counts||Object.values(db.counts).some(v=>v!==0)||ms(db.observedAtUtc)<start||ms(db.observedAtUtc)>end||
  end<start||end-start>60000||!prewindowFenceTime(end))hold("REMOTE_SCOPE_OR_CLOCK_CHANGED");
 return {schema:"v39.phase5b.prewindow-fence-readback.v1",status:"NO_PRIOR_PILOT_CONSUMPTION_OBSERVED_PREWINDOW_FENCE_REQUIRED",reviewedMainSha:expectedMain,
  observedAtUtc:new Date(end).toISOString(),databaseObservedAtUtc:db.observedAtUtc,counts:db.counts,actorOnlyRunIds:a,
  databaseReadOnly:true,providerCalls:0,databaseWrites:0,workflowDispatches:0,variableWrites:0,oldProcessTerminationProven:false,
  oldCustodyRestored:false,priorPaidAttemptInferredAbsentOutsideScope:false,phase6PaidGo:false};
}
async function cli(){
 if(process.argv.length!==3||process.env.GITHUB_ACTIONS==="true"||process.env.NODE_TLS_REJECT_UNAUTHORIZED==="0")hold("OWNER_CLI");
 const head=process.argv[2],env={};
 for(const k of ["PATH","HOME","GH_TOKEN","GITHUB_TOKEN","GH_CONFIG_DIR","XDG_CONFIG_HOME","HTTPS_PROXY","HTTP_PROXY","NO_PROXY","SSL_CERT_FILE","LANG","LC_ALL"])if(typeof process.env[k]==="string")env[k]=process.env[k];
 env.GH_HOST="github.com";env.GH_PROMPT_DISABLED="1";
 const get=async path=>{
  const r=spawnSync("gh",["api","--method","GET",path],{env,encoding:"utf8",timeout:20000,maxBuffer:4*1024*1024,stdio:["ignore","pipe","pipe"]});
  if(r.status!==0)hold("GITHUB_READ");try{return JSON.parse(r.stdout);}catch{hold("GITHUB_JSON");}
 };
 let u;try{u=new URL(process.env.DATABASE_URL??"");}catch{hold("OWNER_TLS");}
 if(!["postgresql:","postgres:"].includes(u.protocol)||decodeURIComponent(u.username)!=="neondb_owner"||!u.password||!u.hostname.endsWith(".neon.tech")||u.pathname!=="/neondb"||u.hash||u.searchParams.getAll("sslmode").length!==1||!["require","verify-full"].includes(u.searchParams.get("sslmode"))||[...u.searchParams.keys()].some(k=>!["sslmode","channel_binding","connect_timeout","application_name"].includes(k)))hold("OWNER_TLS");
 u.searchParams.set("sslmode","verify-full");
 const {Client}=createRequire(resolve(process.cwd(),"package.json"))("pg");
 const readDatabase=async()=>{const c=new Client({connectionString:u.toString(),connectionTimeoutMillis:8000,query_timeout:25000,application_name:"phase5b_prewindow_fence_readonly"});try{await c.connect();return await readPrewindowFenceDatabase(c);}finally{await c.end();}};
 console.log(JSON.stringify(await auditPrewindowFence(head,{get,readDatabase})));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))cli().catch(e=>{console.error(/^HOLD_P5B_PREWINDOW_FENCE_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_P5B_PREWINDOW_FENCE_REDACTED_NO_REPLAY");process.exitCode=2;});
