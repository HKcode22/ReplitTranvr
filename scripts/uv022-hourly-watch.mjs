// What went wrong in the last few hours, while some of it can still be saved.
// The daily report judges a day a full day later; this looks only at recent
// work, so a fault is reported within about an hour and stops being reported
// once it is fixed. Exit 3 fails the run, which GitHub emails to the owner.
// Read-only, no provider request.
//   node scripts/uv022-hourly-watch.mjs
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {readCycleWindows,collectionWindow} from "../server/collection/cycle-window.mjs";
import {loadPausedHorizons} from "../server/collection/paused-horizons.mjs";
import {readOverdue,unpublishedDay,yieldAlarmSettings,emptyAnswerColumn,ATTESTED_SQL,MATCHED_SQL,SETTLEMENT_PREFIX} from "./uv022-collection-yield.mjs";

const MINUTE=60000,HOUR=3600000,iso=ms=>new Date(ms).toISOString();
const RECENT_MS=2*HOUR;
// Boards asked for in a period, and how many have a stored answer.
const BOARDS=emptyColumn=>"SELECT count(*)::int asked,count(*) FILTER (WHERE EXISTS(SELECT 1 FROM clean.phase5_fids_original_binding_v39 b "+
 "WHERE b.query_digest=q.query_digest AND b.manifest_sha256=q.manifest_sha256))::int stored,"+emptyColumn+",min(q.planned_dispatch_utc) first "+
 "FROM clean.phase5_fids_allowed_query_v39 q WHERE q.manifest_sha256=$1 AND q.planned_dispatch_utc>=$2 AND q.planned_dispatch_utc<$3 "+
 "AND NOT (q.horizon=ANY($4::text[])) AND EXISTS(SELECT 1 FROM clean.phase5_fids_physical_attempt_v39 a WHERE a.query_digest=q.query_digest)";
// Records whose cutoff has passed. Anything not verified on time is lost,
// whatever its state says: a worker that never ran leaves it unfinished.
const RECORDS="SELECT count(*)::int due,count(*) FILTER (WHERE state='VERIFIED_ON_TIME')::int kept,"+
 "count(*) FILTER (WHERE state='VERIFIED_ON_TIME' AND horizon='T-6h')::int six,"+
 "count(*) FILTER (WHERE state='QUARANTINED')::int uncertain "+
 "FROM clean.phase5_cd_pre_task_v39 WHERE manifest_sha256=$1 AND prediction_cutoff_utc>=$2 AND prediction_cutoff_utc<$3";
// Every record of the cycle whose cutoff has passed. Shown beside the last two
// hours, so a quiet stretch cannot read as if nothing was ever lost.
const SINCE_START="SELECT count(*)::int due,count(*) FILTER (WHERE state='VERIFIED_ON_TIME')::int kept "+
 "FROM clean.phase5_cd_pre_task_v39 WHERE manifest_sha256=$1 AND prediction_cutoff_utc<$2";
// The same two counts per horizon. One horizon that records nothing must not be
// hidden by another that does.
const BOARDS_BY_HORIZON="SELECT q.horizon,count(*) FILTER (WHERE EXISTS(SELECT 1 FROM clean.phase5_fids_original_binding_v39 b "+
 "WHERE b.query_digest=q.query_digest AND b.manifest_sha256=q.manifest_sha256))::int stored,min(q.planned_dispatch_utc) first "+
 "FROM clean.phase5_fids_allowed_query_v39 q WHERE q.manifest_sha256=$1 AND q.planned_dispatch_utc>=$2 AND q.planned_dispatch_utc<$3 "+
 "AND NOT (q.horizon=ANY($4::text[])) AND EXISTS(SELECT 1 FROM clean.phase5_fids_physical_attempt_v39 a WHERE a.query_digest=q.query_digest) "+
 "GROUP BY q.horizon ORDER BY 1";
const ENROLLED_BY_HORIZON="SELECT task.horizon,count(*)::int due FROM clean.phase5_cd_pre_task_v39 task "+
 "WHERE task.manifest_sha256=$1 AND task.prediction_cutoff_utc>=$2 AND task.prediction_cutoff_utc<$3 GROUP BY task.horizon";
const WINDOWS="SELECT min(service_window_start_utc) first,max(service_window_end_utc) last FROM clean.phase5_fids_allowed_query_v39 "+
 "WHERE manifest_sha256=$1 AND horizon='T-6h' AND service_window_end_utc>=$2 AND service_window_end_utc<$3";

export async function hourlyWatch({client,root,now,attestationOn=false,outcomesOn=false}){
 const window=collectionWindow(readCycleWindows(root),now);
 const on=(await client.query("SELECT manifest_sha256 FROM clean.adb_phase6_authorization WHERE singleton_key=true AND enabled")).rows[0];
 if(!on)return {status:"NO_CYCLE_ON",alarm:false,problems:[]};
 const m=on.manifest_sha256,{minimumShare,labels}=yieldAlarmSettings(root),problems=[];
 const row=async(sql,args)=>(await client.query(sql,args)).rows[0];
 const add=(problem,count,of)=>problems.push({problem,count,...(of===undefined?{}:{of})});

 const day=Number.isInteger(window.cycle)?await unpublishedDay(client,root,window.cycle,m,now):null;
 if(day)problems.push({problem:"DAY_NOT_PUBLISHED",day});
 const overdue=await readOverdue(client,m,now,undefined,RECENT_MS+15*MINUTE);
 if(overdue>0)add("REQUESTS_NOT_SENT",overdue);

 const paused=[...loadPausedHorizons()];
 const boards=await row(BOARDS(await emptyAnswerColumn(client)),[m,iso(now-RECENT_MS-15*MINUTE),iso(now-15*MINUTE),paused]);
 // null: this user cannot read the receipts.
 const empty=boards.empty??0,owed=boards.asked-empty;
 if(owed>0&&boards.stored<owed*minimumShare.stored)add("ANSWERS_NOT_STORED",owed-boards.stored,owed);
 // Two or more stored boards of one horizon and not one flight waiting for its record.
 const older=(await client.query(BOARDS_BY_HORIZON,[m,iso(now-3*HOUR),iso(now-45*MINUTE),paused])).rows.filter(x=>x.stored>=2);
 if(older.length){
  const since=Math.min(...older.map(x=>new Date(x.first).getTime()));
  const enrolled=(await client.query(ENROLLED_BY_HORIZON,[m,iso(since),iso(now+DAY_AHEAD)])).rows;
  for(const x of older)if(!enrolled.some(e=>e.horizon===x.horizon&&e.due>0))
   problems.push({problem:"NOTHING_ENROLLED",count:0,of:x.stored,horizon:x.horizon});
 }

 const recent=[m,iso(now-RECENT_MS),iso(now-5*MINUTE)],records=await row(RECORDS,recent);
 const all=await row(SINCE_START,[m,iso(now-5*MINUTE)]);
 if(records.due>=MINIMUM_RECORDS&&records.kept<records.due*minimumShare.preserved)add("RECORDS_MISSED",records.due-records.kept,records.due);
 // A write whose result is unknown is our own fault, not a flight without data:
 // it is never retried, and one is enough to report.
 if(records.uncertain>0)add("RECORD_WRITE_UNCERTAIN",records.uncertain,records.due);
 // A record is verified in the few minutes before its cutoff, so the same hours are compared.
 const attested=attestationOn&&records.six>=MINIMUM_RECORDS?(await row(ATTESTED_SQL,recent)).attested:null;
 if(attested!==null&&attested<records.six*minimumShare.attested)add("RECORDS_NOT_ATTESTED",records.six-attested,records.six);

 // Outcomes are asked for when a service window ends and can be matched for six
 // hours. Two hours after the end, records with no match at all can still be saved.
 let matched=null;
 if(outcomesOn&&labels?.minimumRecords>0){
  const ended=await row(WINDOWS,[m,iso(now-5*HOUR),iso(now-2*HOUR)]);
  if(ended.last){
   const from=new Date(ended.first).getTime(),to=new Date(ended.last).getTime();
   const waiting=(await row(RECORDS,[m,iso(from-6*HOUR),iso(to-6*HOUR)])).six;
   if(waiting>=labels.minimumRecords){
    matched=(await row(MATCHED_SQL,[m,iso(from),iso(now),SETTLEMENT_PREFIX+"%"])).matched;
    if(matched===0)add("NO_OUTCOME_MATCHED",0,waiting);
   }
  }
 }
 return {status:problems.length?"UV022_LOSING_DATA_NOW":"UV022_WATCH_CLEAR",alarm:problems.length>0,problems,
  asOfUtc:iso(now),recordCutoffRangeUtc:[iso(now-RECENT_MS),iso(now-5*MINUTE)],
  lastTwoHours:{boardsAsked:boards.asked,boardsStored:boards.stored,boardsEmpty:boards.empty===null?"UNREADABLE":empty,recordsDue:records.due,recordsKept:records.kept,attested,matched},
  sinceCycleStart:{recordsDue:all?.due??null,recordsKept:all?.kept??null}};
}
const DAY_AHEAD=24*HOUR,MINIMUM_RECORDS=4;

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const {default:pg}=await import("pg");
 const {admitDatabaseUrl}=await import("./uv022-cycle-stage.mjs");
 const client=new pg.Client({connectionString:admitDatabaseUrl(process.env.UV022_OWNER_DATABASE_URL,null),
  connectionTimeoutMillis:8000,query_timeout:40000,application_name:"uv022_hourly_watch",options:"-c default_transaction_read_only=on"});
 try{
  await client.connect();
  const report=await hourlyWatch({client,root:process.cwd(),now:Date.now(),
   attestationOn:process.env.UV022_PRE_ATTESTATION_INTENT_ENABLED==="1",outcomesOn:process.env.UV022_POST_LIFECYCLE_INTENT_ENABLED==="1"});
  console.log(JSON.stringify(report));
  for(const p of report.problems)console.log("::error title=UV022 "+p.problem+"::"+JSON.stringify(p));
  if(report.alarm)process.exitCode=3;
 }catch(error){
  console.error(/^UV022_[A-Z0-9_]+$/.test(error?.message??"")?error.message:"UV022_HOURLY_WATCH_FAILED "+(/^[0-9A-Z]{5}$/.test(error?.code??"")?error.code:""));process.exitCode=1;
 }finally{await client.end().catch(()=>{})}
}
