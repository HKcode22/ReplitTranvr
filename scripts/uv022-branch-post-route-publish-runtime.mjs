import {RELEASE_REF} from "./uv022-release-branch.mjs";
import {resolveReviewedPostInventory} from "./uv022-post-supply-consumer.mjs";
import {protectedUv022WorkflowRefApproved} from "./uv022-branch-workflow-identity.mjs";
// S080: Standalone protected publisher step for ONE independently signed,
// owner-selected current-run detached POST physical route. It has no API
// key, source/POST reservation, signer private key or other paid authority.
// The subsequent step may acquire only after independent readback succeeds.
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {loadProtectedRolePlan,createProtectedRuntimePorts} from "../server/collection/protected-runtime.mjs";
import {createProductionDetachedPostRoutePublisher} from "../server/collection/signed-day.mjs";
import {readBranchPinnedSignedSourceTrust} from "./uv022-branch-source-runtime.mjs";
import {projectPostArchiveTrust} from "./uv022-post-archive-scope.mjs";
import {readSelectedPostReview} from "./uv022-post-selection-handoff.mjs";

const REF=RELEASE_REF;
const WF="HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@"+REF;
const CONFIRM="UV022_ACQUIRE_SIGNED_DETACHED_POST_ONE";
const roles=["DAY_READER","REVIEW_PUBLISHER"];
const forbidden=["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY","AERODATABOX_WEBHOOK_SECRET",
 "RAPIDAPI_KEY","GH_TOKEN","GITHUB_TOKEN","V39_P5_SOURCE_DATABASE_URL",
 "P5_V39_OTHER_REST_REVIEW_DATABASE_URL","P5_V39_OTHER_REST_RESERVE_DATABASE_URL",
 "P5_V39_PRE_DATABASE_URL","P5_V39_PREPARE_DATABASE_URL",
 "P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64","P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64","P6_PRIVATE_POST_REVIEWER_KEY_BASE64",
 "P6_PHASE7_PRE_READBACK_DATABASE_URL","P7_BUNDLE_READER_DATABASE_URL","P7_BUNDLE_WRITER_DATABASE_URL"];
const sha40=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const sha64=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const fail=s=>{throw Error("UV022_BRANCH_POST_PUBLISH_"+s)};
const need=(v,c)=>{if(!v)fail(c)};
export function protectedPostRoutePublisherHost(e,code){
 return !!e&&sha40(code)&&e.GITHUB_ACTIONS==="true"&&e.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&
 e.GITHUB_REF===REF&&protectedUv022WorkflowRefApproved(e,WF)&&
 e.GITHUB_JOB==="protected-branch-detached-post-acquire"&&e.GITHUB_EVENT_NAME==="workflow_dispatch"&&
 e.GITHUB_RUN_ATTEMPT==="1"&&/^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??"")&&
 e.GITHUB_SHA===code&&e.V39_P5_POST_APPROVED_CODE_SHA===code&&
 (e.UV022_POST_READINESS_PREFLIGHT_ONLY===undefined||e.UV022_POST_READINESS_PREFLIGHT_ONLY==="0")&&
 e.UV022_BRANCH_POST_ACQUIRE_CONFIRM===CONFIRM&&e.ADB_AUTO_COLLECT==="0"&&
 e.V39_PHASE5_FREEZE_SIGNED==="1"&&e.V39_PHASE5_SOURCE_RIGHTS_APPROVED==="1"&&
 e.P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED==="1"&&e.P6_PRIVATE_POST_STORED_REVIEW_APPROVED==="1"&&
 e.P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED==="1"&&e.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&
 forbidden.every(k=>!e[k]);
}
export function postRoutePublisherExitCode(x){
 return !!x&&["POST_ROUTE_COMMITTED_VERIFIED","POST_ROUTE_ALREADY_VERIFIED","POST_ROUTE_RECONCILED_VERIFIED"].includes(x.status)&&
 x.verified===true&&x.providerCalls===0&&
 x.insertAttempted===(x.status!=="POST_ROUTE_ALREADY_VERIFIED")&&
 x.commitAcknowledged===(x.status==="POST_ROUTE_COMMITTED_VERIFIED")?0:2;
}
export async function runProtectedBranchPostRoutePublication(e=process.env){
 need(e===process.env,"PROCESS");
 const code=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 need(protectedPostRoutePublisherHost(e,code),"HOST");
 const pinKeys=["GITHUB_REF","GITHUB_WORKFLOW_REF","GITHUB_JOB","GITHUB_SHA","GITHUB_RUN_ID","GITHUB_RUN_ATTEMPT","UV022_POST_SAME_RUN_LIFECYCLE","RUNNER_TEMP",
 "V39_P5_POST_APPROVED_CODE_SHA","UV022_BRANCH_POST_ACQUIRE_CONFIRM","ADB_AUTO_COLLECT",
 "V39_PHASE5_FREEZE_SIGNED","V39_PHASE5_SOURCE_RIGHTS_APPROVED",
 "P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED","P6_PRIVATE_POST_STORED_REVIEW_APPROVED",
 "P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED","P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64",
 "V39_P5_MANIFEST_SHA256","V39_P5_RELEASE_SHA256","V39_P5_RIGHTS_SHA256",
 "UV022_POST_REVIEWED_ROUTE_BASE64","UV022_POST_REVIEWED_ROUTE_SHA256","P6_PRIVATE_POST_REVIEWER_TRUST_BASE64",
 "UV022_PROTECTED_ROLE_PLAN_BASE64","UV022_PROTECTED_ROLE_PLAN_SHA256",
 "P6_PRIVATE_READER_DATABASE_URL","P6_PRIVATE_PUBLISHER_DATABASE_URL",...forbidden];
 const pins=pinKeys.map(k=>e[k]),stable=()=>protectedPostRoutePublisherHost(e,code)&&pinKeys.every((k,i)=>e[k]===pins[i]);
 const trust=projectPostArchiveTrust(readBranchPinnedSignedSourceTrust(e,code),e,code);
 const encoded=e.UV022_PROTECTED_ROLE_PLAN_BASE64,expected=e.UV022_PROTECTED_ROLE_PLAN_SHA256;
 need(typeof encoded==="string"&&encoded.length<350000&&sha64(expected),"ROLE_PLAN");
 const bytes=Buffer.from(encoded,"base64");
 need(bytes.length>=24&&bytes.length<=262144&&bytes.toString("base64")===encoded&&
 createHash("sha256").update(bytes).digest("hex")===expected,"ROLE_PIN");
 const plan=loadProtectedRolePlan(bytes,expected);
 const mapping={DAY_READER:"P6_PRIVATE_READER_DATABASE_URL",REVIEW_PUBLISHER:"P6_PRIVATE_PUBLISHER_DATABASE_URL"};
 need(plan.reviewedCodeSha===code&&roles.every(k=>plan.roles[k]?.databaseUrlEnv===mapping[k])&&
 plan.roles.DAY_READER.expectedLogin===trust.expectedReaderSessionLogin&&
 roles.every(k=>typeof e[mapping[k]]==="string"&&e[mapping[k]].length>0)&&stable(),"ROLE_SCOPE");
 const ports=createProtectedRuntimePorts({plan,actualCodeSha:code,
  env:Object.fromEntries(roles.map(k=>[mapping[k],e[mapping[k]]]))});
 const ctrl=new AbortController(),abort=()=>ctrl.abort(),timer=setTimeout(abort,90000);
 process.once("SIGINT",abort);process.once("SIGTERM",abort);
 try{
  const signal=ctrl.signal;
  const admit=async()=>!signal.aborted&&stable()&&await ports.commission(roles)===true&&!signal.aborted&&stable();
  need(await admit(),"ROLE_COMMISSION");
  const resolved=await resolveReviewedPostInventory({env:e,code,trust,pool:ports.get("DAY_READER"),signal,assertCommissioned:admit});
  const review=readSelectedPostReview(resolved,code,trust);
  need(plan.roles.REVIEW_PUBLISHER.expectedLogin===review.publisherTrust.expectedPublisherSessionLogin&&await admit(),"PUBLISHER_SCOPE");
  const publish=createProductionDetachedPostRoutePublisher({
   trust:review.publisherTrust,references:[review.reference],readerPool:ports.get("DAY_READER"),
   writerPool:ports.get("REVIEW_PUBLISHER"),assertCommissioned:admit,signal});
  const outcome=await publish({reference:review.reference,input:review.input});
  need(stable(),"SCOPE_DRIFT_NO_REPLAY");
  return Object.freeze(outcome);
 }finally{
  clearTimeout(timer);process.removeListener("SIGINT",abort);
  process.removeListener("SIGTERM",abort);await ports.close();
 }
}
async function main(){
 need(process.argv.length===3&&process.argv[2]==="--once","USAGE");
 const r=await runProtectedBranchPostRoutePublication();
 console.log(JSON.stringify({status:r.status,verified:r.verified===true,
  insertAttempted:r.insertAttempted===true,commitAcknowledged:r.commitAcknowledged===true,
  providerCalls:0,paidGo:false,scientificAcceptance:false}));
 process.exitCode=postRoutePublisherExitCode(r);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 main().catch(()=>{console.error("UV022_BRANCH_POST_ROUTE_PUBLISH_HELD_NO_REPLAY");process.exitCode=2});
