#!/usr/bin/env node
// The protected job that produces the T-6h and T-90m records.
//   node scripts/uv022-branch-later-runtime.mjs --once     both stages
//   ... records | proofs                                   one stage
// --once starts the two stages as separate processes and strips each one's
// environment of the other's signing key. Nothing here calls the provider,
// writes PRE or spends anything, and only counts and codes are printed.
import {RELEASE_REF} from "./uv022-release-branch.mjs";
import {unmetSettings,releaseSettings} from "../server/collection/unmet-settings.mjs";
import {execFileSync,spawnSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {createHash,createPublicKey} from "node:crypto";
import {pathToFileURL,fileURLToPath} from "node:url";
import {createProtectedRuntimePorts,loadProtectedRolePlan} from "../server/collection/protected-runtime.mjs";
import {protectedUv022WorkflowRefApproved,UV022_LEGACY_WORKFLOW_REF} from "./uv022-branch-workflow-identity.mjs";
import {readBranchPinnedSignedSourceTrust} from "./uv022-branch-source-runtime.mjs";
import {parseReviewedNativePrePolicy,reviewedNativePreProofArchive} from "./uv022-branch-pre-runtime.mjs";
import {nativeStandaloneLaterProtocol} from "./uv022-standalone-approval.mjs";
import {reviewerKey,REVIEWER_KEY_NAMES,LATER_REVIEWER_KEY_NAME} from "./uv022-cycle-package.mjs";
import {publishT24Packets,t24RecordsOk} from "../server/collection/t24-publish.mjs";
import {laterCycleFacts,laterTimingPolicyBytes,bindReferenceLinkPolicy,publishLaterPackets,
 publishLaneReceipts,publishFieldProofs,safeCode,laterRecordsOk,laterProofsOk} from "../server/collection/later-producer.mjs";

export const BRANCH_LATER_CONFIRM="UV022_PRODUCE_SIGNED_LATER_RECORDS_NO_PROVIDER";
export const BRANCH_LATER_JOB="protected-branch-later-records";
const LANE_PRIVATE="P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PRIVATE_KEY_BASE64";
const PROOF_PRIVATE="P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64";
// Each stage runs without the keys of the other.
export const WITHHELD=Object.freeze({records:Object.freeze([PROOF_PRIVATE]),
 proofs:Object.freeze([LANE_PRIVATE,REVIEWER_KEY_NAMES.daily,REVIEWER_KEY_NAMES.registry,LATER_REVIEWER_KEY_NAME])});
export const LATER_ROLES=Object.freeze({DAY_READER:"P6_PRIVATE_READER_DATABASE_URL",
 SOURCE_READ:"V39_P5_SOURCE_DATABASE_URL",REVIEW_PUBLISHER:"P6_PRIVATE_PUBLISHER_DATABASE_URL"});

const need=(ok,code)=>{if(!ok)throw Error("UV022_BRANCH_LATER_"+code)};
const hash=x=>createHash("sha256").update(x).digest("hex");
const sha64=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const fingerprint=key=>hash((key.type==="public"?key:createPublicKey(key)).export({type:"spki",format:"der"}));

export function branchLaterHostApproved(e,code){
 return !!e&&/^[a-f0-9]{40}$/.test(code??"")&&e.GITHUB_ACTIONS==="true"&&e.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&
  e.GITHUB_REF===RELEASE_REF&&
  protectedUv022WorkflowRefApproved(e,UV022_LEGACY_WORKFLOW_REF)&&
  e.GITHUB_JOB===BRANCH_LATER_JOB&&e.GITHUB_EVENT_NAME==="workflow_dispatch"&&e.GITHUB_RUN_ATTEMPT==="1"&&e.GITHUB_SHA===code&&
  e.UV022_BRANCH_LATER_CONFIRM===BRANCH_LATER_CONFIRM&&e.P5_CD_GH_PRE_APPROVED_CODE_SHA===code&&e.P5_CD_GH_PRE_STOP==="0"&&
  e.V39_PHASE5_FREEZE_SIGNED==="1"&&e.V39_PHASE5_SOURCE_RIGHTS_APPROVED==="1"&&e.P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED==="1"&&
  e.ADB_AUTO_COLLECT==="0"&&!e.AERODATABOX_API_KEY&&!e.DATABASE_URL&&!e.V39_DATABASE_RUNTIME_URL&&
  e.NODE_TLS_REJECT_UNAUTHORIZED!=="0";
}

/** Everything a stage needs, from the signed values the job holds. Exported so
 * the whole set-up can be exercised without GitHub. */
export function loadLaterInputs(env,code,{read=readFileSync,builtAt,stage}){
 const trust=readBranchPinnedSignedSourceTrust(env,code);
 const fieldProofTrust=parseReviewedNativePrePolicy(env,trust);
 const dailyPolicyBytes=Buffer.from(env.P6_NONPAID_DAILY_POLICY_BASE64??"","base64");
 const standalone=nativeStandaloneLaterProtocol(env);
 need(standalone,"STANDALONE_NOT_APPROVED");
 const facts=laterCycleFacts({dailyPolicyBytes,dailyPolicySha256:env.P6_NONPAID_DAILY_POLICY_SHA256,
  standaloneProtocolSha256:standalone,conditionalProtocolSha256:env.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256});
 const signers=reviewedNativePreProofArchive(env,trust,{policyBytes:dailyPolicyBytes},fieldProofTrust);
 need(signers,"SIGNER_PINS");
 const archive=Object.freeze({policy:fieldProofTrust.policy,policySha256:fieldProofTrust.policySha256,
  authorityPublicKeyPem:signers.authorityPublicKeyPem,authorityFingerprintSha256:signers.authorityFingerprintSha256,
  proofReviewerPublicKeyPem:fieldProofTrust.reviewerPublicKeyPem,proofReviewerFingerprintSha256:fieldProofTrust.reviewerFingerprintSha256,
  forbiddenSignerFingerprints:signers.forbiddenSignerFingerprints});
 const builderSha256=hash(read(fileURLToPath(new URL("../server/collection/later-producer.mjs",import.meta.url))));
 const inputs={trust,facts,archive,policy:fieldProofTrust.policy,policySha256:fieldProofTrust.policySha256,
  codeSha:trust.reviewedCodeSha,builderSha256,builderFrozenAtUtc:builtAt};
 if(stage==="records"){
  need(!env[PROOF_PRIVATE],"PROOF_KEY_IN_RECORDS_STAGE");
  // The cycle pins its registry reviewer as the day reviewer (the package's
  // dayReviewerFingerprintSha256), the key day publication signs indexes with.
  const dayKey=reviewerKey(env,REVIEWER_KEY_NAMES.registry),laneKey=reviewerKey(env,LANE_PRIVATE);
  need(fingerprint(dayKey)===trust.dayReviewerFingerprintSha256,"DAY_KEY_DOES_NOT_MATCH_THE_CYCLE");
  need(fingerprint(laneKey)===signers.authorityFingerprintSha256,"LANE_KEY_DOES_NOT_MATCH");
  const stored=Buffer.from(env.P6_PHASE7_PRE_REFERENCE_LINK_POLICY_BASE64??"","base64");
  need(sha64(env.P6_PHASE7_PRE_REFERENCE_LINK_POLICY_SHA256)&&hash(stored)===env.P6_PHASE7_PRE_REFERENCE_LINK_POLICY_SHA256,"REFERENCE_POLICY_PIN");
  const linkPolicy=bindReferenceLinkPolicy({stored:JSON.parse(stored.toString("utf8")),policy:fieldProofTrust.policy,
   policySha256:fieldProofTrust.policySha256,facts});
  // Read only for a cycle with 24-hour records; its list is signed with the later reviewer's key.
  if(!facts.t24Records)return Object.freeze({...inputs,dayKey,laneKey,linkPolicy});
  const laterKey=reviewerKey(env,LATER_REVIEWER_KEY_NAME);
  need(fingerprint(laterKey)===facts.laterReviewerFingerprintSha256,"LATER_KEY_DOES_NOT_MATCH");
  return Object.freeze({...inputs,dayKey,laneKey,linkPolicy,laterKey,policySha256Daily:env.P6_NONPAID_DAILY_POLICY_SHA256});
 }
 need(stage==="proofs"&&!env[LANE_PRIVATE]&&!env[REVIEWER_KEY_NAMES.daily]&&!env[REVIEWER_KEY_NAMES.registry],"SIGNING_KEY_IN_PROOF_STAGE");
 const proofKey=reviewerKey(env,PROOF_PRIVATE);
 need(fingerprint(proofKey)===fieldProofTrust.reviewerFingerprintSha256,"PROOF_KEY_DOES_NOT_MATCH");
 return Object.freeze({...inputs,proofKey,timingPolicyBytes:laterTimingPolicyBytes({facts,manifestSha256:trust.manifestSha256})});
}

export async function runLaterStage({stage,inputs,pools,sourceReadTrust,assertCommissioned,signal}){
 const trust={...inputs.trust,expectedPublisherSessionLogin:inputs.publisherLogin};
 const config={...inputs,trust,pools,sourceReadTrust,assertCommissioned,signal};
 if(stage==="records"){
  const packets=await publishLaterPackets(config);
  // The 24-hour step comes second and cannot stop the other two horizons.
  let early=null;
  if(inputs.facts.t24Records)try{early=await publishT24Packets(config)}catch(e){early={failedShards:1,unreadable:0,failures:{[safeCode(e)]:1}}}
  const receipts=await publishLaneReceipts(config);
  // A stored response with no published day behind it gets no record. Say so
  // without stopping the proofs of the other flights.
  if(packets.noLiveDay||packets.noSourceRoute)console.log("::warning::UV022 responses without a published day: "+(packets.noLiveDay+packets.noSourceRoute));
  return {status:"UV022_LATER_RECORDS_DONE",packets,receipts,...(early?{t24:early}:{}),providerCalls:0,paidGo:false,
   ok:laterRecordsOk(packets,receipts)&&(!early||t24RecordsOk(early))};
 }
 const proofs=await publishFieldProofs(config);
 return {status:"UV022_LATER_PROOFS_DONE",proofs,providerCalls:0,paidGo:false,ok:laterProofsOk(proofs)};
}

async function runStage(stage,env){
 const git=args=>execFileSync("git",args,{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 const code=git(["rev-parse","HEAD"]);
 if(!branchLaterHostApproved(env,code))console.error("UV022_BRANCH_LATER_UNMET "+unmetSettings(env,releaseSettings(code)).join(","));
 need(branchLaterHostApproved(env,code),"OWNER");
 const builtAt=new Date(Number(git(["log","-1","--format=%ct"]))*1000).toISOString();
 const inputs=loadLaterInputs(env,code,{builtAt,stage});
 const raw=Buffer.from(env.UV022_PROTECTED_ROLE_PLAN_BASE64??"","base64");
 need(sha64(env.UV022_PROTECTED_ROLE_PLAN_SHA256)&&hash(raw)===env.UV022_PROTECTED_ROLE_PLAN_SHA256,"ROLE_PLAN_PIN");
 const plan=loadProtectedRolePlan(raw,env.UV022_PROTECTED_ROLE_PLAN_SHA256),roles=Object.keys(LATER_ROLES);
 const trust=inputs.trust;
 need(plan.reviewedCodeSha===code&&roles.every(k=>plan.roles[k]?.databaseUrlEnv===LATER_ROLES[k]&&env[LATER_ROLES[k]])&&
  plan.roles.DAY_READER.expectedLogin===trust.expectedReaderSessionLogin&&
  plan.sourceLimits?.manifestSha256===trust.manifestSha256&&plan.sourceLimits?.rightsSha256===trust.rightsSha256&&
  Date.parse(plan.sourceLimits.rightsNotAfterUtc)>Date.now()&&sha64(env.V39_P5_PROVIDER_CONTRACT_SHA256),"SCOPED_ROLES");
 const sourceReadTrust={manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,releaseSha256:trust.releaseSha256,
  providerContractSha256:env.V39_P5_PROVIDER_CONTRACT_SHA256,
  conditionalProtocolSha256:inputs.facts.conditionalProtocolSha256,limits:{...plan.sourceLimits}};
 const ports=createProtectedRuntimePorts({plan,actualCodeSha:code,
  env:Object.fromEntries(roles.map(k=>[LATER_ROLES[k],env[LATER_ROLES[k]]]))});
 const ctrl=new AbortController(),abort=()=>ctrl.abort(),timer=setTimeout(abort,240000);
 process.once("SIGTERM",abort);process.once("SIGINT",abort);
 try{
  return await runLaterStage({stage,sourceReadTrust,signal:ctrl.signal,
   inputs:{...inputs,publisherLogin:ports.expectedLogin("REVIEW_PUBLISHER")},
   pools:{reader:ports.get("DAY_READER"),source:ports.get("SOURCE_READ"),publisher:ports.get("REVIEW_PUBLISHER")},
   assertCommissioned:async()=>!ctrl.signal.aborted&&await ports.commission(roles)===true&&!ctrl.signal.aborted});
 }finally{
  clearTimeout(timer);
  await ports.close();
 }
}

export function stageEnvironment(env,stage){
 return Object.fromEntries(Object.entries(env).filter(([name])=>!WITHHELD[stage].includes(name)));
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const mode=process.argv[2];
 try{
  need(process.argv.length===3&&["--once","records","proofs"].includes(mode),"USAGE");
  if(mode==="--once"){
   let worst=0;
   for(const stage of ["records","proofs"]){
    const r=spawnSync(process.execPath,[...process.execArgv,process.argv[1],stage],{stdio:"inherit",env:stageEnvironment(process.env,stage)});
    worst=Math.max(worst,r.status??2);
   }
   process.exitCode=worst;
  }else{
   const result=await runStage(mode,process.env);
   console.log(JSON.stringify(result));
   process.exitCode=result.ok?0:2;
  }
 }catch(error){
  console.error("UV022_BRANCH_LATER_REFUSED "+safeCode(error));
  process.exitCode=2;
 }
}
