#!/usr/bin/env node
/** One original Day8 NONPAID preparation dispatch, never a paid SOURCE run.
 * The original caller proves the actual four draws; a prospective successor
 * separately proves the exact unused prepared ledger and authorized claim.
 * A completed job is execution evidence only: the owner must independently
 * read the real 192-query ledger and signed publication before admitting SOURCE.
 * Durable intent precedes the sole POST; every restart remains read-only.
 */
import {spawnSync} from "node:child_process";
import {closeSync,fsyncSync,lstatSync,mkdirSync,openSync,readFileSync,writeFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {inspectDay8Plan,DAY8_PREPARE_WAKE_CONFIRM} from "./v39_phase6_day08_plan_preflight.mjs";

export const DAY8_PREPARE_REPO="HKcode22/ReplitTranvr";
export const DAY8_PREPARE_WORKFLOW="phase6-nonpaid-source-day-prepare-publish.yml";
export const DAY8_PREPARE_CONFIRM="ONE_APPROVED_PROSPECTIVE_SOURCE_DAY_NONPAID_PREPARE_PUBLISH";
export const DAY8_SUCCESSOR_PREPARE_MODE="SAME_CALENDAR_SUCCESSOR_NONPAID";
const ORIGINAL_PREPARE_MODE="ORIGINAL_DAY8_NONPAID";
// Conservative owner subset after Tuesday's informational review; the
// protected worker independently enforces its actual signed lookahead.
export const DAY8_PREPARE_OPENS="2026-12-01T16:00:00.000Z";
export const DAY8_PREPARE_CLOSES="2026-12-02T03:25:00.000Z";
export const DAY8_PREPARE_REQUIRED_STEPS=Object.freeze([
 "Exact reviewed main and independent freeze/rights/runtime gates",
 "Prepare and publish at most one eligible independently reviewed future day"
]);
const ROOT="repos/"+DAY8_PREPARE_REPO,OWNER="HKcode22";
const LIVE_JOB="protected-main-one-day-nonpaid";
// The protected workflow contains four mutually exclusive jobs. Verify the
// exact inventory and skipped alternatives; a successful receipt for a
// different mode is not evidence of preparation.
const SKIPPED_JOBS=Object.freeze(["offline-exact-admission-and-day-selection",
 "protected-main-day8-staged-readiness","protected-main-budget-catalog-readonly"]);
const JOBS=Object.freeze([LIVE_JOB,...SKIPPED_JOBS]);
const ACTIVE=["queued","in_progress","waiting","requested","pending"];
const CODE=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.exec(x)?.[0]===x;
const ID=x=>Number.isSafeInteger(x)&&x>0;
const COUNT=x=>Number.isSafeInteger(x)&&x>=0;
const keys=(x,ks)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const hold=x=>{throw Error("HOLD_P5B_DAY8_PREPARE_"+x);};
function utc(s){
 if(typeof s!=="string"||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(s))return NaN;
 const n=Date.parse(s);return Number.isFinite(n)&&new Date(n).toISOString()===(s.includes(".")?s:s.replace("Z",".000Z"))?n:NaN;
}
function privateFiles(directory){
 if(typeof directory!=="string"||!directory||directory.length>4096||directory.includes("\0"))hold("RECEIPT_DIRECTORY");
 const dir=resolve(directory);
 try{mkdirSync(dir,{recursive:true,mode:0o700});}catch{hold("RECEIPT_DIRECTORY");}
 const s=lstatSync(dir);
 if(!s.isDirectory()||s.isSymbolicLink()||(s.mode&0o077)!==0||s.uid!==process.getuid())hold("PRIVATE_RECEIPT_DIRECTORY");
 return {dir,intent:join(dir,"phase5b-day8-nonpaid-prepare-intent.json"),ack:join(dir,"phase5b-day8-nonpaid-prepare-ack.json")};
}
function privateJson(path){
 let s;try{s=lstatSync(path);}catch(e){if(e?.code==="ENOENT")return null;hold("RECEIPT_READ");}
 if(!s.isFile()||s.isSymbolicLink()||s.size>4096||(s.mode&0o077)!==0||s.uid!==process.getuid())hold("RECEIPT_SHAPE");
 try{return JSON.parse(readFileSync(path,"utf8"));}catch{hold("RECEIPT_JSON");}
}
function durableWrite(path,dir,value){
 try{
  const f=openSync(path,"wx",0o600);try{writeFileSync(f,JSON.stringify(value)+"\n");fsyncSync(f);}finally{closeSync(f);}
  const d=openSync(dir,"r");try{fsyncSync(d);}finally{closeSync(d);}
 }catch{hold("DURABILITY_UNVERIFIED_INTENT_PRESERVED_NO_REPLAY");}
}
function priorReceipts(files,head,at,confirm){
 const intent=privateJson(files.intent),ack=privateJson(files.ack);
 if(!intent&&ack)hold("ACK_WITHOUT_INTENT");
 if(intent&&(!keys(intent,["schema","reviewedMainSha","runDayIndex","confirm","createdAtUtc","dispatchAttempted","automaticRetry"])||
  intent.schema!=="v39.phase5b.day8-nonpaid-prepare-intent.v1"||intent.reviewedMainSha!==head||intent.runDayIndex!==8||
  intent.confirm!==confirm||intent.dispatchAttempted!==true||intent.automaticRetry!==false||
  !Number.isFinite(utc(intent.createdAtUtc))||utc(intent.createdAtUtc)<utc(DAY8_PREPARE_OPENS)||
  utc(intent.createdAtUtc)>utc(DAY8_PREPARE_CLOSES)||utc(intent.createdAtUtc)>at))hold("INTENT_SCOPE");
 if(ack&&(!keys(ack,["schema","reviewedMainSha","runId","intentCreatedAtUtc"])||
  ack.schema!=="v39.phase5b.day8-nonpaid-prepare-ack.v1"||ack.reviewedMainSha!==head||!ID(ack.runId)||
  ack.intentCreatedAtUtc!==intent.createdAtUtc))hold("ACK_SCOPE");
 return {intent,ack};
}

/** Preserve GitHub/OS authentication context only; never lend the child DB,
 * provider, signer, runtime or Node preload capabilities from Replit. */
export function day8PrepareGithubEnv(env){
 const out={};
 for(const k of ["PATH","HOME","GH_TOKEN","GITHUB_TOKEN","GH_CONFIG_DIR","XDG_CONFIG_HOME","HTTPS_PROXY","HTTP_PROXY","NO_PROXY","SSL_CERT_FILE","LANG","LC_ALL","TMPDIR"])
  if(typeof env[k]==="string")out[k]=env[k];
 return {...out,GH_HOST:"github.com",GH_PROMPT_DISABLED:"1",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0"};
}

export async function runDay8NonpaidPrepareOwner(head,receiptDirectory,{gh,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms)),mode=ORIGINAL_PREPARE_MODE}={}){
 if(!CODE(head)||typeof gh!=="function"||typeof now!=="function"||typeof sleep!=="function"||
  ![ORIGINAL_PREPARE_MODE,DAY8_SUCCESSOR_PREPARE_MODE].includes(mode))hold("ARGUMENTS");
 // Reuse the existing protected current-calendar gate. The successor caller
 // must already have a separately authorized claim; this mode never creates
 // one, changes flags or grants paid admission.
 const successor=mode===DAY8_SUCCESSOR_PREPARE_MODE;
 const confirm=successor?DAY8_PREPARE_WAKE_CONFIRM:DAY8_PREPARE_CONFIRM;
 const inputs={run_day_index:successor?"":"8",confirm};
 const plan=inspectDay8Plan();
 if(plan.runDayIndex!==8||plan.horizons[0]?.firstDispatchUtc!=="2026-12-02T03:45:00.000Z"||plan.maximumCombinedApiUnits!==32)hold("FROZEN_DAY8_PLAN");
 let previous=-Infinity,reads=0,dispatches=0,runId=null;
 const clock=()=>{const n=now();if(!Number.isSafeInteger(n)||n<0||n<previous)hold("CLOCK");previous=n;return n;};
 const started=clock(),files=privateFiles(receiptDirectory),prior=priorReceipts(files,head,started,confirm);
 let intent=prior.intent,ack=prior.ack;
 const get=async p=>{if(++reads>300)hold("GITHUB_READ_BOUND");return gh(["api","--method","GET",p]);};
 const main=async()=>{if((await get(ROOT+"/git/ref/heads/main"))?.object?.sha!==head)hold("CURRENT_MAIN_DRIFT");};
 const result=(status,extra={})=>({schema:"v39.phase5b.day8-nonpaid-prepare-owner.v1",status,reviewedMainSha:head,runDayIndex:8,
  workflow:DAY8_PREPARE_WORKFLOW,runId,workflowDispatches:dispatches,providerCallsByOwner:0,databaseCallsByOwner:0,
  variableWrites:0,secretReads:0,automaticRetry:false,preparedQueryCountCertified:false,
  actualDatabaseReadbackRequired:true,paidSourceDispatched:false,scientificFamilyClosureGranted:false,...extra});
 const history=async()=>{
  const rows=[];let total;
  for(let page=1;page<=10;page++){
   const r=await get(ROOT+"/actions/workflows/"+DAY8_PREPARE_WORKFLOW+"/runs?branch=main&head_sha="+head+"&per_page=100&page="+page);
   if(!COUNT(r?.total_count)||r.total_count>1000||total!==undefined&&total!==r.total_count||!Array.isArray(r.workflow_runs)||
    r.workflow_runs.length!==Math.min(100,Math.max(0,r.total_count-rows.length)))hold("HISTORY_PAGE");
   total=r.total_count;rows.push(...r.workflow_runs);if(rows.length===total)break;
  }
  if(rows.length!==total||rows.some(r=>!ID(r?.id)||r.head_sha!==head||r.head_branch!=="main"||r.path!==".github/workflows/"+DAY8_PREPARE_WORKFLOW||
   ![...ACTIVE,"completed"].includes(r.status))||new Set(rows.map(r=>r.id)).size!==rows.length)hold("HISTORY_SET");
  return rows;
 };
 const validateRun=r=>{
  if(!ID(r?.id)||r.id!==runId||r.path!==".github/workflows/"+DAY8_PREPARE_WORKFLOW||r.head_sha!==head||r.head_branch!=="main"||
   r.event!=="workflow_dispatch"||r.run_attempt!==1||r.actor?.login!==OWNER||r.triggering_actor?.login!==OWNER||
   ![...ACTIVE,"completed"].includes(r.status)||!Number.isFinite(utc(r.created_at))||
   utc(r.created_at)<Math.floor(utc(intent.createdAtUtc)/1000)*1000||utc(r.created_at)>clock())hold("RUN_IDENTITY");
  return r;
 };
 try{
  if((await get("user"))?.login!==OWNER)hold("OWNER");
  await main();
  if(intent&&!ack)return result("PRIOR_PREPARATION_INTENT_ACK_UNKNOWN_NO_REPLAY");
  if(!intent){
   if(clock()<utc(DAY8_PREPARE_OPENS))return result("WAIT_ORIGINAL_DAY8_PREPARATION_WINDOW",{nextEligibleAtUtc:DAY8_PREPARE_OPENS});
   if(clock()>utc(DAY8_PREPARE_CLOSES))return result("MISSED_ORIGINAL_DAY8_PREPARATION_WINDOW_NO_BACKFILL");
   const fresh=clock(),runs=await history();
   if(runs.some(r=>r.status!=="completed"))hold("ACTIVE_PREPARATION_NO_CANCEL");
   await main();
   if(clock()-fresh>60000||clock()>utc(DAY8_PREPARE_CLOSES))hold("STALE_PREFLIGHT");
   intent={schema:"v39.phase5b.day8-nonpaid-prepare-intent.v1",reviewedMainSha:head,runDayIndex:8,confirm,
    createdAtUtc:new Date(clock()).toISOString(),dispatchAttempted:true,automaticRetry:false};
   durableWrite(files.intent,files.dir,intent);
   if(clock()-fresh>60000||clock()>utc(DAY8_PREPARE_CLOSES))hold("STALE_PREFLIGHT_INTENT_PRESERVED_NO_REPLAY");
   let reply;dispatches=1;
   try{reply=await gh(["api","--method","POST",ROOT+"/actions/workflows/"+DAY8_PREPARE_WORKFLOW+"/dispatches","--input","-"],
    JSON.stringify({ref:"main",return_run_details:true,inputs}));}
   catch{return result("PREPARATION_DISPATCH_ACK_UNKNOWN_NO_REPLAY");}
   if(!ID(reply?.workflow_run_id)||runs.some(r=>r.id===reply.workflow_run_id)||
    reply.run_url!=="https://api.github.com/"+ROOT+"/actions/runs/"+reply.workflow_run_id||
    reply.html_url!=="https://github.com/"+DAY8_PREPARE_REPO+"/actions/runs/"+reply.workflow_run_id)
    return result("PREPARATION_DISPATCH_ACK_UNKNOWN_NO_REPLAY");
   runId=reply.workflow_run_id;
   ack={schema:"v39.phase5b.day8-nonpaid-prepare-ack.v1",reviewedMainSha:head,runId,intentCreatedAtUtc:intent.createdAtUtc};
   durableWrite(files.ack,files.dir,ack);
  }
  runId=ack.runId;
  const pollingStarted=clock();let run;
  for(let attempt=0;attempt<=144;attempt++){
   if(clock()-pollingStarted>720000)return result("PREPARATION_PENDING_NO_REPLAY");
   run=validateRun(await get(ROOT+"/actions/runs/"+runId));
   if(clock()-pollingStarted>720000)return result("PREPARATION_PENDING_NO_REPLAY");
   if(run.status==="completed")break;
   if(attempt===144||clock()-pollingStarted+5000>720000)return result("PREPARATION_PENDING_NO_REPLAY");
   await sleep(5000);
  }
  if(run.conclusion!=="success")return result("PREPARATION_FAILED_NO_REPLAY");
  const proofStarted=clock(),j=await get(ROOT+"/actions/runs/"+runId+"/jobs?filter=latest&per_page=100");
  if(j?.total_count!==JOBS.length||!Array.isArray(j.jobs)||j.jobs.length!==JOBS.length||
   new Set(j.jobs.map(x=>x?.id)).size!==JOBS.length||new Set(j.jobs.map(x=>x?.name)).size!==JOBS.length||
   j.jobs.some(x=>!ID(x?.id)||!JOBS.includes(x.name)||x.run_id!==runId||x.head_sha!==head||x.run_attempt!==1||x.status!=="completed"))hold("JOB_SET");
  const live=j.jobs.filter(x=>x.name===LIVE_JOB);
  if(live.length!==1||live[0].conclusion!=="success"||
   j.jobs.filter(x=>x.name!==LIVE_JOB).some(x=>x.conclusion!=="skipped"||
    !(x.steps==null||Array.isArray(x.steps)&&x.steps.length===0)))hold("JOB_RESULT");
  const job=live[0],a=utc(job.started_at),z=utc(job.completed_at),steps=job.steps;
  if(!Number.isFinite(a)||!Number.isFinite(z)||a<utc(run.created_at)||z<a||z>clock()||!Array.isArray(steps)||steps.length<2||steps.length>20||
   steps.some(s=>!ID(s?.number)||s.status!=="completed"||!["success","skipped"].includes(s.conclusion))||
   new Set(steps.map(s=>s.number)).size!==steps.length)hold("STEP_SET");
  for(const name of DAY8_PREPARE_REQUIRED_STEPS){
   const hits=steps.filter(s=>s.name===name);
   if(hits.length!==1||hits[0].conclusion!=="success"||!Number.isFinite(utc(hits[0].started_at))||!Number.isFinite(utc(hits[0].completed_at))||
    utc(hits[0].started_at)<a||utc(hits[0].completed_at)<utc(hits[0].started_at)||utc(hits[0].completed_at)>z)hold("PREPARATION_STEP_PROOF");
  }
  const final=validateRun(await get(ROOT+"/actions/runs/"+runId));
  if(final.status!=="completed"||final.conclusion!=="success")hold("FINAL_RUN_CHANGED");
  await main();if(clock()-proofStarted>60000)hold("STALE_COMPLETED_READBACK");
  return result("DAY8_NONPAID_PREPARATION_EXECUTION_VERIFIED_DB_READBACK_REQUIRED",{protectedJobId:job.id,
   actualCompletedAtUtc:new Date(z).toISOString(),observedAtUtc:new Date(clock()).toISOString(),workflowExecutionVerified:true});
 }catch(e){
  const error=Error(/^HOLD_P5B_DAY8_PREPARE_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_P5B_DAY8_PREPARE_REDACTED_NO_REPLAY");
  error.runId=runId;error.workflowDispatches=dispatches;throw error;
 }
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const gh=async(args,input)=>{
  const r=spawnSync("gh",[...args,"--hostname","github.com","-H","Accept: application/vnd.github+json","-H","X-GitHub-Api-Version: 2022-11-28"],
   {input,env:day8PrepareGithubEnv(process.env),encoding:"utf8",timeout:30000,maxBuffer:2*1024*1024,stdio:["pipe","pipe","pipe"]});
  if(r.status!==0)hold("GH_REQUEST_UNVERIFIED_NO_RETRY");
  if(!r.stdout.trim())return null;try{return JSON.parse(r.stdout);}catch{hold("GH_JSON_REDACTED");}
 };
 try{
  if(process.argv.length!==4&&!(process.argv.length===5&&process.argv[4]===DAY8_SUCCESSOR_PREPARE_MODE))hold("ARGUMENTS");
  const out=await runDay8NonpaidPrepareOwner(process.argv[2],process.argv[3],{gh,mode:process.argv[4]??ORIGINAL_PREPARE_MODE});console.log(JSON.stringify(out));
  if(out.status!=="DAY8_NONPAID_PREPARATION_EXECUTION_VERIFIED_DB_READBACK_REQUIRED")process.exitCode=2;
 }catch(e){
  console.error(/^HOLD_P5B_DAY8_PREPARE_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_P5B_DAY8_PREPARE_REDACTED_NO_REPLAY");
  if(ID(e?.runId))console.error("DAY8_PREPARATION_KNOWN_RUN_ID="+e.runId);
  process.exitCode=2;
 }
}
