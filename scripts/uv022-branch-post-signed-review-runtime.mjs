import {RELEASE_REF} from "./uv022-release-branch.mjs";
import {resolveReviewedPostInventory} from "./uv022-post-supply-consumer.mjs";
import {scientificReaderPlanMatches} from "./uv022-scientific-reader-contracts.mjs";
import {protectedUv022WorkflowRefApproved} from "./uv022-branch-workflow-identity.mjs";
// S081: protected, TEMPORARY same-run handoff of native POST scientific
// reviewer output to its independent publisher, before the existing
// independently reading Packet B receiver. No provider or paid source.
// Signer key and SOURCE read access are confined to the first process.
// Signed derived-review bytes are never a persistent Actions secret/log.
// The signer only evaluates real retained PRE and authentic prior POST.
import {createHash,createPrivateKey,createPublicKey} from "node:crypto";
import {execFileSync} from "node:child_process";
import {appendFileSync,openSync,writeSync,fsyncSync,closeSync,readFileSync,statSync,lstatSync,constants} from "node:fs";
import {resolve,isAbsolute,join} from "node:path";
import {pathToFileURL} from "node:url";
import {loadProtectedRolePlan,createProtectedRuntimePorts} from "../server/collection/protected-runtime.mjs";
import {snapshotPublisherAck} from "../server/collection/review-wake.mjs";
import {loadPacketBPolicy} from "../server/collection/packet.mjs";
import {createStoredProductionDetachedSettlementSweep,createProductionDetachedSettlementPublisher} from "../server/collection/signed-day.mjs";
import {readBranchPinnedSignedSourceTrust} from "./uv022-branch-source-runtime.mjs";
import {projectPostArchiveTrust,POST_REVIEW_BATCH_LIMIT,POST_PRIVATE_HANDOFF_MAX_BYTES,completePostReviewBatch,preservablePostReviewBatch} from "./uv022-post-archive-scope.mjs";
import {readValidatedPostSettlementScope} from "./uv022-branch-post-settlement-runtime.mjs";
import {readCurrentRunSignedPostRecoveryReference,discoverReviewedPostRecoveryReferences} from "./uv022-branch-post-current-run-review.mjs";
import {readProductionDetachedPostCustodyCensus} from "../server/collection/production.mjs";

const BR=RELEASE_REF;
const WF="HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@"+BR;
const CONFIRM="UV022_SETTLE_SIGNED_DETACHED_POST_NO_PROVIDER";
const H="v39.uv022.post-conditional-signed-one-run-handoff.v1";
const sha64=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const sha40=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const hash=x=>createHash("sha256").update(x).digest("hex");
const need=(v,s)=>{if(!v)throw Error("UV022_BRANCH_POST_REVIEW_"+s)};
const exact=(x,ks)=>!!x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join("|")===ks.slice().sort().join("|");
const issueRoles=Object.freeze({DAY_READER:"P6_PRIVATE_READER_DATABASE_URL",SOURCE_READ:"V39_P5_SOURCE_DATABASE_URL",FRAGMENT_READER:"P6_PHASE7_PRE_READBACK_DATABASE_URL"});
const publishRoles=Object.freeze({DAY_READER:"P6_PRIVATE_READER_DATABASE_URL",REVIEW_PUBLISHER:"P6_PRIVATE_PUBLISHER_DATABASE_URL"});
const forbiddenCommon=["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY",
 "AERODATABOX_WEBHOOK_SECRET","RAPIDAPI_KEY","GH_TOKEN","GITHUB_TOKEN",
 "P5_V39_OTHER_REST_REVIEW_DATABASE_URL","P5_V39_OTHER_REST_RESERVE_DATABASE_URL",
 "P5_V39_PRE_DATABASE_URL","P5_V39_PREPARE_DATABASE_URL",
 "P7_BUNDLE_READER_DATABASE_URL","P7_BUNDLE_WRITER_DATABASE_URL",
 "P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64","P6_PRIVATE_POST_REVIEWER_KEY_BASE64"];
export function postReviewRoleHost(e,code,mode){
 if(!e||!sha40(code)||!["ISSUE","PUBLISH"].includes(mode)||e.GITHUB_ACTIONS!=="true"||
 e.GITHUB_REPOSITORY!=="HKcode22/ReplitTranvr"||e.GITHUB_REF!==BR||
 !protectedUv022WorkflowRefApproved(e,WF)||e.GITHUB_JOB!=="protected-branch-signed-post-settlement"||
 e.GITHUB_EVENT_NAME!=="workflow_dispatch"||e.GITHUB_RUN_ATTEMPT!=="1"||
 !/^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??"")||
 e.GITHUB_SHA!==code||e.V39_P5_POST_APPROVED_CODE_SHA!==code||
 e.UV022_BRANCH_POST_SETTLEMENT_CONFIRM!==CONFIRM||e.ADB_AUTO_COLLECT!=="0"||
 e.V39_PHASE5_FREEZE_SIGNED!=="1"||e.V39_PHASE5_SOURCE_RIGHTS_APPROVED!=="1"||
 e.P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED!=="1"||
 e.P6_PRIVATE_POST_STORED_REVIEW_APPROVED!=="1"||
 e.P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED!=="1"||
 e.NODE_TLS_REJECT_UNAUTHORIZED==="0"||
 forbiddenCommon.some(k=>e[k]))return false;
 return mode==="ISSUE"?!e.P6_PRIVATE_PUBLISHER_DATABASE_URL&&
 typeof e.P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64==="string"&&
 !!e.P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64:
 !e.V39_P5_SOURCE_DATABASE_URL&&!e.P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64&&
 !e.P6_PHASE7_PRE_READBACK_DATABASE_URL;
}
const b64=(x,max)=>{
 need(typeof x==="string"&&x.length>=32&&x.length<Math.ceil(max*4/3)+8&&
 /^[A-Za-z0-9+/]+={0,2}$/.test(x),"BASE64");
 const b=Buffer.from(x,"base64");
 need(b.length>=24&&b.length<=max&&b.toString("base64")===x,"BASE64");
 return b;
};
export function reviewedPostRouteRecoveryRefs(e,code,trust){
 if(e.UV022_POST_SAME_RUN_LIFECYCLE==="1"){
  need(postReviewRoleHost(e,code,"ISSUE")&&!e.UV022_POST_RECOVERY_REFERENCES_BASE64&&!e.UV022_POST_RECOVERY_REFERENCES_SHA256,"SAME_RUN_ISSUER_SCOPE");
  return [readCurrentRunSignedPostRecoveryReference(e,code,trust)];
 }
 const b=b64(e.UV022_POST_RECOVERY_REFERENCES_BASE64,70000);
 need(sha64(e.UV022_POST_RECOVERY_REFERENCES_SHA256)&&hash(b)===e.UV022_POST_RECOVERY_REFERENCES_SHA256,"ROUTE_PIN");
 let d;try{d=JSON.parse(b.toString("utf8"))}catch{need(false,"ROUTE_JSON")}
 need(exact(d,["schema","reviewedCodeSha","manifestSha256","rightsSha256","entries"])&&
 d.schema==="v39.uv022.detached-post-recovery-locators.v1"&&
 d.reviewedCodeSha===code&&d.manifestSha256===trust.manifestSha256&&
 d.rightsSha256===trust.rightsSha256&&Array.isArray(d.entries)&&
 d.entries.length>=1&&d.entries.length<=20,"ROUTE_SCOPE");
 const keys=new Set();
 for(const x of d.entries){
  need(exact(x,["runDayIndex","requestSha256","githubRunId","trust"])&&
   Number.isInteger(x.runDayIndex)&&x.runDayIndex>=1&&x.runDayIndex<=31&&
   /^[1-9][0-9]{4,24}$/.test(x.githubRunId??"")&&sha64(x.requestSha256)&&
   x.trust?.pins?.expectedReviewedCodeSha===code&&
   x.trust.pins.expectedManifestSha256===trust.manifestSha256&&
   x.trust.pins.expectedSourceRightsSha256===trust.rightsSha256&&
   x.trust.pins.independentDetachedGeometryReviewApproved===true&&
   !keys.has(x.requestSha256),"ROUTE_ENTRY");
  keys.add(x.requestSha256);
 }
 return structuredClone(d.entries);
}
export function readPostReviewFilePath(e){
 need(typeof e.RUNNER_TEMP==="string"&&isAbsolute(e.RUNNER_TEMP)&&
 e.RUNNER_TEMP.length>=10&&e.RUNNER_TEMP.length<=512&&
 !e.RUNNER_TEMP.split("/").some(x=>x==="..")&&
 /^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??""),"RUNNER_TEMP");
 return join(resolve(e.RUNNER_TEMP),"uv022-post-review-"+e.GITHUB_RUN_ID+".json");
}
export const signedPostReviewExit=x=>completePostReviewBatch(x)?0:2;
export function makePrivateReviewHandoff(e,code,trust,output){
 need(preservablePostReviewBatch(output),"ISSUER_UNVERIFIED");
 const items=output.privateWires.map(x=>{
  need(exact(x,["reference","wire"])&&exact(x.reference,["reference","runDayIndex"])&&
   exact(x.wire,["payloadBase64","signatureBase64"]),"PRIVATE_WIRE");
  return structuredClone(x);
 });
 const out={schema:H,reviewedCodeSha:code,githubRunId:e.GITHUB_RUN_ID,
  manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,items};
 const raw=Buffer.from(JSON.stringify(out));
 need(raw.length<=POST_PRIVATE_HANDOFF_MAX_BYTES,"PRIVATE_WIRE_SIZE");return raw;
}
export function validatePrivateReviewHandoff(raw,e,code,trust){
 need(Buffer.isBuffer(raw)&&raw.length>=100&&raw.length<=POST_PRIVATE_HANDOFF_MAX_BYTES,"HANDOFF_SIZE");
 let x;try{x=JSON.parse(raw.toString("utf8"))}catch{need(false,"HANDOFF_JSON")}
 need(exact(x,["schema","reviewedCodeSha","githubRunId","manifestSha256","rightsSha256","items"])&&
 x.schema===H&&x.reviewedCodeSha===code&&x.githubRunId===e.GITHUB_RUN_ID&&
 x.manifestSha256===trust.manifestSha256&&x.rightsSha256===trust.rightsSha256&&
 Array.isArray(x.items)&&x.items.length<=POST_REVIEW_BATCH_LIMIT,"HANDOFF_SCOPE");
 for(const v of x.items)need(exact(v,["reference","wire"])&&exact(v.reference,["reference","runDayIndex"])&&
  exact(v.wire,["payloadBase64","signatureBase64"])&&
  typeof v.wire.payloadBase64==="string"&&typeof v.wire.signatureBase64==="string","HANDOFF_ENTRY");
 return structuredClone(x.items);
}
export function writePrivateReviewHandoff(path,raw){
 const fd=openSync(path,constants.O_CREAT|constants.O_EXCL|constants.O_WRONLY|constants.O_NOFOLLOW,0o600);
 try{let offset=0;while(offset<raw.length){const n=writeSync(fd,raw,offset,raw.length-offset);need(n>0,"HANDOFF_WRITE");offset+=n}fsyncSync(fd)}
 finally{closeSync(fd)}
}
export function readPrivateReviewHandoff(path,e,code,trust){
 const st=lstatSync(path);
 need(st.isFile()&&st.nlink===1&&(st.mode&0o777)===0o600&&st.size>=100&&st.size<=POST_PRIVATE_HANDOFF_MAX_BYTES,"HANDOFF_FILE");
 const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW);
 try{const before=statSync(path),raw=readFileSync(fd),after=statSync(path);
  need(before.ino===after.ino&&before.dev===after.dev&&raw.length===before.size,"HANDOFF_RACE");
  return validatePrivateReviewHandoff(raw,e,code,trust);
 }finally{closeSync(fd)}
}
function policyAndAssociation(e,code,trust){
 const scope=readValidatedPostSettlementScope(e,code,trust);
 const policy=loadPacketBPolicy(scope.packetPolicyInput,e.UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256);
 need(policy.review.manifestSha256===trust.manifestSha256&&
 policy.review.rightsSha256===trust.rightsSha256,"POLICY_RIGHTS");
 const associationTrust={
  policyBytes:b64(scope.associationPolicyBase64,16000),
  expectedPolicySha256:e.UV022_POST_ASSOCIATION_POLICY_SHA256,
  preReviewerPublicKeyPem:scope.preReviewerPublicKeyPem,
  postReviewerPublicKeyPem:scope.postReviewerPublicKeyPem,
  forbiddenSignerFingerprints:scope.forbiddenSignerFingerprints
 };
 const associationPolicy=JSON.parse(associationTrust.policyBytes.toString("utf8"));
 return {scope,policy,associationTrust,associationPolicy};
}
// One unknown/conflicting archive write must not suppress independent peers.
// No per-item retry: the native publisher independently authenticates and
// reads back every exact signed path. A global admission failure still stops.
export async function publishIndependentPostReviews({items,publish,admitted,signal}){
 need(Array.isArray(items)&&items.length<=POST_REVIEW_BATCH_LIMIT&&typeof publish==="function"&&typeof admitted==="function"&&typeof signal?.aborted==="boolean","PUBLISH_BATCH_SCOPE");
 let published=0,unverified=0;
 for(const item of items){
  need(!signal.aborted&&await admitted()===true&&!signal.aborted,"PUBLISH_STOP");
  let v;
  try{v=await publish(item)}catch{unverified++;continue}
  const ack=snapshotPublisherAck(v);
  const noProvider=Object.getOwnPropertyDescriptor(v??{},"providerCalls")?.value===0;
  const exact=ack?.verified===true&&(
   ack.status==="DETACHED_SETTLEMENT_REVIEW_COMMITTED_VERIFIED"&&ack.insertAttempted&&ack.commitAcknowledged||
   ack.status==="DETACHED_SETTLEMENT_REVIEW_ALREADY_VERIFIED"&&!ack.insertAttempted&&!ack.commitAcknowledged||
   ack.status==="DETACHED_SETTLEMENT_REVIEW_RECONCILED_VERIFIED"&&ack.insertAttempted&&!ack.commitAcknowledged);
  if(noProvider&&exact)published++;else unverified++;
 }
 need(!signal.aborted&&await admitted()===true&&!signal.aborted&&published+unverified===items.length,"PUBLISH_STOP");
 return Object.freeze({status:unverified?"POST_SETTLEMENT_SIGNED_PUBLISH_PARTIAL_NO_REPLAY":items.length?"POST_SETTLEMENT_SIGNED_PUBLISH_VERIFIED":"NO_NEW_SIGNED_REVIEW",selected:items.length,published,unverified,coverageComplete:unverified===0,providerCalls:0});
}

// A completed census may contain an expired or missing original and valid
// independently reserved peers. The latter must still be offered to the
// existing native signed review sweep. Never fabricate a current run locator.
export function postReviewCensusCoverageComplete(census){
 return census===null||!!census&&["unverified","expired","missingClosed"].every(k=>Number.isSafeInteger(census[k])&&census[k]===0);
}
export function emptyPostReviewBatch(){
 return Object.freeze(Object.defineProperty({status:"DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO",selected:0,issued:0,alreadyVerified:0,notDue:0,unverified:0,providerCalls:0,databaseWrites:0,physicalGateOutVerified:false},"privateWires",{value:Object.freeze([]),enumerable:false}));
}

async function run(mode,e=process.env){
 need(e===process.env,"PROCESS");
 const code=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 need(postReviewRoleHost(e,code,mode),"HOST");
 const trust=projectPostArchiveTrust(readBranchPinnedSignedSourceTrust(e,code),e,code);
 const {scope,policy,associationTrust,associationPolicy}=policyAndAssociation(e,code,trust);
 const encoded=e.UV022_PROTECTED_ROLE_PLAN_BASE64,pin=e.UV022_PROTECTED_ROLE_PLAN_SHA256;
 const bytes=b64(encoded,262144);
 need(sha64(pin)&&hash(bytes)===pin,"ROLE_PLAN_PIN");
 const plan=loadProtectedRolePlan(bytes,pin),legacy=!!(e.UV022_POST_RECOVERY_REFERENCES_BASE64||e.UV022_POST_RECOVERY_REFERENCES_SHA256),roles=mode==="ISSUE"?{...issueRoles,...(legacy?{}:{POST_CENSUS:"V39_P5_SOURCE_DATABASE_URL"})}:publishRoles;
 need(mode!=="ISSUE"||legacy||scientificReaderPlanMatches(plan,"POST_CENSUS"),"CENSUS_ROLE_PIN");
 need(plan.reviewedCodeSha===code&&Object.entries(roles).every(([name,envName])=>
  plan.roles[name]?.databaseUrlEnv===envName&&typeof e[envName]==="string"&&!!e[envName])&&
 plan.roles.DAY_READER.expectedLogin===trust.expectedReaderSessionLogin&&
 (mode!=="PUBLISH"||plan.roles.REVIEW_PUBLISHER.expectedLogin===scope.expectedPublisherSessionLogin),"ROLE_SCOPE");
 const keys=["GITHUB_SHA","GITHUB_RUN_ID","GITHUB_JOB","GITHUB_REF","GITHUB_WORKFLOW_REF",
  "GITHUB_RUN_ATTEMPT","V39_P5_POST_APPROVED_CODE_SHA","UV022_BRANCH_POST_SETTLEMENT_CONFIRM",
  "V39_PHASE5_FREEZE_SIGNED","V39_PHASE5_SOURCE_RIGHTS_APPROVED",
  "P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED","P6_PRIVATE_POST_STORED_REVIEW_APPROVED",
  "P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED","UV022_POST_SETTLEMENT_SCOPE_BASE64",
  "UV022_POST_SETTLEMENT_SCOPE_SHA256","UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256",
  "UV022_POST_ASSOCIATION_POLICY_SHA256","UV022_PROTECTED_ROLE_PLAN_BASE64",
  "UV022_PROTECTED_ROLE_PLAN_SHA256","P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64",
  ...new Set(Object.values(roles)),...forbiddenCommon,
  ...(mode==="ISSUE"?["P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64",
  "UV022_POST_RECOVERY_REFERENCES_BASE64","UV022_POST_RECOVERY_REFERENCES_SHA256","UV022_POST_SAME_RUN_LIFECYCLE","UV022_POST_REVIEWED_ROUTE_BASE64","UV022_POST_REVIEWED_ROUTE_SHA256","P6_PRIVATE_POST_REVIEWER_TRUST_BASE64"]:[])];
 const initial=keys.map(k=>e[k]),stable=()=>postReviewRoleHost(e,code,mode)&&keys.every((k,i)=>e[k]===initial[i]);
 let key=null,refs=null;
 if(mode==="ISSUE"){
  need(e.UV022_POST_SAME_RUN_LIFECYCLE!=="1"||!legacy,"AMBIGUOUS_AUTO_LOCATOR");
  if(legacy)refs=reviewedPostRouteRecoveryRefs(e,code,trust);
  const bytes=b64(e.P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64,4500);
  try{key=createPrivateKey(bytes)}finally{bytes.fill(0)}
  need(key.type==="private"&&key.asymmetricKeyType==="ed25519"&&
   hash(createPublicKey(key).export({format:"der",type:"spki"}))===associationPolicy.postReviewerFingerprintSha256,
   "INDEPENDENT_POST_SIGNER_PIN");
 }
 const ports=createProtectedRuntimePorts({plan,actualCodeSha:code,env:
  Object.fromEntries(Object.values(roles).map(x=>[x,e[x]]))});
 const controller=new AbortController(),abort=()=>controller.abort(),timer=setTimeout(abort,180000);
 process.once("SIGINT",abort);process.once("SIGTERM",abort);
 try{
  const signal=controller.signal,names=Object.keys(roles);
  const admitted=async()=>!signal.aborted&&stable()&&await ports.commission(names)===true&&!signal.aborted&&stable();
  need(await admitted(),"ROLE_COMMISSION");
  const publisherTrust={...trust,expectedPublisherSessionLogin:scope.expectedPublisherSessionLogin};
  if(mode==="ISSUE"){
   let census=null;
   if(refs===null){
    const resolved=await resolveReviewedPostInventory({env:e,code,trust,pool:ports.get("DAY_READER"),signal,assertCommissioned:admitted});
    census=await discoverReviewedPostRecoveryReferences({env:resolved,code,trust,observedAtUtc:new Date().toISOString(),assertCommissioned:admitted,signal,
     readCensus:({input,trust})=>readProductionDetachedPostCustodyCensus({input,trust,sourcePool:ports.get("POST_CENSUS"),assertCommissioned:admitted,signal})});
    refs=census.privateReferences;
    need(await admitted(),"CENSUS_SCOPE_DRIFT");
   }
   const sweep=refs.length?createStoredProductionDetachedSettlementSweep({
    readerPool:ports.get("DAY_READER"),sourcePool:ports.get("SOURCE_READ"),
    fragmentReader:ports.get("FRAGMENT_READER"),fragmentReaderLogin:ports.expectedLogin("FRAGMENT_READER"),
    trust,packetPolicy:policy,associationTrust,routeReferences:refs,postSigningKey:key,
    assertCommissioned:admitted,signal,limit:POST_REVIEW_BATCH_LIMIT}):null;
   const result=sweep?await sweep():emptyPostReviewBatch();
   need(await admitted()&&preservablePostReviewBatch(result),"ISSUER_INCOMPLETE");
   const raw=makePrivateReviewHandoff(e,code,trust,result);
   writePrivateReviewHandoff(readPostReviewFilePath(e),raw);
   return {status:"POST_REVIEW_PRIVATE_ISSUER_VERIFIED_NOT_PUBLISHED",
    selected:result.selected,issued:result.issued,alreadyVerified:result.alreadyVerified,
    notDue:result.notDue,unverified:result.unverified,coverageComplete:signedPostReviewExit(result)===0&&postReviewCensusCoverageComplete(census),...(census?{census:{...census}}:{}),providerCalls:0,databaseWrites:0};
  }
  const items=readPrivateReviewHandoff(readPostReviewFilePath(e),e,code,trust);
  const publish=createProductionDetachedSettlementPublisher({
   trust:publisherTrust,packetPolicy:policy,associationTrust,readerPool:ports.get("DAY_READER"),
   writerPool:ports.get("REVIEW_PUBLISHER"),assertCommissioned:admitted,signal});
  return await publishIndependentPostReviews({items,publish,admitted,signal});
 }finally{
  clearTimeout(timer);process.removeListener("SIGINT",abort);
  process.removeListener("SIGTERM",abort);await ports.close();
 }
}
const eOutput=()=>process.env.GITHUB_OUTPUT;
async function main(){
 need(process.argv.length===3&&["--issue","--publish"].includes(process.argv[2]),"USAGE");
 const mode=process.argv[2]==="--issue"?"ISSUE":"PUBLISH",v=await run(mode);
 {
  need(typeof eOutput()==="string"&&eOutput().length>0&&typeof v.coverageComplete==="boolean","COVERAGE_OUTPUT");
  appendFileSync(eOutput(),"coverage_complete="+v.coverageComplete+"\n");
 }
 console.log(JSON.stringify({...v,paidGo:false,physicalGateOutVerified:false,scientificAcceptance:false}));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 main().catch(()=>{console.error("UV022_POST_REVIEW_ROLE_HELD_NO_REPLAY");process.exitCode=2});
