// Daily yield: for each finished UTC day of the current cycle, how much was
// planned and how much got through each step. Exit 3 (so GitHub reports a
// failed run to the owner) when a finished day lost everything at any step, or
// when the collection window is open and no cycle is switched on. Read-only.
//   node scripts/uv022-collection-yield.mjs
import {readdirSync,readFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {readCycleWindows,collectionWindow} from "../server/collection/cycle-window.mjs";

const DAY=86400000;
// A day is judged once its last cutoff has had time to pass.
const SETTLE_MS=DAY,LOOKBACK_DAYS=3;
export const STEPS=Object.freeze(["published","requested","stored","enrolled","preserved"]);
const date=ms=>new Date(ms).toISOString().slice(0,10);

export function plannedByDate(root,cycle){
 const dir=join(root,"config/phase6b","cycle-"+String(cycle).padStart(2,"0")),planned=new Map();
 for(const file of readdirSync(dir).filter(n=>/^phase6-source-day-\d{2}\.json$/.test(n)))
  for(const t of JSON.parse(readFileSync(join(dir,file),"utf8")).templates){
   const d=date(Date.parse(t.scheduledRequestUtc));planned.set(d,(planned.get(d)??0)+1);
  }
 return planned;
}

export async function readDayCounts(client,manifestSha256,day){
 const from=day+"T00:00:00.000Z",to=date(Date.parse(from)+DAY)+"T00:00:00.000Z";
 const row=(await client.query(
  "WITH q AS (SELECT query_digest FROM clean.phase5_fids_allowed_query_v39 WHERE manifest_sha256=$1 AND planned_dispatch_utc>=$2 AND planned_dispatch_utc<$3),"+
  "t AS (SELECT state FROM clean.phase5_cd_pre_task_v39 WHERE manifest_sha256=$1 AND prediction_cutoff_utc>=$2 AND prediction_cutoff_utc<$3) "+
  "SELECT (SELECT count(*)::int FROM q) published,"+
  "(SELECT count(*)::int FROM clean.phase5_fids_physical_attempt_v39 a JOIN q USING(query_digest)) requested,"+
  "(SELECT count(*)::int FROM clean.fids_query_response WHERE fids_retrieval_utc>=$2 AND fids_retrieval_utc<$3 AND response_hash IS NOT NULL) stored,"+
  "(SELECT count(*)::int FROM t) enrolled,"+
  "(SELECT count(*)::int FROM t WHERE state='VERIFIED_ON_TIME') preserved,"+
  "(SELECT count(*)::int FROM t WHERE state='MISSED') missed,"+
  "(SELECT count(*)::int FROM t WHERE state='QUARANTINED') quarantined",[manifestSha256,from,to])).rows[0];
 return row;
}

export function assessYield(days){
 return days.filter(d=>d.planned>0).flatMap(d=>{const lost=STEPS.find(step=>!(d[step]>0));return lost?[{day:d.day,nothingAt:lost}]:[]});
}

export async function collectionYield({client,root,now}){
 const window=collectionWindow(readCycleWindows(root),now);
 const on=(await client.query("SELECT manifest_sha256 FROM clean.adb_phase6_authorization WHERE singleton_key=true AND enabled")).rows[0];
 if(!on)return window.open?{status:"WINDOW_OPEN_AND_NO_CYCLE_SWITCHED_ON",alarm:true,window}:{status:"NO_CYCLE_DUE",alarm:false,window};
 if(!Number.isInteger(window.cycle))return {status:"CYCLE_ON_OUTSIDE_ITS_WINDOW",alarm:true,window};
 const planned=plannedByDate(root,window.cycle),days=[];
 for(let back=LOOKBACK_DAYS;back>=1;back--){
  const day=date(now-SETTLE_MS-back*DAY);
  if(planned.has(day))days.push({day,planned:planned.get(day),...await readDayCounts(client,on.manifest_sha256,day)});
 }
 const lost=assessYield(days);
 return {status:lost.length?"A_FINISHED_DAY_KEPT_NOTHING":days.length?"YIELD_REPORTED":"NO_FINISHED_DAY_YET",
  alarm:lost.length>0,cycle:window.cycle,lost,days};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 // Loaded only to connect, so the arithmetic above needs no installed packages.
 const {default:pg}=await import("pg");
 const {admitDatabaseUrl}=await import("./uv022-cycle-stage.mjs");
 const client=new pg.Client({connectionString:admitDatabaseUrl(process.env.UV022_OWNER_DATABASE_URL,null),
  connectionTimeoutMillis:8000,query_timeout:40000,application_name:"uv022_collection_yield",options:"-c default_transaction_read_only=on"});
 try{
  await client.connect();
  const report=await collectionYield({client,root:process.cwd(),now:Date.now()});
  console.log(JSON.stringify(report));
  if(report.alarm)process.exitCode=3;
 }catch(error){
  console.error(/^UV022_[A-Z0-9_]+$/.test(error?.message??"")?error.message:"UV022_COLLECTION_YIELD_FAILED");process.exitCode=1;
 }finally{await client.end().catch(()=>{});}
}
