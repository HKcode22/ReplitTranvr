/** Exact protected Day8 SOURCE candidate. No scheduler, owner DB session,
 * provider credential, automatic retry or publication/POST authorization. */
import pg from "pg";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {execFileSync} from "node:child_process";
import {admitHostedDay8DispatchScope,hostedDay8CustodyPorts,dispatchHostedDay8SourceOnce} from "./v39_phase5b_hosted_day8_dispatch_v39.mjs";
import {inspectDay8Plan} from "./v39_phase6_day08_plan_preflight.mjs";
import {PILOT_WORKFLOW} from "./v39_phase5b_prospective_source_pilot_owner.mjs";
import {admitP6RealPrivateSourceParentReadOnly,runP6RealPrivateSourceParentReadOnly} from "./v39_phase6_private_source_parent_readonly_v39.mjs";
import {readP6HostedBudgetCatalog} from "./v39_phase6_nonpaid_source_day_github_runtime_v39.mjs";
import {readHostedDay8T24Preservation} from "./v39_phase5b_hosted_t24_preservation_readonly.mjs";
import {checkedP6T24TlsUrl} from "./v39_phase6_private_t24_restartable_enrollment_v39.mjs";
const ROOT="https://api.github.com/repos/HKcode22/ReplitTranvr";
const WORKFLOW=".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml";
const hold=x=>{throw Error("HOLD_P6_HOSTED_DAY8_RUNTIME_"+x);};
export function hostedDay8SourceWindow(now=Date.now()){
 const windows=inspectDay8Plan().horizons.filter(x=>now>=Date.parse(x.prearmOpensUtc)&&now<Date.parse(x.prearmClosesUtc));
 if(windows.length>1)hold("OVERLAPPING_WINDOWS");
 return windows[0]??null;
}
export function admitHostedDay8SourceRuntime(e){
 const ctx=admitHostedDay8DispatchScope(e);
 if(e.P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED!=="1"||
 e.GITHUB_WORKFLOW_REF!=="HKcode22/ReplitTranvr/"+WORKFLOW+"@refs/heads/main"||
 e.GITHUB_WORKFLOW_SHA!==ctx.head||e.P6_PRIVATE_SOURCE_PARENT_RO_ENTRYPOINT||
 e.NODE_TLS_REJECT_UNAUTHORIZED==="0")hold("EXACT_PROTECTED_JOB");
 return ctx;
}
export function verifyHostedDay8Root(run,head,id){
 if(run?.id!==id||run.head_sha!==head||run.head_branch!=="main"||
 run.path!==WORKFLOW||run.event!=="workflow_dispatch"||run.run_attempt!==1||
 run.actor?.login!=="HKcode22"||run.triggering_actor?.login!=="HKcode22"||
 run.status!=="in_progress")hold("LIVE_GROUPED_WAKE");
}
export async function runHostedDay8SourceRuntime(e){
 const ctx=admitHostedDay8SourceRuntime(e);
 if(execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",timeout:5000}).trim()!==ctx.head)hold("CHECKOUT_DRIFT");
 const window=hostedDay8SourceWindow();
 if(!window)return {status:"OUTSIDE_ORIGINAL_SOURCE_PREARM_NO_DISPATCH",workflowDispatches:0,phase6PaidGo:false};
 const admitted=admitP6RealPrivateSourceParentReadOnly(e);
 const readerLogin=admitted.trust.expectedReaderSessionLogin,writerLogin=e.P6_PHASE7_PRIVATE_REVIEW_PUBLISHER_LOGIN;
 if(!/^phase6_private_publisher_login_[a-z0-9_]{6,50}$/.test(writerLogin??"")||writerLogin===readerLogin)hold("DISTINCT_RESTRICTED_WRITER");
 const sourceUrl=new URL(e.V39_P5_SOURCE_DATABASE_URL);
 const readerUrl=checkedP6T24TlsUrl(e.P6_PRIVATE_READER_DATABASE_URL,readerLogin,sourceUrl);
 const writerUrl=checkedP6T24TlsUrl(e.P6_PRIVATE_PUBLISHER_DATABASE_URL,writerLogin,readerUrl);
 if([readerUrl,writerUrl].some(u=>u.hostname.split(".")[0].endsWith("-pooler")))hold("DIRECT_RESTRICTED_SESSIONS");
 const headers={Accept:"application/vnd.github+json",Authorization:"Bearer "+admitted.ghToken,"X-GitHub-Api-Version":"2022-11-28"};
 const get=async path=>{
  const res=await fetch(ROOT+path,{headers,redirect:"error",signal:AbortSignal.timeout(12000)});
  if(!res.ok)hold("GITHUB_READ");return res.json();
 };
 const guard=async()=>{
  const main=await get("/git/ref/heads/main");if(main?.object?.sha!==ctx.head)hold("MAIN_DRIFT");
  verifyHostedDay8Root(await get("/actions/runs/"+ctx.parentRunId),ctx.head,ctx.parentRunId);
 };
 const submit=async(workflow,body)=>{
  if(workflow!==PILOT_WORKFLOW||body.ref!=="main")hold("SOURCE_ONLY");
  const res=await fetch(ROOT+"/actions/workflows/"+workflow+"/dispatches",{
   method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(12000)});
  if(res.status!==200)hold("DISPATCH_ACK_UNKNOWN_NO_REPLAY");return res.json();
 };
 const reader=new pg.Client({connectionString:readerUrl.toString(),connectionTimeoutMillis:8000,query_timeout:25000});
 const writer=new pg.Client({connectionString:writerUrl.toString(),connectionTimeoutMillis:8000,query_timeout:25000});
 try{
  await guard();
  await reader.connect();await reader.query("SET ROLE phase6_private_frozen_reader_v39");
  await writer.connect();await writer.query("SET ROLE phase6_private_frozen_publisher_v39");
  const ports={...hostedDay8CustodyPorts({reader,writer,...ctx,readerLogin,writerLogin}),now:Date.now,guard,submit};
  const own=await ports.readCustody("SOURCE:"+window.horizon);
  if(own.events.length)return {status:"ORIGINAL_DURABLE_CUSTODY_EXISTS_NO_REPLAY",workflowDispatches:0,acknowledgedCount:own.events.length-1,phase6PaidGo:false};
  let candidates,history;
  const observation=await runP6RealPrivateSourceParentReadOnly(e,{onHostedDay8Candidates:(c,h)=>{candidates=c;history=h;}});
  if(observation.hostedDay8Horizon!==window.horizon||!candidates)return {status:"NO_EXACT_ORIGINAL_SOURCE_PROPOSALS_NO_DISPATCH",workflowDispatches:0,phase6PaidGo:false};
  let t24;
  if(window.horizon!=="T-24h"){
   const custody=await ports.readCustody("SOURCE:T-24h");
   const runs=await Promise.all(custody.events.slice(1).map(x=>get("/actions/runs/"+x.childRunId)));
   const witness=await readHostedDay8T24Preservation(reader,{mainSha:ctx.head,readerLogin});
   t24={custody,runs,witness};
  }
  const budget=await readP6HostedBudgetCatalog(reader,{mainSha:ctx.head,readerLogin,ledgerRequested:true});
  const raw=readFileSync(e.RUNNER_TEMP+"/p6-day8-hosted-account.json","utf8");
  if(raw.length>20000)hold("ACCOUNT_RECEIPT_SIZE");
  const result=await dispatchHostedDay8SourceOnce(e,{observation,candidates,history,budget,account:JSON.parse(raw),t24},ports);
  return {status:result.status,workflowDispatches:result.workflowDispatches,acknowledgedCount:result.acknowledgedRunIds.length,phase6PaidGo:false};
 }finally{await Promise.allSettled([reader.end(),writer.end()]);}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(process.argv[2]==="--window"&&process.argv.length===3)console.log(hostedDay8SourceWindow()?"true":"false");
 else if(process.argv.length===2)runHostedDay8SourceRuntime(process.env).then(x=>{console.log(JSON.stringify(x));if(x.status.includes("UNKNOWN"))process.exitCode=2;}).catch(()=>{console.error("HOLD_P6_HOSTED_DAY8_RUNTIME_REDACTED_NO_REPLAY");process.exitCode=2;});
 else process.exitCode=2;
}
