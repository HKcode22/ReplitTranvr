// GitHub emails a failed run only to whoever started it. Workers are started by the
// dispatcher's own token, so their alarms reached nobody. This runs inside the wake,
// which the owner's relay starts, and fails when an alarm job failed recently.
// Reads GitHub run names and results only: no database, no provider.
import {pathToFileURL} from "node:url";
import {RELEASE_BRANCH} from "./uv022-release-branch.mjs";

export const ALARM_JOBS=Object.freeze(["protected-branch-hourly-watch","protected-branch-collection-yield"]);
const REPO="https://api.github.com/repos/HKcode22/ReplitTranvr";
const WORKFLOW="phase6-private-transport-two-login-readonly-manual.yml";
const LOOKBACK_MS=70*60000;

// One pass an hour, after the watch of that hour has finished. Wakes come about every ten minutes.
export const alarmCheckDue=now=>{const m=new Date(now).getUTCMinutes();return m>=30&&m<40};

export async function findRaisedAlarms({token,now,fetcher=fetch}){
 const get=async url=>{
  const r=await fetcher(url,{headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json"},signal:AbortSignal.timeout(15000)});
  // Not being able to look is itself worth an email.
  if(!r.ok)throw Error("UV022_ALARM_CHECK_UNREADABLE");
  return r.json();
 };
 const since=new Date(now-LOOKBACK_MS).toISOString().slice(0,19)+"Z";
 const list=await get(REPO+"/actions/workflows/"+WORKFLOW+"/runs?branch="+encodeURIComponent(RELEASE_BRANCH)+
  "&status=failure&per_page=100&created="+encodeURIComponent(">="+since));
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
 else findRaisedAlarms({token:process.env.UV022_ALARM_READ_TOKEN,now}).then(raised=>{
  console.log(JSON.stringify({status:raised.length?"UV022_ALARM_RAISED":"UV022_NO_ALARM",raised}));
  for(const a of raised)console.log("::error title=UV022 alarm::"+a.alarm+" failed. Open https://github.com/HKcode22/ReplitTranvr/actions/runs/"+a.run);
  if(raised.length)process.exitCode=3;
 }).catch(()=>{console.error("UV022_ALARM_CHECK_UNREADABLE");process.exitCode=1});
}
