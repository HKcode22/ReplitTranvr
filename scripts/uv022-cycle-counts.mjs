// Phase 6B section 3: what was planned, asked, stored and kept, per study day,
// airport slot, horizon and split, for the whole cycle. Read from tables that are
// not expired, so it can be run at any time, during or after a cycle. Counts only.
//   UV022_OWNER_DATABASE_URL="$DATABASE_URL" node scripts/uv022-cycle-counts.mjs
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {ownerDatabaseUrl} from "./uv022-owner-report-reader.mjs";
import {readPreDisposition} from "./uv022-pre-disposition.mjs";

// The frozen chronological split, by study day.
export const splitOf=day=>day<=20?"train":day<=25?"validation":"test";

// A binding is written with the answer it names and outlives it, so an answer
// deleted on time still counts as stored.
export const REQUESTS_SQL=
 "SELECT q.run_day_index AS day,q.airport_icao airport,q.slot_id slot,q.horizon,count(*)::int planned,"+
 "count(*) FILTER (WHERE EXISTS(SELECT 1 FROM clean.phase5_fids_physical_attempt_v39 a WHERE a.query_digest=q.query_digest))::int requested,"+
 "count(*) FILTER (WHERE EXISTS(SELECT 1 FROM clean.phase5_fids_original_binding_v39 b WHERE b.query_digest=q.query_digest AND b.manifest_sha256=q.manifest_sha256))::int stored "+
 "FROM clean.phase5_fids_allowed_query_v39 q WHERE q.manifest_sha256=$1 GROUP BY 1,2,3,4 ORDER BY 1,3,4";
// A record belongs to the day of the request whose response it was read from.
export const RECORDS_SQL=
 "WITH source_candidates AS (SELECT DISTINCT b.population_query_id::text AS population_query_id,b.response_hash,q.run_day_index,q.airport_icao,q.slot_id "+
 "FROM clean.phase5_fids_original_binding_v39 b JOIN clean.phase5_fids_allowed_query_v39 q "+
 "ON q.query_digest=b.query_digest AND q.manifest_sha256=b.manifest_sha256 WHERE b.manifest_sha256=$1), "+
 // Only an unambiguous original response/cohort can receive a task's count.
 "source AS (SELECT population_query_id,response_hash,min(run_day_index) run_day_index,min(airport_icao) airport_icao,min(slot_id) slot_id "+
 "FROM source_candidates GROUP BY population_query_id,response_hash HAVING count(*)=1) "+
 "SELECT s.run_day_index AS day,s.airport_icao airport,s.slot_id slot,t.horizon,count(*)::int enrolled,"+
 "count(*) FILTER (WHERE t.state='VERIFIED_ON_TIME')::int preserved,count(*) FILTER (WHERE t.state='MISSED')::int missed,"+
 "count(*) FILTER (WHERE t.state='QUARANTINED')::int quarantined,"+
 // Past its cutoff with no final state: neither kept nor reported as lost yet.
 "count(*) FILTER (WHERE t.state NOT IN ('VERIFIED_ON_TIME','MISSED','QUARANTINED') AND t.prediction_cutoff_utc<=clock_timestamp())::int overdue "+
 "FROM clean.phase5_cd_pre_task_v39 t LEFT JOIN source s ON s.population_query_id=t.source_population_query_id AND s.response_hash=t.source_response_sha256 "+
 "WHERE t.manifest_sha256=$1 GROUP BY 1,2,3,4 ORDER BY 1,3,4";

const FIELDS=["planned","requested","stored","enrolled","preserved","missed","quarantined","overdue"];
export function cycleCounts(requests,records){
 const rows=new Map(),splits={};
 for(const part of [...requests,...records]){
  const key=[part.day,part.slot,part.airport,part.horizon].join("|");
  // A record whose source request cannot be found is shown, never dropped.
  const row=rows.get(key)??{day:part.day??null,split:part.day==null?null:splitOf(part.day),slot:part.slot??null,airport:part.airport??null,
   horizon:part.horizon,...Object.fromEntries(FIELDS.map(f=>[f,0]))};
  for(const f of FIELDS)row[f]+=part[f]??0;
  rows.set(key,row);
 }
 for(const row of rows.values()){
  const total=splits[row.split??"unknown"]??=Object.fromEntries(FIELDS.map(f=>[f,0]));
  for(const f of FIELDS)total[f]+=row[f];
 }
 return {splits,rows:[...rows.values()].sort((a,b)=>(a.day??99)-(b.day??99)||String(a.slot).localeCompare(String(b.slot))||a.horizon.localeCompare(b.horizon))};
}

export async function readCycleCounts(client){
 const on=(await client.query("SELECT manifest_sha256 FROM clean.adb_phase6_authorization WHERE singleton_key=true AND enabled")).rows[0];
 if(!on)return {status:"UV022_NO_CYCLE_SWITCHED_ON"};
 const requests=(await client.query(REQUESTS_SQL,[on.manifest_sha256])).rows;
 const records=(await client.query(RECORDS_SQL,[on.manifest_sha256])).rows;
 return {status:requests.length?"UV022_CYCLE_COUNTS":"UV022_NOTHING_PUBLISHED_YET",asOfUtc:new Date().toISOString(),...cycleCounts(requests,records)};
}

// Explicit, separate count-only reconciliation with a consistent database snapshot.
export async function readCurrentPreDisposition(client){
 await client.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
 try{
  const on=(await client.query("SELECT manifest_sha256,transaction_timestamp() AS as_of FROM clean.adb_phase6_authorization WHERE singleton_key=true AND enabled")).rows[0];
  const result=on?{status:"UV022_PRE_DISPOSITION",...await readPreDisposition(client,on.manifest_sha256,new Date(on.as_of).toISOString())}:{status:"UV022_NO_CYCLE_SWITCHED_ON"};
  await client.query("COMMIT");return result;
 }catch(e){await client.query("ROLLBACK").catch(()=>{});throw e;}
}

async function main(){
 const {default:pg}=await import("pg");
 const client=new pg.Client({connectionString:ownerDatabaseUrl(process.env.UV022_OWNER_DATABASE_URL),connectionTimeoutMillis:8000,
  query_timeout:60000,application_name:"uv022_cycle_counts",options:"-c default_transaction_read_only=on"});
 await client.connect();
 try{
  if(process.argv.includes("--pre-disposition")){console.log(JSON.stringify(await readCurrentPreDisposition(client)));return;}
  const {rows=[],...summary}=await readCycleCounts(client);
  console.log(JSON.stringify(summary));
  for(const row of rows)console.log(JSON.stringify(row));
 }finally{await client.end().catch(()=>{})}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
 main().catch(e=>{console.error(/^UV022_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"UV022_CYCLE_COUNTS_FAILED "+(e?.code??""));process.exitCode=1});
