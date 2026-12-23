import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";

// T453/T454: execute the ACTUAL production owner Bash pin block, not a
// restatement. No GitHub/network/credential or paid action in this harness.
const path="scripts/uv022-owner-release-cutover.sh";
const code=readFileSync(path,"utf8");
const from=code.indexOf('RELAY_PIN_SCOPES=("repos/$R/actions/variables")');
const end=code.indexOf("# Confirm main legacy paid schedulers",from);
assert(from>=0&&end>from,"owner release script must preflight its authentic relay pin block");
const snippet=code.slice(from,end);
const base="540fddfdee5615ea0348da5a4aa893482bfbd08e";
const historical="2d96b22345908aa4334335aa899aec71b2fec2cb";
const unknown="c".repeat(40);
const scopeNames={
 forward:"repos/HKcode22/TravnrClockRelay/environments/travnr-target-forward/variables/P6_RELAY_APPROVED_EXECUTABLE_SHA",
 audit:"repos/HKcode22/TravnrClockRelay/environments/travnr-cron-audit/variables/P6_RELAY_APPROVED_EXECUTABLE_SHA",
 manage:"repos/HKcode22/TravnrClockRelay/environments/travnr-cron-management/variables/P6_RELAY_APPROVED_EXECUTABLE_SHA",
 lease:"repos/HKcode22/TravnrClockRelay/environments/travnr-cron-lease-renewal/variables/P6_RELAY_APPROVED_EXECUTABLE_SHA"
};
function run(pins={}){
 const vals={repo:base,forward:base,audit:base,manage:base,lease:base,...pins};
 const names=Object.entries(scopeNames).map(([k,path])=>
  `  "${path}") printf '%s' "\${UV022_TEST_${k.toUpperCase()}:-}" ;;`).join("\n");
 const script=`set -Eeuo pipefail
R='HKcode22/TravnrClockRelay'
RHEAD='${base}'
RELAY_BASE='${base}'
RELAY_PREVIOUS_MAIN='3592253be2a1078f7369c9736353a03479bafd71'
pin="\${UV022_TEST_REPO:-}"
get(){ case "$1" in
${names}
  *) return 2;;
 esac; }
stop(){ printf 'HOLD:%s\\n' "$1"; exit 2; }
say(){ printf '%s\\n' "$1"; }
${snippet}
printf 'AUTHORIZED_SCOPE_COUNT=%s\\n' "\${#RELAY_PIN_SCOPES[@]}"
printf 'PIN_SCOPE=%s\\n' "\${RELAY_PIN_SCOPES[@]}"
printf 'PRESERVED_SCOPE_COUNT=%s\\n' "$RELAY_ENV_SCOPES_PRESERVED"
`;
 const env={...process.env,...Object.fromEntries(Object.entries(vals).map(([k,v])=>["UV022_TEST_"+k.toUpperCase(),v]))};
 return spawnSync("bash",["-c",script],{encoding:"utf8",env,timeout:5000});
}
test("T454 repo-approved executable is sole pin scope; known auxiliary values untouched",()=>{
 const a=run();
 assert.equal(a.status,0,a.stderr+a.stdout);
 assert.match(a.stdout,/AUTHORIZED_SCOPE_COUNT=1/);
 assert.match(a.stdout,/PRESERVED_SCOPE_COUNT=4/);
 assert.match(a.stdout,/PIN_SCOPE=repos\/HKcode22\/TravnrClockRelay\/actions\/variables/);
 assert.doesNotMatch(a.stdout,/PIN_SCOPE=.*environments\//);
});
test("T454 actual owner forward critical-pin drift is a non-effective vars-context duplicate",()=>{
 const a=run({forward:unknown});
 assert.equal(a.status,0,a.stderr+a.stdout);
 assert.match(a.stdout,/RELAY_PREEXISTING_ENV_PIN_PRESERVED_NOT_ROUTING_AUTHORITY=travnr-target-forward/);
 assert.match(a.stdout,/AUTHORIZED_SCOPE_COUNT=1/);
 assert.doesNotMatch(a.stdout,/HOLD:/);
});
test("T454 arbitrary existing independent environment pins never get rewritten or mandate new config",()=>{
 const a=run({forward:unknown,audit:historical,manage:unknown,lease:""});
 assert.equal(a.status,0,a.stderr+a.stdout);
 assert.match(a.stdout,/PRESERVED_SCOPE_COUNT=3/);
 assert.match(a.stdout,/RELAY_PREEXISTING_ENV_PIN_PRESERVED_NOT_ROUTING_AUTHORITY=travnr-cron-management/);
 assert.doesNotMatch(a.stdout,/PIN_SCOPE=.*travnr-cron-management/);
});
test("T454 unknown or unapproved repository pin still refuses before any mutation",()=>{
 for(const repo of ["",unknown,historical]){
  const a=run({repo});
  assert.notEqual(a.status,0,a.stdout+a.stderr);
  assert.match(a.stdout,/HOLD:RELAY_ROUTING_REPOSITORY_PIN_DRIFT/);
 }
});
test("T454 original active main SHA and repo pin remain essential",()=>{
 const a=run({repo:base,forward:""});
 assert.equal(a.status,0,a.stdout+a.stderr);
 assert.match(a.stdout,/PRESERVED_SCOPE_COUNT=3/);
 assert.doesNotMatch(a.stdout,/HOLD:/);
});
test("T454 exact reviewed relay workflow binds executable pin only using vars context",()=>{
 // Read the checked-in approval assertion, not silently assume the mutable
 // GitHub environment variables can override job-step contexts.
 if(code.includes("RELAY_PR=49")) {
   assert.match(code,/RELAY_PREVIOUS_MAIN='3592253be2a1078f7369c9736353a03479bafd71'/);
   assert.match(code,/RELAY_MERGED='fa7d8502d0959f8ab58a0376368b2eecc1061973'/);
   assert.match(code,/PR49_MERGED_MAIN_DRIFT/);
 } else {
   assert.match(code,/\[\[ "\$pin" == "\$RHEAD" \|\| "\$pin" == "\$RELAY_BASE" \]\]/);
 }
 assert.match(code,/RELAY_PIN_SCOPES=\("repos\/\$R\/actions\/variables"\)/);
 assert.doesNotMatch(snippet,/gh api --method PATCH|gh variable set|gh pr merge/);
});
