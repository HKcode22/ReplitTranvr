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
  ["P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64","P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64",13]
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

test("S165/S245 original trust and two restricted read-only ports confined to POST preflight in both registered workflows",{skip:!clean},()=>{
 for(const path of [".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml",".github/workflows/phase6-private-transport-two-login-readonly-manual.yml"]){
  const y=readFileSync(path,"utf8"),manual=path.includes("two-login");
  const begin="      - name: Select independently signed POST intent with restricted read-only census, no provider";
  const end="      - name: Publish independently reviewed signed route under current GitHub run ID, no GET";
  assert.equal(y.split(begin).length,2);
  const job=y.split("\n  protected-branch-detached-post-acquire:")[1].split("\n  protected-branch-signed-post-settlement:")[0];
  const pre=job.split(begin)[1].split(end)[0];
  const bindings=[...pre.matchAll(/secrets\.([A-Z0-9_]+)/g)].map(m=>m[1]).sort();
  assert.deepEqual(bindings,["V39_P5_POST_APPROVED_CODE_SHA","V39_PHASE5_FREEZE_SIGNED","V39_PHASE5_SOURCE_RIGHTS_APPROVED","P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED","P6_PRIVATE_POST_STORED_REVIEW_APPROVED","P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED","P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64","P6_PRIVATE_POST_REVIEWER_TRUST_BASE64","P6_PRIVATE_READER_DATABASE_URL","V39_P5_MANIFEST_SHA256","V39_P5_RELEASE_SHA256","V39_P5_RIGHTS_SHA256","UV022_POST_REVIEWED_ROUTE_BASE64","UV022_POST_REVIEWED_ROUTE_SHA256","UV022_POST_SETTLEMENT_SCOPE_BASE64","UV022_POST_SETTLEMENT_SCOPE_SHA256","UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256","UV022_POST_ASSOCIATION_POLICY_SHA256","UV022_PROTECTED_ROLE_PLAN_BASE64","UV022_PROTECTED_ROLE_PLAN_SHA256","V39_P5_SOURCE_DATABASE_URL"].sort());
  assert.doesNotMatch(pre,/secrets\.(?:AERODATABOX_API_KEY|P6_PRIVATE_PUBLISHER_DATABASE_URL|P5_V39_OTHER_REST_RESERVE_DATABASE_URL|P5_V39_OTHER_REST_REVIEW_DATABASE_URL|P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64|P6_PRIVATE_POST_REVIEWER_KEY_BASE64|P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64)/);
  assert.match(pre,manual?/node scripts\/uv022-outcome-inputs\.mjs run scripts\/uv022-branch-post-lifecycle-preflight\.mjs --once/:/node scripts\/uv022-branch-post-lifecycle-preflight\.mjs --once/);
  assert.match(pre,manual?/if: steps\.outcome_inputs\.outputs\.ready == 'true' && \(inputs.confirm == 'UV022_RUN_SIGNED_POST_LIFECYCLE_AUTO'/:/if: inputs.confirm == 'UV022_RUN_SIGNED_POST_LIFECYCLE_AUTO'/);
  const root=y.split("\n  protected-branch-one-wake-dispatch:")[1].split(/\n  [a-z][a-z0-9-]*:\n/)[0];
  assert.doesNotMatch(root,/secrets\.P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64|secrets\.UV022_POST_/);
 }
});


test("S146 only nonconfidential POST hash commitments may use GitHub configuration fallback",{skip:!clean},()=>{
 const hashes=["UV022_POST_REVIEWED_ROUTE_SHA256","UV022_POST_SETTLEMENT_SCOPE_SHA256","UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256","UV022_POST_ASSOCIATION_POLICY_SHA256"];
 for(const path of [".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml",".github/workflows/phase6-private-transport-two-login-readonly-manual.yml"]){
  const y=readFileSync(path,"utf8");
  for(const k of hashes){
   const lines=y.split("\n").filter(l=>l.includes("secrets."+k));
   assert(lines.length>0,k);
   for(const line of lines)assert(line.includes("(secrets."+k+" || vars."+k+")"),k);
  }
  assert.doesNotMatch(y,/vars\.(?:UV022_POST_REVIEWED_ROUTE_BASE64|UV022_POST_SETTLEMENT_SCOPE_BASE64|V39_P5_POST_APPROVED_CODE_SHA|P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64)/);
 }
});
