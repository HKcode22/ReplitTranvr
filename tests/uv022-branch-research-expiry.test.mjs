import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {admitBranchResearchExpiry} from "../scripts/uv022-branch-research-expiry.mjs";
import {APPLY_CONFIRM,VERIFY_CONFIRM} from "../scripts/uv022-branch-retention-runtime.mjs";
import {UV022_MANUAL_WORKFLOW_REF} from "../scripts/uv022-branch-workflow-identity.mjs";
import {productionActors} from "../server/collection/roles.mjs";
import {RELEASE_REF} from "../scripts/uv022-release-branch.mjs";

const code="c".repeat(40);
const env=()=>({GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:RELEASE_REF,
 GITHUB_WORKFLOW_REF:UV022_MANUAL_WORKFLOW_REF,GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_JOB:"protected-branch-research-expiry",
 GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:code,UV022_BRANCH_RETENTION_APPROVED_CODE_SHA:code,UV022_BRANCH_RETENTION_CONFIRM:APPLY_CONFIRM,
 UV022_BRANCH_RETENTION_APPLY_ENABLED:"1",P7_EXPIRY_ENABLED:"true",P7_EXPIRY_APPROVAL:"APPLY_P7_DUE_ONLY_NO_PROVIDER",
 P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256:createHash("sha256").update("db.example.com:5432/neondb").digest("hex")});

test("research deletion on the branch needs the branch, the pin and the approval",()=>{
 for(const patch of [{GITHUB_REF:"refs/heads/main"},{GITHUB_JOB:"other"},{UV022_BRANCH_RETENTION_APPROVED_CODE_SHA:"a".repeat(40)},
  {DATABASE_URL:"x"},{RAPIDAPI_KEY:"x"}])assert.throws(()=>admitBranchResearchExpiry({...env(),...patch},code),/UV022_BRANCH_RESEARCH_EXPIRY_/);
 for(const patch of [{P7_EXPIRY_APPROVAL:""},{UV022_BRANCH_RETENTION_APPLY_ENABLED:"0"}])
  assert.throws(()=>admitBranchResearchExpiry({...env(),...patch},code),/INDEPENDENT_APPLY_APPROVAL/);
 assert.ok(productionActors.RESEARCH_EXPIRY_READER&&productionActors.RESEARCH_EXPIRY_WRITER);
 assert.notEqual(VERIFY_CONFIRM,APPLY_CONFIRM);
});

test("the workflow runs it with the two expiry logins and nothing else",{skip:import.meta.url.includes("/.uv022-main/")},()=>{
 const s=readFileSync(new URL("../.github/workflows/phase6-private-transport-two-login-readonly-manual.yml",import.meta.url),"utf8");
 const job=s.split("\n  protected-branch-research-expiry:")[1].split(/\n  [a-z][a-z0-9-]+:\n/)[0];
 assert.deepEqual([...job.matchAll(/secrets\.([A-Z0-9_]+)/g)].map(x=>x[1]),["P7_EXPIRY_READER_DATABASE_URL","P7_EXPIRY_WRITER_DATABASE_URL"]);
 assert.match(job,/vars\.UV022_BRANCH_RETENTION_APPROVED_CODE_SHA == github\.sha/);
});
