import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync,readdirSync,rmSync,chmodSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
const script=resolve(fileURLToPath(new URL("../scripts/uv022-replit-owner-review.sh",import.meta.url)));
const main="7c17d960b1188ae5ef48dc0cb3021007d9402016",head="a".repeat(40),tree="b".repeat(40);
const shell=(s)=>{const r=spawnSync("bash",["-n",s],{encoding:"utf8"});return r.status};
test("Replit owner review is a valid single shell process with no external mutation and no ephemeral cross-message variables",()=>{
 assert.equal(shell(script),0);
 const src=readFileSync(script,"utf8");
 assert.match(src,/--review-only/);
 assert.match(src,/--stage-branch-release/);
 assert.match(src,/BRANCH_RELEASE_CANDIDATE_STAGED/);
 assert.match(src,/BRANCH_OWNER_SCHEDULER_NOT_CONNECTED_NO_PAID/);
 assert.match(src,/uv022-retention-receipt-audit\.mjs --latest/);
 assert.match(src,/trap finish EXIT/);
 assert.match(src,/REPORT_DIR=.*UV022_READONLY_REVIEWS/);
 assert.match(src,/STAGING_MATCHES_HOSTED_EXACT_TREE_NOT_DEPLOYED/);
 assert.match(src,/--expected-tree "\$HOSTED_TREE"/);
 assert.match(src,/--single-branch --branch "\$BRANCH" --depth 1/);
 assert.doesNotMatch(src,/gh workflow run|gh run rerun|git push|--force|CREATE ROLE|DROP TABLE|ADB_AUTO_COLLECT=1|V39_PHASE6_PROCESS_ARMED=1/);
 const r=spawnSync("bash",[script],{encoding:"utf8",timeout:10000});
 assert.equal(r.status,2);assert.match(r.stderr,/UV022_OWNER_REVIEW_USAGE/);
});
test("one-shot Replit simulation preserves redacted report after shell exit and verifies EXACT hosted tree",()=>{
 const home=mkdtempSync(join(tmpdir(),"uv022-owner-sim-")), bin=join(home,"bin"),workspace=join(home,"workspace");
 mkdirSync(bin);mkdirSync(workspace);
 const tool=(name,content)=>{const path=join(bin,name);writeFileSync(path,content,{mode:0o700});chmodSync(path,0o700)};
 tool("gh",`#!/bin/bash
set -eu
if [[ "$1 $2" == 'repo clone' ]]; then
 mkdir -p "$4/scripts"
 cat > "$4/scripts/uv022-integration-plan.sh" <<'INNER'
#!/bin/bash
set -eu
[ "$3" = '--stage' ] && [ "$5" = '--expected-tree' ]
mkdir -p "$4"
INNER
 exit 0
elif [[ "$1" == 'api' ]]; then
 if [[ "$2" == *'/jobs?'* ]]; then echo '{"total_count":5,"jobs":[{"name":"regression","status":"completed","conclusion":"success"},{"name":"pg16-disposable","status":"completed","conclusion":"success"},{"name":"pg16-authentic-sql-contracts","status":"completed","conclusion":"success"},{"name":"complete-main-offline","status":"completed","conclusion":"success"},{"name":"pg16-day-publication","status":"completed","conclusion":"success"}]}'
 else echo '{"workflow_runs":[{"id":900,"head_sha":"${head}","head_branch":"phase6b/uv022-clean-restart","name":"UV022 offline regression","status":"completed","conclusion":"success"}]}'
 fi
 exit 0
elif [[ "$1 $2" == 'run view' ]]; then echo 'COMPLETE_MAIN_OVERLAY_TREE ${tree}'; exit 0
fi
exit 2
`);
 tool("git",`#!/bin/bash
if [ "$1" = '-C' ]; then shift 2; fi
case "$*" in
 'rev-parse HEAD') echo '${head}';;
 'branch --show-current') echo 'phase6b/uv022-clean-restart';;
 'rev-parse FETCH_HEAD') echo '${main}';;
 *'write-tree') echo '${tree}';;
 'fetch --no-tags --depth 1 origin main') exit 0;;
 *) exit 3;;
esac
`);
 tool("npm",`#!/bin/bash
exit 0
`);
 tool("node",`#!/bin/bash
if [ "$1" = '-e' ]; then exec '${process.execPath}' "$@"; fi
case "$1" in
 scripts/uv022-verify-governance.mjs) echo 'UV022_GOVERNANCE_PINNED_PASS';;
 scripts/uv022-cutover-readiness.mjs) echo '{"status":"UV022_CUTOVER_READONLY_EVIDENCE_NOT_PRODUCTION_GO"}';;
 scripts/uv022-retention-receipt-audit.mjs) echo '{"status":"UV022_REAL_RETENTION_READBACK_OBSERVED_NOT_SLA_GO","primary":{"verifiedReadback":true}}';;
 scripts/uv022-operator-audit.mjs) echo '{"status":"UV022_PREFLIGHT_DIAGNOSTIC_NO_GO","planConfigured":false}';;
 scripts/uv022-verify-automation-coverage.mjs) echo 'UV022_COMPLETE_MAIN_AUTOMATION_STRUCTURALLY_VERIFIED_NO_DEPLOYMENT';;
 *) exit 9;;
esac
`);
 try{
  const r=spawnSync("bash",[script,"--review-only"],{encoding:"utf8",timeout:20000,
    env:{...process.env,PATH:bin+":"+process.env.PATH,HOME:home,UV022_REVIEWED_ROLE_PLAN_PATH:"",UV022_PROTECTED_ROLE_PLAN_BASE64:""}});
  assert.equal(r.status,0,r.stdout+"\n"+r.stderr);
  assert.match(r.stdout,/UV022_EXACT_HEAD_FOUR_JOBS_PASS_RUN=900/);
  assert.match(r.stdout,/UV022_STAGING_MATCHES_HOSTED_EXACT_TREE_NOT_DEPLOYED/);
  assert.match(r.stdout,/UV022_REVIEWED_ROLE_PLAN_UNCONFIGURED/);
  const logs=readdirSync(join(workspace,"UV022_READONLY_REVIEWS"));
  assert.equal(logs.length,1);
  const persisted=readFileSync(join(workspace,"UV022_READONLY_REVIEWS",logs[0]),"utf8");
  assert.match(persisted,/UV022_STAGING_MATCHES_HOSTED_EXACT_TREE_NOT_DEPLOYED/);
  assert.doesNotMatch(persisted,/postgresql:\/\/|ephemeral-fixture|DATABASE_URL=/);
  const staged=spawnSync("bash",[script,"--stage-branch-release"],{encoding:"utf8",timeout:20000,
    env:{...process.env,PATH:bin+":"+process.env.PATH,HOME:home,
      UV022_REVIEWED_ROLE_PLAN_PATH:"",UV022_PROTECTED_ROLE_PLAN_BASE64:""}});
  assert.equal(staged.status,0,staged.stdout+"\n"+staged.stderr);
  assert.match(staged.stdout,/UV022_BRANCH_RELEASE_CANDIDATE_STAGED=/);
  assert.match(staged.stdout,/UV022_BRANCH_OWNER_SCHEDULER_NOT_CONNECTED_NO_PAID_NO_PRODUCTION_DB_WRITE_NO_DEPLOY/);
  const installed=join(workspace,"UV022_BRANCH_RELEASE_CANDIDATES",head);
  assert.deepEqual(readdirSync(join(installed,"scripts")),["uv022-integration-plan.sh"]);
  assert.equal(readdirSync(workspace).sort().join(","),"UV022_BRANCH_RELEASE_CANDIDATES,UV022_READONLY_REVIEWS");
  const logsAfter=readdirSync(join(workspace,"UV022_READONLY_REVIEWS"));
  assert.equal(logsAfter.length,2);
  assert.ok(logsAfter.some(n=>readFileSync(join(workspace,"UV022_READONLY_REVIEWS",n),"utf8")
    .includes("UV022_BRANCH_RELEASE_CANDIDATE_STAGED=")));
 }finally{rmSync(home,{recursive:true,force:true})}
});
