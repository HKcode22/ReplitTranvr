import {resolveReviewedPostInventory,usesApprovedPostDraft} from "./uv022-post-supply-consumer.mjs";
// AUTO nonpaid selection: independent signed inventory + exact original
// ledger census. No provider, reservation, publisher or signing credential.
import {heldReason} from "./uv022-held-reason.mjs";
import {appendFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {readBranchPinnedSignedSourceTrust} from "./uv022-branch-source-runtime.mjs";
import {projectPostArchiveTrust,assertPostLifecycleAssociation} from "./uv022-post-archive-scope.mjs";
import {protectedPostRoutePublisherHost} from "./uv022-branch-post-route-publish-runtime.mjs";
import {selectUnboundReviewedPostCandidate} from "./uv022-branch-post-current-run-review.mjs";
import {scientificReaderPlanMatches} from "./uv022-scientific-reader-contracts.mjs";
import {writePostSelection} from "./uv022-post-selection-handoff.mjs";
import {readValidatedPostSettlementScope} from "./uv022-branch-post-settlement-runtime.mjs";
import {loadPacketBPolicy} from "../server/collection/packet.mjs";
import {createDetachedSettlementAuthority} from "../server/collection/association.mjs";
import {loadProtectedRolePlan,createProtectedRuntimePorts} from "../server/collection/protected-runtime.mjs";
import {readProductionDetachedPostCustodyCensus} from "../server/collection/production.mjs";
const need=(v,c)=>{if(!v)throw Error("UV022_POST_LIFECYCLE_"+c)};
export function protectedPostSelectionHost(e,code){
 // Preserve ALL publisher host exclusions except the one existing
 // SOURCE_READ credential used ONLY by this dedicated read-only step.
 const preflightOnly=e?.UV022_POST_READINESS_PREFLIGHT_ONLY;
 return !!e&&e.UV022_POST_SAME_RUN_LIFECYCLE==="1"&&
  (preflightOnly===undefined||preflightOnly==="0"||preflightOnly==="1")&&
  protectedPostRoutePublisherHost({...e,V39_P5_SOURCE_DATABASE_URL:"",UV022_POST_READINESS_PREFLIGHT_ONLY:"0"},code)&&
  !!e.V39_P5_SOURCE_DATABASE_URL&&!e.P6_PRIVATE_PUBLISHER_DATABASE_URL&&!e.P6_PRIVATE_POST_REVIEWER_KEY_BASE64&&!!e.GITHUB_OUTPUT;
}
export function postRouteReadinessReceipt(result){
 const counters=["due","inspected","bound","unknown","selected","inventoryUnverified"];
 if(!result||result.status!=="POST_ACQUIRE_CANDIDATE_NONE_NO_GO"||
    counters.some(k=>!Number.isSafeInteger(result[k])||result[k]<0)||
    result.providerCalls!==0||result.databaseWrites!==0||result.paidGo!==false)
  return Object.freeze({status:"POST_READINESS_RECEIPT_INVALID_HOLD_NO_EFFECT",providerCalls:0,databaseWrites:0,paidGo:false});
 if(result.unknown>0||result.inventoryUnverified>0)
  return Object.freeze({status:"POST_READINESS_UNVERIFIED_HOLD_NO_EFFECT",due:result.due,unknown:result.unknown,inventoryUnverified:result.inventoryUnverified,providerCalls:0,databaseWrites:0,paidGo:false});
 if(result.due===0&&result.inspected===0&&result.bound===0&&result.selected===0)
  return Object.freeze({status:"POST_READINESS_NO_DUE_NO_PROVIDER_NO_WRITE",due:0,selected:0,providerCalls:0,databaseWrites:0,paidGo:false});
 return Object.freeze({status:"POST_READINESS_DUE_OR_BOUND_PRESENT_NO_ACTION",due:result.due,bound:result.bound,selected:result.selected,providerCalls:0,databaseWrites:0,paidGo:false});
}
async function run(){
 const e=process.env,code=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 need(process.argv.length===3&&process.argv[2]==="--once"&&protectedPostSelectionHost(e,code),"HOST");
 const keys=Object.keys(e).sort(),values=keys.map(k=>e[k]),stable=()=>protectedPostSelectionHost(e,code)&&Object.keys(e).length===keys.length&&keys.every((k,i)=>e[k]===values[i]);
 const trust=projectPostArchiveTrust(readBranchPinnedSignedSourceTrust(e,code),e,code);
 const scope=readValidatedPostSettlementScope(e,code,trust),policy=loadPacketBPolicy(scope.packetPolicyInput,e.UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256);
 const authority=createDetachedSettlementAuthority({packetPolicy:policy,policyBytes:Buffer.from(scope.associationPolicyBase64,"base64"),expectedPolicySha256:e.UV022_POST_ASSOCIATION_POLICY_SHA256,preReviewerPublicKeyPem:scope.preReviewerPublicKeyPem,postReviewerPublicKeyPem:scope.postReviewerPublicKeyPem,forbiddenSignerFingerprints:scope.forbiddenSignerFingerprints});
 const raw=Buffer.from(e.UV022_PROTECTED_ROLE_PLAN_BASE64??"","base64"),pin=e.UV022_PROTECTED_ROLE_PLAN_SHA256;
 need(raw.length>=24&&raw.length<=262144&&raw.toString("base64")===e.UV022_PROTECTED_ROLE_PLAN_BASE64&&createHash("sha256").update(raw).digest("hex")===pin,"ROLE_PLAN");
 const plan=loadProtectedRolePlan(raw,pin),draft=usesApprovedPostDraft(e),roles=["POST_CENSUS",...(draft?["DAY_READER"]:[])];
 need(plan.reviewedCodeSha===code&&scientificReaderPlanMatches(plan,"POST_CENSUS")&&(!draft||plan.roles.DAY_READER?.databaseUrlEnv==="P6_PRIVATE_READER_DATABASE_URL"&&plan.roles.DAY_READER?.expectedLogin===trust.expectedReaderSessionLogin&&!!e.P6_PRIVATE_READER_DATABASE_URL)&&stable(),"ROLE_SCOPE");
 const ports=createProtectedRuntimePorts({plan,actualCodeSha:code,env:{V39_P5_SOURCE_DATABASE_URL:e.V39_P5_SOURCE_DATABASE_URL,...(draft?{P6_PRIVATE_READER_DATABASE_URL:e.P6_PRIVATE_READER_DATABASE_URL}:{})}});
 const ctrl=new AbortController(),abort=()=>ctrl.abort(),timer=setTimeout(abort,90000);
 process.once("SIGINT",abort);process.once("SIGTERM",abort);
 try{
  const admitted=async()=>!ctrl.signal.aborted&&stable()&&await ports.commission(roles)===true&&!ctrl.signal.aborted&&stable();
  need(await admitted(),"ROLE_COMMISSION");
  const resolved=await resolveReviewedPostInventory({env:e,code,trust,pool:draft?ports.get("DAY_READER"):undefined,signal:ctrl.signal,assertCommissioned:admitted});
  const observedAtUtc=new Date().toISOString();
  const result=await selectUnboundReviewedPostCandidate({env:resolved,code,trust,observedAtUtc,signal:ctrl.signal,assertCommissioned:admitted,
   acceptCandidate:review=>{if(scope.expectedPublisherSessionLogin!==review.publisherTrust.expectedPublisherSessionLogin)return false;try{assertPostLifecycleAssociation(review,scope,authority,observedAtUtc);return true}catch{return false}},
   readCensus:({input,trust})=>readProductionDetachedPostCustodyCensus({input,trust,sourcePool:ports.get("POST_CENSUS"),assertCommissioned:admitted,signal:ctrl.signal})});
  need(await admitted(),"FINAL_ADMISSION");
  const preflightOnly=e.UV022_POST_READINESS_PREFLIGHT_ONLY==="1";
  if(result.selected===1&&!preflightOnly)writePostSelection(resolved,code,result.privateCandidate);
  const receipt=preflightOnly?postRouteReadinessReceipt(result):result;
  console.log(JSON.stringify(receipt));appendFileSync(e.GITHUB_OUTPUT,"due="+(result.selected===1)+"\n");
  // A readiness-only run is accepted only when the authenticated inventory
  // and restricted census prove a clean no-due state. A due, bound or
  // uncertain member remains a hold and never reaches publication/acquisition.
  if(preflightOnly?receipt.status!=="POST_READINESS_NO_DUE_NO_PROVIDER_NO_WRITE":!result.selected&&(result.unknown||result.inventoryUnverified))process.exitCode=2;
 }finally{clearTimeout(timer);process.removeListener("SIGINT",abort);process.removeListener("SIGTERM",abort);await ports.close()}
}
import {pathToFileURL} from "node:url";
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)run().catch(error=>{console.log(JSON.stringify(heldReason(error)));console.error("UV022_POST_LIFECYCLE_PREFLIGHT_HELD_NO_PROVIDER_NO_REPLAY");process.exitCode=2});
