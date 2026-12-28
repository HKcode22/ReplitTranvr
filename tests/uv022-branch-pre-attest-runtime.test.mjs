import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {
 PRE_ATTEST_CONFIRM,PRE_ATTEST_HOLD,PRE_ATTEST_JOB,PRE_ATTEST_PRESENCE_FLAGS,
 preAttestHostApproved,preAttestPresence,runProtectedBranchPreAttestHold
} from "../scripts/uv022-branch-pre-attest-runtime.mjs";

const code="b".repeat(40);
const base=()=>({
 GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
 GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
 GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-private-transport-two-login-readonly-manual.yml@refs/heads/phase6b/uv022-clean-restart",
 GITHUB_JOB:PRE_ATTEST_JOB,GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",
 GITHUB_RUN_ID:"51600000001",GITHUB_SHA:code,
 UV022_PRE_ATTEST_CONFIRM:PRE_ATTEST_CONFIRM,ADB_AUTO_COLLECT:"0",
 NODE_TLS_REJECT_UNAUTHORIZED:"1"
});

test("exact host identity is the only approved dispatch", () => {
 assert.equal(preAttestHostApproved(base(),code),true);
 const cases=[
  ["wrong job",{GITHUB_JOB:"protected-branch-current-later-pre"}],
  ["wrong confirm",{UV022_PRE_ATTEST_CONFIRM:"UV022_RUN_SIGNED_T6_T90_PRE_NO_PROVIDER"}],
  ["wrong ref",{GITHUB_REF:"refs/heads/main"}],
  ["wrong workflow file",{GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/other.yml@refs/heads/phase6b/uv022-clean-restart"}],
  ["rerun attempt",{GITHUB_RUN_ATTEMPT:"2"}],
  ["sha mismatch",{GITHUB_SHA:"c".repeat(40)}],
  ["not a dispatch",{GITHUB_EVENT_NAME:"schedule"}],
  ["auto collect armed",{ADB_AUTO_COLLECT:"1"}],
  ["tls disabled",{NODE_TLS_REJECT_UNAUTHORIZED:"0"}],
  ["database url visible",{DATABASE_URL:"postgres://x"}],
  ["private key visible",{P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64:"x"}],
  ["github token visible",{GITHUB_TOKEN:"t"}]
 ];
 for(const [name,patch] of cases)
  assert.equal(preAttestHostApproved({...base(),...patch},code),false,name);
 assert.equal(preAttestHostApproved(base(),"not-a-sha"),false);
});

test("presence flags report names only and never values", () => {
 const all=Object.fromEntries(PRE_ATTEST_PRESENCE_FLAGS.map(k=>[k,"1"]));
 const full=preAttestPresence(all);
 assert.deepEqual(full.missing,[]);
 const partial=preAttestPresence({...all,PRESENT_UV022_POST_REVIEWED_ROUTE_BASE64:"0"});
 assert.deepEqual(partial.missing,["UV022_POST_REVIEWED_ROUTE_BASE64"]);
 // Only the exact '1' counts as present; empty or raw values do not.
 const raw=preAttestPresence({PRESENT_UV022_POST_ASSOCIATION_POLICY_SHA256:"secret-value"});
 assert.equal(raw.presence.UV022_POST_ASSOCIATION_POLICY_SHA256,false);
 assert.equal(JSON.stringify(raw).includes("secret-value"),false);
});

test("runtime is a hold with no sweep, provider or database effect", () => {
 const r=runProtectedBranchPreAttestHold(base(),{code});
 assert.equal(r.status,PRE_ATTEST_HOLD);
 assert.equal(r.sweep,"NOT_EXECUTED");
 assert.equal(r.providerCalls,0);
 assert.equal(r.databaseWrites,0);
 assert.equal(r.signedArtifactsWritten,0);
 assert.throws(()=>runProtectedBranchPreAttestHold({...base(),GITHUB_JOB:"other"},{code}),/UV022_BRANCH_PRE_ATTEST_OWNER/);
});

test("command line exits non-zero and never reports success", () => {
 const run=spawnSync(process.execPath,["scripts/uv022-branch-pre-attest-runtime.mjs","--once"],{
  encoding:"utf8",env:{PATH:process.env.PATH},timeout:20000});
 assert.notEqual(run.status,0);
 assert.equal(run.status,2);
});

import {generateKeyPairSync,createHash} from "node:crypto";
import {preAttestExecutionHost,preAttestSignerSeparated,makePreAttestationHandoff,parsePreAttestationHandoff} from "../scripts/uv022-pre-attest-execution.mjs";
const digest=x=>createHash("sha256").update(x).digest("hex");
test("S191 real issuer/publisher step isolation; no paid route or private key in publisher",()=>{
 const e={...base(),V39_PHASE6_PROCESS_ARMED:"0",P5_CD_GH_PRE_APPROVED_CODE_SHA:code,V39_P5_POST_APPROVED_CODE_SHA:code,P5_CD_GH_PRE_STOP:"0",P5_CD_GH_PRE_ARMED:"1",P5_CD_GH_PRE_MODE:"PHASE6_APPROVED",P6_NONPAID_DAILY_POLICY_SHA256:"c".repeat(64),P6_INDEPENDENT_NONPAID_PRE_APPROVAL:"v39.nonpaid-pre-preservation.v1:"+code+":"+"c".repeat(64),V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",P6_PRIVATE_POST_STORED_REVIEW_APPROVED:"1",P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",P6_PRIVATE_READER_DATABASE_URL:"fixture",V39_P5_SOURCE_DATABASE_URL:"fixture",P6_PHASE7_POST_SCOPED_DATABASE_URL:"fixture",P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64:"fixture"};
 assert(preAttestExecutionHost(e,code,"ISSUE"));
 for(const p of [{P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64:"fixture"},{P6_PRIVATE_PUBLISHER_DATABASE_URL:"fixture"},{P5_CD_GH_PRE_STOP:"1"},{P5_CD_GH_PRE_APPROVED_CODE_SHA:"d".repeat(40)},{V39_PHASE6_PROCESS_ARMED:"1"},{AERODATABOX_API_KEY:"fixture"},{P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64:""}])assert.equal(preAttestExecutionHost({...e,...p},code,"ISSUE"),false);
 const p={...e,V39_P5_SOURCE_DATABASE_URL:"",P6_PHASE7_POST_SCOPED_DATABASE_URL:"",P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64:"",P6_PRIVATE_PUBLISHER_DATABASE_URL:"fixture"};
 assert(preAttestExecutionHost(p,code,"PUBLISH"));assert.equal(preAttestExecutionHost({...p,P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64:"fixture"},code,"PUBLISH"),false);
 const pair=generateKeyPairSync("ed25519"),fp=digest(pair.publicKey.export({format:"der",type:"spki"})),proof="1".repeat(64),lane="2".repeat(64),post="3".repeat(64);
 const signer={association:{preReviewerFingerprintSha256:fp,postReviewerFingerprintSha256:post},forbidden:[proof,lane],proofFingerprint:proof,laneFingerprint:lane,postFingerprint:post,key:pair.privateKey};
 assert(preAttestSignerSeparated(signer));assert.equal(preAttestSignerSeparated({...signer,proofFingerprint:fp,forbidden:[fp,lane]}),false);assert.equal(preAttestSignerSeparated({...signer,forbidden:[proof]}),false);
});
test("S191 private same-run receipt scope and partial accounting",()=>{
 const e={...base(),UV022_POST_ASSOCIATION_POLICY_SHA256:"9".repeat(64)},t={manifestSha256:"a".repeat(64),rightsSha256:"b".repeat(64)};
 const r=Object.defineProperty({status:"DETACHED_PRE_ATTESTATION_BATCH_NO_GO",selected:1,issued:0,alreadyVerified:0,unverified:1,providerCalls:0,databaseWrites:0,physicalGateOutVerified:false,coverageComplete:true,heldShards:0},"privateWires",{value:[],enumerable:false});
 const b=makePreAttestationHandoff(e,code,t,r);assert.equal(parsePreAttestationHandoff(b,e,code,t).unverified,1);
 assert.throws(()=>parsePreAttestationHandoff(b,{...e,GITHUB_RUN_ID:"51600000002"},code,t),/HANDOFF_SCOPE/);
 assert.throws(()=>parsePreAttestationHandoff(b,{...e,UV022_POST_ASSOCIATION_POLICY_SHA256:"8".repeat(64)},code,t),/HANDOFF_SCOPE/);
 assert.throws(()=>makePreAttestationHandoff(e,code,t,{...r,selected:0}),/ISSUER_RECEIPT/);
});
test("S191 branch workflow has actual separate issuer and publisher, diagnostic is not success",async t=>{
 if(import.meta.url.includes("/.uv022-main/"))return t.skip("complete-main overlay: branch workflow not present");
 const wf=readFileSync("./.github/workflows/phase6-private-transport-two-login-readonly-manual.yml","utf8");
 const j=wf.split("\n  "+PRE_ATTEST_JOB+":\n")[1].split("\n  protected-branch-existing-actors-readonly:")[0];
 assert.match(j,/node scripts\/uv022-session-loop\.mjs -- scripts\/uv022-pre-attest-once\.mjs/);
 assert.doesNotMatch(j,/secrets\.UV022_POST_REVIEWED_ROUTE_BASE64|secrets\.P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64|schedule:|continue-on-error:/);
 assert.match(j,/if: always\(\)/);
 // The two halves are separate processes; neither gets the other's secrets.
 const {stageEnvironment,WITHHELD}=await import("../scripts/uv022-pre-attest-once.mjs");
 assert.deepEqual([...WITHHELD["--issue"]],["P6_PRIVATE_PUBLISHER_DATABASE_URL"]);
 const publish=stageEnvironment({V39_P5_SOURCE_DATABASE_URL:"s",P6_PHASE7_POST_SCOPED_DATABASE_URL:"c"},"--publish");
 assert.deepEqual(publish,{});
 assert.ok(WITHHELD["--publish"].includes("P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64"));
});
