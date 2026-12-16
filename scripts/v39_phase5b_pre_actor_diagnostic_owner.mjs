#!/usr/bin/env node
/** One existing actor-only workflow, with durable intent before its sole POST.
 * Existing exact runs are observed, never rerun. A workflow ACK is not a
 * successful actor preflight; only the actual terminal jobs/steps can prove it.
 * No provider/DB/secret/variable access or paid workflow input is available here.
 */
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {openSync,closeSync,fsyncSync,writeFileSync,readFileSync,mkdirSync,lstatSync} from "node:fs";
import {resolve,join} from "node:path";
import {pathToFileURL} from "node:url";
import {isP6PaidSourceStep} from "./v39_phase5b_source_diagnostics_v39.mjs";

export function preActorGithubEnvironment(source){
 const out={};
 for(const key of ["PATH","HOME","LANG","LC_ALL","TMPDIR","GH_CONFIG_DIR","XDG_CONFIG_HOME","HTTPS_PROXY","HTTP_PROXY","NO_PROXY","SSL_CERT_FILE","GH_TOKEN","GITHUB_TOKEN"])
  if(typeof source[key]==="string")out[key]=source[key];
 return {...out,GH_HOST:"github.com",GH_PROMPT_DISABLED:"1",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0"};
}

export const PRE_ACTOR_REPO="HKcode22/ReplitTranvr";
export const PRE_ACTOR_WORKFLOW="phase5-one-signed-day-source-child-dispatch.yml";
export const PRE_ACTOR_CONFIRM="ONLY_PRE_INDEPENDENT_ACTOR_PREFLIGHT_NO_PROVIDER";
export const PRE_ACTOR_REQUIRED_STEPS=Object.freeze([
 "Admission for real actor preflight ONLY (no paid capability)",
 "Preflight independent PRE lane role (no provider, no DB writes)",
 "Preflight independent PRE proof role (no provider, no DB writes)",
 "Preflight independent PRE publisher role (no provider, no DB writes)",
 "Validate native PRE publication readiness before PRE work (NONPAID)",
 "Stop private PRE role processes and verify scratch cleanup"
]);
export const PRE_ACTOR_SKIPPED_STEPS=Object.freeze([
 "Reject unfinished release BEFORE accessing provider or SQL",
 "Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child",
 "Independently read actual committed native candidates (NONPAID, no signing)",
 "Review and publish later PRE using existing private registry (NONPAID, separately approved)"
]);
const OWNER="HKcode22",ROOT="repos/"+PRE_ACTOR_REPO;
const PRIVATE_JOB="exact-private-source-existing-one-get-child",LEGACY_JOB="exact-reviewed-source-child";
const ACTIVE=["queued","in_progress","waiting","requested","pending"];
const SHA=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.exec(x)?.[0]===x;
const ID=x=>Number.isSafeInteger(x)&&x>0;
const hold=code=>{throw Error("HOLD_P5B_PRE_ACTOR_DIAGNOSTIC_"+code);};
const utc=x=>{
 if(typeof x!=="string"||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(x))return NaN;
 const n=Date.parse(x);return Number.isFinite(n)&&new Date(n).toISOString()===(x.includes(".")?x:x.replace("Z",".000Z"))?n:NaN;
};
const exactKeys=(x,keys)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function preActorDiagnosticDigest(head,runDayIndex=5){
 if(![5,8].includes(runDayIndex))hold("SIGNED_DAY_SCOPE");
 return createHash("sha256").update("phase5b-day"+runDayIndex+"-actor-only-"+head).digest("hex");
}

function intentPath(directory,head,digest){
 if(typeof directory!=="string"||directory.length<1||directory.length>4096||directory.includes("\0"))hold("RECEIPT_DIRECTORY");
 const dir=resolve(directory);
 try{mkdirSync(dir,{recursive:true,mode:0o700});const s=lstatSync(dir);if(!s.isDirectory()||s.isSymbolicLink())hold("RECEIPT_DIRECTORY");}
 catch{hold("RECEIPT_DIRECTORY");}
 return {dir,path:join(dir,"phase5b-pre-actor-intent-"+head+"-"+digest+".json")};
}
function existingIntent(path,head,digest,clock,runDayIndex){
 let stat;try{stat=lstatSync(path);}catch(e){if(e?.code==="ENOENT")return false;hold("INTENT_READ");}
 if(!stat.isFile()||stat.isSymbolicLink()||stat.size>4096)hold("INTENT_SHAPE");
 let v;try{v=JSON.parse(readFileSync(path,"utf8"));}catch{hold("INTENT_SHAPE");}
 if(!exactKeys(v,["schema","reviewedMainSha","queryDigest","runDayIndex","confirm","createdAtUtc","dispatchAttempted","automaticRetry"])||
  v.schema!=="v39.phase5b.pre-actor-dispatch-intent.v1"||v.reviewedMainSha!==head||v.queryDigest!==digest||
  v.runDayIndex!==runDayIndex||v.confirm!==PRE_ACTOR_CONFIRM||v.dispatchAttempted!==true||v.automaticRetry!==false||
  !Number.isFinite(utc(v.createdAtUtc))||utc(v.createdAtUtc)>clock)hold("INTENT_SHAPE");
 return true;
}
function writeIntent(scope,head,digest,clock,runDayIndex){
 let fd;
 try{
  fd=openSync(scope.path,"wx",0o600);
  try{writeFileSync(fd,JSON.stringify({schema:"v39.phase5b.pre-actor-dispatch-intent.v1",reviewedMainSha:head,queryDigest:digest,
   runDayIndex,confirm:PRE_ACTOR_CONFIRM,createdAtUtc:new Date(clock).toISOString(),dispatchAttempted:true,automaticRetry:false})+"\n");fsyncSync(fd);}
  finally{closeSync(fd);}
  fd=openSync(scope.dir,"r");try{fsyncSync(fd);}finally{closeSync(fd);}
 }catch{hold("PRIOR_INTENT_OR_DURABILITY_UNVERIFIED_NO_REPLAY");}
}

export async function runPreActorDiagnosticOwner(head,receiptDirectory,{gh,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms)),runDayIndex=5}={}){
 if(![5,8].includes(runDayIndex)||!SHA(head)||typeof gh!=="function"||typeof now!=="function"||typeof sleep!=="function")hold("SCOPE");
 let previousClock;
 const clock=()=>{const at=now();if(!Number.isSafeInteger(at)||at<0||previousClock!==undefined&&at<previousClock)hold("CLOCK");previousClock=at;return at;};
 const started=clock(),digest=preActorDiagnosticDigest(head,runDayIndex),title="P5 SOURCE "+digest,scope=intentPath(receiptDirectory,head,digest);
 const hadIntent=existingIntent(scope.path,head,digest,started,runDayIndex);
 let calls=0,dispatches=0,dispatchStarted=null,knownRunId=null;
 const get=async path=>{if(++calls>150)hold("READ_BOUND");return gh(["api","--method","GET",path]);};
 const requireMain=async()=>{if((await get(ROOT+"/git/ref/heads/main"))?.object?.sha!==head)hold("CURRENT_MAIN_DRIFT");};
 const base=()=>({schema:"v39.phase5b.pre-actor-diagnostic-readback.v1",reviewedMainSha:head,queryDigest:digest,runDayIndex,
  workflowDispatches:dispatches,providerCalls:0,databaseWrites:0,variableWrites:0,secretChanges:0,
  actualSourcePrePostEvidence:false,phase6PaidGo:false});
 const result=(status,runId=null,extra={})=>({...base(),status,runId,...extra});
 const validateRun=(r,expectedId,allowPendingTitle=false)=>{
  const at=clock();
  if(!ID(r?.id)||expectedId!==undefined&&r.id!==expectedId||r.path!==".github/workflows/"+PRE_ACTOR_WORKFLOW||
   r.head_sha!==head||r.head_branch!=="main"||r.event!=="workflow_dispatch"||r.run_attempt!==1||
   r.actor?.login!==OWNER||r.triggering_actor?.login!==OWNER||
   ![...ACTIVE,"completed"].includes(r.status)||!Number.isFinite(utc(r.created_at))||utc(r.created_at)>at||
   dispatchStarted!==null&&utc(r.created_at)<dispatchStarted)hold("RUN_IDENTITY");
  if(r.display_title!==title&&!(allowPendingTitle&&ACTIVE.includes(r.status)&&
   [undefined,null,"","Phase5 one signed per-day SOURCE child (PAID only after independent GO)"].includes(r.display_title)))hold("RUN_TITLE");
  return r;
 };
 const history=async()=>{
  // Do not filter the list by actor: a foreign actor using this exact
  // diagnostic title must be visible and refused, not hidden before POST.
  const q=await get(ROOT+"/actions/workflows/"+PRE_ACTOR_WORKFLOW+"/runs?branch=main&event=workflow_dispatch&head_sha="+head+"&per_page=100");
  if(!Number.isSafeInteger(q?.total_count)||q.total_count<0||q.total_count>100||!Array.isArray(q.workflow_runs)||
   q.workflow_runs.length!==q.total_count||q.workflow_runs.some(r=>!ID(r?.id))||new Set(q.workflow_runs.map(r=>r.id)).size!==q.workflow_runs.length)hold("HISTORY_INCOMPLETE");
  const hits=q.workflow_runs.filter(r=>r.display_title===title);
  if(hits.length>1)hold("DUPLICATE_DIAGNOSTIC_RUNS");
  return hits.length?validateRun(hits[0]):null;
 };
 try{
 if((await get("user"))?.login!==OWNER)hold("OWNER");
 await requireMain();let run=await history();
 if(!run){
  if(hadIntent)hold("PRIOR_DISPATCH_INTENT_REQUIRES_READONLY_RECONCILIATION");
  const fresh=clock();
  await requireMain();run=await history();
  if(!run){
   await requireMain();
   if(clock()-fresh>60000)hold("STALE_PREFLIGHT");
   writeIntent(scope,head,digest,clock(),runDayIndex);
   if(clock()-fresh>60000)hold("STALE_PREFLIGHT_INTENT_PRESERVED");
   const inputs={signed_registry_file:"ACTOR_PREFLIGHT_ONLY",frozen_release_file:"ACTOR_PREFLIGHT_ONLY",query_digest:digest,
    run_day_index:String(runDayIndex),confirm:PRE_ACTOR_CONFIRM,private_transport:"stored",private_confirm:"",routing_intent_sha256:"",day_index_revision:"",day_index_sha256:""};
   let ack;dispatches=1;dispatchStarted=Math.floor(clock()/1000)*1000;
   try{ack=await gh(["api","--method","POST",ROOT+"/actions/workflows/"+PRE_ACTOR_WORKFLOW+"/dispatches","--input","-"],
    JSON.stringify({ref:"main",return_run_details:true,inputs}));}
   catch{return result("PRE_ACTOR_DIAGNOSTIC_ACK_UNKNOWN_NO_REPLAY");}
   if(!ID(ack?.workflow_run_id)||ack.run_url!=="https://api.github.com/"+ROOT+"/actions/runs/"+ack.workflow_run_id||
    ack.html_url!=="https://github.com/"+PRE_ACTOR_REPO+"/actions/runs/"+ack.workflow_run_id)
    return result("PRE_ACTOR_DIAGNOSTIC_ACK_UNKNOWN_NO_REPLAY");
   run={id:ack.workflow_run_id};
  }
 }
 const observedStart=clock(),runId=run.id;knownRunId=runId;
 for(let attempt=0;attempt<120;attempt++){
  if(clock()-observedStart>600000)return result("PRE_ACTOR_DIAGNOSTIC_PENDING_NO_REPLAY",runId);
  run=validateRun(await get(ROOT+"/actions/runs/"+runId),runId,attempt<6);
  if(run.status==="completed")break;
  if(attempt===119||clock()-observedStart+5000>600000)return result("PRE_ACTOR_DIAGNOSTIC_PENDING_NO_REPLAY",runId);
  await sleep(5000);
 }
 if(run.conclusion!=="success")return result("PRE_ACTOR_DIAGNOSTIC_FAILED_NO_REPLAY",runId);
 const readbackStarted=clock(),j=await get(ROOT+"/actions/runs/"+runId+"/jobs?filter=latest&per_page=100");
 if(j?.total_count!==2||!Array.isArray(j.jobs)||j.jobs.length!==2||new Set(j.jobs.map(x=>x?.id)).size!==2||
  j.jobs.some(x=>!ID(x?.id)||x.run_id!==runId||x.head_sha!==head||x.run_attempt!==1||x.status!=="completed"))hold("JOB_SET");
 const live=j.jobs.filter(x=>x.name===PRIVATE_JOB),legacy=j.jobs.filter(x=>x.name===LEGACY_JOB);
 if(live.length!==1||legacy.length!==1||live[0].conclusion!=="success"||legacy[0].conclusion!=="skipped"||
  !(legacy[0].steps==null||Array.isArray(legacy[0].steps)&&legacy[0].steps.length===0))hold("JOB_RESULT");
 const job=live[0],steps=job.steps,a=utc(job.started_at),z=utc(job.completed_at);
 if(!Number.isFinite(a)||!Number.isFinite(z)||a<utc(run.created_at)||z<a||z>clock()||
  !Array.isArray(steps)||steps.length<PRE_ACTOR_REQUIRED_STEPS.length+PRE_ACTOR_SKIPPED_STEPS.length||steps.length>40||
  new Set(steps.map(s=>s?.number)).size!==steps.length||steps.some(s=>!ID(s?.number)||s.status!=="completed"||!["success","skipped"].includes(s.conclusion)))hold("STEP_SET");
 for(const [names,outcome] of [[PRE_ACTOR_REQUIRED_STEPS,"success"],[PRE_ACTOR_SKIPPED_STEPS,"skipped"]])for(const name of names){
  // Reuse I087's two exact spellings. GitHub masks PG16 as PG***6 in
  // real job metadata (including run46186071702); a skipped paid step
  // must not be mistaken for an absent step. No fuzzy name matching and
  // no relaxation of its required skipped conclusion.
  const rows=steps.filter(s=>name===PRE_ACTOR_SKIPPED_STEPS[1]?isP6PaidSourceStep(s):s.name===name);
  if(rows.length!==1||rows[0].conclusion!==outcome)hold("ACTOR_CLEANUP_OR_PAID_STEP");
  if(outcome==="success"){
   const s=utc(rows[0].started_at),e=utc(rows[0].completed_at);
   if(!Number.isFinite(s)||!Number.isFinite(e)||s<a||e<s||e>z)hold("STEP_CLOCK");
  }
 }
 const finalRun=await history();if(finalRun?.id!==runId||finalRun.status!=="completed"||finalRun.conclusion!=="success")hold("FINAL_HISTORY_CHANGED");
 await requireMain();if(clock()-readbackStarted>60000)hold("STALE_COMPLETED_READBACK");
 // Current main alone does not make an old actor configuration current.
 // Preserve its real completion clock, refuse stale success, and never
 // manufacture a new attempt merely to refresh a historical diagnostic.
 const observedAt=clock(),actualCompletedAtUtc=new Date(z).toISOString();
 if(observedAt-z>15*60000)return result("PRE_ACTOR_DIAGNOSTIC_STALE_EXISTING_SUCCESS_NO_REPLAY",runId,{actualCompletedAtUtc});
 return result("PRE_ACTOR_DIAGNOSTIC_VERIFIED_NO_PROVIDER_NO_WRITES",runId,{privateJobId:job.id,legacyJobId:legacy[0].id,
  actorPreflightVerified:true,cleanupVerified:true,paidStepsSkipped:true,actualCompletedAtUtc,observedAtUtc:new Date(observedAt).toISOString()});
 }catch(e){
  const error=Error(/^HOLD_P5B_PRE_ACTOR_DIAGNOSTIC_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_P5B_PRE_ACTOR_DIAGNOSTIC_READBACK_UNVERIFIED_NO_REPLAY");
  error.runId=knownRunId;error.workflowDispatches=dispatches;throw error;
 }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const runDayIndex=Number(process.env.P5B_PROSPECTIVE_PILOT_DAY??"5");
 const gh=async(args,input)=>{
  // GitHub.com documents return_run_details for this API version. An
  // empty 204 is still ambiguous here and must retain the no-replay intent.
  const r=spawnSync("gh",[...args,"--hostname","github.com","-H","Accept: application/vnd.github+json","-H","X-GitHub-Api-Version: 2022-11-28"],
   {input,env:preActorGithubEnvironment(process.env),encoding:"utf8",timeout:30000,maxBuffer:2*1024*1024,stdio:["pipe","pipe","pipe"]});
  if(r.status!==0)hold("GH_REQUEST_UNVERIFIED_NO_RETRY");
  try{return JSON.parse(r.stdout);}catch{hold("GH_JSON");}
 };
 try{
  if(process.argv.length!==4)hold("ARGUMENTS");
  const out=await runPreActorDiagnosticOwner(process.argv[2],process.argv[3],{gh,runDayIndex});
  console.log(JSON.stringify(out));if(out.status!=="PRE_ACTOR_DIAGNOSTIC_VERIFIED_NO_PROVIDER_NO_WRITES")process.exitCode=2;
 }catch(e){
  const reason=/^HOLD_P5B_PRE_ACTOR_DIAGNOSTIC_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_P5B_PRE_ACTOR_DIAGNOSTIC_REDACTED";
  const head=SHA(process.argv[2])?process.argv[2]:null;
  console.log(JSON.stringify({schema:"v39.phase5b.pre-actor-diagnostic-readback.v1",status:"PRE_ACTOR_DIAGNOSTIC_HOLD_NO_REPLAY",reason,
   reviewedMainSha:head,queryDigest:head&&[5,8].includes(runDayIndex)?preActorDiagnosticDigest(head,runDayIndex):null,runDayIndex:[5,8].includes(runDayIndex)?runDayIndex:null,runId:ID(e?.runId)?e.runId:null,
   workflowDispatches:e?.workflowDispatches===1?1:0,providerCalls:0,databaseWrites:0,variableWrites:0,secretChanges:0,
   actualSourcePrePostEvidence:false,phase6PaidGo:false}));process.exitCode=2;
 }
}
