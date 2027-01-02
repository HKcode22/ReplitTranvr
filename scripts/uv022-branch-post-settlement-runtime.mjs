import {RELEASE_REF} from "./uv022-release-branch.mjs";
import {heldReason} from "./uv022-held-reason.mjs";
import {protectedUv022WorkflowRefApproved} from "./uv022-branch-workflow-identity.mjs";
// Protected independent POST settlement of ALREADY signed temporary review
// and retained derived PRE fragments. No provider, source/POST acquire role,
// signing private key, new scheduler, query, database or right to mint review.
// Existing native signed selector, one-use attempt marker and Packet B receiver.
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {loadProtectedRolePlan,createProtectedRuntimePorts} from "../server/collection/protected-runtime.mjs";
import {loadPacketBPolicy,createProductionConditionalSettlementLane} from "../server/collection/packet.mjs";
import {createProductionDetachedSettlementSelector} from "../server/collection/signed-day.mjs";
import {readBranchPinnedSignedSourceTrust} from "./uv022-branch-source-runtime.mjs";
import {projectPostArchiveTrust,POST_SETTLEMENT_BATCH_LIMIT} from "./uv022-post-archive-scope.mjs";
const REF=RELEASE_REF;
const WF="HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@"+REF;
export const POST_SETTLE_CONFIRM="UV022_SETTLE_SIGNED_DETACHED_POST_NO_PROVIDER";
const need=(v,s)=>{if(!v)throw Error("UV022_BRANCH_POST_SETTLE_"+s)};
const sha40=s=>typeof s==="string"&&/^[a-f0-9]{40}$/.test(s);
const sha64=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const hash=b=>createHash("sha256").update(b).digest("hex");
const forbidden=["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY","AERODATABOX_WEBHOOK_SECRET",
 "RAPIDAPI_KEY","GH_TOKEN","GITHUB_TOKEN","V39_P5_SOURCE_DATABASE_URL",
 "P5_V39_OTHER_REST_REVIEW_DATABASE_URL","P5_V39_OTHER_REST_RESERVE_DATABASE_URL",
 "P5_V39_PRE_DATABASE_URL","P5_V39_PREPARE_DATABASE_URL",
 "P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64","P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64"];
const roles=Object.freeze({
 DAY_READER:"P6_PRIVATE_READER_DATABASE_URL",
 REVIEW_PUBLISHER:"P6_PRIVATE_PUBLISHER_DATABASE_URL",
 FRAGMENT_READER:"P6_PHASE7_PRE_READBACK_DATABASE_URL",
 BUNDLE_READER:"P7_BUNDLE_READER_DATABASE_URL",
 BUNDLE_WRITER:"P7_BUNDLE_WRITER_DATABASE_URL"
});
const roleNames=Object.freeze(Object.keys(roles));
export function protectedPostSettleHost(e,code){
 return !!e&&sha40(code)&&e.GITHUB_ACTIONS==="true"&&e.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&
 e.GITHUB_REF===REF&&protectedUv022WorkflowRefApproved(e,WF)&&
 e.GITHUB_JOB==="protected-branch-signed-post-settlement"&&e.GITHUB_EVENT_NAME==="workflow_dispatch"&&
 e.GITHUB_RUN_ATTEMPT==="1"&&/^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??"")&&
 e.GITHUB_SHA===code&&e.V39_P5_POST_APPROVED_CODE_SHA===code&&
 e.UV022_BRANCH_POST_SETTLEMENT_CONFIRM===POST_SETTLE_CONFIRM&&
 ["P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED","P6_PRIVATE_POST_STORED_REVIEW_APPROVED",
  "P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED","V39_PHASE5_FREEZE_SIGNED",
  "V39_PHASE5_SOURCE_RIGHTS_APPROVED"].every(k=>e[k]==="1")&&
 e.ADB_AUTO_COLLECT==="0"&&e.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&
 forbidden.every(k=>!e[k]);
}
function bytes(encoded,max){
 need(typeof encoded==="string"&&encoded.length>=32&&encoded.length<=Math.ceil(max*4/3)+8&&/^[A-Za-z0-9+/]+={0,2}$/.test(encoded),"BYTES");
 const b=Buffer.from(encoded,"base64");
 need(b.length>=24&&b.length<=max&&b.toString("base64")===encoded,"ENCODING");
 return b;
}
// Complete owner reviewed scope is pinned independently to one SHA and the
// explicit original Packet B review hash; this does not create a review.
// Pure validation of a review written by the original independent owner.
// A caller MAY use this only AFTER its separate protected actor-host guard;
// this never authorizes a source read, signer, archive INSERT or settlement.
export function readValidatedPostSettlementScope(e,code,trust){
 const b=bytes(e.UV022_POST_SETTLEMENT_SCOPE_BASE64,131072);
 need(sha64(e.UV022_POST_SETTLEMENT_SCOPE_SHA256)&&hash(b)===e.UV022_POST_SETTLEMENT_SCOPE_SHA256,"SCOPE_PIN");
 let scope;try{scope=JSON.parse(b.toString("utf8"))}catch{need(false,"SCOPE_JSON")}
 need(scope&&typeof scope==="object"&&!Array.isArray(scope)&&
 Object.keys(scope).sort().join("|")==="associationPolicyBase64|expectedPublisherSessionLogin|forbiddenSignerFingerprints|manifestSha256|packetPolicyInput|postReviewerPublicKeyPem|preReviewerPublicKeyPem|reviewedCodeSha|rightsSha256|schema"&&
 scope.schema==="v39.uv022.detached-post-settlement-owner.v1"&&
 scope.reviewedCodeSha===code&&scope.manifestSha256===trust?.manifestSha256&&
 scope.rightsSha256===trust?.rightsSha256&&
 /^phase6_private_publisher_login_[a-z0-9_]{6,50}$/.test(scope.expectedPublisherSessionLogin??"")&&
 scope.expectedPublisherSessionLogin!==trust.expectedReaderSessionLogin&&
 sha64(e.UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256)&&
 sha64(e.UV022_POST_ASSOCIATION_POLICY_SHA256)&&
 scope.packetPolicyInput&&typeof scope.packetPolicyInput==="object"&&!Array.isArray(scope.packetPolicyInput)&&
 typeof scope.preReviewerPublicKeyPem==="string"&&scope.preReviewerPublicKeyPem.length<4096&&
 typeof scope.postReviewerPublicKeyPem==="string"&&scope.postReviewerPublicKeyPem.length<4096&&
 Array.isArray(scope.forbiddenSignerFingerprints)&&scope.forbiddenSignerFingerprints.length>=2&&
 scope.forbiddenSignerFingerprints.includes(trust.dayReviewerFingerprintSha256)&&
 scope.forbiddenSignerFingerprints.includes(trust.queryReviewerFingerprintSha256)&&
 scope.forbiddenSignerFingerprints.every(sha64),"SCOPE");
 const associationBytes=bytes(scope.associationPolicyBase64,16000);
 need(hash(associationBytes)===e.UV022_POST_ASSOCIATION_POLICY_SHA256,"ASSOCIATION_POLICY_PIN");
 let associationPolicy;try{associationPolicy=JSON.parse(associationBytes.toString("utf8"))}catch{need(false,"ASSOCIATION_POLICY_JSON")}
 need(associationPolicy?.schema==="v39.phase6.detached-conditional-association-policy.v1"&&
 associationPolicy.reviewedCodeSha===code&&associationPolicy.manifestSha256===trust.manifestSha256&&
 associationPolicy.rightsSha256===trust.rightsSha256&&
 associationPolicy.packetBReviewSha256===e.UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256,
 "ASSOCIATION_POLICY_SCOPE");
 return Object.freeze(structuredClone(scope));
}
export function readPostSettlementScope(e,code,trust){
 need(protectedPostSettleHost(e,code),"HOST");
 return readValidatedPostSettlementScope(e,code,trust);
}
export const postSettlementExitCode=r=>{
 if(r?.status==="POST_SETTLEMENT_BOUNDED_WAKE_PROCESSED"){
  return Number.isSafeInteger(r.pagesScanned)&&r.pagesScanned>=1&&r.pagesScanned<=POST_SETTLEMENT_WAKE_MAX_PAGES&&r.scanCoverageComplete===false&&r.softBudgetExceeded===false&&Number.isSafeInteger(r.selected)&&r.selected>=0&&r.selected<=r.pagesScanned*POST_SETTLEMENT_BATCH_LIMIT&&r.selected===r.processed&&r.processed===r.verified&&["rejected","unverified","conflicts","pending","locallyHeld","providerCalls"].every(k=>r[k]===0)?0:2;
 }
 if(r?.status==="POST_SETTLEMENT_EXCLUDED_PAGE_ADVANCED")return r.selected===0&&r.processed===0&&r.verified===0&&Number.isSafeInteger(r.excludedFromPage)&&r.excludedFromPage>=1&&r.excludedFromPage<=POST_SETTLEMENT_BATCH_LIMIT&&["rejected","unverified","conflicts","pending","locallyHeld","providerCalls"].every(k=>r[k]===0)?0:2;
 if(!r||!["NO_DUE_WORK","POST_TICK_COMPLETE"].includes(r.status)||
 !Number.isSafeInteger(r.selected)||r.selected<0||r.selected>POST_SETTLEMENT_BATCH_LIMIT||
 !Number.isSafeInteger(r.processed)||r.processed<0||r.processed>r.selected||
 !Number.isSafeInteger(r.verified)||r.verified<0||r.verified>r.processed||
 (r.rejected??0)!==0||(r.unverified??0)!==0||(r.conflicts??0)!==0||
 (r.pending??0)!==0||(r.locallyHeld??0)!==0||
 (r.status==="NO_DUE_WORK"&&(r.selected!==0||r.processed!==0)||
  r.status==="POST_TICK_COMPLETE"&&(r.processed!==r.verified||r.selected!==r.processed)))return 2;
 return 0;
};

 // Same restricted receiver across pages: preserve verified/pending/deferred
 // state, no higher per-page bound or new paid authority.
 export const POST_SETTLEMENT_WAKE_MAX_PAGES=4;
 export const POST_SETTLEMENT_WAKE_SOFT_MS=150000;
 export async function runBoundedPostSettlementWake({lane,signal,startedAtMs,now=()=>performance.now()}){
  need(typeof lane?.tick==="function"&&typeof signal?.aborted==="boolean"&&Number.isFinite(startedAtMs)&&typeof now==="function","WAKE_INPUT");
  const counters=["selected","processed","verified","reconciled","rejected","unverified","conflicts","locallyHeld","databaseWrites","excludedFromPage"];
  const out={status:"POST_SETTLEMENT_BOUNDED_WAKE_PROCESSED",pagesScanned:0,scanCoverageComplete:false,softBudgetExceeded:false,pending:0,providerCalls:0,elapsedMs:0,pageElapsedMsTotal:0,maxPageElapsedMs:0,pagesWithVerified:0,...Object.fromEntries(counters.map(k=>[k,0]))};
  let partial=false,lastClock=startedAtMs,pageElapsedTotal=0,maxPageElapsed=0;
  const clock=()=>{const t=now();need(Number.isFinite(t)&&t>=lastClock,"WAKE_CLOCK");lastClock=t;return t};
  for(let i=0;i<POST_SETTLEMENT_WAKE_MAX_PAGES;i++){
   if(signal.aborted){partial=true;break}
   const pageStarted=clock();
   if(pageStarted-startedAtMs>=POST_SETTLEMENT_WAKE_SOFT_MS){out.softBudgetExceeded=true;partial=true;break}
   const r=await lane.tick();
   const pageEnded=clock(),pageElapsed=pageEnded-pageStarted;
   pageElapsedTotal+=pageElapsed;maxPageElapsed=Math.max(maxPageElapsed,pageElapsed);
   need(r&&typeof r.status==="string"&&r.providerCalls===0&&counters.every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)&&Number.isSafeInteger(r.pending)&&r.pending>=0&&r.selected+r.excludedFromPage<=POST_SETTLEMENT_BATCH_LIMIT&&r.processed<=r.selected&&r.verified<=r.processed&&r.reconciled<=r.verified,"WAKE_PAGE_ACCOUNTING");
   out.pagesScanned++;
   if(r.verified>0)out.pagesWithVerified++;
   for(const k of counters)out[k]+=r[k];
   out.pending=r.pending;
   if(postSettlementExitCode(r)!==0)partial=true;
   if(pageEnded-startedAtMs>=POST_SETTLEMENT_WAKE_SOFT_MS){out.softBudgetExceeded=true;partial=true;break}
   // Global HOLD/STOP stops subsequent work. Local unresolved members
   // do not suppress independent peers. Empty page is not full coverage.
   if(r.status==="NO_DUE_WORK"||!["POST_TICK_COMPLETE","POST_SETTLEMENT_EXCLUDED_PAGE_ADVANCED","POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED","POST_SETTLEMENT_PENDING_RECONCILIATION","POST_SETTLEMENT_AUTHORITY_DEFERRED"].includes(r.status))break;
  }
  out.elapsedMs=Math.ceil(clock()-startedAtMs);
  out.pageElapsedMsTotal=Math.ceil(pageElapsedTotal);
  out.maxPageElapsedMs=Math.ceil(maxPageElapsed);
  // Aggregate timing is advisory only; a bounded wake never certifies the archive.
  if(lastClock-startedAtMs>=POST_SETTLEMENT_WAKE_SOFT_MS){out.softBudgetExceeded=true;partial=true}
  if(signal.aborted)partial=true;
  out.status=partial||out.pagesScanned===0?"POST_SETTLEMENT_BOUNDED_WAKE_PARTIAL":"POST_SETTLEMENT_BOUNDED_WAKE_PROCESSED";
  return Object.freeze(out);
 }

export async function runProtectedBranchPostSettlement(e=process.env){
 const startedAtMs=performance.now();
 need(e===process.env,"PROCESS");
 const code=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 need(protectedPostSettleHost(e,code),"HOST");
 const pinNames=["GITHUB_REF","GITHUB_WORKFLOW_REF","GITHUB_JOB","GITHUB_SHA","GITHUB_RUN_ID",
 "GITHUB_RUN_ATTEMPT","UV022_BRANCH_POST_SETTLEMENT_CONFIRM","V39_P5_POST_APPROVED_CODE_SHA",
 "P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED","P6_PRIVATE_POST_STORED_REVIEW_APPROVED",
 "P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED","V39_PHASE5_FREEZE_SIGNED",
 "V39_PHASE5_SOURCE_RIGHTS_APPROVED","P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64",
 "V39_P5_MANIFEST_SHA256","V39_P5_RELEASE_SHA256","V39_P5_RIGHTS_SHA256",
 "UV022_POST_SETTLEMENT_SCOPE_BASE64","UV022_POST_SETTLEMENT_SCOPE_SHA256",
 "UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256","UV022_POST_ASSOCIATION_POLICY_SHA256","UV022_PROTECTED_ROLE_PLAN_BASE64",
 "UV022_PROTECTED_ROLE_PLAN_SHA256","ADB_AUTO_COLLECT",...new Set(Object.values(roles)),...forbidden];
 const pins=pinNames.map(k=>e[k]),stable=()=>protectedPostSettleHost(e,code)&&pinNames.every((k,i)=>e[k]===pins[i]);
 const original=projectPostArchiveTrust(readBranchPinnedSignedSourceTrust(e,code),e,code);
 const scope=readPostSettlementScope(e,code,original);
 const trust=Object.freeze({...original,expectedPublisherSessionLogin:scope.expectedPublisherSessionLogin});
 const policy=loadPacketBPolicy(scope.packetPolicyInput,e.UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256);
 need(policy.review.manifestSha256===trust.manifestSha256&&policy.review.rightsSha256===trust.rightsSha256,"POLICY_RIGHTS");
 const planBytes=bytes(e.UV022_PROTECTED_ROLE_PLAN_BASE64,262144);
 need(sha64(e.UV022_PROTECTED_ROLE_PLAN_SHA256)&&hash(planBytes)===e.UV022_PROTECTED_ROLE_PLAN_SHA256,"PLAN_PIN");
 const plan=loadProtectedRolePlan(planBytes,e.UV022_PROTECTED_ROLE_PLAN_SHA256);
 need(plan.reviewedCodeSha===code&&roleNames.every(k=>plan.roles[k]?.databaseUrlEnv===roles[k])&&
 plan.roles.DAY_READER.expectedLogin===trust.expectedReaderSessionLogin&&
 plan.roles.REVIEW_PUBLISHER.expectedLogin===trust.expectedPublisherSessionLogin&&
 [...Object.values(roles)].every(k=>typeof e[k]==="string"&&e[k].length>0)&&stable(),"ROLE_SCOPE");
 const env=Object.fromEntries(Object.values(roles).map(k=>[k,e[k]]));
 const ports=createProtectedRuntimePorts({plan,actualCodeSha:code,env});
 const ctrl=new AbortController(),abort=()=>ctrl.abort(),timer=setTimeout(abort,180000);
 process.once("SIGINT",abort);process.once("SIGTERM",abort);
 try{
  const signal=ctrl.signal;
  const admitted=async()=>!signal.aborted&&stable()&&await ports.commission(roleNames)===true&&!signal.aborted&&stable();
  need(await admitted(),"ROLE_COMMISSION");
  const reader=ports.get("DAY_READER"),fragmentReader=ports.get("FRAGMENT_READER"),
   markerWriter=ports.get("REVIEW_PUBLISHER"),bundleReader=ports.get("BUNDLE_READER"),
   bundleWriter=ports.get("BUNDLE_WRITER");
  const associationTrust=Object.freeze({
   policyBytes:bytes(scope.associationPolicyBase64,16000),
   expectedPolicySha256:e.UV022_POST_ASSOCIATION_POLICY_SHA256,
   preReviewerPublicKeyPem:scope.preReviewerPublicKeyPem,
   postReviewerPublicKeyPem:scope.postReviewerPublicKeyPem,
   forbiddenSignerFingerprints:scope.forbiddenSignerFingerprints
  });
  const select=createProductionDetachedSettlementSelector({trust,associationTrust,
   packetPolicy:policy,pool:reader,fragmentReader,fragmentReaderLogin:ports.expectedLogin("FRAGMENT_READER"),deadlineHeadroomMs:POST_SETTLEMENT_WAKE_SOFT_MS,
   writerPool:markerWriter,mode:"SETTLE",assertCommissioned:admitted,
   authorizeAttempt:async()=>await admitted(),signal});
  const lane=createProductionConditionalSettlementLane({mode:"SETTLE",reader:bundleReader,
   writer:bundleWriter,policy,readReviewedBundles:select,claimSelectedBundle:select.claimOnce,
   assertCommissioned:admitted,liveAdmission:async()=>await admitted(),
   signal,intervalMs:1000,limit:POST_SETTLEMENT_BATCH_LIMIT,batchDurableReadback:true});
  const result=await runBoundedPostSettlementWake({lane,signal,startedAtMs});
  need(stable(),"SCOPE_DRIFT_NO_REPLAY");
  return Object.freeze(result);
 }finally{
  clearTimeout(timer);process.removeListener("SIGINT",abort);
  process.removeListener("SIGTERM",abort);await ports.close();
 }
}
async function main(){
 need(process.argv.length===3&&process.argv[2]==="--once","USAGE");
 const r=await runProtectedBranchPostSettlement();
 const out={status:r.status,pagesScanned:r.pagesScanned,scanCoverageComplete:r.scanCoverageComplete,softBudgetExceeded:r.softBudgetExceeded};
 for(const k of ["selected","processed","verified","reconciled","rejected","unverified",
  "conflicts","pending","locallyHeld","excludedFromPage","databaseWrites","elapsedMs","pageElapsedMsTotal","maxPageElapsedMs","pagesWithVerified"])
  if(Number.isSafeInteger(r[k])&&r[k]>=0)out[k]=r[k];
 console.log(JSON.stringify({...out,providerCalls:0,paidGo:false,scientificAcceptance:false}));
 process.exitCode=postSettlementExitCode(r);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 main().catch(error=>{console.log(JSON.stringify(heldReason(error)));console.error("UV022_BRANCH_POST_SETTLEMENT_HELD_NO_REPLAY");process.exitCode=2});
