import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
// An exact UV022 full-main overlay deliberately takes the original SAME PATH
// from main. Inspect the YAML actually under test; do not use AGENTS.md first
// line as a proxy for branch identity and never relax the two safety policies.
const manual=readFileSync(".github/workflows/phase6-private-transport-two-login-readonly-manual.yml","utf8");
const old=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
const source=readFileSync("scripts/uv022-primary-cycle-intent-scheduler.mjs","utf8");
const isOriginalMain=/^name: Phase6 private transport credentials — main-only real READ ONLY \(No Provider\)$/m.test(manual);
const isUv022=/^name: UV022 branch-only manual execution \(STOP DEFAULT\)$/m.test(manual);
test("S111 registered workflow identity is unambiguous and never silently mixes main vs UV022",()=>{
 assert.equal(Number(isOriginalMain)+Number(isUv022),1,"Unknown workflow identity");
 assert.match(manual,/^  workflow_dispatch:\s*$/m);
 for(const event of ["schedule","push","pull_request","repository_dispatch","workflow_call"])
  assert.doesNotMatch(manual,new RegExp("^  "+event+":","m"));
 assert.match(manual,/approved_main_sha:/);
 if(isOriginalMain){
  assert.match(manual,/refs\/heads\/main/);
  assert.match(manual,/^  verify-reader:$/m);
  assert.match(manual,/^  verify-publisher:$/m);
  assert.doesNotMatch(manual,/refs\/heads\/phase6b\/uv022-clean-restart/);
  assert.doesNotMatch(manual,/protected-branch-source-batch-no-provider:/);
  assert.doesNotMatch(manual,/UV022_BRANCH_ONLY_NO_MAIN_APPROVAL/);
  return;
 }
 assert.match(manual,/default: 'UV022_BRANCH_ONLY_NO_MAIN_APPROVAL'/);
 for(const name of ["protected-branch-one-wake-dispatch","protected-branch-current-pre-enrollment",
 "protected-branch-current-later-pre","protected-branch-detached-post-acquire",
 "protected-branch-signed-post-settlement","protected-primary-retention-inventory-readonly"])
  assert.match(manual,new RegExp("^  "+name+":$","m"));
 assert.doesNotMatch(manual,/phase6-autonomous-gh-controller-heartbeat-no-provider\.yml/);
 assert.match(old,/^  workflow_dispatch:$/m);
 assert.match(source,/registeredUv022ManualDispatchPath/);
});
test("S111 every scoped job is bound to its OWN reviewed ref and dispatch event",()=>{
 const jobs=manual.split("\njobs:\n")[1];
 assert(jobs);
 const entries=jobs.split(/\n  (?=[a-z][\w-]*:\n)/).filter(x=>x.includes("runs-on:"));
 assert(entries.length>= (isOriginalMain?2:10));
 for(const entry of entries){
  assert.match(entry,isOriginalMain?/refs\/heads\/main/:/refs\/heads\/phase6b\/uv022-clean-restart/);
  assert.match(entry,/workflow_dispatch/);
  if(isOriginalMain)assert.doesNotMatch(entry,/refs\/heads\/phase6b\/uv022-clean-restart/);
  else assert.doesNotMatch(entry,/refs\/heads\/main/);
 }
});
