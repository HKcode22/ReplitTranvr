import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,existsSync} from "node:fs";
import {admitBranchRetention,verifyBranchRetentionNativeBlobs,VERIFY_CONFIRM,APPLY_CONFIRM} from "../scripts/uv022-branch-retention-runtime.mjs";
import {UV022_MANUAL_WORKFLOW_REF} from "../scripts/uv022-branch-workflow-identity.mjs";
const code="b".repeat(40),host="fixture.example.invalid";
const env=()=>({GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",GITHUB_WORKFLOW_REF:UV022_MANUAL_WORKFLOW_REF,GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_JOB:"protected-branch-retention-due-only",GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"123456",GITHUB_SHA:code,UV022_BRANCH_RETENTION_APPROVED_CODE_SHA:code,UV022_BRANCH_RETENTION_CONFIRM:VERIFY_CONFIRM,ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0",P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256:createHash("sha256").update(host+"/neondb").digest("hex"),P5_PRIMARY_FIDS_SWEEP_DATABASE_URL:"postgresql://phase5_primary_fids_expiry_prod20261116:fixture@"+host+"/neondb?sslmode=require",P5_RETENTION_READER_DATABASE_URL:"postgresql://phase5_retention_reader_prod20261114:fixture@"+host+"/neondb?sslmode=require"});
test("S172 branch owns immutable native retention verifier and exact SQL bodies",()=>assert.equal(verifyBranchRetentionNativeBlobs(),true));
test("S172 no branch retention without exact reviewed host and two original restricted credentials; apply separately authorized",()=>{
 const e=env();assert.equal(admitBranchRetention(e,code).apply,false);
 for(const patch of [{GITHUB_REF:"refs/heads/main"},{GITHUB_RUN_ATTEMPT:"2"},{GITHUB_JOB:"other"},{UV022_BRANCH_RETENTION_APPROVED_CODE_SHA:"a".repeat(40)},{DATABASE_URL:"forbidden"},{AERODATABOX_API_KEY:"forbidden"},{P6_PHASE7_POST_SCOPED_DATABASE_URL:"forbidden"},{P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64:"forbidden"},{NODE_TLS_REJECT_UNAUTHORIZED:"0"},{P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256:"a".repeat(64)}])assert.throws(()=>admitBranchRetention({...e,...patch},code));
 const a={...e,UV022_BRANCH_RETENTION_CONFIRM:APPLY_CONFIRM};assert.throws(()=>admitBranchRetention(a,code),/INDEPENDENT_APPLY_APPROVAL/);
 Object.assign(a,{UV022_BRANCH_RETENTION_APPLY_ENABLED:"1",P5_PRIMARY_FIDS_EXPIRY_ENABLED:"true",P5_PRIMARY_FIDS_EXPIRY_APPROVAL:"APPLY_REVIEWED_PRIMARY_FIDS_EXPIRY_ONLY_NO_PROVIDER"});
 assert.equal(admitBranchRetention(a,code).apply,true);
 assert.throws(()=>admitBranchRetention({...a,P6_PRIVATE_EPOCH_EXPIRY_MODE:"COMMISSION_VERIFY_ONLY"},code),/PRIVATE_COMMISSION_MODE/);
 const p={...a,P6_PRIVATE_EPOCH_EXPIRY_MODE:"APPLY_DUE_ONLY",P6_PRIVATE_EPOCH_EXPIRY_MANIFEST_SHA256:"1".repeat(64),P6_PRIVATE_EPOCH_EXPIRY_APPROVAL:"APPLY_REVIEWED_PRIVATE_EPOCH_EXPIRY_ONLY_NO_PROVIDER"};
 assert.equal(admitBranchRetention(p,code).privateExpiry.apply,true);
 assert.equal(admitBranchRetention({...p,UV022_BRANCH_RETENTION_CONFIRM:VERIFY_CONFIRM},code).privateExpiry.apply,false);
});
test("S172 workflow is explicitly nonpaid and does not inject paid or scientific signer secrets",()=>{
 for(const path of [".github/workflows/phase6-private-transport-two-login-readonly-manual.yml",".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml"]){
  if(!existsSync(path))continue;const s=readFileSync(path,"utf8");if(!s.includes("  protected-branch-retention-due-only:"))continue;
  const b=s.split("\n  protected-branch-retention-due-only:")[1].split("\n  protected-branch-signed-post-settlement:")[0];
  assert.deepEqual([...b.matchAll(/secrets\.([A-Z0-9_]+)/g)].map(x=>x[1]),["P5_PRIMARY_FIDS_SWEEP_DATABASE_URL","P5_RETENTION_READER_DATABASE_URL"]);
  assert.match(b,/vars\.UV022_BRANCH_RETENTION_APPROVED_CODE_SHA == github\.sha/);
  assert.doesNotMatch(b,/schedule:|continue-on-error:/);
 }
});

test("the V0133 profile is accepted by the deletion core and admitted from settings",async()=>{
 const core=await import("../scripts/uv022-retention-native/v39_phase6_private_epoch_expiry_runtime_v39.mjs");
 const wrapper=await import("../scripts/uv022-retention-native/v39_phase5_primary_fids_expiry_github_v39.mjs");
 assert.equal(wrapper.privateExpiryStatusSql(core.P6_PRIVATE_DERIVED_PROFILE),wrapper.P6_PRIVATE_DERIVED_SQL);
 // An unknown profile is refused before any read; V0133 gets as far as reading.
 const reader={connect:async()=>{throw Error("REACHED_READ")}},writer={connect:async()=>{throw Error("UNUSED")}};
 const run=p=>core.runP6PrivateEpochExpiryCore({writer,reader,manifest:"a".repeat(64),privateDeadlineProfile:p});
 await assert.rejects(run("V9999"),/INVALID_PRIVATE_DEADLINE_PROFILE/);
 await assert.rejects(run(core.P6_PRIVATE_DERIVED_PROFILE),e=>!/INVALID_PRIVATE_DEADLINE_PROFILE/.test(e.message));
});

test("a stopped deletion run names its check and never prints error text",async()=>{
 const {retentionHoldCode}=await import("../scripts/uv022-branch-retention-runtime.mjs");
 assert.equal(retentionHoldCode(Error("EXACT_FUNCTION_BODY_OR_GRANT_DRIFT")),"EXACT_FUNCTION_BODY_OR_GRANT_DRIFT");
 assert.equal(retentionHoldCode(Object.assign(Error("password authentication failed for user x"),{code:"28P01"})),"SQLSTATE_28P01");
 assert.equal(retentionHoldCode(Error("connect to db.example.com failed")),"UNNAMED");
});
