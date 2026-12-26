// Historical S176 credential-free diagnostic, NOT the S191 executing job.
// G14 scheduling seam (S176): dedicated protected job for the detached
// T-6h/T-90m PRE attestation. This module is FAIL-CLOSED. It never opens a
// database, never reads secret values or private keys, never calls a
// provider and never signs or publishes anything. It only proves the exact
// host identity and reports PRESENCE of configured authority names.
// The attestation sweep (ISSUE_DETACHED_PRE_ATTESTATION + publish) is NOT
// wired in this diagnostic; S191 execution lives in uv022-pre-attest-execution.
// Every diagnostic run returns PRE_ATTEST_HOLD and exits non-zero.
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {UV022_MANUAL_WORKFLOW_REF,UV022_RELEASE_BRANCH} from "./uv022-branch-workflow-identity.mjs";

export const PRE_ATTEST_JOB="protected-branch-detached-pre-attestation";
export const PRE_ATTEST_CONFIRM="UV022_RUN_SIGNED_DETACHED_PRE_ATTESTATION_NO_PROVIDER";
export const PRE_ATTEST_HOLD="UV022_ADMISSION_HOLD_PRE_ATTEST_NOT_WIRED";
const REF="refs/heads/"+UV022_RELEASE_BRANCH;
const sha40=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x);
const need=(x,why)=>{if(!x)throw Error("UV022_BRANCH_PRE_ATTEST_"+why)};

// Presence flags are computed in the workflow as '1' or '0' from
// `secrets.NAME != ''`. Values never enter this process.
export const PRE_ATTEST_PRESENCE_FLAGS=Object.freeze([
 "PRESENT_P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256",
 "PRESENT_P6_PHASE7_PRIVATE_REVIEW_PUBLISHER_LOGIN",
 "PRESENT_V39_P5_POST_APPROVED_CODE_SHA",
 "PRESENT_UV022_POST_REVIEWED_ROUTE_BASE64",
 "PRESENT_UV022_POST_REVIEWED_ROUTE_SHA256",
 "PRESENT_UV022_POST_SETTLEMENT_SCOPE_BASE64",
 "PRESENT_UV022_POST_SETTLEMENT_SCOPE_SHA256",
 "PRESENT_UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256",
 "PRESENT_UV022_POST_ASSOCIATION_POLICY_SHA256"
]);

// Any broad or restricted credential visible to this job is a refusal.
const forbiddenInputs=Object.freeze(["DATABASE_URL","V39_DATABASE_RUNTIME_URL","V39_P5_SOURCE_DATABASE_URL",
 "P6_PHASE7_POST_SCOPED_DATABASE_URL","P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64",
 "AERODATABOX_API_KEY","AERODATABOX_WEBHOOK_SECRET","RAPIDAPI_KEY","GH_TOKEN","GITHUB_TOKEN"]);

export function preAttestHostApproved(e,code){
 return !!e&&sha40(code)&&e.GITHUB_ACTIONS==="true"&&
  e.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&e.GITHUB_REF===REF&&
  e.GITHUB_WORKFLOW_REF===UV022_MANUAL_WORKFLOW_REF&&
  e.GITHUB_JOB===PRE_ATTEST_JOB&&e.GITHUB_EVENT_NAME==="workflow_dispatch"&&
  e.GITHUB_RUN_ATTEMPT==="1"&&/^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??"")&&
  e.GITHUB_SHA===code&&e.UV022_PRE_ATTEST_CONFIRM===PRE_ATTEST_CONFIRM&&
  e.ADB_AUTO_COLLECT==="0"&&e.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&
  !forbiddenInputs.some(k=>e[k]);
}

export function preAttestPresence(e){
 const presence=Object.fromEntries(PRE_ATTEST_PRESENCE_FLAGS.map(k=>[k.slice("PRESENT_".length),e[k]==="1"]));
 return Object.freeze({
  presence:Object.freeze(presence),
  missing:Object.freeze(Object.keys(presence).filter(k=>!presence[k]))
 });
}

// Always a hold in this increment: no sweep, no provider, no database write.
export function runProtectedBranchPreAttestHold(env=process.env,{code}={}){
 const sha=code??execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 need(preAttestHostApproved(env,sha),"OWNER");
 const p=preAttestPresence(env);
 return Object.freeze({
  status:PRE_ATTEST_HOLD,
  sweep:"NOT_EXECUTED",
  providerCalls:0,
  databaseWrites:0,
  signedArtifactsWritten:0,
  missingAuthority:p.missing,
  presence:p.presence
 });
}

async function main(){
 need(process.argv.length===3&&process.argv[2]==="--once","USAGE");
 const r=runProtectedBranchPreAttestHold();
 console.log(JSON.stringify(r));
 console.log(PRE_ATTEST_HOLD);
 // A hold is never green, so a dispatch cannot look like a completed attestation.
 process.exitCode=2;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 main().catch(()=>{console.error("UV022_BRANCH_PRE_ATTEST_REFUSED_NO_REPLAY");process.exitCode=2});
}
