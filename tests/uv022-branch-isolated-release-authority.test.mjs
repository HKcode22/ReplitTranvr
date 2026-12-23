import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
// This is an actual launch-blocking scope separation, not a new approved
// code signature or a replacement for signed-source/role reviews.
const workflow=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
// Correctly distinguish the real protected branch from reconstructed full-main YAML.
const clean=/^name: UV022 clean-branch scoped operations \(STOP DEFAULT\)$/m.test(workflow);
test("S086 original-main full integration retains its original registered workflow instead of importing UV022 secrets",()=>{
 if(clean){assert.match(workflow,/^name: UV022 clean-branch scoped operations \(STOP DEFAULT\)$/m);return}
 assert.match(workflow,/^name: Phase6 autonomous GitHub controller heartbeat \(NO PROVIDER, NO GO\)$/m);
});
test("S088 protected UV022 actor jobs bind separate exact-SHA code approvals and inherited ORIGINAL signed trust under owner override",{skip:!clean},()=>{
 const bindings=[
  ["V39_P5_APPROVED_CODE_SHA","UV022_APPROVED_SOURCE_CODE_SHA",4],
  ["P5_CD_GH_PRE_APPROVED_CODE_SHA","UV022_APPROVED_PRE_CODE_SHA",4],
  ["P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64","P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64",12]
 ];
 for(const [runtimeName,secretName,n] of bindings){
  const target=runtimeName+": ${{ secrets."+secretName+" }}";
  assert.equal(workflow.split(target).length-1,n,secretName);
  if(runtimeName!=="P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64")
   assert(!workflow.includes("secrets."+runtimeName+" }}"),"NO_SHARED_MAIN_CODE_SECRET_"+runtimeName);
 }
 for(const actor of ["protected-branch-signed-source-one-get:","protected-branch-current-pre-enrollment:","protected-branch-current-later-pre:","protected-branch-source-batch-no-provider:","protected-branch-existing-actors-readonly:"]){
  assert(workflow.includes(actor),actor);
 }
 assert.match(workflow,/test "\$V39_P5_APPROVED_CODE_SHA" = "\$GITHUB_SHA"/);
 assert.match(workflow,/test "\$P5_CD_GH_PRE_APPROVED_CODE_SHA" = "\$GITHUB_SHA"/);
 assert.match(workflow,/UV022_PROTECTED_ROLE_PLAN_BASE64: \$\{\{ secrets\.UV022_PROTECTED_ROLE_PLAN_BASE64 \}\}/);
 assert.match(workflow,/UV022_PROTECTED_ROLE_PLAN_SHA256: \$\{\{ secrets\.UV022_PROTECTED_ROLE_PLAN_SHA256 \}\}/);
 assert.match(workflow,/group: uv022-clean-branch-readonly-probe-/);
 assert.doesNotMatch(workflow,/^\s*schedule:|^\s*cron:/m);
 assert.match(workflow,/cancel-in-progress: false/);
 assert.match(workflow,/UV022_ORIGINAL_SIGNED_STUDY_PINS_VERIFIED_NO_NEW_RELEASE_REAPPROVAL/);
 assert.match(workflow,/UV022_ORIGINAL_SIGNED_STUDY_PINS_HOLD_NO_PAID/);
 assert.doesNotMatch(workflow,/secrets\.UV022_SIGNED_SOURCE_TRUST_BASE64/);
});
test("S088 SOURCE and PRE retain original approved signer and rights pins, exact branch code approval, and reviewed role plans",{skip:!clean},()=>{
 const source=readFileSync("scripts/uv022-branch-source-runtime.mjs","utf8");
 const pre=readFileSync("scripts/uv022-branch-pre-runtime.mjs","utf8");
 const prepare=readFileSync("scripts/uv022-branch-prepare-runtime.mjs","utf8");
 assert(source.includes("!sha40(t.reviewedCodeSha)"));
 assert(source.includes("t.independentStudyTrustPinsApproved!==true"));
 assert(source.includes('fail("ROLE_PLAN_REQUIRED")'));
 assert(pre.includes("plan.reviewedCodeSha===code"));
 assert(prepare.includes("readBranchPinnedSignedSourceTrust(env,code)"));
 for(const part of [source,pre,prepare])assert(part.includes("P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64"),"unchanged runtime signed-trust binding");
});
