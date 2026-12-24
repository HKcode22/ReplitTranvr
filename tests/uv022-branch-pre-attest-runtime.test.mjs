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

test("workflow job is fail-closed: no schedule, no secret values, no DB or key mapping", (t) => {
 // The complete-main overlay carries the ORIGINAL main workflow file, which
 // has no branch-only job. Enforce this contract on the branch tree only.
 if(import.meta.url.includes("/.uv022-main/"))return t.skip("complete-main overlay: branch workflow not present");
 const wf=readFileSync("./.github/workflows/phase6-private-transport-two-login-readonly-manual.yml","utf8");
 const start=wf.indexOf("\n  "+PRE_ATTEST_JOB+":\n");
 assert.ok(start>0,"job present");
 const rest=wf.slice(start+1);
 const end=rest.search(/\n  [a-z][a-z0-9-]*:\s*\n/);
 const job=end>0?rest.slice(0,end):rest;
 assert.match(job,/environment: phase6-protected-runtime/);
 assert.match(job,/inputs\.confirm == 'UV022_RUN_SIGNED_DETACHED_PRE_ATTESTATION_NO_PROVIDER'/);
 assert.match(job,/node scripts\/uv022-branch-pre-attest-runtime\.mjs --once/);
 // Presence mapping only: `!= ''` expressions, never a bare secret value.
 const mapped=[...job.matchAll(/(\w+): \$\{\{ (?:secrets|vars)\.(\w+) != '' && '1' \|\| '0' \}\}/g)];
 assert.equal(mapped.length,PRE_ATTEST_PRESENCE_FLAGS.length);
 assert.equal(/:\s*\$\{\{\s*(?:secrets|vars)\.\w+\s*\}\}/.test(job),false,"no raw secret or variable mapping");
 const referenced=[...job.matchAll(/\b(?:secrets|vars)\.(\w+)/g)].map(m=>m[1]);
 assert.equal(referenced.some(n=>/PRIVATE_KEY|DATABASE_URL|API_KEY|TOKEN/.test(n)),false,"no DB url, key or token referenced");
 assert.doesNotMatch(job,/\bschedule:/);
});
