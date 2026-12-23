import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
test("S066 owner cutover script is valid bash and explicit no-go by default",()=>{
 const path="scripts/uv022-owner-release-cutover.sh";
 const p=spawnSync("bash",["-n",path],{encoding:"utf8",timeout:5000});
 assert.equal(p.status,0,p.stderr);
 const x=readFileSync(path,"utf8");
 assert.match(x,/^set -Eeuo pipefail$/m);
 assert.match(x,/^set \+x$/m);
 assert.match(x,/mode=\$1/);
 assert.match(x,/\[\[ "\$mode" == --audit \]\]/);
 assert.doesNotMatch(x,/PROTECTED_ACTOR_SECRETS_NOT_CONFIGURED|OWNER_ACTION_MISSING_REVIEWED_SECRET_NAME/,
  "new unconfigured role-plan secrets must not veto existing no-provider relay routing");
 assert.match(x,/RELAY_ROUTING_PREFLIGHT_IS_NOT_PAID_ROLE_COMMISSIONING/);
 assert.match(x,/TARGET_MAIN_UNREADABLE|TARGET_MAIN_CHANGED/);
 assert.match(x,/RELAY_EXACT_HEAD_CI_NOT_GREEN/);
 assert.match(x,/CURRENT_TARGET_EXACT_HEAD_CI_MISSING/);
 assert.match(x,/for name in P5_AUTO_SOURCE_DISPATCH_ENABLED P5_POST_AUTO_DISPATCH_ENABLED/);
 assert.match(x,/phase5-one-signed-future-post-v0083-main-manual\.yml/);
 assert.match(x,/MAIN_PAID_AFTER_STOP/);
 assert.match(x,/P6_RELAY_APPROVED_EXECUTABLE_SHA/);
 assert.match(x,/RELAY_ROUTING_REPOSITORY_PIN_DRIFT/);
 assert.match(x,/RELAY_PREEXISTING_ENV_PIN_PRESERVED_NOT_ROUTING_AUTHORITY/);
 assert.match(x,/RELAY_PIN_SCOPES=\("repos\/\$R\/actions\/variables"\)/);
 assert.match(x,/RELAY_ENV_SCOPES_PRESERVED=0/);
 assert.doesNotMatch(x,/RELAY_ROUTING_CRITICAL_PIN_DRIFT_travnr-target-forward|RELAY_CUTOVER_ENV_SHADOW_/);
  if(x.includes("RELAY_PR=49")) {
    assert.ok(x.indexOf("RELAY_PREEXISTING_ENV_PIN_PRESERVED_NOT_ROUTING_AUTHORITY")<x.indexOf("PR49_MERGED_MAIN_DRIFT"));
    assert.match(x,/RELAY_MERGED='fa7d8502d0959f8ab58a0376368b2eecc1061973'/);
    assert.match(x,/RELAY_PR_HEAD='983ff8528ffd0b50c50a5f546072da9c4c2edde4'/);
    assert.match(x,/RELAY_MAIN_CI_SHA/);
    assert.match(x,/RELAY_MAIN_CI_STATUS/);
    assert.doesNotMatch(x,/gh pr merge|gh workflow disable|gh workflow enable/);
  } else {
    assert.ok(x.indexOf("RELAY_PREEXISTING_ENV_PIN_PRESERVED_NOT_ROUTING_AUTHORITY")<x.indexOf('gh pr merge "$RELAY_PR"'));
  }
 assert.ok(x.includes('for scope in "${RELAY_PIN_SCOPES[@]}"; do'));
 assert.match(x,/TRAVNR_UV022_CUTOVER_ENABLED/);
  if(!x.includes("RELAY_PR=49"))assert.match(x,/gh pr merge "\$RELAY_PR"/);
 assert.match(x,/LIVE_ROLLING_ROOT_REQUESTED_NOT_COLLECTION_PROOF/);
 assert.match(x,/UV022_AUDIT_EXISTING_ACTORS_NO_PAID/);
 assert.match(x,/ACTUAL_EXISTING_ACTOR_READONLY_GITHUB_DIAGNOSTIC_REQUESTED/);
 assert.doesNotMatch(x,/gh secret set|UV022_PROTECTED_ROLE_PLAN_BASE64.*-f/);
 assert.doesNotMatch(x,/printf .*\\\\n/,"owner shell printf must emit newline delimiters for GH secret name sets");
 assert.doesNotMatch(x,/gh secret set|gh workflow disable|gh workflow enable|gh repo delete|git push --force|AERODATABOX_API_KEY.*\$\{/);
});
test("S066 handoff is a persistent navigable continuation entry and release is not falsely marked deployed",()=>{
 const a=readFileSync("AGENTS.md","utf8");
 // The disposable complete-main compatibility overlay deliberately keeps
 // the ORIGINAL main AGENTS.md (the owner forbids merging UV022 into main).
 // Only the actual clean UV022 branch has the mandatory NEXT-GPT link.
 // The original-main disposable compatibility overlay must not receive
 // clean-branch-only AGENTS or checkpoint artifacts. Verify it is original
 // and return; the isolated UV022 source tests the permanent handoff strictly.
 if(!a.startsWith("> **MANDATORY NEXT-GPT CONTINUATION HANDOFF")){
  assert.match(a,/^# ReplitTranvr — standing operator\/tool boundary/m);
  return;
 }
 assert.match(a,/checkpoints-progress\/LATEST_UV022_HANDOFF\.md/);
 const h=readFileSync("checkpoints-progress/LATEST_UV022_HANDOFF.md","utf8");
 assert.match(h,/phase6b\/uv022-clean-restart/);
 assert.match(h,/TravnrClockRelay\/pull\/47/);
 assert.match(h,/not deployed|NOT DEPLOYED/);
 assert.match(h,/scripts\/uv022-owner-release-cutover\.sh/);
 assert.match(h,/Stage A|Stage B|Stage C/);
 assert.match(h,/POST acquisition/);
 assert.match(h,/POST settlement/);
 assert.match(h,/--apply/);
});

test("S120 actual G04 owner clock-policy heredoc is executable; valid passes, expired/oversize/garbled HOLD, no false green",()=>{
 const s=readFileSync("scripts/uv022-owner-release-cutover.sh","utf8");
 if(!s.includes("RELAY_PR=49"))return;
 const block=s.match(/if node - "\$policyFrom" "\$policyUntil" <<'VERIFY_G04_TIME'[\s\S]*?\nfi/);
 assert.ok(block,"actual Bash Node heredoc must attach to Node and explicitly HOLD");
 const run=(start,end)=>{
  const cmd=["set -Eeuo pipefail",
   "policyFrom="+JSON.stringify(start),
   "policyUntil="+JSON.stringify(end),
   "stop(){ printf 'G04_ACTUAL_HOLD:%s\\n' \"$1\"; exit 2; }",
   "say(){ printf '%s\\n' \"$1\"; }",
   block[0],"echo G04_ACTUAL_PASS"].join("\n");
  return spawnSync("bash",["-c",cmd],{encoding:"utf8",timeout:5000});
 };
 const iso=t=>new Date(t).toISOString();
 const t=Date.now();
 const good=run(iso(t-86400000),iso(t+86400000));
 assert.equal(good.status,0,good.stdout+" "+good.stderr);
 assert.match(good.stdout,/G04_ACTUAL_PASS/);
 for(const [a,b] of [
  [iso(t-86400000),iso(t-1000)],
  [iso(t+1000),iso(t+86400000)],
  [iso(t-61*86400000),iso(t+1000)],
  ["not-a-date",iso(t+86400000)]
 ]){
  const fail=run(a,b);
  assert.notEqual(fail.status,0,"unreviewed policy time must fail closed");
  assert.match(fail.stdout,/G04_ACTUAL_HOLD:G04_ROLLING_POLICY_NOT_CURRENT/);
  assert.doesNotMatch(fail.stdout,/G04_ACTUAL_PASS/);
 }
});

 test("S124 restore disarmed relay only after exact branch/executable and legacy pause; no duplicate manual wake",()=>{
 const x=readFileSync("scripts/uv022-owner-release-cutover.sh","utf8");
 assert.doesNotMatch(x,/'TRAVNR_RELAY_ROLLING_ENABLED:1'/);
 assert.match(x,/LEGACY_ROLLING_ACTIVE/);
 const cut=x.indexOf('gh variable set TRAVNR_UV022_CUTOVER_ENABLED');
 const roll=x.indexOf('gh variable set TRAVNR_RELAY_ROLLING_ENABLED');
 const wake=x.indexOf('gh workflow run external-clock.yml');
 assert(cut>0&&roll>cut&&wake>roll);
 assert.match(x,/ROLLING_ALREADY_ENABLED_OBSERVE_EXISTING_RUNS_NO_REDISPATCH/);
 assert.match(x,/RELAY_FINAL_PIN_READBACK/);
 });
