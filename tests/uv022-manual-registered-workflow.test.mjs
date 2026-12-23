import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const manual=readFileSync(".github/workflows/phase6-private-transport-two-login-readonly-manual.yml","utf8");
const old=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
const source=readFileSync("scripts/uv022-primary-cycle-intent-scheduler.mjs","utf8");
test("S109 UV022 manual registration is distinct from scheduled default main",()=>{
 assert.match(manual,/^name: UV022 branch-only manual execution \(STOP DEFAULT\)$/m);
 assert.match(manual,/^  workflow_dispatch:\s*$/m);
 for(const event of ["schedule","push","pull_request","repository_dispatch","workflow_call"])
  assert.doesNotMatch(manual,new RegExp("^  "+event+":","m"));
 assert.match(manual,/approved_main_sha:/);
 assert.match(manual,/default: 'UV022_BRANCH_ONLY_NO_MAIN_APPROVAL'/);
 assert.match(manual,/^  protected-branch-one-wake-dispatch:$/m);
 assert.match(manual,/^  protected-branch-current-pre-enrollment:$/m);
 assert.match(manual,/^  protected-branch-current-later-pre:$/m);
 assert.match(manual,/^  protected-branch-detached-post-acquire:$/m);
 assert.match(manual,/^  protected-branch-signed-post-settlement:$/m);
 assert.match(manual,/^  protected-primary-retention-inventory-readonly:$/m);
 assert.doesNotMatch(manual,/phase6-autonomous-gh-controller-heartbeat-no-provider\.yml/);
 assert.match(old,/^  workflow_dispatch:$/m);
 assert.match(source,/registeredUv022ManualDispatchPath/);
});
test("S109 no alias job can accidentally run under main/ref or scheduled event",()=>{
 const jobs=manual.split("\njobs:\n")[1];
 assert(jobs);
 const entries=jobs.split(/\n  (?=[a-z][\w-]*:\n)/).filter(x=>x.includes("runs-on:"));
 assert(entries.length>=10);
 for(const entry of entries){
  assert.match(entry,/refs\/heads\/phase6b\/uv022-clean-restart/);
  assert.match(entry,/workflow_dispatch/);
 }
});
