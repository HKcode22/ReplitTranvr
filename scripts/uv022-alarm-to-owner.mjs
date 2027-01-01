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

// The watch itself going quiet is an alarm too. Judged only once named runs are
// older than the silence allowed, so a new release does not raise it.
export async function watchStopped({token,now,fetcher=fetch}){
 const get=reader(token,fetcher),runs=[];
 for(let page=1;page<=5;page++){
  const {workflow_runs}=await get(runsUrl(now-SILENT_MS-60*60000,page));
  runs.push(...workflow_runs);
  if(workflow_runs.length<100)break;
 }
 if(runs.some(r=>r.display_title===WATCH_RUN&&now-Date.parse(r.created_at)<SILENT_MS))return false;
 return runs.some(r=>r.display_title?.startsWith("UV022 UV022_")&&now-Date.parse(r.created_at)>=SILENT_MS);
}

export async function findRaisedAlarms({token,now,fetcher=fetch}){
 const get=reader(token,fetcher);
 const list=await get(runsUrl(now-LOOKBACK_MS,1,"failure"));
 const raised=[];
 for(const run of list.workflow_runs){
  const {jobs}=await get(REPO+"/actions/runs/"+run.id+"/jobs?per_page=100");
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
