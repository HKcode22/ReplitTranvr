// Existing protected later-enrollment owner adapter. No new schedule,
// signer, raw SOURCE reader, PRE writer or independent approval.
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {createRestrictedRolePool} from "../server/collection/roles.mjs";
import {createProductionLaterPreLanes} from "../server/collection/signed-day.mjs";
import {summarizeRuntimeResult} from "../server/collection/runtime.mjs";
import {workerReceiptConcern,unresolvedWorkerStatus} from "../server/collection/worker.mjs";
const need=(ok,s)=>{if(!ok)throw Error("UV022_PREPARE_RUNTIME_"+s)};
const hash=b=>createHash("sha256").update(b).digest("hex");
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
export function protectedMainLaterEnrollmentHostApproved(e){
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
// The branch's existing default-registered workflow may run the original
// nonpaid PREPARE logic under its own scoped protected child. No schedule,
// main ref spoof, provider key, arbitrary day selection or second approval.
// Reuse the original independently signed no-provider enrollment scope
// when paid Phase6 is STOPPED. This is not a new review or blanket paid GO.
// No approval is inferred from a daily-policy digest alone.
export function existingBranchPrepareModeApproved(e){
 if(e?.V39_PHASE6_PROCESS_ARMED==="1")return true;
 if(e?.V39_PHASE6_PROCESS_ARMED!=="0"||e.P5_CD_GH_PRE_MODE!=="PHASE6_APPROVED")return false;
 const digest=e.P6_NONPAID_DAILY_POLICY_SHA256,code=e.GITHUB_SHA,
  approval=e.P6_INDEPENDENT_NONPAID_PRE_APPROVAL;
 if(!sha(digest)||!/^[a-f0-9]{40}$/.test(code??"")||typeof approval!=="string")return false;
 const commitment=hash(JSON.stringify({schema:"v39.phase5b.conditional-derived-policy-commitment.v1",
  kind:"daily",side:"successor",digest}));
 return ["v39.nonpaid-pre-enroll.v1:"+code+":"+digest,
  "v39.nonpaid-pre-preservation.v1:"+code+":"+digest,
  "v39.nonpaid-pre-enroll.commitment.v1:"+code+":"+commitment,
  "v39.nonpaid-pre-preservation.commitment.v1:"+code+":"+commitment,
  "v39.nonpaid-pre-enroll.commitment.v2:"+commitment,
  "v39.nonpaid-pre-preservation.commitment.v2:"+commitment].includes(approval);
}
export function protectedBranchLaterEnrollmentHostApproved(e){
 return !!e&&e.GITHUB_ACTIONS==="true"&&e.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&
  e.GITHUB_REF==="refs/heads/phase6b/uv022-clean-restart"&&
  e.GITHUB_WORKFLOW_REF==="HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/phase6b/uv022-clean-restart"&&
  e.GITHUB_JOB==="protected-branch-current-pre-enrollment"&&
  e.GITHUB_EVENT_NAME==="workflow_dispatch"&&
  e.GITHUB_RUN_ATTEMPT==="1"&&/^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??"")&&
  /^[a-f0-9]{40}$/.test(e.GITHUB_SHA??"")&&
  e.UV022_BRANCH_PREPARE_CONFIRM==="UV022_ENROLL_DUE_CURRENT_SIGNED_LATER_NO_PROVIDER"&&
  e.P6_PRIVATE_LATER_ENROLL_ENTRYPOINT==="1"&&e.P6_PRIVATE_LATER_ENROLL_ENABLED==="1"&&
  e.P5_CD_GH_PREPARE_PRIVATE_DAY_CONFIRM==="ENROLL_DUE_CURRENT_SIGNED_LATER_NO_PROVIDER"&&
  e.P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED==="1"&&
  e.P5_CD_GH_PREPARE_ARMED==="1"&&e.P5_CD_GH_PRE_ARMED==="1"&&
  e.P5_CD_GH_PRE_STOP==="0"&&existingBranchPrepareModeApproved(e)&&
  e.V39_PHASE5_FREEZE_SIGNED==="1"&&
  e.V39_PHASE5_SOURCE_RIGHTS_APPROVED==="1"&&
  e.P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED==="1"&&
  e.P5_CD_GH_PRE_APPROVED_CODE_SHA===e.GITHUB_SHA&&
  e.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&e.ADB_AUTO_COLLECT==="0"&&
  !e.P6_PRIVATE_LATER_RUN_DAYS&&!e.P6_PRIVATE_T24_RUN_DAYS&&
  !["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY",
    "RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET","V39_P5_SOURCE_DATABASE_URL",
    "P5_V39_PRE_DATABASE_URL","P5_V39_T24_WITNESS_DATABASE_URL",
    "P6_PRIVATE_PUBLISHER_DATABASE_URL","P5_V39_OTHER_REST_REVIEW_DATABASE_URL",
    "P5_V39_OTHER_REST_RESERVE_DATABASE_URL","GH_TOKEN","GITHUB_TOKEN"].some(k=>e[k]);
}
export const protectedLaterEnrollmentHostApproved=e=>
 protectedMainLaterEnrollmentHostApproved(e)||protectedBranchLaterEnrollmentHostApproved(e);
export function loadUv022EnrollmentCalendar(env,read=readFileSync){
 const wire=env.P6_NONPAID_DAILY_POLICY_BASE64;
 need(typeof wire==="string"&&wire.length<=46668&&/^[A-Za-z0-9+/]+={0,2}$/.test(wire)&&sha(env.P6_NONPAID_DAILY_POLICY_SHA256),"CALENDAR_PIN");
 const policyBytes=Buffer.from(wire,"base64");need(policyBytes.toString("base64")===wire&&hash(policyBytes)===env.P6_NONPAID_DAILY_POLICY_SHA256,"CALENDAR_BYTES");
 const policy=JSON.parse(policyBytes.toString("utf8"));
 need(Array.isArray(policy.dayPlanSha256s)&&policy.dayPlanSha256s.length===31&&policy.dayPlanSha256s.every((d,i)=>d?.runDayIndex===i+1&&sha(d.sha256)),"CALENDAR_DAYS");
 // On the clean restart branch the old main branch's original 31 files
 // are not checked out. The already authenticated owner may pass the
 // original raw day bytes instead, with the *same* independently pinned
 // SHA256 policy. No second calendar, copied signer, DB or network fetch.
 // Never silently reconstruct a missing old cohort or recompute the draw.
 const embedded=Array.isArray(read);
 need(embedded?read.length===31:typeof read==="function","CALENDAR_SOURCE");
 const dayPlans=policy.dayPlanSha256s.map(d=>{
  const original=embedded?read[d.runDayIndex-1]:
   read("data-collection/phase5/planning/phase6-source-day-"+String(d.runDayIndex).padStart(2,"0")+".json");
  need(Buffer.isBuffer(original)&&original.length>=100&&original.length<=500000,"CALENDAR_DAY_PIN");
  // Never retain caller-owned mutable day-plan bytes after SHA validation.
  // The operation uses a detached snapshot even if the supervising owner
  // mutates or releases its input buffers while admission awaits a checkout.
  const bytes=Buffer.from(original);
  need(hash(bytes)===d.sha256,"CALENDAR_DAY_PIN");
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
// The native enrollment owner already authenticates this exact credential
// pair and the stable reader trust. Derive the connection-local endpoint
// binding from those admitted URLs; it is not an independently issued
// approval or a new secret. The existing SQL reader and ENSURE writer
// verify their own catalog/ACL/clock contracts before touching data.
export function createUv022AdmittedEnrollmentPools(ctx){
 const readerUrl=ctx?.readerUrl,prepareUrl=ctx?.scoped?.databaseUrl;
 let a,z;
 try{a=new URL(readerUrl);z=new URL(prepareUrl)}catch{throw Error("UV022_PREPARE_RUNTIME_OWNER_SCOPE")}
 // Match the exact *already admitted* host, port AND database. The
 // existing restricted pool validates session TLS, actual login, role
 // membership, ACL and the same SHA256 endpoint pin. Replit-managed
 // PostgreSQL does not promise Neon DNS or a database named "neondb".
 // The path remains an immutable equality boundary, not a second
 // operator-issued endpoint approval or a generic DATABASE_URL fallback.
 const endpoint=u=>{
  const db=u.pathname.slice(1),host=u.hostname.toLowerCase();
  if(!["postgres:","postgresql:"].includes(u.protocol)||
   !/^[a-z_][a-z0-9_-]{0,62}$/i.test(db)||u.pathname!=="/"+db||
   !/^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?$/.test(host)||
   host.includes("..")||host==="localhost"||
   /(?:^|[.-])pooler(?:[.-]|$)/.test(host)||
   /^(?:[0-9]{1,3}\\.){3}[0-9]{1,3}$/.test(host)||
   u.hash||(u.port!==""&&u.port!=="5432"))return null;
  return u.host.toLowerCase()+u.pathname;
 };
 need(endpoint(a)!==null&&endpoint(a)===endpoint(z),"OWNER_ENDPOINT");
 // Exact original restricted login identity is checked by the pool.
 // Do not use DATABASE_URL, create a role or open a different endpoint.
 let readerPool,preparePool;
 try{
  readerPool=createRestrictedRolePool({actor:"PRIVATE_READER",expectedLogin:ctx.trust.expectedReaderSessionLogin,raw:readerUrl,endpointSha256:hash(endpoint(a)),maxConnections:1});
  preparePool=createRestrictedRolePool({actor:"PREPARE",raw:prepareUrl,endpointSha256:hash(endpoint(z)),maxConnections:1});
 }catch(e){if(readerPool)void readerPool.end().catch(()=>{});throw e}
 return Object.freeze({readerPool,preparePool,close:()=>Promise.allSettled([readerPool.end(),preparePool.end()])});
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
 // Original main-file read remains supported for the existing owner,
 // while a branch-owned caller can project those very same signed and
 // hashed raw day bytes from its reviewed read-only source.
 const calendar=loadUv022EnrollmentCalendar(env,ctx.calendar.dayPlans??readFileSync);
 const pinNames=["GITHUB_RUN_ID","GITHUB_SHA","GITHUB_WORKFLOW_REF","GITHUB_EVENT_NAME",
  "P6_PRIVATE_READER_DATABASE_URL","P5_V39_PREPARE_DATABASE_URL",
  "P6_NONPAID_DAILY_POLICY_BASE64","P6_NONPAID_DAILY_POLICY_SHA256"];
 const pinned=pinNames.map(k=>env[k]);
 const ports=createUv022AdmittedEnrollmentPools(ctx);
 const controller=new AbortController(),stop=()=>controller.abort();
 process.once("SIGTERM",stop);process.once("SIGINT",stop);
 try{
  // This callback checks the original owner/STOP admission, not a claim
  // that a database role has been inspected. The reader and writer perform
  // their actual SQL catalog checks in the operation, once per checkout.
  const assertEnrollmentCommissioned=async()=>!controller.signal.aborted&&protectedLaterEnrollmentHostApproved(env)&&pinNames.every((k,i)=>env[k]===pinned[i]);
  if(!await assertEnrollmentCommissioned())return {status:"ENROLLMENT_COMMISSIONING_REQUIRED",providerCalls:0,scientificPreVerified:false};
  const {PREPARE}=createProductionLaterPreLanes({readerPool:ports.readerPool,preparePool:ports.preparePool,trust:t,scope,calendar,assertEnrollmentCommissioned,signal:controller.signal,prepareIntervalMs:1000},["PREPARE"]);
  return summarizeRuntimeResult("PREPARE",await PREPARE.tick());
 }finally{process.removeListener("SIGTERM",stop);process.removeListener("SIGINT",stop);await ports.close();}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 console.error("UV022_PREPARE_PROTECTED_OWNER_REQUIRED");process.exitCode=2;
}
