/**
 * F034/F041: synchronize the metadata-only heartbeat with already dispatched
 * SOURCE, PRE, PRE_RECOVERY, PRE_ENROLLMENT and T24 workers. The live incident
 * classifier stays unchanged. These five lanes reproduced the same race.
 * No provider, database, dispatch, retry of a worker, or authorization change.
 * This tool is operational-only, outside callback executable inputs.
 */
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {
 admitP6HeartbeatGithubEnv,
 P6_EXISTING_CONTROLLER_LANES
} from "../server/lib/disruption/phase6AutonomousGithubControllerHeartbeat_v39.mjs";

const ROOT="https://api.github.com/repos/HKcode22/ReplitTranvr";
const RECENT_MS=120000;
const WAIT_MS=35000;
const PENDING=new Set(["queued","in_progress","waiting","requested","pending"]);
const affected=new Set(["SOURCE","PRE","PRE_RECOVERY","PRE_ENROLLMENT","T24"]);
const lanes=P6_EXISTING_CONTROLLER_LANES.filter(x=>affected.has(x.lane));

function exactRun(row,lane,sha){
 return Number.isSafeInteger(row?.id)&&row.id>0&&row.head_sha===sha&&
  row.head_branch==="main"&&row.path===".github/workflows/"+lane.workflow&&
  row.event==="workflow_dispatch"&&row.run_attempt===1&&
  Number.isFinite(Date.parse(row.created_at));
}
export async function observeRecentHeartbeatWorkers(env,{
 fetcher=fetch,now=()=>new Date(),wait=ms=>new Promise(r=>setTimeout(r,ms))
}={}){
 const {token,sha}=admitP6HeartbeatGithubEnv(env);
 // Match the existing independent-dispatch observer enablement. No extra
 // metadata traffic when that observer is inactive; no admission change.
 if(env.P6_HEARTBEAT_COLLECTION_EXPECTED!=="true"||env.P6_ROLLING_CONTROLLER_ENABLED!=="1"||
    env.P6_ROLLING_DIRECT_RECOVERY_ENABLED==="1")return {
  status:"HEARTBEAT_PREOBSERVATION_NOT_NEEDED",waitedMs:0,workers:[],providerCalls:0,
  databaseReads:0,databaseWrites:0,dispatches:0,collectionVerified:false};
 const t=now().getTime();
 if(!Number.isFinite(t))throw Error("HEARTBEAT_WORKER_OBSERVATION_CLOCK_INVALID");
 const read=async path=>{
  const r=await fetcher(ROOT+path,{method:"GET",redirect:"error",
   signal:AbortSignal.timeout(5000),headers:{Accept:"application/vnd.github+json",
   Authorization:"Bearer "+token,"X-GitHub-Api-Version":"2022-11-28"}});
  if(!r.ok)throw Error("METADATA_UNAVAILABLE");
  return r.json();
 };
 const observed=await Promise.all(lanes.map(async lane=>{
  try{
   const h=await read("/actions/workflows/"+lane.workflow+"/runs?branch=main&event=workflow_dispatch&per_page=5");
   if(!Number.isSafeInteger(h?.total_count)||h.total_count<0||
    !Array.isArray(h.workflow_runs)||h.workflow_runs.length!==Math.min(h.total_count,5))
    throw Error("METADATA_INCOMPLETE");
   const rows=h.workflow_runs.filter(r=>exactRun(r,lane,sha)&&
    Date.parse(r.created_at)<=t&&t-Date.parse(r.created_at)<=RECENT_MS)
    .sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||b.id-a.id);
   const row=rows[0];
   if(!row||!PENDING.has(row.status))
    return {lane:lane.lane,state:"NO_FRESH_PENDING_EXACT_WORKER"};
   return {lane:lane.lane,state:"EXACT_WORKER_PENDING",runId:row.id,createdAtUtc:row.created_at};
  }catch{return {lane:lane.lane,state:"OBSERVATION_UNAVAILABLE"};}
 }));
 const pending=observed.filter(x=>x.state==="EXACT_WORKER_PENDING");
 if(pending.length){
  // A single shared wait, never per-worker or unbounded. Real incidents,
  // including a still-pending or unavailable result, are not suppressed.
  await wait(WAIT_MS);
  await Promise.all(pending.map(async x=>{
   const lane=lanes.find(l=>l.lane===x.lane);
   try{
    const r=await read("/actions/runs/"+x.runId);
    if(!exactRun(r,lane,sha)||r.id!==x.runId||r.created_at!==x.createdAtUtc)
     throw Error("IDENTITY_DRIFT");
    if(r.status==="completed"&&typeof r.conclusion==="string"){
     x.state="EXACT_WORKER_TERMINAL_RECHECK_NOT_COLLECTION_PROOF";
     x.conclusion=r.conclusion;
    }else if(PENDING.has(r.status)){
     x.state="EXACT_WORKER_STILL_PENDING";
    }else throw Error("METADATA_UNVERIFIED");
   }catch{x.state="EXACT_WORKER_RECHECK_UNAVAILABLE";}
  }));
 }
 return {status:"HEARTBEAT_READONLY_OBSERVATION_BEFORE_EXISTING_CLASSIFIER",
  waitedMs:pending.length?WAIT_MS:0,workers:observed,providerCalls:0,
  databaseReads:0,databaseWrites:0,dispatches:0,collectionVerified:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{console.log(JSON.stringify(await observeRecentHeartbeatWorkers(process.env)));}
 catch{
  // Do not expose errors or credentials. The unchanged heartbeat follows
  // and retains all its existing admission, evidence and failure checks.
  console.error("HEARTBEAT_PREOBSERVATION_UNAVAILABLE_EXISTING_CLASSIFIER_FOLLOWS");
 }
}
