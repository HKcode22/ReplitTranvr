// GitHub emails a failed run only to whoever started it. Workers are started by the
// dispatcher's own token, so their alarms reached nobody. This runs inside the wake,
// which the owner's relay starts, and fails when an alarm job failed recently.
// Reads GitHub run names and results only: no database, no provider.
import {pathToFileURL} from "node:url";
import {RELEASE_BRANCH} from "./uv022-release-branch.mjs";
import {readCycleWindows,collectionWindow} from "../server/collection/cycle-window.mjs";

export const ALARM_JOBS=Object.freeze(["protected-branch-hourly-watch","protected-branch-collection-yield"]);
const REPO="https://api.github.com/repos/HKcode22/ReplitTranvr";
const WORKFLOW="phase6-private-transport-two-login-readonly-manual.yml";
const LOOKBACK_MS=70*60000;
export const WATCH_RUN="UV022 UV022_HOURLY_WATCH_NO_PROVIDER";
const SILENT_MS=150*60000;

// One pass an hour, after the watch of that hour has finished. Wakes come about every ten minutes.
export const alarmCheckDue=now=>{const m=new Date(now).getUTCMinutes();return m>=30&&m<40};

const reader=(token,fetcher)=>async url=>{
 const r=await fetcher(url,{headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json"},signal:AbortSignal.timeout(15000)});
  // Not being able to look is itself worth an email.
  if(!r.ok)throw Error("UV022_ALARM_CHECK_UNREADABLE");
  return r.json();
};
const runsUrl=(since,page,status)=>REPO+"/actions/workflows/"+WORKFLOW+"/runs?branch="+encodeURIComponent(RELEASE_BRANCH)+
 (status?"&status="+status:"")+"&per_page=100&page="+page+"&created="+encodeURIComponent(">="+new Date(since).toISOString().slice(0,19)+"Z");

// A bounded, complete census. An incomplete census must not return CLEAR.
export async function readAlarmPages(get, urlForPage, key, maxPages=5){
 const all=[], seen=new Set();
 let expected=null;
 for(let page=1;page<=maxPages;page++){
  const body=await get(urlForPage(page));
  const rows=body?.[key];
  if(!Array.isArray(rows)||rows.length>100)throw Error("UV022_ALARM_CHECK_UNREADABLE");
  if(page===1)expected=body.total_count;
  for(const row of rows){
   if(!Number.isSafeInteger(row?.id)||row.id<=0)throw Error("UV022_ALARM_CHECK_UNREADABLE");
   // A run started between two pages pushes the list down, so one repeats.
   if(!seen.has(row.id)){seen.add(row.id);all.push(row);}
  }
  if(rows.length<100){
   expected??=body.total_count;
   if(!Number.isSafeInteger(expected)||all.length<expected)throw Error("UV022_ALARM_CHECK_UNREADABLE");
   return all;
  }
 }
 throw Error("UV022_ALARM_CHECK_UNREADABLE");
}

// A queued/cancelled watch is not evidence that the monitor ran. During an
// expected collection window no startup grace is inferred from run names.
export function completedWatchMissing(runs,now){
 const cutoff=now-150*60000;
 return !runs.some(r=>{
  if(r?.display_title!=="UV022 UV022_HOURLY_WATCH_NO_PROVIDER"||r.status!=="completed"||!["success","failure"].includes(r.conclusion))return false;
  const started=Date.parse(r.run_started_at),finished=Date.parse(r.updated_at);
  return Number.isFinite(started)&&Number.isFinite(finished)&&started<=finished&&finished<=now&&finished>cutoff;
 });
}

// The watch itself going quiet is an alarm during an expected collection window.
export async function watchStopped({token,now,fetcher=fetch}){
 const get=reader(token,fetcher);
 const runs=await readAlarmPages(get,page=>runsUrl(now-SILENT_MS-60*60000,page),"workflow_runs");
 return completedWatchMissing(runs,now);
}

export async function findRaisedAlarms({token,now,fetcher=fetch}){
 const get=reader(token,fetcher);
 const runs=await readAlarmPages(get,page=>runsUrl(now-LOOKBACK_MS,page,"failure"),"workflow_runs");
 const raised=[];
 for(const run of runs){
  const jobs=await readAlarmPages(get,page=>REPO+"/actions/runs/"+run.id+"/jobs?per_page=100&page="+page,"jobs");
  for(const job of jobs)if(ALARM_JOBS.includes(job.name)&&job.conclusion==="failure")raised.push({alarm:job.name,run:run.id});
 }
 return raised;
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const now=Date.now();
 if(!alarmCheckDue(now))console.log("UV022_ALARM_CHECK_NOT_DUE");
 else (async()=>{
  const ask={token:process.env.UV022_ALARM_READ_TOKEN,now};
  const raised=await findRaisedAlarms(ask);
  // Outside a collection window the watch is not started.
  if(collectionWindow(readCycleWindows("."),now).open&&await watchStopped(ask))raised.push({alarm:"hourly-watch-not-running",run:null});
  return raised;
 })().then(raised=>{
  console.log(JSON.stringify({status:raised.length?"UV022_ALARM_RAISED":"UV022_NO_ALARM",raised}));
  for(const a of raised)console.log("::error title=UV022 alarm::"+a.alarm+(a.run?" failed. Open https://github.com/HKcode22/ReplitTranvr/actions/runs/"+a.run:""));
  if(raised.length)process.exitCode=3;
 }).catch(()=>{console.error("UV022_ALARM_CHECK_UNREADABLE");process.exitCode=1});
}
