import {RELEASE_REF} from "./uv022-release-branch.mjs";
import {resolveReviewedPostInventory} from "./uv022-post-supply-consumer.mjs";
import {scientificReaderPlanMatches} from "./uv022-scientific-reader-contracts.mjs";
import {protectedUv022WorkflowRefApproved} from "./uv022-branch-workflow-identity.mjs";
// Protected, nonpaid, read-only recovery of EXISTING signed detached POST.
// No provider, reservation, POST acquisition, signer, issuer, new scheduler,
// physical label or raw lifetime extension. Signed custody is required.
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {loadProtectedRolePlan,createProtectedRuntimePorts} from "../server/collection/protected-runtime.mjs";
import {createProductionDetachedPostRouteReader} from "../server/collection/signed-day.mjs";
import {createProductionDetachedPostRecoveryLane,readProductionDetachedPostCustodyCensus} from "../server/collection/production.mjs";
import {discoverReviewedPostRecoveryReferences} from "./uv022-branch-post-current-run-review.mjs";
import {readBranchPinnedSignedSourceTrust} from "./uv022-branch-source-runtime.mjs";
import {projectPostArchiveTrust} from "./uv022-post-archive-scope.mjs";
const REF=RELEASE_REF;
const WF="HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@"+REF;
export const POST_RECOVER_CONFIRM="UV022_RECOVER_SIGNED_DETACHED_POST_NO_PROVIDER";
const sha64=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const sha40=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const hash=b=>createHash("sha256").update(b).digest("hex");
const need=(x,c)=>{if(!x)throw Error("UV022_BRANCH_POST_RECOVER_"+c)};
const bytes=(b,max)=>{need(typeof b==="string"&&b.length>=16&&b.length<=max*2&&/^[A-Za-z0-9+/]+={0,2}$/.test(b),"BYTES");const v=Buffer.from(b,"base64");need(v.length>12&&v.length<=max&&v.toString("base64")===b,"ENCODING");return v};
export const protectedPostRecoveryHost=(e,code)=>!!e&&sha40(code)&&
 e.GITHUB_ACTIONS==="true"&&e.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&
 e.GITHUB_REF===REF&&protectedUv022WorkflowRefApproved(e,WF)&&
 e.GITHUB_JOB==="protected-branch-detached-post-recovery"&&
 e.GITHUB_EVENT_NAME==="workflow_dispatch"&&e.GITHUB_RUN_ATTEMPT==="1"&&
 /^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??"")&&e.GITHUB_SHA===code&&
 e.UV022_BRANCH_POST_RECOVERY_CONFIRM===POST_RECOVER_CONFIRM&&
 e.V39_P5_POST_APPROVED_CODE_SHA===code&&
 ["P6_PHASE7_POST_RECOVERY_APPROVED","P6_PRIVATE_POST_STORED_REVIEW_APPROVED",
 "P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED",
 "P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED",
 "V39_PHASE5_FREEZE_SIGNED","V39_PHASE5_SOURCE_RIGHTS_APPROVED"]
 .every(k=>e[k]==="1")&&e.ADB_AUTO_COLLECT==="0"&&
 e.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&
 !["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY",
 "AERODATABOX_WEBHOOK_SECRET","RAPIDAPI_KEY","GH_TOKEN","GITHUB_TOKEN",
 "P5_V39_OTHER_REST_REVIEW_DATABASE_URL",
 "P5_V39_OTHER_REST_RESERVE_DATABASE_URL","P6_PRIVATE_PUBLISHER_DATABASE_URL",
 "P5_V39_PRE_DATABASE_URL","P5_V39_PREPARE_DATABASE_URL","P6_PRIVATE_POST_REVIEWER_KEY_BASE64"].some(k=>e[k]);
// The input is ONLY a list of locators. Their source rights, external
// Ed25519 signed review, original retention and DB bytes must separately
// pass the existing native route reader. No locally minted "approval".
export function readPostRecoveryRefs(e,code,trust){
 need(protectedPostRecoveryHost(e,code),"HOST");
 const b=bytes(e.UV022_POST_RECOVERY_REFERENCES_BASE64,80000);
 need(sha64(e.UV022_POST_RECOVERY_REFERENCES_SHA256)&&
   hash(b)===e.UV022_POST_RECOVERY_REFERENCES_SHA256,"LOCATOR_PIN");
 let o;try{o=JSON.parse(b.toString("utf8"))}catch{need(false,"LOCATOR_JSON")}
 need(o&&typeof o==="object"&&!Array.isArray(o)&&
  Object.keys(o).sort().join("|")==="entries|manifestSha256|reviewedCodeSha|rightsSha256|schema"&&
  o.schema==="v39.uv022.detached-post-recovery-locators.v1"&&
  o.reviewedCodeSha===code&&o.manifestSha256===trust?.manifestSha256&&
  o.rightsSha256===trust?.rightsSha256&&Array.isArray(o.entries)&&
  o.entries.length>0&&o.entries.length<=20,"LOCATOR_SCOPE");
 const seen=new Set();
 for(const r of o.entries){
  need(r&&typeof r==="object"&&!Array.isArray(r)&&
   Object.keys(r).sort().join("|")==="githubRunId|requestSha256|runDayIndex|trust"&&
   Number.isSafeInteger(r.runDayIndex)&&r.runDayIndex>=1&&r.runDayIndex<=31&&
   sha64(r.requestSha256)&&/^[1-9][0-9]{4,24}$/.test(r.githubRunId??"")&&
   r.trust?.pins?.expectedReviewedCodeSha===code&&
   r.trust.pins.expectedManifestSha256===trust.manifestSha256&&
   r.trust.pins.expectedSourceRightsSha256===trust.rightsSha256&&
   r.trust.pins.independentDetachedGeometryReviewApproved===true&&
   !seen.has(r.requestSha256),"LOCATOR_ENTRY");
  seen.add(r.requestSha256);
 }
 return structuredClone(o.entries);
}
export const postRecoveryExitCode=r=>{
 if(r?.paidGo!==false||r.providerCalls!==0||r.databaseWrites!==0||
  !Number.isSafeInteger(r.selected)||r.selected<0||
  !Number.isSafeInteger(r.processed)||r.processed<0||r.processed>r.selected||
  !Number.isSafeInteger(r.rejected)||r.rejected!==0||
  !Number.isSafeInteger(r.unverified)||r.unverified!==0)return 2;
 return ["POST_RECOVERY_TICK_COMPLETE","POST_RECOVERY_AWAITING_DUE","NO_DUE_WORK"].includes(r.status)?0:2;
};
export async function runProtectedBranchPostRecovery(e=process.env){
 need(e===process.env,"PROCESS");
 const code=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",
  stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 need(protectedPostRecoveryHost(e,code),"HOST");
 const keys=["GITHUB_REF","GITHUB_WORKFLOW_REF","GITHUB_JOB","GITHUB_SHA","GITHUB_RUN_ID",
  "GITHUB_RUN_ATTEMPT","UV022_BRANCH_POST_RECOVERY_CONFIRM",
  "V39_P5_POST_APPROVED_CODE_SHA","P6_PHASE7_POST_RECOVERY_APPROVED",
  "P6_PRIVATE_POST_STORED_REVIEW_APPROVED",
  "P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED",
  "P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED",
  "V39_PHASE5_FREEZE_SIGNED","V39_PHASE5_SOURCE_RIGHTS_APPROVED",
  "P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64","V39_P5_MANIFEST_SHA256",
  "V39_P5_RELEASE_SHA256","V39_P5_RIGHTS_SHA256",
  "UV022_POST_RECOVERY_REFERENCES_BASE64","UV022_POST_RECOVERY_REFERENCES_SHA256",
  "UV022_POST_REVIEWED_ROUTE_BASE64","UV022_POST_REVIEWED_ROUTE_SHA256","P6_PRIVATE_POST_REVIEWER_TRUST_BASE64",
  "UV022_PROTECTED_ROLE_PLAN_BASE64","UV022_PROTECTED_ROLE_PLAN_SHA256",
  "P6_PRIVATE_READER_DATABASE_URL","V39_P5_SOURCE_DATABASE_URL"];
 const pins=keys.map(k=>e[k]),stable=()=>protectedPostRecoveryHost(e,code)&&
  keys.every((k,i)=>e[k]===pins[i]);
 const trust=projectPostArchiveTrust(readBranchPinnedSignedSourceTrust(e,code),e,code);
 const legacy=!!(e.UV022_POST_RECOVERY_REFERENCES_BASE64||e.UV022_POST_RECOVERY_REFERENCES_SHA256);
 // Existing explicit references retain precedence; invalid packages fail closed.
 let references=legacy?readPostRecoveryRefs(e,code,trust):null;
 const raw=bytes(e.UV022_PROTECTED_ROLE_PLAN_BASE64,262144);
 need(sha64(e.UV022_PROTECTED_ROLE_PLAN_SHA256)&&
  hash(raw)===e.UV022_PROTECTED_ROLE_PLAN_SHA256,"ROLE_PIN");
 const plan=loadProtectedRolePlan(raw,e.UV022_PROTECTED_ROLE_PLAN_SHA256);
 need(plan.reviewedCodeSha===code&&plan.roles.DAY_READER&&plan.roles.SOURCE_READ&&
  plan.roles.DAY_READER.databaseUrlEnv==="P6_PRIVATE_READER_DATABASE_URL"&&
  plan.roles.DAY_READER.expectedLogin===trust.expectedReaderSessionLogin&&
  plan.roles.SOURCE_READ.databaseUrlEnv==="V39_P5_SOURCE_DATABASE_URL"&&(legacy||scientificReaderPlanMatches(plan,"POST_CENSUS"))&&
  !!e.P6_PRIVATE_READER_DATABASE_URL&&!!e.V39_P5_SOURCE_DATABASE_URL&&stable(),"ROLES");
 const ports=createProtectedRuntimePorts({plan,actualCodeSha:code,env:{
  P6_PRIVATE_READER_DATABASE_URL:e.P6_PRIVATE_READER_DATABASE_URL,
  V39_P5_SOURCE_DATABASE_URL:e.V39_P5_SOURCE_DATABASE_URL}});
 const controller=new AbortController(),abort=()=>controller.abort();
 const timer=setTimeout(abort,180000);
 process.once("SIGINT",abort);process.once("SIGTERM",abort);
 try{
  const admitted=async()=>!controller.signal.aborted&&stable()&&
   await ports.commission(["DAY_READER","SOURCE_READ",...(legacy?[]:["POST_CENSUS"])])===true&&
   !controller.signal.aborted&&stable();
  need(await admitted(),"ROLE_COMMISSION");
  let census=null;
  if(!legacy){
   const resolved=await resolveReviewedPostInventory({env:e,code,trust,pool:ports.get("DAY_READER"),signal:controller.signal,assertCommissioned:admitted});
   census=await discoverReviewedPostRecoveryReferences({env:resolved,code,trust,observedAtUtc:new Date().toISOString(),assertCommissioned:admitted,signal:controller.signal,
    readCensus:({input,trust})=>readProductionDetachedPostCustodyCensus({input,trust,sourcePool:ports.get("POST_CENSUS"),assertCommissioned:admitted,signal:controller.signal})});
   references=census.privateReferences;
   need(await admitted(),"CENSUS_SCOPE_DRIFT");
   if(!references.length)return Object.freeze({status:census.unverified||census.expired||census.missingClosed?"POST_RECOVERY_CENSUS_INCOMPLETE":"NO_DUE_WORK",selected:0,processed:0,rejected:0,unverified:census.unverified+census.expired+census.missingClosed,providerCalls:0,databaseWrites:0,paidGo:false,scientificPostLabelVerified:false,census:{...census}});
  }
  const reader=createProductionDetachedPostRouteReader({
   pool:ports.get("DAY_READER"),trust,references,mode:"RECOVER"});
  const lane=createProductionDetachedPostRecoveryLane({
   readReviewedRoutes:reader,sourcePool:ports.get("SOURCE_READ"),
   assertCommissioned:admitted,signal:controller.signal,
   intervalMs:1000,limit:Math.min(12,references.length)});
  const r=await lane.tick();
  need(stable(),"SCOPE_DRIFT_NO_REPLAY");
  return Object.freeze({...r,...(census?{census:{...census},status:census.unverified||census.expired||census.missingClosed?"POST_RECOVERY_CENSUS_INCOMPLETE":r.status,unverified:r.unverified+census.unverified+census.expired+census.missingClosed}:{}),paidGo:false,scientificPostLabelVerified:false});
 }finally{
  clearTimeout(timer);process.removeListener("SIGINT",abort);
  process.removeListener("SIGTERM",abort);await ports.close();
 }
}
async function main(){
 need(process.argv.length===3&&process.argv[2]==="--once","USAGE");
 const r=await runProtectedBranchPostRecovery();
 console.log(JSON.stringify(r));process.exitCode=postRecoveryExitCode(r);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 main().catch(()=>{console.error("UV022_BRANCH_POST_RECOVERY_REFUSED_NO_REPLAY");process.exitCode=2});
