import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {register} from "tsx/esm/api";
import {UV022_MANUAL_WORKFLOW_REF} from "../scripts/uv022-branch-workflow-identity.mjs";

register();
// The job runs with tsx; this module pulls in a TypeScript file.
const {branchLaterHostApproved,BRANCH_LATER_JOB,BRANCH_LATER_CONFIRM}=await import("../scripts/uv022-branch-later-runtime.mjs");

// The records job once could never pass its own start-up check: it was only
// ever tested for refusing. A correct run must be accepted.
const code="a".repeat(40);
const good={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
 GITHUB_WORKFLOW_REF:UV022_MANUAL_WORKFLOW_REF,GITHUB_JOB:BRANCH_LATER_JOB,GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",
 GITHUB_SHA:code,UV022_BRANCH_LATER_CONFIRM:BRANCH_LATER_CONFIRM,P5_CD_GH_PRE_APPROVED_CODE_SHA:code,P5_CD_GH_PRE_STOP:"0",
 V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",ADB_AUTO_COLLECT:"0"};

test("a correct records run is accepted and a changed one is not",()=>{
 assert.equal(branchLaterHostApproved(good,code),true);
 for(const change of [{P5_CD_GH_PRE_STOP:"1"},{GITHUB_JOB:"other"},{AERODATABOX_API_KEY:"x"},{GITHUB_WORKFLOW_REF:"x"}])
  assert.equal(branchLaterHostApproved({...good,...change},code),false);
});

// It also could not sign: the day reviewer key was never passed to the job.
const overlay=import.meta.url.includes("/.uv022-main/")&&"complete-main overlay keeps main's workflows";
test("the records job is given every signing key it reads",{skip:overlay},()=>{
 const yml=readFileSync(new URL("../.github/workflows/phase6-private-transport-two-login-readonly-manual.yml",import.meta.url),"utf8");
 const from=yml.indexOf("\n  protected-branch-later-records:"),after=yml.slice(from+3);
 const job=after.slice(0,after.search(/\n  [a-z0-9-]+:\n/));
 for(const name of ["P6_NONPAID_REGISTRY_REVIEWER_PRIVATE_KEY_BASE64","P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PRIVATE_KEY_BASE64","P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64"])
  assert.ok(job.includes(name+": ${{ secrets."+name+" }}"),name);
});

// The test chain once used one made-up key for both names and hid that the job
// loaded a key the cycle never pinned as its day reviewer.
test("the records stage signs with the key the cycle package pins for the day",()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
 assert.match(read("../server/collection/cycle-package.mjs"),/dayReviewerFingerprintSha256:keys\.registry\.fp/);
 assert.match(read("../scripts/uv022-branch-later-runtime.mjs"),/const dayKey=reviewerKey\(env,REVIEWER_KEY_NAMES\.registry\)/);
});
