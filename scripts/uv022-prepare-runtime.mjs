// Existing protected later-enrollment owner adapter. No new schedule,
// signer, raw SOURCE reader, PRE writer or independent approval.
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {loadProtectedRolePlan,createProtectedRuntimePorts} from "../server/collection/protected-runtime.mjs";
import {createProductionLaterPreLanes} from "../server/collection/signed-day.mjs";
import {summarizeRuntimeResult} from "../server/collection/runtime.mjs";
import {workerReceiptConcern,unresolvedWorkerStatus} from "../server/collection/worker.mjs";
const need=(ok,s)=>{if(!ok)throw Error("UV022_PREPARE_RUNTIME_"+s)};
const hash=b=>createHash("sha256").update(b).digest("hex");
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
export function protectedLaterEnrollmentHostApproved(e){
 return !!e&&e.GITHUB_ACTIONS==="true"&&e.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&e.GITHUB_REF==="refs/heads/main"&&
  e.GITHUB_WORKFLOW_REF==="HKcode22/ReplitTranvr/.github/workflows/phase6-private-later-enrollment.yml@refs/heads/main"&&e.GITHUB_JOB==="enroll-current-signed-day"&&
  e.GITHUB_RUN_ATTEMPT==="1"&&/^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??"")&&/^[a-f0-9]{40}$/.test(e.GITHUB_SHA??"")&&
  e.P6_PRIVATE_LATER_ENROLL_ENTRYPOINT==="1"&&e.P6_PRIVATE_LATER_ENROLL_ENABLED==="1"&&e.P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED==="1"&&!e.P6_PRIVATE_LATER_RUN_DAYS&&!e.P6_PRIVATE_T24_RUN_DAYS&&
  (e.GITHUB_EVENT_NAME==="schedule"&&e.P5_CD_GH_PREPARE_PRIVATE_DAY_CONFIRM==="REGISTER_CURRENT_SIGNED_LATER_DAY_NO_PROVIDER"||
   e.GITHUB_EVENT_NAME==="workflow_dispatch"&&e.P5_CD_GH_PREPARE_PRIVATE_DAY_CONFIRM==="ENROLL_DUE_CURRENT_SIGNED_LATER_NO_PROVIDER")&&
  e.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&
  e.ADB_AUTO_COLLECT==="0"&&e.P5_CD_GH_PRE_STOP==="0"&&e.P5_CD_GH_PREPARE_ARMED==="1"&&e.P5_CD_GH_PRE_ARMED==="1"&&
  !["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY","RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET","V39_P5_SOURCE_DATABASE_URL","P5_V39_PRE_DATABASE_URL","P5_V39_T24_WITNESS_DATABASE_URL","P6_PRIVATE_PUBLISHER_DATABASE_URL","P5_V39_OTHER_REST_REVIEW_DATABASE_URL","P5_V39_OTHER_REST_RESERVE_DATABASE_URL"].some(k=>e[k]);
}
export function loadUv022EnrollmentCalendar(env,read=readFileSync){
 const wire=env.P6_NONPAID_DAILY_POLICY_BASE64;
 need(typeof wire==="string"&&wire.length<=46668&&/^[A-Za-z0-9+/]+={0,2}$/.test(wire)&&sha(env.P6_NONPAID_DAILY_POLICY_SHA256),"CALENDAR_PIN");
 const policyBytes=Buffer.from(wire,"base64");need(policyBytes.toString("base64")===wire&&hash(policyBytes)===env.P6_NONPAID_DAILY_POLICY_SHA256,"CALENDAR_BYTES");
 const policy=JSON.parse(policyBytes.toString("utf8"));
 need(Array.isArray(policy.dayPlanSha256s)&&policy.dayPlanSha256s.length===31&&policy.dayPlanSha256s.every((d,i)=>d?.runDayIndex===i+1&&sha(d.sha256)),"CALENDAR_DAYS");
 const dayPlans=policy.dayPlanSha256s.map(d=>{
  const bytes=read("data-collection/phase5/planning/phase6-source-day-"+String(d.runDayIndex).padStart(2,"0")+".json");
  need(Buffer.isBuffer(bytes)&&bytes.length>=100&&bytes.length<=500000&&hash(bytes)===d.sha256,"CALENDAR_DAY_PIN");
  return bytes;
 });
 return {policyBytes,policySha256:env.P6_NONPAID_DAILY_POLICY_SHA256,dayPlans};
}
// A read-only role census can complete after STOP or the owner scope changes.
// The existing enrollment worker must not act on that stale admission.
export async function checkUv022EnrollmentAdmission({signal,scopeStillPinned,commission}){
 try{
  return !signal.aborted&&scopeStillPinned()===true&&await commission()===true&&
   !signal.aborted&&scopeStillPinned()===true;
 }catch{return false}
}
export function uv022PrepareExitCode(r){
 return ["ENROLLMENT_TICK_COMPLETE","NO_DUE_WORK"].includes(r?.status)&&!workerReceiptConcern(r)&&!unresolvedWorkerStatus(r.status)?0:2;
}
export async function runUv022CurrentLaterEnrollment(env,ctx){
 need(env===process.env&&protectedLaterEnrollmentHostApproved(env)&&ctx?.calendar&&ctx.runDayIndices?.length===0&&ctx.scoped?.gate?.stop===false,"PROTECTED_OWNER");
 const code=env.GITHUB_SHA;
 need(execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim()===code,"EXECUTABLE_DRIFT");
 const g=ctx.scoped.gate,t=ctx.trust;
 need(g.approvedCodeSha===t?.reviewedCodeSha&&g.manifestSha256===t.manifestSha256&&g.rightsSha256===t.rightsSha256&&ctx.readerUrl===env.P6_PRIVATE_READER_DATABASE_URL&&ctx.scoped.databaseUrl===env.P5_V39_PREPARE_DATABASE_URL,"OWNER_SCOPE");
 const scope={approvedCodeSha:g.approvedCodeSha,manifestSha256:g.manifestSha256,rightsSha256:g.rightsSha256,...(g.independentlyApprovedStandaloneProtocolSha256?{independentlyApprovedStandaloneProtocolSha256:g.independentlyApprovedStandaloneProtocolSha256}:{}),...(g.conditionalPreScope?{conditionalPreScope:g.conditionalPreScope}:{})};
 const calendar=loadUv022EnrollmentCalendar(env);
 const wire=env.UV022_PROTECTED_ROLE_PLAN_BASE64;
 need(typeof wire==="string"&&wire.length<=350000&&sha(env.UV022_PROTECTED_ROLE_PLAN_SHA256),"ROLE_PLAN");
 const raw=Buffer.from(wire,"base64");need(raw.toString("base64")===wire,"ROLE_PLAN_ENCODING");
 const plan=loadProtectedRolePlan(raw,env.UV022_PROTECTED_ROLE_PLAN_SHA256),roles=plan.roles;
 need(plan.reviewedCodeSha===code&&roles.DAY_READER?.databaseUrlEnv==="P6_PRIVATE_READER_DATABASE_URL"&&roles.DAY_READER.expectedLogin===t.expectedReaderSessionLogin&&roles.PREPARE?.databaseUrlEnv==="P5_V39_PREPARE_DATABASE_URL","ROLE_SCOPE");
 const pinNames=["GITHUB_RUN_ID","GITHUB_SHA","GITHUB_WORKFLOW_REF","GITHUB_EVENT_NAME",
  "P6_PRIVATE_READER_DATABASE_URL","P5_V39_PREPARE_DATABASE_URL",
  "UV022_PROTECTED_ROLE_PLAN_BASE64","UV022_PROTECTED_ROLE_PLAN_SHA256",
  "P6_NONPAID_DAILY_POLICY_BASE64","P6_NONPAID_DAILY_POLICY_SHA256"];
 const pinned=pinNames.map(k=>env[k]);
 const ports=createProtectedRuntimePorts({plan,actualCodeSha:code,env:{P6_PRIVATE_READER_DATABASE_URL:env.P6_PRIVATE_READER_DATABASE_URL,P5_V39_PREPARE_DATABASE_URL:env.P5_V39_PREPARE_DATABASE_URL}});
 const controller=new AbortController(),stop=()=>controller.abort();
 process.once("SIGTERM",stop);process.once("SIGINT",stop);
 try{
  const assertEnrollmentCommissioned=()=>checkUv022EnrollmentAdmission({signal:controller.signal,
   scopeStillPinned:()=>protectedLaterEnrollmentHostApproved(env)&&pinNames.every((k,i)=>env[k]===pinned[i]),
   commission:()=>ports.commission(["DAY_READER","PREPARE"])});
  // Verify role plans before signed-reader access; ENSURE independently
  // checks actual catalog, original, rights, cutoff and exact task identity.
  if(!await assertEnrollmentCommissioned())return {status:"ENROLLMENT_COMMISSIONING_REQUIRED",providerCalls:0,scientificPreVerified:false};
  const {PREPARE}=createProductionLaterPreLanes({readerPool:ports.get("DAY_READER"),preparePool:ports.get("PREPARE"),trust:t,scope,calendar,assertEnrollmentCommissioned,signal:controller.signal,prepareIntervalMs:1000},["PREPARE"]);
  return summarizeRuntimeResult("PREPARE",await PREPARE.tick());
 }finally{process.removeListener("SIGTERM",stop);process.removeListener("SIGINT",stop);await ports.close();}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 console.error("UV022_PREPARE_PROTECTED_OWNER_REQUIRED");process.exitCode=2;
}
