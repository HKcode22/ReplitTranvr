import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {attestExistingActorsDetachedReadOnly,readOnlyGitHubIdentityKeys}
 from "../scripts/uv022-branch-readonly-github-identity.mjs";
const sha="d".repeat(40);
const approved=()=>({
 GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
 GITHUB_REF:"refs/heads/phase6b/uv022-clean-restart",
 GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@refs/heads/phase6b/uv022-clean-restart",
 GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_JOB:"protected-branch-existing-actors-readonly",
 GITHUB_RUN_ID:"50986022338",GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:sha,
 UV022_EXISTING_ACTORS_CONFIRM:"UV022_AUDIT_EXISTING_ACTORS_NO_PAID",
 ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0"
});
const good=()=>({localBranch:"",localSha:sha,env:approved()});
test("S082 actual GitHub detached HEAD read-only actor census is eligible for exact existing independent catalog verification",()=>{
 assert.equal(attestExistingActorsDetachedReadOnly(good()),true);
 assert.deepEqual([...readOnlyGitHubIdentityKeys],[
 "GITHUB_ACTIONS","GITHUB_REPOSITORY","GITHUB_REF","GITHUB_WORKFLOW_REF",
 "GITHUB_EVENT_NAME","GITHUB_JOB","GITHUB_RUN_ID","GITHUB_RUN_ATTEMPT","GITHUB_SHA",
 "UV022_EXISTING_ACTORS_CONFIRM"]);
 // Local branch checkout is already handled by normal original operator
 // audit; no detached-head identity substitution in a different branch.
 assert.equal(attestExistingActorsDetachedReadOnly({...good(),localBranch:"pilot"}),false);
 assert.equal(attestExistingActorsDetachedReadOnly({...good(),localBranch:"phase6b/uv022-clean-restart"}),false);
});
test("S082 no other job/ref/attempt/code, no paid token, no general auth, no untrusted GitHub environment can claim read-only catalog branch",()=>{
 for(const [name,value] of [
 ["GITHUB_ACTIONS","false"],["GITHUB_REPOSITORY","another/repo"],
 ["GITHUB_REF","refs/heads/main"],
 ["GITHUB_WORKFLOW_REF","HKcode22/ReplitTranvr/.github/workflows/evil.yml@refs/heads/phase6b/uv022-clean-restart"],
 ["GITHUB_EVENT_NAME","schedule"],
 ["GITHUB_JOB","protected-branch-signed-source-one-get"],
 ["GITHUB_JOB","protected-branch-detached-post-acquire"],
 ["GITHUB_RUN_ID","0"],["GITHUB_RUN_ATTEMPT","2"],["GITHUB_SHA","e".repeat(40)],
 ["UV022_EXISTING_ACTORS_CONFIRM","UV022_ONE_SIGNED_SOURCE_ONE_AUTO"],
 ["ADB_AUTO_COLLECT","1"],["V39_PHASE6_PROCESS_ARMED","1"],["NODE_TLS_REJECT_UNAUTHORIZED","0"],
 ["DATABASE_URL","admin"],["V39_DATABASE_RUNTIME_URL","admin"],
 ["AERODATABOX_API_KEY","paid"],["AERODATABOX_WEBHOOK_SECRET","hook"],
 ["RAPIDAPI_KEY","different-marketplace"],["GH_TOKEN","token"],["GITHUB_TOKEN","token"]
 ])assert.equal(attestExistingActorsDetachedReadOnly({
  ...good(),env:{...approved(),[name]:value}
 }),false,name);
 assert.equal(attestExistingActorsDetachedReadOnly({...good(),localSha:"e".repeat(40)}),false);
 assert.equal(attestExistingActorsDetachedReadOnly({...good(),localSha:"not-sha"}),false);
 assert.equal(attestExistingActorsDetachedReadOnly({...good(),env:null}),false);
});
test("S082 operator audit rechecks the *real* exact checked-out HEAD in detached child, and passes ONLY scoped GitHub identity, no paid credential",()=>{
 const code=readFileSync("scripts/uv022-operator-audit.mjs","utf8");
 assert.match(code,/attestExistingActorsDetachedReadOnly\(\{\s*localBranch,localSha:sha,env:process\.env\}/);
 assert.match(code,/if\(attestExistingActorsDetachedReadOnly\(\{localBranch,localSha:actualCodeSha,env\}\)\)/);
 assert.match(code,/for\(const name of readOnlyGitHubIdentityKeys\)childEnv\[name\]=env\[name\]/);
 assert.match(code,/const childEnv=\{PATH:env\.PATH\?\?"",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0"\}/);
 assert.match(code,/childArgs=scoped\?\["--verify-plan-stdin-scope",pin,scopeName\]/);
 assert.doesNotMatch(code,/childEnv\s*=\s*\{\s*\.\.\.env/);
});
test("S082 existing protected actor diagnostic uses only already-reviewed actual SQL catalog, optional scoped MATCH/HOLD, never paid or global veto",()=>{
 const y=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 if(!y.includes("name: UV022 clean-branch scoped operations (STOP DEFAULT)"))return;
 const job=y.split("\n  protected-branch-existing-actors-readonly:")[1];
 assert(job);
 const audit=job.split("      - name: Optional independent exact-code restricted SQL function/table catalog audit, NO PAID")[1];
 assert(audit);
 assert.match(audit,/UV022_PROTECTED_ROLE_PLAN_BASE64: \$\{\{ secrets\.UV022_PROTECTED_ROLE_PLAN_BASE64 \}\}/);
 assert.match(audit,/UV022_PROTECTED_ROLE_PLAN_SHA256: \$\{\{ secrets\.UV022_PROTECTED_ROLE_PLAN_SHA256 \}\}/);
 assert.match(audit,/if \[\[ -z "\$\{UV022_PROTECTED_ROLE_PLAN_BASE64:-\}"/);
 assert.match(audit,/node scripts\/uv022-operator-audit\.mjs --verify-configured-catalog-scope "\$scope"/);
 for(const scope of ["lane:SOURCE","lane:PREPARE","lane:PRE","lane:POST_ACQUIRE",
  "science:POST_REVIEW_ISSUE","science:POST_REVIEW_PUBLISH","science:POST_SETTLE"])
  assert(audit.includes(scope),scope);
 assert.match(audit,/UV022_CATALOG_SCOPE \$scope HOLD_NOT_PAID_GO/);
 assert.match(audit,/UV022_CATALOG_INSPECTION_OPTIONAL_NOT_AN_APPROVAL_NOT_A_PRODUCTION_GRANT/);
 assert.doesNotMatch(audit,/secrets\.AERODATABOX_API_KEY|secrets\.RAPIDAPI_KEY|secrets\.DATABASE_URL|\bgh secret set\b|\bCREATE ROLE\b|\bGRANT\s+ALL\b/);
 assert(!audit.includes("schedule:")&&!audit.includes("cron:"));
});
