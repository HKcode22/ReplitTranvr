import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";

const path="scripts/uv022-owner-rebind-branch-code-pins.sh";
const script=readFileSync(path,"utf8");

test("S136 owner pin rebind is syntactically valid and fail-closed",()=>{
 const result=spawnSync("bash",["-n",path],{encoding:"utf8"});
 assert.equal(result.status,0,result.stderr);
 assert.match(script,/^set -Eeuo pipefail$/m);
 assert.match(script,/CI=454313106/);
 assert.match(script,/phase6-protected-runtime/);
 assert.match(script,/HOLD_EXACT_HEAD_FOUR_JOB_CI_NOT_GREEN/);
 for(const job of ["regression","pg16-disposable","pg16-authentic-sql-contracts","complete-main-offline"])
  assert.match(script,new RegExp(job));
});

test("S136 updates both existing pin names in the protected environment before dispatching the no-paid census",()=>{
 assert.match(script,/for name in UV022_APPROVED_SOURCE_CODE_SHA UV022_APPROVED_PRE_CODE_SHA; do/);
 assert.match(script,/gh secret set "\$name" --repo "\$R" --env "\$ENVIRONMENT" --body "\$HEAD"/);
 assert.doesNotMatch(script,/gh secret set "\$name" --repo "\$R" --body "\$HEAD"/);
 const envPin=script.indexOf('--env "$ENVIRONMENT"');
 const audit=script.indexOf('gh workflow run "\$MANUAL"');
 assert.ok(envPin>0&&audit>envPin);
 assert.match(script,/gh workflow run \"\$MANUAL\"/);
 assert.doesNotMatch(script,/UV022_(?:ONE_SIGNED_SOURCE|RUN_SIGNED_T6|DUE_SIGNED_SOURCE)/);
 assert.doesNotMatch(script,/DATABASE_URL|AERODATABOX_API_KEY|RAPIDAPI_KEY/);
 assert.doesNotMatch(script,/gh workflow (?:enable|disable)/);
 assert.doesNotMatch(script,/CREATE ROLE|GRANT\s+ALL|git push --force/);
});

test("S219 pin rebind accepts successful exact-head retries without redundant owner commits; requires newest completed success and all job receipts",()=>{
 assert.match(script,/sort_by\(\.id\) \| last \| select\(\.conclusion==/);
 assert.match(script,/\.head_sha==/);
 assert.match(script,/HOLD_BRANCH_HEAD_CHANGED_DURING_REVIEW/);
 const block=script.slice(script.indexOf("CI_RUN=$(gh api"),script.indexOf('echo "S136_EXACT_HEAD_FOUR_JOB_GREEN'));
 for(const [run,count,head,pass] of [["51778250215","1","a".repeat(40),true],["","1","a".repeat(40),false],["51778250215","0","a".repeat(40),false],["51778250215","2","a".repeat(40),false],["51778250215","1","b".repeat(40),false]]){
  const mock='set -Eeuo pipefail\nR=r; B=b; CI=454313106; HEAD='+ 'a'.repeat(40)+'\ngh(){ case "$2" in */workflows/*) printf "%s" "$RUN";; */jobs*) printf "%s" "$COUNT_FIX";; */git/ref/*) printf "%s" "$LIVE";; *) return 2;; esac; }\n';
  const r=spawnSync("bash",["-c",mock+block],{encoding:"utf8",env:{...process.env,RUN:run,COUNT_FIX:count,LIVE:head}});
  assert.equal(r.status===0,pass,r.stderr+r.stdout);
 }
});
