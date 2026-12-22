import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";

// T453: execute the exact existing owner SHELL scope-policy block with
// synthetic GitHub variable *values*, no gh/network, paid API or secrets.
// Do not duplicate the business policy in a different production language.
const path="scripts/uv022-owner-release-cutover.sh";
const code=readFileSync(path,"utf8");
const from=code.indexOf("RELAY_LEGACY_PIN='");
const end=code.indexOf("# Confirm main legacy paid schedulers",from);
assert(from>=0&&end>from,"current owner cutover must contain actual relay pin-scope preflight");
const snippet=code.slice(from,end);
const base="540fddfdee5615ea0348da5a4aa893482bfbd08e";
const historical="2d96b22345908aa4334335aa899aec71b2fec2cb";
const foreign="c".repeat(40);
const scopeName={
 repo:"repos/HKcode22/TravnrClockRelay/actions/variables/P6_RELAY_APPROVED_EXECUTABLE_SHA",
 forward:"repos/HKcode22/TravnrClockRelay/environments/travnr-target-forward/variables/P6_RELAY_APPROVED_EXECUTABLE_SHA",
 audit:"repos/HKcode22/TravnrClockRelay/environments/travnr-cron-audit/variables/P6_RELAY_APPROVED_EXECUTABLE_SHA",
 manage:"repos/HKcode22/TravnrClockRelay/environments/travnr-cron-management/variables/P6_RELAY_APPROVED_EXECUTABLE_SHA",
 lease:"repos/HKcode22/TravnrClockRelay/environments/travnr-cron-lease-renewal/variables/P6_RELAY_APPROVED_EXECUTABLE_SHA"
};
const run=(pins={})=>{
 const names=Object.entries(scopeName).map(([k,path])=>
  `  "${path}") printf '%s' "\${UV022_TEST_${k.toUpperCase()}:-}" ;;`).join("\n");
 const script=`set -Eeuo pipefail
 R='HKcode22/TravnrClockRelay'
 RHEAD='${base}'
 RELAY_BASE='${base}'
 get(){ case "$1" in
${names}
  *) return 2;;
 esac; }
 stop(){ printf 'HOLD:%s\\n' "$1"; exit 2; }
 say(){ printf '%s\\n' "$1"; }
${snippet}
printf 'AUTHORIZED_SCOPE_COUNT=%s\\n' "\${#RELAY_PIN_SCOPES[@]}"
printf 'PIN_SCOPE=%s\\n' "\${RELAY_PIN_SCOPES[@]}"
printf 'DEFERRED_SCOPE=%s\\n' "\${RELAY_AUX_SCOPES_DEFERRED[@]}"
`;
 const values={repo:base,forward:base,audit:base,manage:base,lease:base,...pins};
 const env={...process.env,...Object.fromEntries(Object.entries(values).map(([k,v])=>["UV022_TEST_"+k.toUpperCase(),v]))};
 return spawnSync("bash",["-c",script],{encoding:"utf8",env,timeout:5000,maxBuffer:1048576});
};
test("T453 valid existing executable pins are routed without extra configs",()=>{
 const x=run();
 assert.equal(x.status,0,x.stderr+x.stdout);
 assert.match(x.stdout,/AUTHORIZED_SCOPE_COUNT=5/);
 assert.doesNotMatch(x.stdout,/HOLD:/);
});
test("T453 foreign auxiliary audit pin stays untouched and does NOT globally block retention",()=>{
 const x=run({audit:foreign,manage:historical,lease:""});
 assert.equal(x.status,0,x.stderr+x.stdout);
 assert.match(x.stdout,/RELAY_AUXILIARY_PIN_OTHER_OWNER_PRESERVED=travnr-cron-audit/);
 assert.match(x.stdout,/AUTHORIZED_SCOPE_COUNT=3/);
 assert.doesNotMatch(x.stdout,/PIN_SCOPE=.*travnr-cron-audit/);
 assert.match(x.stdout,/DEFERRED_SCOPE=travnr-cron-audit/);
});
test("T453 foreign core routing pin is a precise no-mutation hold, never overwritten",()=>{
 for(const [scope,expected] of [["repo","repository"],["forward","travnr-target-forward"]]){
  const x=run({[scope]:foreign});
  assert.notEqual(x.status,0,scope);
  assert.match(x.stdout,new RegExp("HOLD:RELAY_ROUTING_CRITICAL_PIN_DRIFT_"+expected));
 }
});
test("T453 old verified predecessor pin is patchable only in a known existing scope",()=>{
 const x=run({repo:historical,forward:historical,audit:foreign,manage:"",lease:""});
 assert.equal(x.status,0,x.stderr+x.stdout);
 assert.match(x.stdout,/AUTHORIZED_SCOPE_COUNT=2/);
 assert.match(x.stdout,/DEFERRED_SCOPE=travnr-cron-audit/);
});
test("T453 no repository executable authority is a hold; no broad fallback",()=>{
 const x=run({repo:""});
 assert.notEqual(x.status,0);
 assert.match(x.stdout,/HOLD:RELAY_ROUTING_REPOSITORY_PIN_MISSING/);
});
