// G14: real protected detached PRE attestation, independent from paid POST
// route supply. Existing signed roster, field proof and reviewed association
// policy are mandatory. No signer creation, new permission, provider, replay,
// or POST route acquisition. Separate step-scoped issuer and publisher.
import {createHash,createPrivateKey,createPublicKey} from "node:crypto";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {isAbsolute,join} from "node:path";
import {openSync,closeSync,fstatSync,readFileSync,writeFileSync,constants} from "node:fs";
import {PRE_ATTEST_JOB,PRE_ATTEST_CONFIRM} from "./uv022-branch-pre-attest-runtime.mjs";
import {UV022_MANUAL_WORKFLOW_REF} from "./uv022-branch-workflow-identity.mjs";
import {readBranchPinnedSignedSourceTrust} from "./uv022-branch-source-runtime.mjs";
import {parseReviewedNativePrePolicy,reviewedNativePreProofArchive,nativeStandaloneLaterProtocol,nativePreModeApproved} from "./uv022-branch-pre-runtime.mjs";
import {loadOriginalSignedDayPlans} from "./uv022-branch-prepare-runtime.mjs";
import {loadUv022EnrollmentCalendar,originalReviewedLaterScope,selectBranchConditionalPreScope} from "./uv022-prepare-runtime.mjs";
import {projectPostArchiveTrust} from "./uv022-post-archive-scope.mjs";
import {readValidatedPostSettlementScope} from "./uv022-branch-post-settlement-runtime.mjs";
import {composeSettlementValues} from "./uv022-detached-settlement-compose.mjs";
import {scientificReaderPlanMatches} from "./uv022-scientific-reader-contracts.mjs";
import {loadProtectedRolePlan,createProtectedRuntimePorts} from "../server/collection/protected-runtime.mjs";
import {loadPacketBPolicy,researchDigest} from "../server/collection/packet.mjs";
import {unmetSettings,releaseSettings} from "../server/collection/unmet-settings.mjs";
import {createDetachedSettlementAuthority} from "../server/collection/association.mjs";
import {createStoredProductionDetachedPreAttestationSweep,createProductionDetachedPreAttestationPublisher} from "../server/collection/signed-day.mjs";
import {createProtectedSignedReviewTick} from "../server/collection/review-wake.mjs";
import {reconcileDetachedPreUnverifiedStages} from "../server/collection/pre-attestation-reasons.mjs";
// S197: request a full signed shard (reader bound 96) per wake. An 8-slot
// page starves: the roster is cutoff-ordered, a fresh process restarts its
// cursors, and already-attested members keep the first slots until expiry.
// S197: the handoff must hold a full 96-member batch. The association verifier
// caps one wire payload at 16000 bytes (21336 base64 characters) plus a 64-byte
// signature. 96 maximum-size wires need about 2.4 MB, so the former 200000-byte
// bound would fail closed exactly when a large batch was selected.
const keyName="P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64",limit=96,max=4194304;
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const hash=x=>createHash("sha256").update(x).digest("hex");
import {DETACHED_PRE_WALK} from "../server/collection/detached-pre-walk.mjs";
import {safeCode} from "../server/collection/later-producer.mjs";
const need=(v,c)=>{if(!v)throw Error("UV022_PRE_ATTEST_EXEC_"+c)};
const exact=(x,k)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).sort().join("|")===k.slice().sort().join("|");
// Batch keys are exact; unverifiedStages is the only optional key (S196).
// S201: coverageComplete and heldShards are required. A PRE batch states whether
// every eligible shard was read; NO_DUE_WORK and complete publication depend on it.
const batchKeys=["status","selected","issued","alreadyVerified","unverified","providerCalls","databaseWrites","physicalGateOutVerified","coverageComplete","heldShards","items"];
const batchExact=x=>x&&Object.getPrototypeOf(x)===Object.prototype&&batchKeys.every(k=>Object.hasOwn(x,k))&&Object.keys(x).every(k=>batchKeys.includes(k)||k==="unverifiedStages");
const roleMaps=Object.freeze({ISSUE:Object.freeze({DAY_READER:"P6_PRIVATE_READER_DATABASE_URL",SOURCE_READ:"V39_P5_SOURCE_DATABASE_URL",POST_SCOPED:"P6_PHASE7_POST_SCOPED_DATABASE_URL"}),PUBLISH:Object.freeze({DAY_READER:"P6_PRIVATE_READER_DATABASE_URL",REVIEW_PUBLISHER:"P6_PRIVATE_PUBLISHER_DATABASE_URL"})});
export function preAttestExecutionHost(e,code,mode){
 if(!e||!roleMaps[mode]||!/^[a-f0-9]{40}$/.test(code??"")||e.GITHUB_ACTIONS!=="true"||e.GITHUB_REPOSITORY!=="HKcode22/ReplitTranvr"||e.GITHUB_REF!=="refs/heads/phase6b/uv022-clean-restart"||e.GITHUB_WORKFLOW_REF!==UV022_MANUAL_WORKFLOW_REF||e.GITHUB_JOB!==PRE_ATTEST_JOB||e.GITHUB_EVENT_NAME!=="workflow_dispatch"||e.GITHUB_RUN_ATTEMPT!=="1"||!/^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??"")||e.GITHUB_SHA!==code||e.UV022_PRE_ATTEST_CONFIRM!==PRE_ATTEST_CONFIRM||e.P5_CD_GH_PRE_APPROVED_CODE_SHA!==code||e.V39_P5_POST_APPROVED_CODE_SHA!==code||e.P5_CD_GH_PRE_STOP!=="0"||e.P5_CD_GH_PRE_ARMED!=="1"||e.V39_PHASE6_PROCESS_ARMED!=="0"||e.ADB_AUTO_COLLECT!=="0"||e.NODE_TLS_REJECT_UNAUTHORIZED==="0"||!nativePreModeApproved(e,code)||["V39_PHASE5_FREEZE_SIGNED","V39_PHASE5_SOURCE_RIGHTS_APPROVED","P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED","P6_PRIVATE_POST_STORED_REVIEW_APPROVED","P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED"].some(k=>e[k]!=="1"))return false;
 const urls=Object.values(roleMaps[mode]);
 if(urls.some(k=>!e[k])||["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY","RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET","GH_TOKEN","GITHUB_TOKEN"].some(k=>e[k]))return false;
 if(Object.entries(e).some(([k,v])=>v&&(k.endsWith("DATABASE_URL")&&!urls.includes(k)||(k.includes("PRIVATE_KEY")||k.endsWith("_REVIEWER_KEY_BASE64"))&&(mode!=="ISSUE"||k!==keyName))))return false;
 return mode==="ISSUE"?!!e[keyName]:!e[keyName];
}
const decode=(x,n)=>{need(typeof x==="string"&&x.length<=Math.ceil(n*4/3)+4,"BYTES");const b=Buffer.from(x,"base64");need(b.length>0&&b.length<=n&&b.toString("base64")===x,"BYTES");return b};
export function preAttestSignerSeparated({association,forbidden,proofFingerprint,laneFingerprint,postFingerprint,key}){
 const fingerprint=key?.type==="private"&&key.asymmetricKeyType==="ed25519"?hash(createPublicKey(key).export({type:"spki",format:"der"})):null;
 return !!association&&sha(fingerprint)&&sha(proofFingerprint)&&sha(laneFingerprint)&&sha(postFingerprint)&&fingerprint===association.preReviewerFingerprintSha256&&postFingerprint===association.postReviewerFingerprintSha256&&Array.isArray(forbidden)&&forbidden.includes(proofFingerprint)&&forbidden.includes(laneFingerprint)&&new Set([fingerprint,proofFingerprint,laneFingerprint,postFingerprint]).size===4;
}
function handoffPath(e){need(typeof e.RUNNER_TEMP==="string"&&isAbsolute(e.RUNNER_TEMP)&&!e.RUNNER_TEMP.split("/").includes("..")&&/^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??""),"HANDOFF_PATH");return join(e.RUNNER_TEMP,"uv022-pre-attestation-"+e.GITHUB_RUN_ID+".json")}
function snapshotBatch(r){
 need(r?.status==="DETACHED_PRE_ATTESTATION_BATCH_NO_GO"&&r.providerCalls===0&&r.databaseWrites===0&&r.physicalGateOutVerified===false&&Number.isInteger(r.issued)&&r.issued>=0&&r.issued<=limit&&["selected","alreadyVerified","unverified"].every(k=>Number.isInteger(r[k])&&r[k]>=0&&r[k]<=DETACHED_PRE_WALK.examineLimit)&&r.issued+r.alreadyVerified+r.unverified===r.selected&&Array.isArray(r.privateWires)&&r.privateWires.length===r.issued&&Object.getOwnPropertyDescriptor(r,"privateWires")?.enumerable===false&&typeof r.coverageComplete==="boolean"&&Number.isSafeInteger(r.heldShards)&&r.heldShards>=0&&r.heldShards<=DETACHED_PRE_WALK.pageLimit&&!(r.heldShards>0&&r.coverageComplete),"ISSUER_RECEIPT");
 const items=r.privateWires.map(x=>{need(exact(x,["reference","member","wire"])&&exact(x.reference,["reference","runDayIndex"])&&exact(x.wire,["payloadBase64","signatureBase64"])&&typeof x.wire.payloadBase64==="string"&&typeof x.wire.signatureBase64==="string","WIRE");return structuredClone(x)});
 const unverifiedStages=reconcileDetachedPreUnverifiedStages(r.unverifiedStages,r.unverified);
 return {status:r.status,selected:r.selected,issued:r.issued,alreadyVerified:r.alreadyVerified,unverified:r.unverified,...(unverifiedStages?{unverifiedStages}:{}),providerCalls:0,databaseWrites:0,physicalGateOutVerified:false,coverageComplete:r.coverageComplete,heldShards:r.heldShards,items};
}
export function makePreAttestationHandoff(e,code,trust,r){
 const batch=snapshotBatch(r),x={schema:"v39.uv022.pre-attestation-handoff.v1",runId:e.GITHUB_RUN_ID,code,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,associationSha256:e.UV022_POST_ASSOCIATION_POLICY_SHA256,batch};
 const bytes=Buffer.from(JSON.stringify(x));need(bytes.length<=max,"HANDOFF_SIZE");return bytes;
}
export function parsePreAttestationHandoff(bytes,e,code,trust){
 need(Buffer.isBuffer(bytes)&&bytes.length>0&&bytes.length<=max,"HANDOFF_SIZE");
 const x=JSON.parse(bytes.toString("utf8"));
 need(exact(x,["schema","runId","code","manifestSha256","rightsSha256","associationSha256","batch"])&&x.schema==="v39.uv022.pre-attestation-handoff.v1"&&x.runId===e.GITHUB_RUN_ID&&x.code===code&&x.manifestSha256===trust.manifestSha256&&x.rightsSha256===trust.rightsSha256&&x.associationSha256===e.UV022_POST_ASSOCIATION_POLICY_SHA256&&batchExact(x.batch),"HANDOFF_SCOPE");
 const {items,...r}=x.batch;Object.defineProperty(r,"privateWires",{value:items,enumerable:false});snapshotBatch(r);return r;
}
/** Trust, field rules and matching policy for one attestation step. Composes the
 * settlement settings from the cycle's own values when none are stored. */
export function preAttestContext(e,code,{publisherLogin,read}={}){
 const trust=readBranchPinnedSignedSourceTrust(e,code),archiveTrust=projectPostArchiveTrust(trust,e,code);
 if(!e.UV022_POST_SETTLEMENT_SCOPE_BASE64)Object.assign(e,composeSettlementValues({env:e,code,trust:archiveTrust,
  packetPolicy:parseReviewedNativePrePolicy(e,trust),publisherLogin,...(read?{read}:{}),
  preReviewerPublicKeyPem:decode(e.UV022_DETACHED_PRE_ATTESTATION_PUBLIC_KEY_BASE64,4096).toString("utf8")}));
 const review=readValidatedPostSettlementScope(e,code,archiveTrust);
 const policy=loadPacketBPolicy(review.packetPolicyInput,e.UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256);
 const associationTrust={policyBytes:decode(review.associationPolicyBase64,16000),expectedPolicySha256:e.UV022_POST_ASSOCIATION_POLICY_SHA256,preReviewerPublicKeyPem:review.preReviewerPublicKeyPem,postReviewerPublicKeyPem:review.postReviewerPublicKeyPem,forbiddenSignerFingerprints:review.forbiddenSignerFingerprints};
 const authority=createDetachedSettlementAuthority({...associationTrust,packetPolicy:policy});
 return {trust,archiveTrust,review,policy,associationTrust,authority};
}
/** Everything the sweep needs besides database pools. The signing key is read
 * here and nowhere else. The record scope is built as the record writer builds it. */
export function preAttestIssueInput(e,ctx,{calendar,sourceLimits}){
 const {trust,archiveTrust,policy,associationTrust,authority}=ctx;
 const field=parseReviewedNativePrePolicy(e,trust),archive=reviewedNativePreProofArchive(e,trust,calendar,field);
 need(archive&&field.policySha256===policy.reviewSha256&&sourceLimits?.manifestSha256===trust.manifestSha256&&sourceLimits?.rightsSha256===trust.rightsSha256&&Date.parse(sourceLimits.rightsNotAfterUtc)>Date.now()&&sha(e.V39_P5_PROVIDER_CONTRACT_SHA256),"ORIGINAL_PRE_POLICY");
 let key;const raw=decode(e[keyName],4500);try{key=createPrivateKey(raw)}finally{raw.fill(0)}
 need(preAttestSignerSeparated({association:authority.scope,forbidden:associationTrust.forbiddenSignerFingerprints,proofFingerprint:field.reviewerFingerprintSha256,laneFingerprint:archive.authorityFingerprintSha256,postFingerprint:e.P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256,key}),"INDEPENDENT_ATTESTATION_SIGNER");
 const conditionalPreScope=selectBranchConditionalPreScope(e,calendar,trust);
 const sourceReadTrust={manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,releaseSha256:trust.releaseSha256,providerContractSha256:e.V39_P5_PROVIDER_CONTRACT_SHA256,...(sha(e.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256)?{conditionalProtocolSha256:e.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256}:{}),limits:{...sourceLimits}};
 return {trust,archiveTrust,scope:originalReviewedLaterScope(trust,{independentlyApprovedStandaloneProtocolSha256:nativeStandaloneLaterProtocol(e),conditionalPreScope}),calendar,archive:{...archive,policy:field.policy,policySha256:field.policySha256,proofReviewerPublicKeyPem:field.reviewerPublicKeyPem,proofReviewerFingerprintSha256:field.reviewerFingerprintSha256},sourceReadTrust,packetPolicy:policy,associationTrust,preSigningKey:key};
}
async function run(mode){
 const e=process.env,code=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 if(!preAttestExecutionHost(e,code,mode))console.error("UV022_PRE_ATTEST_UNMET "+[...unmetSettings(e,{...releaseSettings(code),V39_P5_POST_APPROVED_CODE_SHA:code,P5_CD_GH_PRE_ARMED:"1",
   V39_PHASE6_PROCESS_ARMED:"0",P6_PRIVATE_POST_STORED_REVIEW_APPROVED:"1",P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1"}),
  ...(nativePreModeApproved(e,code)?[]:["PRE_MODE_OR_NONPAID_APPROVAL"]),
  ...unmetSettings(e,{GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
   GITHUB_WORKFLOW_REF:UV022_MANUAL_WORKFLOW_REF,GITHUB_JOB:PRE_ATTEST_JOB,GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",UV022_PRE_ATTEST_CONFIRM:PRE_ATTEST_CONFIRM}),
  ...[...Object.values(roleMaps[mode]??{}),...(mode==="ISSUE"?[keyName]:[])].filter(k=>!e[k]).map(k=>"EMPTY:"+k),
  ...Object.keys(e).filter(k=>e[k]&&(k.endsWith("DATABASE_URL")&&!Object.values(roleMaps[mode]??{}).includes(k)||(k.includes("PRIVATE_KEY")||k.endsWith("_REVIEWER_KEY_BASE64"))&&k!==keyName)).map(k=>"NOT_ALLOWED:"+k),
  ...["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY","RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET","GH_TOKEN","GITHUB_TOKEN"].filter(k=>e[k]).map(k=>"NOT_ALLOWED:"+k)].join(","));
 need(preAttestExecutionHost(e,code,mode),"HOST");
 const planBytes=decode(e.UV022_PROTECTED_ROLE_PLAN_BASE64,262144);
 need(sha(e.UV022_PROTECTED_ROLE_PLAN_SHA256)&&hash(planBytes)===e.UV022_PROTECTED_ROLE_PLAN_SHA256,"PLAN_PIN");
 const plan=loadProtectedRolePlan(planBytes,e.UV022_PROTECTED_ROLE_PLAN_SHA256),roles=roleMaps[mode];
 const ctx=preAttestContext(e,code,{publisherLogin:plan.roles.REVIEW_PUBLISHER?.expectedLogin});
 const {trust,archiveTrust,review,policy,associationTrust}=ctx;
 const names=Object.keys(e),values=names.map(k=>e[k]),stable=()=>preAttestExecutionHost(e,code,mode)&&Object.keys(e).length===names.length&&names.every((k,i)=>e[k]===values[i]);
 need(plan.reviewedCodeSha===code&&Object.entries(roles).every(([k,v])=>plan.roles[k]?.databaseUrlEnv===v)&&plan.roles.DAY_READER.expectedLogin===trust.expectedReaderSessionLogin&&(mode!=="ISSUE"||scientificReaderPlanMatches(plan,"POST_SCOPED"))&&(mode!=="PUBLISH"||plan.roles.REVIEW_PUBLISHER.expectedLogin===review.expectedPublisherSessionLogin),"ROLE_SCOPE");
 const issueInput=mode==="ISSUE"?preAttestIssueInput(e,ctx,{calendar:loadUv022EnrollmentCalendar(e,loadOriginalSignedDayPlans(e)),sourceLimits:plan.sourceLimits}):null;
 const ports=createProtectedRuntimePorts({plan,actualCodeSha:code,env:Object.fromEntries(Object.values(roles).map(k=>[k,e[k]]))});
 const ctrl=new AbortController(),abort=()=>ctrl.abort(),timer=setTimeout(abort,180000),softDeadlineMs=Date.now()+DETACHED_PRE_WALK.softBudgetMs;
 process.once("SIGINT",abort);process.once("SIGTERM",abort);
 try{
  const signal=ctrl.signal,admitted=async()=>!signal.aborted&&stable()&&await ports.commission(Object.keys(roles))===true&&!signal.aborted&&stable();
  need(await admitted(),"COMMISSION");
  if(mode==="ISSUE"){
   const sweep=createStoredProductionDetachedPreAttestationSweep({...issueInput,readerPool:ports.get("DAY_READER"),sourcePool:ports.get("SOURCE_READ"),scopedPool:ports.get("POST_SCOPED"),assertCommissioned:admitted,signal,limit,softDeadlineMs});
   const result=await sweep();need(await admitted(),"ISSUE_SCOPE_DRIFT");
   const bytes=makePreAttestationHandoff(e,code,archiveTrust,result),fd=openSync(handoffPath(e),constants.O_CREAT|constants.O_EXCL|constants.O_WRONLY|constants.O_NOFOLLOW,0o600);
   try{writeFileSync(fd,bytes)}finally{closeSync(fd)}
   console.log(JSON.stringify({status:"PRE_ATTEST_ISSUER_HANDOFF_READY_NOT_PUBLISHED",selected:result.selected,issued:result.issued,alreadyVerified:result.alreadyVerified,unverified:result.unverified,unverifiedStages:result.unverifiedStages??{},walkStopped:result.walk?.stopped??null,walkPages:result.walk?.pages??0,providerCalls:0,databaseWrites:0}));
  }else{
   const fd=openSync(handoffPath(e),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);let batch;
   try{const st=fstatSync(fd);need(st.isFile()&&st.uid===process.getuid()&&st.nlink===1&&(st.mode&0o777)===0o600&&st.size>0&&st.size<=max,"HANDOFF_FILE");batch=parsePreAttestationHandoff(readFileSync(fd),e,code,archiveTrust)}finally{closeSync(fd)}
   const publish=createProductionDetachedPreAttestationPublisher({trust:{...archiveTrust,expectedPublisherSessionLogin:review.expectedPublisherSessionLogin},packetPolicy:policy,associationTrust,readerPool:ports.get("DAY_READER"),writerPool:ports.get("REVIEW_PUBLISHER"),assertCommissioned:admitted,signal});
   const result=await createProtectedSignedReviewTick({kind:"PRE_ATTESTATION",issue:async()=>batch,publish:async x=>{need(await admitted(),"PUBLISH_SCOPE");return publish(x)},limit,examineLimit:DETACHED_PRE_WALK.examineLimit,signal})();
   console.log(JSON.stringify(result));process.exitCode=await admitted()&&["NO_DUE_WORK","PRE_ATTESTATION_PUBLISHED_VERIFIED"].includes(result.status)?0:2;
  }
 }finally{clearTimeout(timer);process.removeListener("SIGINT",abort);process.removeListener("SIGTERM",abort);await ports.close()}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const mode=process.argv[2]==="--issue"?"ISSUE":process.argv[2]==="--publish"?"PUBLISH":null;
 if(process.argv.length!==3||!mode){console.error("UV022_PRE_ATTEST_EXEC_USAGE");process.exitCode=2}
 else run(mode).catch(error=>{console.error("UV022_PRE_ATTEST_EXEC_HELD_NO_PROVIDER_NO_REPLAY",mode,safeCode(error));process.exitCode=2});
}
