import {RELEASE_REF} from "./uv022-release-branch.mjs";
import {resolveReviewedPostInventory} from "./uv022-post-supply-consumer.mjs";
import {protectedUv022WorkflowRefApproved} from "./uv022-branch-workflow-identity.mjs";
// Protected clean-branch one-wake detached POST acquisition. No new cron,
// signer, grant, reviewer, provider or database; reuses the original V0083
// independently signed route archive and one-use physical reservation ledger.
// Configuring a locator NEVER authorizes a paid GET by itself.
import {createHash} from "node:crypto";
import {appendFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {loadProtectedRolePlan,createProtectedRuntimePorts} from "../server/collection/protected-runtime.mjs";
import {createProductionDetachedPostRouteReader} from "../server/collection/signed-day.mjs";
import {createProductionDetachedPostLane,createProductionHttpOutcomeSink} from "../server/collection/production.mjs";
import {readBranchPinnedSignedSourceTrust} from "./uv022-branch-source-runtime.mjs";
import {projectPostArchiveTrust} from "./uv022-post-archive-scope.mjs";
import {readSelectedPostReview} from "./uv022-post-selection-handoff.mjs";

const REF=RELEASE_REF;
const WF="HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@"+REF;
export const POST_ACQUIRE_CONFIRM="UV022_ACQUIRE_SIGNED_DETACHED_POST_ONE";
const fail=s=>{throw Error("UV022_BRANCH_POST_ACQUIRE_"+s)};
const need=(ok,s)=>{if(!ok)fail(s)};
const sha40=s=>typeof s==="string"&&/^[a-f0-9]{40}$/.test(s);
const sha64=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const hash=b=>createHash("sha256").update(b).digest("hex");
const forbidden=["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_WEBHOOK_SECRET","RAPIDAPI_KEY","GH_TOKEN","GITHUB_TOKEN",
 "P5_V39_PRE_DATABASE_URL","P5_V39_PREPARE_DATABASE_URL","P6_PRIVATE_PUBLISHER_DATABASE_URL",
 "P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64","P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64","P6_PRIVATE_POST_REVIEWER_KEY_BASE64"];
export function protectedPostAcquireHost(e,code){
 return !!e&&sha40(code)&&e.GITHUB_ACTIONS==="true"&&e.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&
 e.GITHUB_REF===REF&&protectedUv022WorkflowRefApproved(e,WF)&&
 e.GITHUB_JOB==="protected-branch-detached-post-acquire"&&e.GITHUB_EVENT_NAME==="workflow_dispatch"&&
 e.GITHUB_RUN_ATTEMPT==="1"&&/^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??"")&&
 e.GITHUB_SHA===code&&e.V39_P5_POST_APPROVED_CODE_SHA===code&&
 (e.UV022_POST_READINESS_PREFLIGHT_ONLY===undefined||e.UV022_POST_READINESS_PREFLIGHT_ONLY==="0")&&
 e.UV022_BRANCH_POST_ACQUIRE_CONFIRM===POST_ACQUIRE_CONFIRM&&
 ["V39_P5_SOURCE_OWNER_APPROVED","V39_PHASE5_FREEZE_SIGNED","V39_PHASE5_SOURCE_RIGHTS_APPROVED",
 "V39_P5_SEVEN_REST_BUDGET_SIGNED","V39_P5_REST_UNIT_PRICE_APPROVED",
 "V39_P5_SOURCE_DB_ROLE_REVIEWED","V39_PHASE6_PROCESS_ARMED",
 "P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED","P6_PRIVATE_POST_STORED_REVIEW_APPROVED",
 "P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED"].every(k=>e[k]==="1")&&
 e.ADB_AUTO_COLLECT==="0"&&e.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&
 typeof e.AERODATABOX_API_KEY==="string"&&e.AERODATABOX_API_KEY.length>0&&
 forbidden.every(k=>!e[k]);
}
function bytes(encoded,max){
 need(typeof encoded==="string"&&encoded.length>=32&&encoded.length<=Math.ceil(max*4/3)+8&&/^[A-Za-z0-9+/]+={0,2}$/.test(encoded),"BYTES");
 const value=Buffer.from(encoded,"base64");
 need(value.length>=24&&value.length<=max&&value.toString("base64")===encoded,"ENCODING");
 return value;
}
// Only pre-existing independently signed routes for the actual GitHub run;
// this supplies locators, not a signature, review or original POST label.
// An archived prior-run route is usable by RECOVERY, never for a NEW GET.
export function readPostAcquireReferences(e,code,trust){
 need(protectedPostAcquireHost(e,code),"HOST");
 // S080: the protected publisher and paid child share the same current GitHub
 // run and independently signed review package. The run ID is assigned by
 // GitHub, never predicted in a static secret or minted by a signer. The
 // immediately preceding protected publisher step must read back the same
 // exact run-scoped archive before this worker reaches a paid reservation.
 if(e.UV022_POST_REVIEWED_ROUTE_BASE64!==undefined||e.UV022_POST_REVIEWED_ROUTE_SHA256!==undefined)
  return [readSelectedPostReview(e,code,trust).reference];
 // Historical read-only locator contract retained for prior offline tests
 // and isolated explicitly approved callers. The real protected workflow
 // now requires S080 publication first and exposes NO legacy locator.
 const raw=bytes(e.UV022_POST_ACQUIRE_REFERENCES_BASE64,80000);
 need(sha64(e.UV022_POST_ACQUIRE_REFERENCES_SHA256)&&hash(raw)===e.UV022_POST_ACQUIRE_REFERENCES_SHA256,"LOCATOR_PIN");
 let obj;try{obj=JSON.parse(raw.toString("utf8"))}catch{fail("LOCATOR_JSON")}
 need(obj&&typeof obj==="object"&&!Array.isArray(obj)&&
 Object.keys(obj).sort().join("|")==="entries|manifestSha256|reviewedCodeSha|rightsSha256|schema"&&
 obj.schema==="v39.uv022.detached-post-acquisition-locators.v1"&&obj.reviewedCodeSha===code&&
 obj.manifestSha256===trust?.manifestSha256&&obj.rightsSha256===trust?.rightsSha256&&
 Array.isArray(obj.entries)&&obj.entries.length===1,"LOCATOR_SCOPE");
 const r=obj.entries[0],pins=r?.trust?.pins;
 need(r&&typeof r==="object"&&!Array.isArray(r)&&
 Object.keys(r).sort().join("|")==="githubRunId|requestSha256|runDayIndex|trust"&&
 Number.isSafeInteger(r.runDayIndex)&&r.runDayIndex>=1&&r.runDayIndex<=31&&
 r.githubRunId===e.GITHUB_RUN_ID&&sha64(r.requestSha256)&&
 pins?.expectedReviewedCodeSha===code&&pins.expectedManifestSha256===trust.manifestSha256&&
 pins.expectedSourceRightsSha256===trust.rightsSha256&&
 pins.independentDetachedGeometryReviewApproved===true,"LOCATOR_ENTRY");
 return structuredClone(obj.entries);
}
export const POST_ACQUIRE_ROLE_ENVS=Object.freeze({
 DAY_READER:"P6_PRIVATE_READER_DATABASE_URL",
 SOURCE_WRITE:"V39_P5_SOURCE_DATABASE_URL",
 HTTP_RECEIPT_READER:"V39_P5_SOURCE_DATABASE_URL",
 POST_REVIEW:"P5_V39_OTHER_REST_REVIEW_DATABASE_URL",
 POST_RESERVE:"P5_V39_OTHER_REST_RESERVE_DATABASE_URL"
});
const required=Object.freeze(Object.keys(POST_ACQUIRE_ROLE_ENVS));
// An attempted POST child is not a clean protected wake merely because the
// native page scanner reached its final route. Count only independently
// captured originals or durable acknowledged non-200 HTTP receipts. Known
// holds, ambiguous reservations and unverified HTTP 200 must return red.
const countKnownHttp=counts=>{
 if(counts===undefined)return 0;
 if(!counts||Array.isArray(counts)||Object.getPrototypeOf(counts)!==Object.prototype||
    Object.keys(counts).length>96)return -1;
 let total=0;
 for(const [code,count] of Object.entries(counts)){
  const status=Number(code);
  if(!/^[1-5][0-9]{2}$/.test(code)||status===200||
     !Number.isSafeInteger(count)||count<=0||count>96)return -1;
  total+=count;
 }
 return total;
};
export const postAcquireExitCode=r=>{
 if(!r||!["NO_DUE_WORK","POST_ACQUISITION_AWAITING_DUE","POST_ACQUISITION_TICK_COMPLETE"].includes(r.status)||
 !Number.isSafeInteger(r.selected)||r.selected<0||r.selected>1||
 !Number.isSafeInteger(r.processed)||r.processed<0||r.processed>r.selected||
 (r.rejected??0)!==0||(r.unverified??0)!==0||
 (r.conflicts??0)!==0||(r.unacknowledgedOutcomes??0)!==0)return 2;
 if(r.status==="NO_DUE_WORK"&&r.selected!==0||
    r.status==="POST_ACQUISITION_AWAITING_DUE"&&r.processed!==0)return 2;
 if(r.processed>0){
  if(r.status!=="POST_ACQUISITION_TICK_COMPLETE"||
     ![r.captured,r.recoveredCaptures,r.http200Observed].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=r.processed)||
     r.captured!==r.http200Observed)return 2;
  const non200=countKnownHttp(r.non200HttpStatusCounts);
  const recoveredNon200=countKnownHttp(r.recoveredNon200HttpStatusCounts);
  if(non200<0||recoveredNon200<0||
     r.captured+r.recoveredCaptures+non200+recoveredNon200!==r.processed)return 2;
 }
 return 0;
};
// Only a NEW independently verified original advances automatic settlement.
export function postAcquireSettlementCandidate(r){
 return postAcquireExitCode(r)===0&&r.status==="POST_ACQUISITION_TICK_COMPLETE"&&r.selected===1&&r.processed===1&&r.captured===1&&r.http200Observed===1&&r.recoveredCaptures===0;
}
export async function runProtectedBranchPostAcquire(e=process.env){
 need(e===process.env,"PROCESS");
 const code=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 need(protectedPostAcquireHost(e,code),"HOST");
 const keys=["GITHUB_REF","GITHUB_WORKFLOW_REF","GITHUB_JOB","GITHUB_SHA","GITHUB_RUN_ID","GITHUB_RUN_ATTEMPT","UV022_POST_SAME_RUN_LIFECYCLE","RUNNER_TEMP",
  "UV022_BRANCH_POST_ACQUIRE_CONFIRM","V39_P5_POST_APPROVED_CODE_SHA","ADB_AUTO_COLLECT","AERODATABOX_API_KEY",
  "P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64","V39_P5_MANIFEST_SHA256","V39_P5_RELEASE_SHA256","V39_P5_RIGHTS_SHA256",
  "UV022_POST_ACQUIRE_REFERENCES_BASE64","UV022_POST_ACQUIRE_REFERENCES_SHA256",
  "UV022_POST_REVIEWED_ROUTE_BASE64","UV022_POST_REVIEWED_ROUTE_SHA256","P6_PRIVATE_POST_REVIEWER_TRUST_BASE64",
  "UV022_PROTECTED_ROLE_PLAN_BASE64","UV022_PROTECTED_ROLE_PLAN_SHA256",
  "P6_PRIVATE_READER_DATABASE_URL","V39_P5_SOURCE_DATABASE_URL",
  "P5_V39_OTHER_REST_REVIEW_DATABASE_URL","P5_V39_OTHER_REST_RESERVE_DATABASE_URL",
  "V39_P5_SOURCE_OWNER_APPROVED","V39_PHASE5_FREEZE_SIGNED","V39_PHASE5_SOURCE_RIGHTS_APPROVED",
  "V39_P5_SEVEN_REST_BUDGET_SIGNED","V39_P5_REST_UNIT_PRICE_APPROVED","V39_P5_SOURCE_DB_ROLE_REVIEWED",
  "V39_PHASE6_PROCESS_ARMED","P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED",
  "P6_PRIVATE_POST_STORED_REVIEW_APPROVED","P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED",...forbidden];
 const pinned=keys.map(k=>e[k]),stable=()=>protectedPostAcquireHost(e,code)&&keys.every((k,i)=>e[k]===pinned[i]);
 const trust=projectPostArchiveTrust(readBranchPinnedSignedSourceTrust(e,code),e,code);
 const planBytes=bytes(e.UV022_PROTECTED_ROLE_PLAN_BASE64,262144);
 need(sha64(e.UV022_PROTECTED_ROLE_PLAN_SHA256)&&hash(planBytes)===e.UV022_PROTECTED_ROLE_PLAN_SHA256,"PLAN_PIN");
 const plan=loadProtectedRolePlan(planBytes,e.UV022_PROTECTED_ROLE_PLAN_SHA256);
 const roleEnvs=POST_ACQUIRE_ROLE_ENVS;
 need(plan.reviewedCodeSha===code&&required.every(a=>plan.roles[a]?.databaseUrlEnv===roleEnvs[a])&&
 plan.roles.DAY_READER.expectedLogin===trust.expectedReaderSessionLogin&&
 [...new Set(Object.values(roleEnvs))].every(k=>typeof e[k]==="string"&&e[k].length>0)&&stable(),"ROLES");
 const roleEnv=Object.fromEntries([...new Set(Object.values(roleEnvs))].map(k=>[k,e[k]]));
 const ports=createProtectedRuntimePorts({plan,env:roleEnv,actualCodeSha:code});
 const controller=new AbortController(),abort=()=>controller.abort();
 const timer=setTimeout(abort,180000);
 process.once("SIGINT",abort);process.once("SIGTERM",abort);
 try{
  const signal=controller.signal;
  const admitted=async()=>!signal.aborted&&stable()&&await ports.commission(required)===true&&!signal.aborted&&stable();
  need(await admitted(),"ROLE_COMMISSION");
  const resolved=await resolveReviewedPostInventory({env:e,code,trust,pool:ports.get("DAY_READER"),signal,assertCommissioned:admitted});
  const references=readPostAcquireReferences(resolved,code,trust);
  need(await admitted(),"FINAL_ADMISSION");
  const source=ports.get("SOURCE_WRITE"),reserve=ports.get("POST_RESERVE");
  const reader=createProductionDetachedPostRouteReader({pool:ports.get("DAY_READER"),trust,
   references,mode:"ACQUIRE",githubRunId:e.GITHUB_RUN_ID});
  const receipt=createProductionHttpOutcomeSink({kind:"POST",writerPool:reserve,
   readerPool:ports.get("HTTP_RECEIPT_READER"),assertCommissioned:admitted});
  const lane=createProductionDetachedPostLane({readReviewedRoutes:reader,sourcePool:source,
   reviewPool:ports.get("POST_REVIEW"),reservePool:reserve,credential:e.AERODATABOX_API_KEY,
   assertCommissioned:admitted,liveAdmission:admitted,recordOutcomeOnce:receipt,
   signal,intervalMs:1000,limit:1,parallelism:1,githubRunId:e.GITHUB_RUN_ID});
  const result=await lane.tick();
  need(stable(),"SCOPE_DRIFT_NO_REPLAY");
  return Object.freeze(result);
 }finally{
  clearTimeout(timer);process.removeListener("SIGINT",abort);
  process.removeListener("SIGTERM",abort);await ports.close();
 }
}
async function main(){
 need(process.argv.length===3&&process.argv[2]==="--once","USAGE");
 const result=await runProtectedBranchPostAcquire();
 // Fixed allowlist: never output provider bodies, private route geometry,
 // reviewer keys, source/role DSNs, reservation identifiers or flight rows.
 const out={status:result.status};
 for(const k of ["selected","processed","captured","recoveredCaptures","http200Observed",
 "rejected","unverified","expired","conflicts","unacknowledgedOutcomes"])
  if(Number.isSafeInteger(result[k])&&result[k]>=0)out[k]=result[k];
 console.log(JSON.stringify({...out,scientificAcceptance:false}));
 process.exitCode=postAcquireExitCode(result);
 if(process.env.UV022_POST_SAME_RUN_LIFECYCLE==="1"&&process.exitCode===0){
  need(typeof process.env.GITHUB_OUTPUT==="string"&&process.env.GITHUB_OUTPUT.length>0,"LIFECYCLE_OUTPUT");
  appendFileSync(process.env.GITHUB_OUTPUT,"settlement_candidate="+postAcquireSettlementCandidate(result)+"\n");
 }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 main().catch(()=>{console.error("UV022_BRANCH_POST_ACQUIRE_HELD_NO_REPLAY");process.exitCode=2});
