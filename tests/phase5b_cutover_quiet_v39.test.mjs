import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
const text=readFileSync(new URL("../scripts/v39_phase5b_coordinated_recovery_cutover_owner.sh",import.meta.url),"utf8");
const retentionBaseline=readFileSync(new URL("../scripts/v39_phase5b_full_retention_baseline_owner.sh",import.meta.url),"utf8");
const functions=text.split("# BEGIN TESTED QUIET FUNCTIONS\n")[1].split("# END TESTED QUIET FUNCTIONS")[0];
const coordinatedCi=text.slice(text.indexOf("\nci(){")+1,text.indexOf("\n# BEGIN TESTED QUIET FUNCTIONS"));
const coordinatedCiHead="f".repeat(40);
function runCoordinatedCi(pages,minimum=46,repo="target"){
 const shell=`set -Eeuo pipefail
R=target
hold(){ echo HOLD_$1 >&2;exit 2; }
gh(){
 [[ "$1:$2:$3" == api:--paginate:--slurp ]] || { echo UNEXPECTED_GH_CI_READ >&2;return 19; }
 [[ "$4" == "repos/$MOCK_REPO/actions/runs?head_sha=$MOCK_HEAD&event=pull_request&per_page=100" ]] || { echo WRONG_GH_CI_SCOPE >&2;return 19; }
 printf '%s\\n' "$MOCK_PAGES"
}
${coordinatedCi}
ci "$MOCK_REPO" "$MOCK_HEAD" "$MOCK_MINIMUM"`;
 return spawnSync("bash",["-c",shell],{encoding:"utf8",timeout:10000,env:{...process.env,MOCK_REPO:repo,MOCK_HEAD:coordinatedCiHead,MOCK_MINIMUM:String(minimum),MOCK_PAGES:JSON.stringify(pages)}});
}
function run(body){
 const script="set -Eeuo pipefail\nshopt -s inherit_errexit\nR=target\nL=relay\nhold(){ echo HOLD_\"$1\" >&2; exit 2; }\n"+functions+"\n"+body;
 return spawnSync("bash",["-c",script],{encoding:"utf8",timeout:5000});
}
test("T040 active target or relay waits rather than cancelling or merging",()=>{
 const x=run(`scans=0
 scan_quiet(){ scans=$((scans+1)); if [[ "$scans" == 1 ]];then return 4;fi; return 0; }
 sleep(){ :; }
 wait_quiet relay 3 0
 test "$scans" == 2
 echo PASSED`);
 assert.equal(x.status,0,x.stderr);assert.match(x.stdout,/PASSED/);
 const y=run(`active(){ if [[ "$1" == relay ]];then echo 1;else echo 0;fi; }
 sleep(){ :; }
 wait_quiet relay 2 0
 echo NEVER`);
 assert.equal(y.status,2);assert.match(y.stderr,/QUIET_WINDOW_NOT_OBSERVED_NO_CANCEL/);assert.doesNotMatch(y.stdout,/NEVER/);
});
test("T040 failed or malformed active read never becomes a quiet interval",()=>{
 for(const body of [
  'gh(){ return 1; }',
  'gh(){ echo "{\\"total_count\\":null}"; }',
  'gh(){ echo "{\\"total_count\\":-1}"; }',
  'gh(){ echo "{\\"total_count\\":1.5}"; }'
 ]){
  const x=run(body+'\nsleep(){ echo NEVER_RETRY; }\nwait_quiet relay 3 0\necho NEVER');
  assert.equal(x.status,2,x.stderr);assert.match(x.stderr,/ACTIVE_STATUS_UNVERIFIED/);assert.doesNotMatch(x.stdout,/NEVER/);
 }
});
test("T040 real quiet scanner checks both repos and all active states",()=>{
 const x=run(`gh(){ printf '{"total_count":0}\\n'; }
 wait_quiet relay 1 0
 echo PASSED`);
 assert.equal(x.status,0,x.stderr);assert.match(x.stdout,/PASSED/);
 const y=run(`gh(){ if [[ "$2" == *external-clock.yml*status=waiting* ]];then printf '{"total_count":1}\\n';else printf '{"total_count":0}\\n';fi; }
 wait_quiet relay 1 0
 echo NEVER`);
 assert.equal(y.status,2,y.stderr);assert.match(y.stderr,/relay_workflow=external-clock.yml active=1/);
});


// The same owner readback must accept the already-authorized SOURCE-only
// configuration and refuse unknown effective overrides, without mutations.
const readbackPath=new URL("../scripts/v39_phase5b_post_cutover_pin_readonly.sh",import.meta.url);
function runReadback({mode="SOURCE_ONLY",source="true",targetEnv={},relayEnv={},failEnv=false,targetEnvPages,relayEnvPages}={}){
 const m="a".repeat(40),r="b".repeat(40);
 const target={P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:m,P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:m,P7_EXPIRY_APPROVED_MAIN_SHA:m,
  P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:source,P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_FULL_RETENTION_BACKSTOP_ENABLED:"true",
  P5_PRIMARY_FIDS_BACKSTOP_ENABLED:"true",P5_PRIMARY_FIDS_EXPIRY_ENABLED:"true",P7_EXPIRY_ENABLED:"true",
  P5_PRIMARY_FIDS_EXPIRY_APPROVAL:"APPLY_REVIEWED_PRIMARY_FIDS_EXPIRY_ONLY_NO_PROVIDER",P6_PRIVATE_EPOCH_EXPIRY_MODE:"APPLY_DUE_ONLY",
  P6_PRIVATE_EPOCH_EXPIRY_APPROVAL:"APPLY_REVIEWED_PRIVATE_EPOCH_EXPIRY_ONLY_NO_PROVIDER",P7_EXPIRY_APPROVAL:"APPLY_P7_DUE_ONLY_NO_PROVIDER",
  P6_ROLLING_CONTROLLER_ENABLED:"1",P6_ROLLING_DIRECT_RECOVERY_ENABLED:"0"};
 const relay={TRAVNR_APPROVED_TARGET_MAIN_SHA:m,P6_RELAY_APPROVED_EXECUTABLE_SHA:r,TRAVNR_RELAY_ROLLING_ENABLED:"1",TRAVNR_RELAY_PRIMARY_ENABLED:"1",TRAVNR_RELAY_ROLLING_ROUTE:"INDEPENDENT_WAKE"};
 const vars=x=>Object.entries(x).map(([name,value])=>({name,value}));
 const pages=x=>JSON.stringify([{total_count:vars(x).length,variables:vars(x)}]);
 const mock=`gh(){
  case "$1:$2" in
   api:user) echo HKcode22;;
   api:--paginate) [[ "$3" == --slurp ]] || return 9; case "$4" in
    *ReplitTranvr/environments/*) [[ "$MOCK_FAIL_ENV" == 0 ]] || return 5; printf '%s\n' "$MOCK_TARGET_ENV";;
    *TravnrClockRelay/environments/*) printf '%s\n' "$MOCK_RELAY_ENV";;
    *ReplitTranvr/actions/variables*) printf '%s\n' "$MOCK_TARGET";;
    *TravnrClockRelay/actions/variables*) printf '%s\n' "$MOCK_RELAY";;
    *) return 9;; esac;;
   api:repos/HKcode22/ReplitTranvr/git/ref/heads/main) echo "$MOCK_MAIN";;
   api:repos/HKcode22/TravnrClockRelay/git/ref/heads/main) echo "$MOCK_RELAY_MAIN";;
   run:list) echo '[]';;
   *) echo UNEXPECTED_GH >&2; return 9;; esac
 }
 export -f gh
 bash "$MOCK_SCRIPT" "$MOCK_MAIN" "$MOCK_RELAY_MAIN" "$MOCK_MODE"`;
 return spawnSync("bash",["-c",mock],{encoding:"utf8",timeout:20000,env:{...process.env,MOCK_MAIN:m,MOCK_RELAY_MAIN:r,MOCK_SCRIPT:decodeURIComponent(readbackPath.pathname),MOCK_MODE:mode,MOCK_TARGET:pages(target),MOCK_RELAY:pages(relay),MOCK_TARGET_ENV:targetEnvPages??pages(targetEnv),MOCK_RELAY_ENV:relayEnvPages??pages(relayEnv),MOCK_FAIL_ENV:failEnv?"1":"0"}});
}
test("T076 SOURCE_ONLY owner readback preserves existing enablement and retention; PAUSED remains supported",()=>{
 for(const cfg of [{},{mode:"PAUSED",source:"false"}]){
  const x=runReadback(cfg);assert.equal(x.status,0,x.stderr+x.stdout);
  assert.match(x.stdout,/PASS_(SOURCE_ONLY|PAUSED)_NO_WRITES/);
 }
});
test("T076 fails closed on protected route, retention approval, conditional activation or unknown metadata",()=>{
 for(const [cfg,marker] of [
  [{targetEnv:{P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false"}},/MISMATCH protected-runtime\/P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED/],
  [{targetEnv:{P7_EXPIRY_APPROVAL:"DO_NOT_PRINT_UNEXPECTED_VALUE"}},/MISMATCH protected-runtime\/P7_EXPIRY_APPROVAL/],
  [{targetEnv:{P6_CONDITIONAL_LATER_METADATA_READ_ENABLED:"1"}},/HOLD_CONDITIONAL_METADATA_REQUIRES_SEPARATE_REVIEW/],
  [{relayEnv:{TRAVNR_APPROVED_TARGET_MAIN_SHA:"c".repeat(40)}},/MISMATCH travnr-target-forward\/TRAVNR_APPROVED_TARGET_MAIN_SHA/]]){
  const x=runReadback(cfg);assert.equal(x.status,2,x.stderr+x.stdout);
  assert.match(x.stdout,marker);
  assert.match(x.stdout,/HOLD_POST_CUTOVER_VARIABLE_MISMATCH/);
  assert.doesNotMatch(x.stdout+x.stderr,/PASS_SOURCE_ONLY_NO_WRITES|DO_NOT_PRINT_UNEXPECTED_VALUE|parse error|UNEXPECTED_GH/);
 }
 const unavailable=runReadback({failEnv:true});
 assert.equal(unavailable.status,5,unavailable.stderr+unavailable.stdout);
 assert.doesNotMatch(unavailable.stdout+unavailable.stderr,/PASS_SOURCE_ONLY_NO_WRITES|parse error|UNEXPECTED_GH/);
});

test("T076 complete scoped pin metadata is required before absence can be certified",()=>{
 const row=(name,value)=>({name,value});
 const page=(total_count,variables)=>({total_count,variables});
 // A complete empty environment genuinely inherits the repository.
 const empty=runReadback({targetEnvPages:JSON.stringify([page(0,[])])});
 assert.equal(empty.status,0,empty.stderr+empty.stdout);
 // Actual complete multi-page inventory accepts only exact matching pins.
 const complete=runReadback({targetEnvPages:JSON.stringify([
  page(2,[row("P6_PRIVATE_POST_PARENT_ENABLED","false")]),
  page(2,[row("P7_EXPIRY_ENABLED","true")])])});
 assert.equal(complete.status,0,complete.stderr+complete.stdout);
 for(const bad of [
  "", "not-json WITHHELD_METADATA", "[]", "{}", "[]\n[]",
  JSON.stringify([page(1,[])]),
  JSON.stringify([page(1,[row("P6_PRIVATE_POST_PARENT_ENABLED","__ABSENT__")])]),
  JSON.stringify([page(2,[row("P7_EXPIRY_ENABLED","true")]),page(2,[row("P7_EXPIRY_ENABLED","true")])]),
  JSON.stringify([page(1,[row("P7_EXPIRY_ENABLED","true")]),page(2,[row("P6_PRIVATE_POST_PARENT_ENABLED","false")])]),
  JSON.stringify([page(1,[row("", "true")])]),
  JSON.stringify([page(1,[row("P7_EXPIRY_ENABLED",true)])]),
  JSON.stringify([page(0.5,[])]),
  JSON.stringify([page(0,null)])
 ]){
  for(const scope of ["targetEnvPages","relayEnvPages"]){
   const x=runReadback({[scope]:bad});
   assert.equal(x.status,2,x.stderr+x.stdout);
   assert.match(x.stderr,/HOLD_POST_CUTOVER_VARIABLE_METADATA_MALFORMED/);
   assert.doesNotMatch(x.stdout+x.stderr,/P6_POST_CUTOVER_VARIABLE_READBACK_PASS|WITHHELD_METADATA|parse error|UNEXPECTED_GH/);
  }
 }
});

test("T076 exact comparison rejects newline and NUL normalization without inspecting unrelated values",()=>{
 for(const [cfg,marker] of [
  [{source:"true\n"},/MISMATCH target\/P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED/],
  [{targetEnv:{P6_PRIVATE_POST_PARENT_ENABLED:"false\n"}},/MISMATCH protected-runtime\/P6_PRIVATE_POST_PARENT_ENABLED/],
  [{targetEnv:{P6_PRIVATE_POST_PARENT_ENABLED:"__ABSENT__\n"}},/MISMATCH protected-runtime\/P6_PRIVATE_POST_PARENT_ENABLED/],
  [{targetEnv:{P6_PRIVATE_POST_PARENT_ENABLED:"false\u0000"}},/MISMATCH protected-runtime\/P6_PRIVATE_POST_PARENT_ENABLED/],
  [{targetEnv:{P5_AUTO_SOURCE_DISPATCH_ENABLED:"false\n"}},/MISMATCH protected-runtime\/P5_AUTO_SOURCE_DISPATCH_ENABLED/],
  [{targetEnv:{P6_CONDITIONAL_LATER_METADATA_READ_ENABLED:"0\n"}},/HOLD_CONDITIONAL_METADATA_REQUIRES_SEPARATE_REVIEW/],
  [{relayEnv:{TRAVNR_APPROVED_TARGET_MAIN_SHA:"a".repeat(40)+"\n"}},/MISMATCH travnr-target-forward\/TRAVNR_APPROVED_TARGET_MAIN_SHA/]
 ]){
  const x=runReadback(cfg);assert.equal(x.status,2,x.stderr+x.stdout);
  assert.match(x.stdout,marker);
  assert.doesNotMatch(x.stdout+x.stderr,/P6_POST_CUTOVER_VARIABLE_READBACK_PASS|ignored null byte|__ABSENT__/);
 }
 const ok=runReadback({targetEnv:{UNRELATED_MULTILINE:"line one\nline two\n"}});
 assert.equal(ok.status,0,ok.stderr+ok.stdout);
});

const sourceCutover=readFileSync(new URL("../scripts/v39_phase5b_source_only_successor_owner.sh",import.meta.url),"utf8");
const sourceGuards=sourceCutover.split("# BEGIN SOURCE ONLY TESTED GUARDS\n")[1].split("# END SOURCE ONLY TESTED GUARDS")[0];
const sourceMerge=sourceCutover.slice(sourceCutover.indexOf("merge_exact(){"),sourceCutover.indexOf("\npin(){"));
function runSourceMerge(isDraft){
 const pr=JSON.stringify({mergeable:"MERGEABLE",isDraft,statusCheckRollup:[{status:"COMPLETED",conclusion:"SUCCESS"}]});
 const shell=`set -Eeuo pipefail
hold(){ echo HOLD_$1 >&2; exit 2; }
R=target
TARGET_PR=42
MERGED=0
statecheck(){ [[ "$MERGED" == 1 ]] && echo MERGED || echo OPEN; }
pr(){ printf '%s\\n' "$MOCK_PR"; }
gh(){ if [[ "$1" == api && "$4" == .allow_merge_commit ]];then echo true;else MERGED=1;printf 'MOCK_GH %s\\n' "$*";fi; }
${sourceMerge}
merge_exact target 42 old head`;
 return spawnSync("bash",["-c",shell],{encoding:"utf8",timeout:5000,env:{...process.env,MOCK_PR:JSON.stringify({...JSON.parse(pr),isDraft})}});
}
function runSourceGuards(body){
 return spawnSync("bash",["-c","set -Eeuo pipefail\nR=target\nL=relay\nhold(){ echo HOLD_\"$1\";exit 2; }\n"+sourceGuards+"\n"+body],{encoding:"utf8",timeout:10000});
}
function portableDateMock(nowEpoch){
 return `date(){
  if [[ "$#" == 2 && "$1" == "-u" ]];then echo ${nowEpoch};
  elif [[ "$#" == 4 && "$1" == "-u" && "$2" == "-d" && "$4" == "+%s" ]];then
   node -e 'const n=Date.parse(process.argv[1]);if(!Number.isFinite(n))process.exit(1);process.stdout.write(String(Math.floor(n/1000)))' "$3";
  else command date "$@";fi
 };
 `;
}
test("T078 exact SOURCE-only cutover gap rejects open, short, missing and malformed evidence",()=>{
 const base={status:"SIGNED_CALENDAR_PREPARED_QUERY_AND_SPLIT_COUNTS_READONLY",calendarDays:31,providerCalls:0,databaseWrites:0,observedAtUtc:"2026-11-26T23:04:07.489Z",
 cells:[{status:"PREPARED_DENOMINATOR_OBSERVED",open_unreserved:0,future_unreserved:64,next_planned_utc:"2026-11-27T01:45:00.000Z"}]};
 const call=x=>runSourceGuards("gap_ok '"+JSON.stringify(x)+"' && echo GAP_PASS");
 assert.equal(call(base).status,0,call(base).stderr);
 for(const cells of [[{...base.cells[0],open_unreserved:1}],[{...base.cells[0],next_planned_utc:"2026-11-27T00:45:00.000Z"}],[{...base.cells[0],next_planned_utc:null}],[]]){
  const x=call({...base,cells});assert.notEqual(x.status,0);assert.doesNotMatch(x.stdout,/GAP_PASS/);
 }
});
test("T078 all-main quiet guard distinguishes active and metadata failures",()=>{
 for(const [fixture,expected] of [['{"total_count":0}',0],['{"total_count":1}',4],['{"total_count":null}',3],['bad json',3]]){
  const x=runSourceGuards("gh(){ echo '"+fixture+"'; }\nall_main_quiet");assert.equal(x.status,expected,x.stderr);
 }
});

test("T078 independent relay stage skips unrelated target push CI but still drains operational and retention lanes",()=>{
 const x=runSourceGuards(`gh(){ if [[ "$2" == target/actions/runs* || "$2" == repos/target/actions/runs* ]];then echo '{"total_count":1}';else echo '{"total_count":0}';fi; }
 relay_stage_quiet
 echo PASS`);assert.equal(x.status,0,x.stderr);assert.match(x.stdout,/PASS/);
 const y=runSourceGuards(`gh(){ if [[ "$2" == *phase5-primary-fids-expiry-no-provider.yml* ]];then echo '{"total_count":1}';else echo '{"total_count":0}';fi; }
 relay_stage_quiet`);assert.equal(y.status,4,y.stderr);
});

test("T084 target-only successor requires all exact mandatory CI paths and preserves shared quiet and gap guards",()=>{
 const h="a".repeat(40);
 const paths=["v39-phase0-offline.yml","phase5b-source-diagnostics-offline.yml","phase5b-phase7-role-successor.yml","phase5b-runtime-successor-compatibility.yml","phase5-one-signed-future-post-v0083-main-manual.yml","phase6-source-existing-p5-child-admission-offline-no-provider.yml","phase5-source-upcoming-queue-main-scheduled-readonly.yml","phase5-public-frozen-private-flight-packet-leak-guard.yml","phase5-actual-source-native-flight-candidates-readonly-manual.yml","phase2g-yssy-p25-published-identity-readonly.yml","phase2g-yssy-p25-release-no-provider-ci.yml","phase2g-yssy-p25-release-postgres-ci.yml"];
 const rows=paths.map(path=>({path:".github/workflows/"+path,head_sha:h,status:"completed",conclusion:"success",run_attempt:1}));
 const check=rs=>runSourceGuards("target_only_ci_ok '"+JSON.stringify({total_count:rs.length,workflow_runs:rs})+"' "+h+" && echo PASS");
 assert.equal(check(rows).status,0);
 for(const rs of [rows.slice(1),[{...rows[0],conclusion:"failure"},...rows.slice(1)],[{...rows[0],head_sha:"b".repeat(40)},...rows.slice(1)],[{...rows[0],run_attempt:2},...rows.slice(1)],[{...rows[0],path:rows[1].path},...rows.slice(1)]]){
  const x=check(rs);assert.notEqual(x.status,0);assert.doesNotMatch(x.stdout,/PASS/);
 }
 assert.match(sourceCutover,/DEPLOY_EXACT_REVIEWED_SOURCE_ONLY_TARGET_979/);
 const tail=sourceCutover.slice(sourceCutover.indexOf('stage=TARGET_MERGE'));
 assert.match(tail,/merge_exact "\$R" "\$TARGET_PR"/);
 assert.match(tail,/if \[\[ "\$TARGET_ONLY" == 1 \]\];then[\s\S]*?FINAL_TARGET_ONLY_READBACK[\s\S]*?relay_unchanged=\$ROLD[\s\S]*?exit 0[\s\S]*?stage=RELAY_MERGE/);
 assert.ok(tail.indexOf("NEW_TARGET_RETENTION")<tail.indexOf("FINAL_TARGET_ONLY_READBACK"));
});


test("T090 cutover permits only internally reconciled terminal PRE history; blocks unknown writes and STOP",()=>{
 const at="2026-11-27T15:40:00.000Z";
 const stop={status:"P6_SOURCE_RESERVATION_AND_STOP_READONLY",at,unresolvedStops:0,providerCalls:0,productionWrites:0};
 const packet={status:"P6_PRIVATE_PACKET_AND_PRE_TASK_CUSTODY_READONLY",at,tasks:[],providerCalls:0,productionWrites:0};
 const verified={horizon:"T-6h",state:"VERIFIED_ON_TIME",tasks:2,tasks_with_snapshot_ref:2,linked_cutoff_safe_verified:2};
 const missed={horizon:"T-24h",state:"MISSED",tasks:1,tasks_with_snapshot_ref:0,linked_cutoff_safe_verified:0};
 const call=(rows)=>runSourceGuards("cutover_pre_tasks_ok '"+rows.map(x=>JSON.stringify(x)).join("\n")+"' && echo PASS");
 for(const tasks of [[],[verified,missed]]){
  const x=call([stop,{...packet,tasks}]);assert.equal(x.status,0,x.stderr+x.stdout);assert.match(x.stdout,/PASS/);
 }
 for(const rows of [
  [{...stop,unresolvedStops:1},packet],[stop,{...packet,at:"2026-11-27T15:39:00.000Z"}],[stop,{...packet,productionWrites:1}],
  [stop,{...packet,tasks:[{...verified,linked_cutoff_safe_verified:1}]}],[stop,{...packet,tasks:[{...verified,tasks_with_snapshot_ref:1}]}],
  [stop,{...packet,tasks:[{...missed,tasks_with_snapshot_ref:1}]}],[stop,{...packet,tasks:[verified,verified]}],
  [stop,{...packet,tasks:[{...missed,tasks:0}]}],[stop,{...packet,tasks:[{...missed,horizon:"OTHER"}]}],
  ...["READY","CLAIMED","WRITE_STARTED_UNKNOWN","QUARANTINED","UNRECOGNIZED"].map(state=>[stop,{...packet,tasks:[{...missed,state}]}]),
  [stop,{...packet,tasks:null}],[stop,stop,packet],[packet]
 ]){
  const x=call(rows);assert.notEqual(x.status,0,x.stdout);assert.doesNotMatch(x.stdout,/PASS/);
 }
 const afterWait=sourceCutover.slice(sourceCutover.indexOf("stage=QUIET_AND_GAP"),sourceCutover.indexOf("stage=TARGET_MERGE"));
 assert.match(afterWait,/wait_all_quiet[\s\S]*?node "\$TMP\/funnel.cjs"[\s\S]*?cutover_pre_tasks_ok[\s\S]*?node "\$TMP\/census.mjs"[\s\S]*?TASK_CENSUS_CLOCK[\s\S]*?all_main_quiet/);
});

test("T090/T217 paused code-only cutover preserves expired isolated quarantine, never admits it as verified or missed",()=>{
 const at="2026-12-04T19:25:34.291Z";
 const stop={status:"P6_SOURCE_RESERVATION_AND_STOP_READONLY",at,unresolvedStops:0,providerCalls:0,productionWrites:0};
 const quarantine={horizon:"T-24h",state:"QUARANTINED",tasks:3,tasks_with_snapshot_ref:0,linked_cutoff_safe_verified:0,quarantined_expired_isolated:3};
 const packet={status:"P6_PRIVATE_PACKET_AND_PRE_TASK_CUSTODY_READONLY",at,tasks:[quarantine],providerCalls:0,productionWrites:0};
 const call=(rows,mode="PAUSED_CODE_ONLY")=>runSourceGuards("cutover_pre_tasks_ok '"+rows.map(x=>JSON.stringify(x)).join("\n")+"' "+mode+" && echo PASS");
 assert.equal(call([stop,packet]).status,0);
 assert.notEqual(call([stop,packet],"STRICT").status,0);
 assert.notEqual(call([stop,packet],"OTHER").status,0);
 for(const delta of [
  {quarantined_expired_isolated:undefined},{quarantined_expired_isolated:0},{quarantined_expired_isolated:2},
  {quarantined_expired_isolated:4},{quarantined_expired_isolated:"3"},
  {tasks_with_snapshot_ref:1},{linked_cutoff_safe_verified:1},
  {state:"READY"},{state:"CLAIMED"},{state:"WRITE_STARTED_UNKNOWN"}
 ])assert.notEqual(call([stop,{...packet,tasks:[{...quarantine,...delta}]}]).status,0);
 assert.notEqual(call([{...stop,unresolvedStops:1},packet]).status,0);
 assert.notEqual(call([stop,{...packet,at:"2026-12-04T19:00:00Z"}]).status,0);
 const funnel=readFileSync(new URL("../scripts/v39_phase5b_owner_source_to_pre_funnel_readonly.cjs",import.meta.url),"utf8");
 for(const guard of ["t.prediction_cutoff_utc<transaction_timestamp()","t.source_expires_at_utc<=transaction_timestamp()",
 "t.lease_until_utc<=transaction_timestamp()","t.first_write_started_at_utc IS NOT NULL",
 "t.verified_snapshot_id IS NULL","t.verified_at_utc IS NULL","t.verified_receipt_sha256 IS NULL",
 "candidate.flight_instance_id=t.flight_instance_id","candidate.horizon=t.horizon","candidate.prediction_state='PRE_DEPARTURE'"])
  assert.ok(funnel.includes(guard),guard);
 assert.match(sourceCutover,/cutover_pre_tasks_ok "\$\(cat "\$5"\)" PAUSED_CODE_ONLY/);
});

test("C009/F026 paused code-only cutover separates terminal quarantine from unexpired source retention",()=>{
 const at="2026-12-10T08:55:40.017Z";
 const stop={status:"P6_SOURCE_RESERVATION_AND_STOP_READONLY",at,unresolvedStops:0,providerCalls:0,productionWrites:0};
 const packet={status:"P6_PRIVATE_PACKET_AND_PRE_TASK_CUSTODY_READONLY",at,tasks:[],providerCalls:0,productionWrites:0};
 const q={horizon:"T-90m",state:"QUARANTINED",tasks:6,tasks_with_snapshot_ref:0,linked_cutoff_safe_verified:0,quarantined_expired_isolated:0,quarantined_live_source_isolated:6};
 const call=(tasks,mode="PAUSED_CODE_ONLY",s=stop)=>runSourceGuards("cutover_pre_tasks_ok '"+[s,{...packet,tasks}].map(x=>JSON.stringify(x)).join("\n")+"' "+mode+" && echo PASS");
 assert.equal(call([q]).status,0);
 assert.equal(call([{...q,quarantined_expired_isolated:2,quarantined_live_source_isolated:4}]).status,0);
 assert.notEqual(call([q],"STRICT").status,0);
 assert.notEqual(call([q],"PAUSED_CODE_ONLY",{...stop,unresolvedStops:1}).status,0);
 for(const delta of [
  {quarantined_live_source_isolated:undefined},{quarantined_live_source_isolated:null},
  {quarantined_live_source_isolated:false},{quarantined_live_source_isolated:"6"},
  {quarantined_live_source_isolated:5},{quarantined_live_source_isolated:7},
  {quarantined_live_source_isolated:6.5},{quarantined_live_source_isolated:-1},
  {quarantined_expired_isolated:1},{tasks_with_snapshot_ref:1},{linked_cutoff_safe_verified:1},
  {state:"READY"},{state:"CLAIMED"},{state:"WRITE_STARTED_UNKNOWN"}
 ])assert.notEqual(call([{...q,...delta}]).status,0);
 const funnel=readFileSync(new URL("../scripts/v39_phase5b_owner_source_to_pre_funnel_readonly.cjs",import.meta.url),"utf8");
 for(const condition of ["q.terminal_isolated AND t.source_expires_at_utc>transaction_timestamp()",
 "t.lease_owner IS NOT NULL AND t.lease_generation>0",
 "t.first_write_started_at_utc<=t.prediction_cutoff_utc",
 "t.lease_until_utc<=transaction_timestamp()","AND NOT EXISTS ("])
  assert.ok(funnel.includes(condition),condition);
});

test("T106 target980 requires every added exact workflow and checks all pin scopes before mutation",()=>{
 const h="a".repeat(40);
 const base=["v39-phase0-offline.yml","phase5b-source-diagnostics-offline.yml","phase5b-phase7-role-successor.yml","phase5b-runtime-successor-compatibility.yml","phase5-one-signed-future-post-v0083-main-manual.yml","phase6-source-existing-p5-child-admission-offline-no-provider.yml","phase5-source-upcoming-queue-main-scheduled-readonly.yml","phase5-public-frozen-private-flight-packet-leak-guard.yml","phase5-actual-source-native-flight-candidates-readonly-manual.yml","phase2g-yssy-p25-published-identity-readonly.yml","phase2g-yssy-p25-release-no-provider-ci.yml","phase2g-yssy-p25-release-postgres-ci.yml"];
 const extra=["phase6-private-later-enrollment.yml","phase6-nonpaid-source-day-prepare-publish.yml","phase5-github-fids-source-release-guard-offline.yml","phase5-cd-github-one-queued-t24-witness-main-manual.yml","phase5-source-login-and-manual-owner-disposable-pg16.yml","phase5-v0080-github-runtime-prearm-real-pg16.yml","phase5-amendment-c-segmented-day-stage6-stage8-offline.yml","phase3-gate4-owned-handoff-ci.yml","phase5-v0082-atomic-segmented-day-pg16-no-provider.yml","phase5-stage9-v0079-db-prepare-offline.yml","phase5-stage8-v0079-daily-prepare-proposals-offline.yml"];
 const rows=[...base,...extra].map(path=>({path:".github/workflows/"+path,head_sha:h,status:"completed",conclusion:"success",run_attempt:1}));
 const call=rs=>runSourceGuards("target_980_ci_ok '"+JSON.stringify({total_count:rs.length,workflow_runs:rs})+"' "+h+" && echo PASS");
 assert.equal(call(rows).status,0);
 for(let i=0;i<rows.length;i++)assert.notEqual(call(rows.filter((_,j)=>i!==j)).status,0);
 const pinCase=body=>runSourceGuards("v(){ echo old; }; vars(){ echo ok; }; value(){ echo __ABSENT__; }; "+body);
 assert.equal(pinCase("pin_candidates_ok repo key old new env").status,0);
 assert.equal(pinCase("value(){ echo new; }; pin_candidates_ok repo key old new env").status,0);
 assert.notEqual(pinCase("value(){ echo other; }; pin_candidates_ok repo key old new env").status,0);
 assert.notEqual(pinCase("vars(){ return 5; }; pin_candidates_ok repo key old new env").status,0);
 assert.match(sourceCutover,/RECOVER_EXACT_MERGED_SOURCE_ONLY_TARGET_980/);
 assert.match(sourceCutover,/stage=QUIET_AND_GAP[\s\S]*?target_980_pins_ok "\$OLD" "\$OLD" \|\| hold PIN_SCOPE_DRIFT;fi[\s\S]*?wait_all_quiet[\s\S]*?node "\$TMP\/funnel.cjs"/);
 assert.match(sourceCutover,/RECOVERY_REQUIRES_EXACT_MERGED_TREE/);
});

test("T108 required target980 offline workflows trigger on the exact owner release helper",()=>{
 const required=["phase5-one-signed-future-post-v0083-main-manual.yml","phase6-source-existing-p5-child-admission-offline-no-provider.yml","phase5-source-upcoming-queue-main-scheduled-readonly.yml","phase5-actual-source-native-flight-candidates-readonly-manual.yml","phase6-private-later-enrollment.yml","phase5-github-fids-source-release-guard-offline.yml","phase5-cd-github-one-queued-t24-witness-main-manual.yml","phase5-source-login-and-manual-owner-disposable-pg16.yml","phase5-v0080-github-runtime-prearm-real-pg16.yml","phase5-amendment-c-segmented-day-stage6-stage8-offline.yml","phase5-v0082-atomic-segmented-day-pg16-no-provider.yml","phase5-stage9-v0079-db-prepare-offline.yml","phase5-stage8-v0079-daily-prepare-proposals-offline.yml"];
 for(const path of required){
  const yaml=readFileSync(new URL("../.github/workflows/"+path,import.meta.url),"utf8");
  const pull=yaml.split("  pull_request:\n")[1]?.split(/\n  [a-z_]+:/)[0];
  assert.ok(pull,"missing pull_request "+path);
  assert.match(pull,/^      - 'scripts\/v39_phase5b_source_only_successor_owner\.sh'$/m,path);
 }
});

test("T110 final 980 merge retains the full 130-minute margin and fresh database evidence after API reads",()=>{
 const at="2026-11-27T15:40:00.000Z",sec=Date.parse(at)/1000;
 const base={status:"SIGNED_CALENDAR_PREPARED_QUERY_AND_SPLIT_COUNTS_READONLY",calendarDays:31,providerCalls:0,databaseWrites:0,observedAtUtc:at,
  cells:[{status:"PREPARED_DENOMINATOR_OBSERVED",open_unreserved:0,future_unreserved:64,next_planned_utc:"2026-11-27T17:50:30.000Z"}]};
 const call=(elapsed,task=at,data=base)=>runSourceGuards(portableDateMock(sec+elapsed)+"fresh_980_gap '"+JSON.stringify(data)+"' '"+task+"' && echo PASS");
 for(const e of [0,30])assert.equal(call(e).status,0,call(e).stderr);
 for(const e of [-1,31,61])assert.notEqual(call(e).status,0);
 assert.notEqual(call(0,"2026-11-27T15:38:59.000Z").status,0);
 assert.notEqual(call(0,"bad-clock").status,0);
 assert.notEqual(call(0,at,{...base,cells:[{...base.cells[0],open_unreserved:1}]}).status,0);
 const merge=sourceCutover.slice(sourceCutover.indexOf("merge_exact(){"),sourceCutover.indexOf("\npin(){"));
 assert.doesNotMatch(merge,/gh pr ready/);
 assert.match(merge,/DRAFT_REQUIRES_OWNER_REVIEW_CONFIG_CHECK_AND_EXPLICIT_PROMOTION/);
 assert.match(merge,/all_main_quiet[\s\S]*?fresh_980_gap[\s\S]*?gh pr merge/);
 assert.match(merge,/FINAL_MERGE_EVIDENCE_STALE_OR_GAP/);
});

test("S009 draft cutover refuses automatic promotion and accepts only an already owner-promoted PR",()=>{
 const draft=runSourceMerge(true);
 assert.equal(draft.status,2,draft.stderr+draft.stdout);
 assert.match(draft.stderr,/HOLD_DRAFT_REQUIRES_OWNER_REVIEW_CONFIG_CHECK_AND_EXPLICIT_PROMOTION/);
 assert.doesNotMatch(draft.stdout+draft.stderr,/gh pr ready|gh pr merge|MOCK_GH/);
 const ready=runSourceMerge(false);
 assert.equal(ready.status,0,ready.stderr+ready.stdout);
 assert.match(ready.stdout,/MOCK_GH pr merge 42/);
 assert.doesNotMatch(ready.stdout,/gh pr ready/);
});


test("T128 #981 exact worker CI requires all scientific paths and verified skipped callback binary",()=>{
 const h="a".repeat(40);
 const existing=[...sourceGuards.split("target_985_ci_ok(){")[0].matchAll(/"\.github\/workflows\/([^"]+\.yml)"/g)].map(x=>x[1]);
 const rows=[...new Set(existing)].map(path=>({path:".github/workflows/"+path,head_sha:h,status:"completed",conclusion:"success",run_attempt:1}));
 const call=rs=>runSourceGuards("target_981_ci_ok '"+JSON.stringify({total_count:rs.length,workflow_runs:rs})+"' "+h+" && echo PASS");
 assert.equal(rows.length,29);assert.equal(call(rows).status,0);
 for(let i=0;i<rows.length;i++)assert.notEqual(call(rows.filter((_,j)=>j!==i)).status,0);
 assert.notEqual(call([{...rows[0],conclusion:"failure"},...rows.slice(1)]).status,0);
 assert.notEqual(call([{...rows[0],run_attempt:2},...rows.slice(1)]).status,0);
 const job={head_sha:h,name:"verify-offline-reviewed-receiver-build",status:"completed",conclusion:"success",steps:[
 {name:"Prove source-equivalent callback-only build and historical constraints",conclusion:"success"},
 {name:"Explicit worker-only callback admission or exact reviewed source",conclusion:"success"},
 {name:"Build reviewed callback-only binary without provider or production credentials",conclusion:"skipped"}]};
 const check=j=>runSourceGuards("target_981_callback_jobs_ok '"+JSON.stringify({total_count:1,jobs:[j]})+"' "+h+" && echo PASS");
 assert.equal(check(job).status,0);
 for(const bad of [{...job,head_sha:"b".repeat(40)},{...job,conclusion:"failure"},{...job,steps:job.steps.slice(0,2)},{...job,steps:job.steps.map(x=>({...x,conclusion:"success"}))}])
  assert.notEqual(check(bad).status,0);
 assert.match(sourceCutover,/DEPLOY_EXACT_REVIEWED_SOURCE_ONLY_TARGET_981/);
 assert.match(sourceCutover,/RECOVER_EXACT_MERGED_SOURCE_ONLY_TARGET_981/);
});


test("T135 #982 reuses the exact guarded release and explicitly limits additional worker input scope",()=>{
 assert.match(sourceCutover,/DEPLOY_EXACT_REVIEWED_SOURCE_ONLY_TARGET_982/);
 assert.match(sourceCutover,/RECOVER_EXACT_MERGED_SOURCE_ONLY_TARGET_982/);
 assert.match(sourceCutover,/TARGET_PR=982\s+OLD=697501b9443837018414082434cbe798ab835f92/);
 assert.match(sourceCutover,/if \[\[ "\$TARGET_PR" == 981 \|\| "\$TARGET_PR" == 982 \|\| "\$TARGET_PR" == 983 \|\| "\$TARGET_PR" == 984 \|\| "\$TARGET_PR" == 985 \|\| "\$TARGET_PR" == 986 \|\| "\$TARGET_PR" == 987 \]\];then\s+target_981_ci_ok/);
 assert.match(sourceCutover,/"\$num" == 980 \|\| "\$num" == 981 \|\| "\$num" == 982/);
 const guard=readFileSync(new URL("../scripts/v39_phase5b_callback_worker_only_guard.sh",import.meta.url),"utf8");
 assert.match(guard,/BASE_982=697501b9443837018414082434cbe798ab835f92/);
 assert.match(guard,/git diff --name-only[^\n]*"\$BASE_982" HEAD/);
 assert.match(guard,/server\/lib\/disruption\/phase5ConditionalPostOutcomeMatcher_v39\.ts/);
 assert.match(guard,/PHASE5_CALLBACK_REVIEWED_SOURCE_BUILD_HOLD/);
 const workflow=readFileSync(new URL("../.github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml",import.meta.url),"utf8");
 assert.match(workflow,/github.event.pull_request.number == 981 \|\| github.event.pull_request.number == 982/);
});

test("T135/S016 retain worker-dependent PG16 checks without retriggering the unrelated historical endpoint suite",()=>{
 const owner=/^      - 'scripts\/v39_phase5b_source_only_successor_owner\.sh'$/m;
 for(const name of ["phase5-v0088-real-queue-stage14-disposable-pg16.yml","phase5-v0091-source-bound-registration-disposable-pg16.yml"]){
  const yaml=readFileSync(new URL("../.github/workflows/"+name,import.meta.url),"utf8");
  const pr=yaml.split("  pull_request:\n")[1]?.split(/\n  [a-z_]+:/)[0];
  assert.ok(pr,name);assert.match(pr,owner,name);
 }
 const name="phase5-amendment-e-endpoint-evidence-review-offline.yml";
 const yaml=readFileSync(new URL("../.github/workflows/"+name,import.meta.url),"utf8");
 const pr=yaml.split("  pull_request:\n")[1]?.split(/\n  [a-z_]+:/)[0];
 assert.ok(pr,name);assert.doesNotMatch(pr,owner);
 for(const path of ["server/lib/disruption/phase5AmendmentEGateOutDelayLabel_v39.ts","tests/phase5_amendment_e_gateout_label_v39.test.ts","server/lib/disruption/phase5RouteAndModelDataSupportAudit_v39.mjs","tests/phase5_route_model_data_support_audit_v39.test.ts",".github/workflows/"+name])assert.ok(pr.includes("      - '"+path+"'"),path);
 assert.match(yaml,/npx vitest run tests\/phase5_route_model_data_support_audit_v39\.test\.ts tests\/phase5_amendment_e_gateout_label_v39\.test\.ts/);
});

test("T135 #985 requires actual preservation and budget PG16 paths even when unrelated green runs keep the count high",()=>{
 const h="a".repeat(40);
 const paths=[...new Set([...sourceGuards.split("target_986_ci_ok(){")[0].matchAll(/"\.github\/workflows\/([^"]+\.yml)"/g)].map(x=>x[1]))];
 const rows=paths.map(path=>({path:".github/workflows/"+path,head_sha:h,status:"completed",conclusion:"success",run_attempt:1}));
 const call=rs=>runSourceGuards("target_985_ci_ok '"+JSON.stringify({total_count:rs.length,workflow_runs:rs})+"' "+h+" && echo PASS");
 assert.equal(rows.length,32);assert.equal(call(rows).status,0);
 const required=["phase7-inert-storage-disposable-pg16.yml","phase7-durable-derived-bundle-disposable-pg16.yml","phase5-v0083-five-rest-category-atomic-pg16-no-provider.yml"];
 for(const path of required){
  const missing=rows.filter(r=>r.path!==".github/workflows/"+path);
  missing.push({...rows[0],path:".github/workflows/unrelated-green.yml"});
  assert.notEqual(call(missing).status,0,path);
  assert.notEqual(call([...rows,rows.find(r=>r.path===".github/workflows/"+path)]).status,0,"duplicate "+path);
  const yaml=readFileSync(new URL("../.github/workflows/"+path,import.meta.url),"utf8");
  const pr=yaml.split("  pull_request:\n")[1]?.split(/\n  [a-z_]+:/)[0];
  assert.match(pr,/^      - 'scripts\/v39_phase5b_source_only_successor_owner\.sh'$/m,path);
 }
 assert.match(sourceCutover,/if \[\[ "\$TARGET_PR" == 985 \|\| "\$TARGET_PR" == 986 \|\| "\$TARGET_PR" == 987 \]\];then target_985_ci_ok "\$j" "\$head" \|\| hold MANDATORY_985_PRESERVATION_AND_BUDGET_CI_MISSING;fi/);
});

test("T138 paused cutover needs fresh read-only route proof, quiet admissions and fresh reconciled tasks without a future paid slot",()=>{
 const at="2026-11-28T08:10:00.000Z",sec=Date.parse(at)/1000;
 const m="a".repeat(40),r="b".repeat(40);
 const receipt={schema:"v39.phase5b.scientific-pause-receipt.v1",status:"PAUSED_ADMISSIONS_AND_FUTURE_SOURCE_PUBLICATION_VERIFIED_READONLY",
  targetMainSha:m,relayMainSha:r,existingProtectedOverridesVerified:true,retentionAndRuntimePinsPreserved:true,
  publicationPauseScope:"FUTURE_SOURCE_DAY_PREPARATION_ONLY",drainState:"QUIESCENT",activeAfter:[],snapshotOnly:true,
  drainCompletionGuaranteed:false,githubVariableWritesAttempted:0,githubVariableWritesConfirmed:0,githubDispatches:0,
  cancelledRuns:0,providerCalls:0,databaseWrites:0,policyBytesChanged:false,phase6PaidGo:false,automaticResume:false,observedAtUtc:at};
 const call=(j=receipt,elapsed=0,task=at)=>runSourceGuards(portableDateMock(sec+elapsed)+"fresh_paused_cutover '"+JSON.stringify(j)+"' '"+task+"' "+m+" "+r+" && echo PAUSED_PASS");
 for(const elapsed of [0,60])assert.equal(call(receipt,elapsed).status,0,call(receipt,elapsed).stderr);
 for(const patch of [
  {status:"NEW_PAID_ADMISSIONS_AND_FUTURE_SOURCE_PUBLICATION_PAUSED"},{targetMainSha:r},{relayMainSha:m},
  {existingProtectedOverridesVerified:false},{retentionAndRuntimePinsPreserved:false},{publicationPauseScope:"ALL_PUBLICATION"},
  {drainState:"DRAINING"},{activeAfter:[{id:1}]},{activeAfter:null},{snapshotOnly:false},{drainCompletionGuaranteed:true},
  {githubVariableWritesAttempted:1},{githubVariableWritesConfirmed:1},{githubDispatches:1},{cancelledRuns:1},
  {providerCalls:1},{databaseWrites:1},{policyBytesChanged:true},{phase6PaidGo:true},{automaticResume:true},{observedAtUtc:"bad"}
 ]){
  const x=call({...receipt,...patch});assert.notEqual(x.status,0,JSON.stringify(patch));assert.doesNotMatch(x.stdout,/PAUSED_PASS/);
 }
 for(const [elapsed,task] of [[-1,at],[61,at],[0,"2026-11-28T08:08:59Z"],[0,"2026-11-28T08:10:01Z"],[0,"bad-clock"]])
  assert.notEqual(call(receipt,elapsed,task).status,0);
});

test("T138 paused recovery independently refuses enabled, missing, malformed or unknown protected route metadata",()=>{
 const keys=["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED","P6_NONPAID_SOURCE_SCHEDULE_ENABLED"];
 const rows=keys.map(name=>({name,value:"false"}));
 const pages=variables=>[{total_count:variables.length,variables}];
 const call=(repo=pages(rows),env=pages([]),fail=false)=>runSourceGuards("ENV=phase6-protected-runtime; gh(){ if [[ \"$4\" == *environments* ]];then "+(fail?"return 5;":"echo '"+JSON.stringify(env)+"';")+" else echo '"+JSON.stringify(repo)+"';fi; }; paused_routes_ok && echo ROUTES_PASS");
 assert.equal(call().status,0,call().stderr);
 assert.equal(call(pages(rows),pages(rows)).status,0);
 for(const k of keys){
  assert.notEqual(call(pages(rows.map(x=>x.name===k?{...x,value:"true"}:x))).status,0);
  assert.notEqual(call(pages(rows.filter(x=>x.name!==k))).status,0);
  for(const value of ["true","__ABSENT__","0",null])assert.notEqual(call(pages(rows),pages([{name:k,value}])).status,0);
 }
 for(const name of ["P5_AUTO_SOURCE_DISPATCH_ENABLED","P5_POST_AUTO_DISPATCH_ENABLED"]){
  assert.notEqual(call(pages([...rows,{name,value:"true"}])).status,0);
  assert.notEqual(call(pages(rows),pages([{name,value:"true"}])).status,0);
  assert.equal(call(pages([...rows,{name,value:"false"}]),pages([{name,value:"false"}])).status,0);
 }
 for(const bad of [[],{},[{total_count:1,variables:[]}],pages([...rows,rows[0]]),[{variables:rows}],pages([{name:1,value:"false"}])])
  assert.notEqual(call(pages(rows),bad).status,0);
 assert.notEqual(call(pages(rows),pages([]),true).status,0);
});

test("T138 paused #982 deployment reuses final task, quiet, pin and retention protections and never resumes routes",()=>{
 assert.match(sourceCutover,/DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_982/);
 assert.match(sourceCutover,/RECOVER_EXACT_MERGED_PAUSED_TARGET_982/);
 const merge=sourceCutover.slice(sourceCutover.indexOf("merge_exact(){"),sourceCutover.indexOf("\npin(){"));
 assert.doesNotMatch(merge,/gh pr ready/);
 assert.match(merge,/DRAFT_REQUIRES_OWNER_REVIEW_CONFIG_CHECK_AND_EXPLICIT_PROMOTION/);
 assert.match(merge,/all_main_quiet[\s\S]*?verify_paused "\$OLD"[\s\S]*?all_main_quiet[\s\S]*?fresh_paused_cutover[\s\S]*?gh pr merge/);
 const lastCheck=sourceCutover.slice(sourceCutover.indexOf("stage=QUIET_AND_GAP"),sourceCutover.indexOf("stage=TARGET_MERGE"));
 assert.match(lastCheck,/wait_all_quiet[\s\S]*?node "\$TMP\/funnel.cjs"[\s\S]*?cutover_pre_tasks_ok[\s\S]*?verify_paused[\s\S]*?fresh_paused_cutover[\s\S]*?else\s+node "\$TMP\/census.mjs"/);
 assert.match(sourceCutover,/stage=NEW_TARGET_RETENTION[\s\S]*?ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE[\s\S]*?stage=FINAL_TARGET_ONLY_READBACK[\s\S]*?verify_paused "\$NEW"/);
 assert.match(sourceCutover,/bash "\$TMP\/pause.sh" VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION/);
 assert.match(sourceCutover,/bash "\$TMP\/pause.sh" VERIFY_PAUSED_RECOVERY_INVARIANTS "\$1" "\$ROLD" "\$OLD"/);
 const recovery=sourceCutover.slice(sourceCutover.indexOf("stage=EXACT_MERGED_980_RECOVERY"),sourceCutover.indexOf("stage=EXACT_SOURCE_ONLY_OWNER_READBACK"));
 assert.match(recovery,/target_980_pins_ok[\s\S]*?verify_paused_recovery "\$NEW"[\s\S]*?wait_all_quiet[\s\S]*?cutover_pre_tasks_ok[\s\S]*?verify_paused_recovery "\$NEW"[\s\S]*?all_main_quiet/);
 assert.doesNotMatch(sourceCutover,/gh variable set (?:P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED|P6_PRIVATE_POST_PARENT_ENABLED|P6_NONPAID_SOURCE_SCHEDULE_ENABLED)/);
 assert.doesNotMatch(sourceCutover,/gh run cancel|gh api[^\n]*DELETE/);
});

test("T138 complete variable enumeration refuses literal absence sentinels and malformed or partial metadata",()=>{
 const defs=sourceCutover.slice(sourceCutover.indexOf("vars(){"),sourceCutover.indexOf("\nvalue(){"));
 const invoke=(pages,fail=false)=>spawnSync("bash",["-c","set -Eeuo pipefail\n"+defs+"\ngh(){ "+(fail?"return 5;":"echo '"+JSON.stringify(pages)+"';")+" }; vars repo env"],{encoding:"utf8",timeout:5000});
 assert.equal(invoke([{total_count:0,variables:[]}]).status,0);
 assert.equal(invoke([{total_count:1,variables:[{name:"PIN",value:"a".repeat(40)}]}]).status,0);
 for(const pages of [[],{},[{total_count:1,variables:[]}],[{total_count:1,variables:[{name:"PIN",value:"__ABSENT__"}]}],[{total_count:1,variables:[{name:"PIN",value:null}]}],[{total_count:2,variables:[{name:"PIN",value:"a"},{name:"PIN",value:"b"}]}]])
  assert.notEqual(invoke(pages).status,0);
 assert.notEqual(invoke([{total_count:0,variables:[]}],true).status,0);
});

test("paused #983 reuses exact mandatory checks, recovery, and callback isolation",()=>{
 assert.match(sourceCutover,/TARGET_PR=983\s+OLD=9426eda5f749e43b1e798b1c308f5c428f696882\s+ROLD=[a-f0-9]{40}\s+ROUTE_MODE=PAUSED/);
 assert.match(sourceCutover,/DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_983/);
 assert.equal([...sourceCutover.matchAll(/RECOVER_EXACT_MERGED_PAUSED_TARGET_983/g)].length,4);
 assert.match(sourceCutover,/"\$num" == 982 \|\| "\$num" == 983/);
 assert.match(sourceCutover,/"\$TARGET_PR" == 982 \|\| "\$TARGET_PR" == 983 \|\| "\$TARGET_PR" == 984 \|\| "\$TARGET_PR" == 985 \|\| "\$TARGET_PR" == 986 \|\| "\$TARGET_PR" == 987 \]\];then ci "\$R" "\$H" 29/);
 assert.match(sourceCutover,/"\$TARGET_PR" == 982 \|\| "\$TARGET_PR" == 983 \|\| "\$TARGET_PR" == 984 \|\| "\$TARGET_PR" == 985 \|\| "\$TARGET_PR" == 986 \|\| "\$TARGET_PR" == 987 \|\| "\$TARGET_PR" == 989 \|\| "\$TARGET_PR" == 990 \]\];then target_980_pins_ok/);
 for(const name of ["phase6-nonpaid-source-day-prepare-publish.yml","phase6-admission-diagnostics-offline.yml","phase5-reviewed-replit-callback-only-build-no-provider.yml"]){
  const y=readFileSync(new URL("../.github/workflows/"+name,import.meta.url),"utf8");
  const pr=y.split("  pull_request:\n")[1]?.split(/\n  [a-z_]+:/)[0];
  assert.ok(pr,name);assert.match(pr,/^      - 'scripts\/v39_phase5b_source_only_successor_owner\.sh'$/m,name);
 }
 assert.doesNotMatch(sourceCutover,/gh variable set (?:P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED|P6_PRIVATE_POST_PARENT_ENABLED|P6_NONPAID_SOURCE_SCHEDULE_ENABLED)/);
});


test("paused #984 uses the exact #983 predecessor and retains all scientific gates",()=>{
 assert.match(sourceCutover,/TARGET_PR=984\s+OLD=a02e3d6eddc378871f030848235746de160b71e5\s+ROLD=2d96b22345908aa4334335aa899aec71b2fec2cb\s+ROUTE_MODE=PAUSED/);
 assert.match(sourceCutover,/DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_984/);
 assert.equal([...sourceCutover.matchAll(/RECOVER_EXACT_MERGED_PAUSED_TARGET_984/g)].length,4);
 assert.match(sourceCutover,/"\$num" == 983 \|\| "\$num" == 984/);
 assert.match(sourceCutover,/"\$TARGET_PR" == 983 \|\| "\$TARGET_PR" == 984 \|\| "\$TARGET_PR" == 985 \|\| "\$TARGET_PR" == 986 \|\| "\$TARGET_PR" == 987 \]\];then ci "\$R" "\$H" 29/);
 assert.match(sourceCutover,/"\$TARGET_PR" == 983 \|\| "\$TARGET_PR" == 984 \|\| "\$TARGET_PR" == 985 \|\| "\$TARGET_PR" == 986 \|\| "\$TARGET_PR" == 987 \|\| "\$TARGET_PR" == 989 \|\| "\$TARGET_PR" == 990 \]\];then target_980_pins_ok/);
 assert.match(sourceCutover,/"\$TARGET_PR" == 983 \|\| "\$TARGET_PR" == 984 \|\| "\$TARGET_PR" == 985 \|\| "\$TARGET_PR" == 986 \|\| "\$TARGET_PR" == 987 \]\];then\s+target_981_ci_ok/);
 assert.doesNotMatch(sourceCutover,/DEPLOY_EXACT_REVIEWED_SOURCE_ONLY_TARGET_984|RECOVER_EXACT_MERGED_SOURCE_ONLY_TARGET_984/);
 assert.doesNotMatch(sourceCutover,/gh variable set (?:P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED|P6_PRIVATE_POST_PARENT_ENABLED|P6_NONPAID_SOURCE_SCHEDULE_ENABLED)/);
});

test("paused #985 requires exact #984 base, full prior mandatory CI and no paid mutation",()=>{
 assert.match(sourceCutover,/TARGET_PR=985\s+OLD=f441a5e6cde2a6bf8d3ca4be6b5b3219aa1c04fe\s+ROLD=2d96b22345908aa4334335aa899aec71b2fec2cb\s+ROUTE_MODE=PAUSED/);
 assert.equal([...sourceCutover.matchAll(/RECOVER_EXACT_MERGED_PAUSED_TARGET_985/g)].length,4);
 assert.match(sourceCutover,/"\$num" == 984 \|\| "\$num" == 985/);
 assert.match(sourceCutover,/"\$TARGET_PR" == 984 \|\| "\$TARGET_PR" == 985 \|\| "\$TARGET_PR" == 986 \|\| "\$TARGET_PR" == 987 \]\];then ci "\$R" "\$H" 29/);
 assert.match(sourceCutover,/"\$TARGET_PR" == 984 \|\| "\$TARGET_PR" == 985 \|\| "\$TARGET_PR" == 986 \|\| "\$TARGET_PR" == 987 \|\| "\$TARGET_PR" == 989 \|\| "\$TARGET_PR" == 990 \]\];then target_980_pins_ok/);
 assert.doesNotMatch(sourceCutover,/DEPLOY_EXACT_REVIEWED_SOURCE_ONLY_TARGET_985|RECOVER_EXACT_MERGED_SOURCE_ONLY_TARGET_985/);
});

test("F026 paused 984/985 actual owner mode selection resolves the exact predecessor, never the earlier PR",()=>{
 const admission=sourceCutover.slice(0,sourceCutover.indexOf('\nH="${2:-}"'));
 assert.ok(admission.includes("TARGET_PR=985"));
 for(const [pr,old] of [[984,"a02e3d6eddc378871f030848235746de160b71e5"],[985,"f441a5e6cde2a6bf8d3ca4be6b5b3219aa1c04fe"]])
  for(const mode of ["DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_","RECOVER_EXACT_MERGED_PAUSED_TARGET_"]){
   const r=spawnSync("bash",["-c",admission+'\nprintf "%s %s %s %s\\n" "$TARGET_ONLY" "$TARGET_PR" "$OLD" "$ROUTE_MODE"',"fixture",mode+pr],{encoding:"utf8",timeout:5000});
   assert.equal(r.status,0,r.stderr);assert.equal(r.stdout.trim(),"1 "+pr+" "+old+" PAUSED");
  }
});

test("T217 postmerge-only reuse of exact-commit baseline is fail-closed and does not enter generic merge",()=>{
 const mode="ENSURE_POSTMERGE_CURRENT_MAIN_RETENTION_BASELINE_PAUSED_ONLY";
 const script="scripts/v39_phase5b_coordinated_recovery_cutover_owner.sh";
 const a=text.split("# BEGIN EXACT POSTMERGE RETENTION ONLY\n")[1]?.split("# END EXACT POSTMERGE RETENTION ONLY")[0];
 assert.ok(a,"missing current-main baseline mode");
 assert.ok(text.includes("B=9bc4bb025830c0e83602a6ced8005e443b5710c5"));
 for(const v of [
  '[[ "$(main "$R")" == "$H" ]] || hold MAIN_CHANGED',
  'guard_baseline_scope "$H"',
  'fetch_retention_helpers',
  'bash "$TMP/retention.sh" ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE "$H"',
  'exit 0'
 ])assert.ok(a.includes(v),v);
 assert.equal(a.split('guard_baseline_scope "$H"').length-1,2);
 assert.doesNotMatch(a,/git\/blobs|\$B\b/);
 assert.ok(text.includes(mode));
 assert.ok(text.indexOf("# END EXACT POSTMERGE RETENTION ONLY")<text.indexOf("stage=EXACT_BOTH_CI_AND_PAUSED_PRECHECK"));
 assert.doesNotMatch(a,/gh pr (?:merge|ready)|gh variable set|gh workflow run|AERODATABOX_API_KEY|DATABASE_URL/);
 const syntax=spawnSync("bash",["-n",script],{encoding:"utf8",timeout:5000});
 assert.equal(syntax.status,0,syntax.stderr);
 for(const args of [[mode,"wrong"],[mode,"a".repeat(39)],["UNREVIEWED_MODE","a".repeat(40)]]){
  const x=spawnSync("bash",[script,...args],{encoding:"utf8",timeout:5000});
  assert.equal(x.status,2,x.stderr);assert.match(x.stderr,/HOLD_P5B_COORDINATED_CUTOVER stage=ADMISSION reason=EXACT_MODE/);
  assert.doesNotMatch(x.stdout+x.stderr,/P5B_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE_VERIFIED_NOT_SCIENCE/);
 }
});

test("T217 exact-current-main owner mode calls baseline selector and rejects main, paid-route, override and blob drift",()=>{
 // Hermetic exact-path fixtures; use real Git byte hashes, not mocked hashes.
 const SHA="a".repeat(40);
 const fake='#!/usr/bin/env bash\nset -Eeuo pipefail\n[[ "$1" == ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE ]]\n[[ "$2" == "$MOCK_SHA" ]]\n[[ -f "$(dirname "$0")/v39_phase5b_retention_incident_readonly.mjs" ]]\n[[ -f "$(dirname "$0")/phase5b_retention_recovery_v39.mjs" ]]\necho MOCK_BASELINE_SELECTED_NOT_EXECUTED\n';
 const files={
  "scripts/v39_phase5b_full_retention_baseline_owner.sh":fake,
  "scripts/v39_phase5b_retention_incident_readonly.mjs":"// incident fixture\n",
  "scripts/phase5b_retention_recovery_v39.mjs":"// recovery fixture\n"
 };
 const metadata=Object.fromEntries(Object.entries(files).map(([path,body])=>[path,{
  type:"file",path,encoding:"base64",
  sha:spawnSync("git",["hash-object","--stdin"],{input:body,encoding:"utf8"}).stdout.trim(),
  size:Buffer.byteLength(body),content:Buffer.from(body).toString("base64")
 }]));
 const shell=String.raw`set -Eeuo pipefail
gh(){
 case "$1:$2" in
  api:user) printf 'HKcode22\n';;
  api:repos/HKcode22/ReplitTranvr/git/ref/heads/main) printf '%s\n' "$MOCK_MAIN";;
  api:repos/HKcode22/ReplitTranvr/contents/*)
   [[ "$2" == *"?ref=$MOCK_SHA" ]] || return 19
   local path; path="$(printf '%s' "$2" | cut -d '?' -f 1 | cut -d / -f 5-)"
   jq -ce --arg p "$path" '.[$p]' <<<"$MOCK_HELPERS";;
  api:--paginate)
   [[ "$3" == --slurp ]] || return 19
   case "$4" in
    *ReplitTranvr/environments/phase6-protected-runtime/variables*) printf '%s\n' "$MOCK_TARGET_ENV";;
    *ReplitTranvr/actions/variables*) printf '%s\n' "$MOCK_TARGET";;
    *TravnrClockRelay/environments/*) printf '%s\n' "$MOCK_RELAY_ENV";;
    *TravnrClockRelay/actions/variables*) printf '%s\n' "$MOCK_RELAY";;
    *) return 19;; esac;;
  *) echo UNEXPECTED_GH_OWNER_OPERATION >&2;return 19;;
 esac
}
export -f gh
bash scripts/v39_phase5b_coordinated_recovery_cutover_owner.sh ENSURE_POSTMERGE_CURRENT_MAIN_RETENTION_BASELINE_PAUSED_ONLY "$MOCK_SHA"`;
 const pages=x=>JSON.stringify([{total_count:Object.keys(x).length,variables:Object.entries(x).map(([name,value])=>({name,value}))}]);
 const run=(patch={})=>{
  const target={P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:patch.MOCK_PAID_POST??"false",
   P5_PRIMARY_FIDS_BACKSTOP_ENABLED:"true",P6_FULL_RETENTION_BACKSTOP_ENABLED:"true",P5_PRIMARY_FIDS_EXPIRY_ENABLED:"true",P7_EXPIRY_ENABLED:"true",
   P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:SHA,P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:SHA,P7_EXPIRY_APPROVED_MAIN_SHA:SHA};
  return spawnSync("bash",["-c",shell],{encoding:"utf8",timeout:18000,env:{
   ...process.env,MOCK_SHA:SHA,MOCK_MAIN:SHA,MOCK_HELPERS:JSON.stringify(metadata),
   MOCK_TARGET:pages(target),MOCK_TARGET_ENV:pages(patch.MOCK_OVERRIDE==="1"?{P6_PRIVATE_POST_PARENT_ENABLED:"true"}:{}),
   MOCK_RELAY:pages({TRAVNR_APPROVED_TARGET_MAIN_SHA:SHA,TRAVNR_RELAY_PRIMARY_ENABLED:"1"}),MOCK_RELAY_ENV:pages({}),...patch
  }});
 };
 const good=run({});
 assert.equal(good.status,0,good.stderr+"\n"+good.stdout);
 assert.match(good.stdout,/MOCK_BASELINE_SELECTED_NOT_EXECUTED/);
 assert.match(good.stdout,/P5B_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE_VERIFIED_NOT_SCIENCE/);
 assert.doesNotMatch(good.stdout+good.stderr,/UNEXPECTED_GH_OWNER_OPERATION|UNEXPECTED_GIT_OWNER_OPERATION/);
 for(const [patch,reason] of [
  [{MOCK_MAIN:"b".repeat(40)},"MAIN_CHANGED"],
  [{MOCK_PAID_POST:"true"},"REPO_P6_PRIVATE_POST_PARENT_ENABLED"],
  [{MOCK_OVERRIDE:"1"},"ENV_P6_PRIVATE_POST_PARENT_ENABLED"],
  [{MOCK_PAID_POST:"false\n"},"REPO_P6_PRIVATE_POST_PARENT_ENABLED"],
  [{MOCK_TARGET_ENV:pages({P6_PRIVATE_POST_PARENT_ENABLED:"false\u0000"})},"ENV_P6_PRIVATE_POST_PARENT_ENABLED"],
  [{MOCK_TARGET_ENV:JSON.stringify([{total_count:1,variables:[]}])},"VARIABLE_LIST_UNVERIFIED"],
  [{MOCK_TARGET_ENV:JSON.stringify([{total_count:2,variables:[{name:"X",value:"false"},{name:"X",value:"false"}]}])},"VARIABLE_LIST_UNVERIFIED"],
  [{MOCK_TARGET_ENV:pages({X:"__ABSENT__"})},"VARIABLE_LIST_UNVERIFIED"],
  [{MOCK_TARGET_ENV:"[]"},"VARIABLE_LIST_UNVERIFIED"],
  [{MOCK_HELPERS:JSON.stringify({...metadata,"scripts/v39_phase5b_full_retention_baseline_owner.sh":{...metadata["scripts/v39_phase5b_full_retention_baseline_owner.sh"],sha:"c".repeat(40)}})},"RELEASE_HELPER_BYTES"],
  [{MOCK_HELPERS:JSON.stringify({...metadata,"scripts/v39_phase5b_retention_incident_readonly.mjs":null})},"RELEASE_HELPER_UNAVAILABLE"]
 ]){
  const bad=run(patch);
  assert.equal(bad.status,2,bad.stderr+"\n"+bad.stdout);
  assert.match(bad.stderr,new RegExp("HOLD_P5B_COORDINATED_CUTOVER stage=POSTMERGE_FULL_RETENTION_BASELINE reason="+reason));
  assert.doesNotMatch(bad.stdout,/MOCK_BASELINE_SELECTED_NOT_EXECUTED|P5B_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE_VERIFIED_NOT_SCIENCE/);
 }
});

test("T217 exact retention job success does not depend on optional GitHub step details",()=>{
 const predicate=retentionBaseline.match(/jq -e --arg h "\$H" --argjson id "\$rid" '([\s\S]*?)'\s+<<<"\$j"/)?.[1];
 assert.ok(predicate,"missing exact dual-job evidence predicate");
 const head="a".repeat(40),id=47246178635;
 const job=(name,extra={})=>({name,head_sha:head,run_id:id,run_attempt:1,status:"completed",conclusion:"success",...extra});
 const primary=job("primary-fids-expiry"),phase7=job("phase7-expiry");
 const verify=(jobs,total=jobs.length)=>spawnSync("jq",["-e","--arg","h",head,"--argjson","id",String(id),predicate],{
  encoding:"utf8",input:JSON.stringify({total_count:total,jobs}),timeout:5000
 });
 for(const rows of [
  [primary,phase7],
  [{...primary,steps:[]},{...phase7,steps:[]}],
  [{...primary,steps:[{name:"Verify exact main and execute only bounded primary FIDS expiry",conclusion:"success"}]},
   {...phase7,steps:[{name:"Bounded derived research and temporary link due-only expiry",conclusion:"success"}]}]
 ])assert.equal(verify(rows).status,0,verify(rows).stderr);
 for(const [rows,total] of [
  [[primary],2],
  [[primary,phase7],3],
  [[primary,{...phase7,name:"unexpected-job"}],2],
  [[primary,{...phase7,head_sha:"b".repeat(40)}],2],
  [[primary,{...phase7,run_id:id+1}],2],
  [[primary,{...phase7,run_attempt:2}],2],
  [[primary,{...phase7,conclusion:"failure"}],2],
  [[primary,{...phase7,status:"in_progress",conclusion:null}],2]
 ])assert.notEqual(verify(rows,total).status,0,JSON.stringify(rows));
});


const mergeFn=text.slice(text.indexOf("merge_exact(){"),text.indexOf("\npin(){"));
function runOwnerMergeGuard(draft,alreadyMerged=false,method="merge"){
 const metadata={mergeable:"MERGEABLE",statusCheckRollup:[{status:"COMPLETED",conclusion:"SUCCESS"}],isDraft:draft};
 const shell=`set -Eeuo pipefail
 marker=$(mktemp); trap 'rm -f "$marker"' EXIT
 hold(){ echo "HOLD_$1" >&2; exit 2; }
 statecheck(){ if [[ "$MOCK_ALREADY_MERGED" == 1 || -s "$marker" ]];then echo MERGED;else echo OPEN;fi; }
 pr(){ printf '%s\\n' "$MOCK_PR"; }
 gh(){
  case "$1:$2" in
   api:repos/target) case "$4" in .allow_merge_commit) [[ "$MOCK_METHOD" == merge ]] && echo true || echo false;; .allow_squash_merge) [[ "$MOCK_METHOD" == squash ]] && echo true || echo false;; *) return 19;; esac;;
   pr:merge) [[ "$*" == "pr merge 17 -R target --$MOCK_METHOD --match-head-commit reviewed" ]] || return 19; echo "MERGE_$MOCK_METHOD"; echo merged > "$marker";;
   *) echo UNEXPECTED_GH_OWNER_OPERATION >&2; return 19;;
  esac
 }
 `+mergeFn+`\nmerge_exact target 17 old reviewed\necho DONE`;
 return spawnSync("bash",["-c",shell],{encoding:"utf8",timeout:5000,env:{...process.env,MOCK_PR:JSON.stringify(metadata),MOCK_ALREADY_MERGED:alreadyMerged?"1":"0",MOCK_METHOD:method}});
}
test("T040 owner-only draft promotion refuses true, missing, null and nonboolean states",()=>{
 for(const state of [true,undefined,null,"false",0]){
  const r=runOwnerMergeGuard(state);
  assert.equal(r.status,2,r.stderr+r.stdout);
  assert.match(r.stderr,/HOLD_OWNER_DRAFT_PROMOTION_REQUIRED/);
  assert.doesNotMatch(r.stdout+r.stderr,/MERGE_merge|MERGE_squash|UNEXPECTED_GH_OWNER_OPERATION|DONE/);
 }
});
test("T040 explicitly ready exact-head merge and squash still work",()=>{
 for(const method of ["merge","squash"]){
  const r=runOwnerMergeGuard(false,false,method);
  assert.equal(r.status,0,r.stderr+r.stdout);
  assert.match(r.stdout,new RegExp("MERGE_"+method));assert.match(r.stdout,/DONE/);
  assert.doesNotMatch(r.stderr,/UNEXPECTED_GH_OWNER_OPERATION/);
 }
});
test("T040 already merged remains a no-mutation success",()=>{
 const r=runOwnerMergeGuard(undefined,true);
 assert.equal(r.status,0,r.stderr+r.stdout);assert.match(r.stdout,/DONE/);
 assert.doesNotMatch(r.stdout+r.stderr,/MERGE_merge|MERGE_squash|UNEXPECTED_GH_OWNER_OPERATION/);
});

test("T217 coordinated guard checks multiple keys in one complete fresh inventory per scope",()=>{
 const guardDefs=text.slice(text.indexOf("vars(){"),text.indexOf("# BEGIN EXACT POSTMERGE RETENTION ONLY"));
 const shell=`set -Eeuo pipefail
hold(){ echo HOLD_$1 >&2;exit 2; }
calls=$(mktemp); trap 'rm -f "$calls"' EXIT
${guardDefs}
gh(){
 [[ "$1:$2:$3" == api:--paginate:--slurp ]] || exit 19
 echo READ_SCOPE >> "$calls"
 if [[ "$4" == *environments* ]];then echo '[{"total_count":0,"variables":[]}]'
 else echo '[{"total_count":2,"variables":[{"name":"A","value":"on"},{"name":"B","value":"on"}]}]';fi
}
guard_set repo on "A B" protected
cat "$calls"
echo PASS`;
 const x=spawnSync("bash",["-c",shell],{encoding:"utf8",timeout:5000});
 assert.equal(x.status,0,x.stderr);assert.match(x.stdout,/PASS/);
 assert.equal((x.stdout.match(/READ_SCOPE/g)??[]).length,2);
});

test("T217 grouped executable pin update checks every scope before any write and reuses four fresh inventories",()=>{
 const guardDefs=text.slice(text.indexOf("vars(){"),text.indexOf("# BEGIN EXACT POSTMERGE RETENTION ONLY"));
 const pinDefs=text.slice(text.indexOf("\npin(){"),text.indexOf("\nstage=EXACT_BOTH_CI_AND_PAUSED_PRECHECK"));
 const shell=`set -Eeuo pipefail
 hold(){ echo HOLD_$1 >&2;exit 2; }
 tmp=$(mktemp -d);trap 'cat "$tmp/calls";rm -rf "$tmp"' EXIT
 ${guardDefs}
 ${pinDefs}
 printf '%s\\n' '[{"name":"A","value":"old"},{"name":"B","value":"new"},{"name":"C","value":"old"}]' > "$tmp/repo"
 printf '%s\\n' "$MOCK_ENV" > "$tmp/protected"
 touch "$tmp/calls"
 vars(){ echo "READ:$2" >> "$tmp/calls";cat "$tmp/$2"; }
 gh(){
  [[ "$1:$2" == variable:set ]] || return 19
  local scope=repo key="$3"
  if [[ "$6" == --env ]];then scope="$7";shift 2;fi
  [[ "$6" == --body && "$7" == new ]] || return 19
  echo "WRITE:$scope:$key" >> "$tmp/calls"
  jq --arg k "$key" 'map(if .name==$k then .value="new" else . end)' "$tmp/$scope" > "$tmp/updated"
  mv "$tmp/updated" "$tmp/$scope"
 }
 pin_set repo old new "A B C" protected
 echo PASS`;
 const run=env=>spawnSync("bash",["-c",shell],{encoding:"utf8",timeout:5000,env:{...process.env,MOCK_ENV:JSON.stringify(env)}});
 const good=run([{name:"A",value:"old"},{name:"C",value:"new"}]);
 assert.equal(good.status,0,good.stdout+good.stderr);assert.match(good.stdout,/PASS/);
 assert.equal((good.stdout.match(/READ:/g)??[]).length,4);
 assert.equal((good.stdout.match(/WRITE:/g)??[]).length,3);
 assert.doesNotMatch(good.stdout,/WRITE:protected:B|WRITE:repo:B|WRITE:protected:C/);
 for(const value of ["foreign","old\n"]){
  const bad=run([{name:"A",value:"old"},{name:"C",value}]);
  assert.equal(bad.status,2,bad.stdout+bad.stderr);assert.match(bad.stderr,/HOLD_UNEXPECTED_ENV_PIN/);
  assert.doesNotMatch(bad.stdout,/WRITE:|PASS/);
 }
});
test("T217 postmerge retention boundary uses seven inventories and detects pin drift in its fresh read",()=>{
 const guardDefs=text.slice(text.indexOf("vars(){"),text.indexOf("# BEGIN EXACT POSTMERGE RETENTION ONLY"));
 const shell=`set -Eeuo pipefail
 hold(){ echo HOLD_$1 >&2;exit 2; }
 R=target;L=relay;ENV=protected
 tmp=$(mktemp -d);trap 'cat "$tmp/calls";rm -rf "$tmp"' EXIT
 touch "$tmp/calls"
 ${guardDefs}
 vars(){
  echo "READ:$1:$2" >> "$tmp/calls"
  if [[ "$2" != repo ]];then echo '[]';return;fi
  if [[ "$1" == relay ]];then
   jq -nc --arg h "$MOCK_RELAY_PIN" '[{name:"TRAVNR_APPROVED_TARGET_MAIN_SHA",value:$h},{name:"TRAVNR_RELAY_PRIMARY_ENABLED",value:"1"}]'
  else
   jq -nc --arg p "$TARGET_EXECUTABLE_PINS" --arg f "$TARGET_RETENTION_FLAGS" '[$p|split(" ")[]|{name:.,value:"head"}]+[$f|split(" ")[]|{name:.,value:"true"}]+[{name:"P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED",value:"false"},{name:"P6_PRIVATE_POST_PARENT_ENABLED",value:"false"}]'
  fi
 }
 MOCK_RELAY_PIN=head
 guard_baseline_scope head
 echo BASELINE
 MOCK_RELAY_PIN="$MOCK_FINAL_PIN"
 guard_baseline_scope head
 echo PASS`;
 const run=pin=>spawnSync("bash",["-c",shell],{encoding:"utf8",timeout:5000,env:{...process.env,MOCK_FINAL_PIN:pin}});
 const good=run("head");assert.equal(good.status,0,good.stdout+good.stderr);
 assert.equal((good.stdout.match(/READ:/g)??[]).length,14);
 const bad=run("foreign");assert.equal(bad.status,2,bad.stdout+bad.stderr);
 assert.match(bad.stdout,/BASELINE/);assert.doesNotMatch(bad.stdout,/PASS/);assert.match(bad.stderr,/HOLD_REPO_TRAVNR_APPROVED_TARGET_MAIN_SHA/);
});

test("T217 ordinary pause and retention share each fresh target inventory without weakening either check",()=>{
 const guardDefs=text.slice(text.indexOf("vars(){"),text.indexOf("# BEGIN EXACT POSTMERGE RETENTION ONLY"));
 const shell=`set -Eeuo pipefail
 hold(){ echo HOLD_$1 >&2;exit 2; }
 R=target;L=relay;ENV=protected
 tmp=$(mktemp -d);trap 'cat "$tmp/calls";rm -rf "$tmp"' EXIT
 touch "$tmp/calls"
 ${guardDefs}
 vars(){
  echo "READ:$1:$2" >> "$tmp/calls"
  if [[ "$1" == relay ]];then
   if [[ "$2" == repo ]];then jq -nc '[{name:"TRAVNR_RELAY_PRIMARY_ENABLED",value:"1"}]';else echo '[]';fi
  elif [[ "$2" == repo ]];then
   jq -nc --arg f "$TARGET_RETENTION_FLAGS" '[$f|split(" ")[]|{name:.,value:"true"}]+[{name:"P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED",value:"false"},{name:"P6_PRIVATE_POST_PARENT_ENABLED",value:"false"}]'
  else
   printf '%s\\n' "$MOCK_TARGET_ENV"
  fi
 }
 MOCK_TARGET_ENV='[]'
 paused_retention
 echo FIRST_BOUNDARY
 MOCK_TARGET_ENV="$MOCK_FINAL_ENV"
 paused_retention
 echo PASS`;
 const run=rows=>spawnSync("bash",["-c",shell],{encoding:"utf8",timeout:5000,env:{...process.env,MOCK_FINAL_ENV:JSON.stringify(rows)}});
 const good=run([]);assert.equal(good.status,0,good.stdout+good.stderr);
 assert.equal((good.stdout.match(/READ:/g)??[]).length,10);
 assert.equal((good.stdout.match(/READ:target:repo/g)??[]).length,2);
 assert.equal((good.stdout.match(/READ:target:protected/g)??[]).length,2);
 for(const [key,value] of [["P6_PRIVATE_POST_PARENT_ENABLED","true"],["P7_EXPIRY_ENABLED","false"]]){
  const bad=run([{name:key,value}]);assert.equal(bad.status,2,bad.stdout+bad.stderr);
  assert.match(bad.stdout,/FIRST_BOUNDARY/);assert.doesNotMatch(bad.stdout,/PASS/);
  assert.match(bad.stderr,new RegExp("HOLD_ENV_"+key));
  assert.equal((bad.stdout.match(/READ:/g)??[]).length,7);
 }
 assert.doesNotMatch(text,/paused;retention/);
 assert.equal((text.match(/^\s*paused_retention(?:;|$)/gm)??[]).length,6);
});

test("T217 coordinated release CI paginates the complete exact-head workflow inventory",()=>{
 const mandatory=["V3.9 Offline Safety","Phase5B source diagnostics offline tests","Phase5B conditional T24 existing witness path real PG16 (NO paid)",
  "Phase5 V0091 genuine-source-to-V0087 scoped enrollment PG16 (NO PROVIDER)","Phase5B exact executable successor compatibility","Phase5B Phase7 actual role executable admission"];
 const runs=Array.from({length:101},(_,i)=>({id:i+1,head_sha:coordinatedCiHead,event:"pull_request",status:"completed",conclusion:"success",run_attempt:1,name:mandatory[i]??`workflow-${i}`}));
 const pages=[{total_count:101,workflow_runs:runs.slice(0,100)},{total_count:101,workflow_runs:runs.slice(100)}];
 const good=runCoordinatedCi(pages);
 assert.equal(good.status,0,good.stdout+good.stderr);
 assert.match(good.stdout,/EXACT_CI_PASS repo=target .* count=101/);
 for(const bad of [
  [{...pages[0],workflow_runs:runs.slice(0,100)},{total_count:101,workflow_runs:[]}],
  [pages[0],{...pages[1],workflow_runs:[{...runs[100],conclusion:"failure"}]}],
  [{...pages[0],workflow_runs:[{...runs[0],id:runs[1].id},...runs.slice(1,100)]},pages[1]],
  [{...pages[0],workflow_runs:[{...runs[0],head_sha:"0".repeat(40)},...runs.slice(1,100)]},pages[1]],
  [{...pages[0],workflow_runs:[{...runs[0],run_attempt:0},...runs.slice(1,100)]},pages[1]]
 ]){
  const failed=runCoordinatedCi(bad);
  assert.equal(failed.status,2,failed.stdout+failed.stderr);
  assert.match(failed.stderr,/HOLD_EXACT_CI_NOT_ALL_GREEN/);
  assert.doesNotMatch(failed.stdout,/EXACT_CI_PASS/);
 }
});

test("T217 coordinated target PR CI reuses successful offline attempts while relay remains first-attempt",()=>{
 const names=["V3.9 Offline Safety","Phase5B source diagnostics offline tests","Phase5B conditional T24 existing witness path real PG16 (NO paid)","Phase5 V0091 genuine-source-to-V0087 scoped enrollment PG16 (NO PROVIDER)","Phase5B exact executable successor compatibility","Phase5B Phase7 actual role executable admission"];
 const runs=names.map((name,i)=>({id:i+1,head_sha:coordinatedCiHead,event:"pull_request",status:"completed",conclusion:"success",run_attempt:1,name}));
 const pages=rows=>[{total_count:rows.length,workflow_runs:rows}];
 for(const attempt of [2,5]){
  const retry=runs.map((r,i)=>i===0?{...r,run_attempt:attempt}:r);
  const target=runCoordinatedCi(pages(retry),6);assert.equal(target.status,0,target.stdout+target.stderr);
  const relay=runCoordinatedCi(pages(retry),6,"relay");assert.equal(relay.status,2);assert.match(relay.stderr,/EXACT_CI_NOT_ALL_GREEN/);
 }
 assert.equal(runCoordinatedCi(pages(runs),6,"relay").status,0);
 for(const delta of [{run_attempt:0},{run_attempt:-1},{run_attempt:1.5},{run_attempt:"2"},{run_attempt:null},{run_attempt:2,conclusion:"failure"},{run_attempt:2,status:"in_progress",conclusion:null},{run_attempt:2,event:"workflow_dispatch"},{run_attempt:2,head_sha:"0".repeat(40)}]){
  const bad=runCoordinatedCi(pages(runs.map((r,i)=>i===0?{...r,...delta}:r)),6);
  assert.equal(bad.status,2,bad.stdout+bad.stderr);assert.match(bad.stderr,/EXACT_CI_NOT_ALL_GREEN/);
 }
});


// T217: exercise the actual generic release orchestration with bounded
// synthetic GitHub/owner ports. No real credential, provider or mutation.
const genericDefs=text.split("# BEGIN EXACT RELEASE FETCH\n")[1].split("# END EXACT RELEASE FETCH")[0]+text.split("# BEGIN GENERIC PAUSED TARGET ADOPTION\n")[1].split("# END GENERIC PAUSED TARGET ADOPTION")[0];
const genericOld="a".repeat(40),genericHead="b".repeat(40),genericRelay="c".repeat(40),genericNew="d".repeat(40);
const genericCore=[
 ["v39-phase0-offline","offline-safety"],
 ["phase5b-source-diagnostics-offline","fixed-metadata-only"],
 ["phase5-reviewed-replit-callback-only-build-no-provider","verify-offline-reviewed-receiver-build"],
 ["phase5b-runtime-successor-compatibility","phase5b-runtime-compatibility"]
];
const genericPaths=genericCore.map(([p])=>".github/workflows/"+p+".yml");
const genericJobs=genericCore.map(([,name],i)=>({runId:i+11,name}));
const genericScope={base:genericOld,head:genericHead,relay:genericRelay,pullRequest:1007,ci:{head:genericHead,requiredPaths:genericPaths,checks:{expectedTotal:4,requiredJobs:genericJobs}}};
const genericPassed={head:genericHead,completeObservedCiPassed:true,required:genericPaths.map((path,i)=>({path,runId:i+11,state:"SUCCESS"})),checkInventory:{required:genericJobs.map(j=>({...j,state:"SUCCESS"}))}};
const genericOpen={number:1007,head:{sha:genericHead,repo:{full_name:"target"}},base:{sha:genericOld,ref:"main",repo:{full_name:"target"}},state:"open",merged:false,draft:false,mergeable:true,auto_merge:null};
const genericMerged={...genericOpen,state:"closed",merged:true,merge_commit_sha:genericNew};
const genericParents={parents:[{sha:genericOld},{sha:genericHead}]};
function runGeneric({scope=genericScope,open=genericOpen,merged=genericMerged,ci=genericPassed,parents=genericParents,live=genericOld,relay=genericRelay,holdAt="",mergeMethod="true"}={}){
 const shell=[
  "set -Eeuo pipefail",
  'R=target; L=relay; ENV=protected; H="$MOCK_HEAD"; TMP="$(mktemp -d)"; trap \'rm -rf "$TMP"\' EXIT',
  'TARGET_EXECUTABLE_PINS="runtime primary phase7"',
  'printf "%s" "$MOCK_SCOPE" > "$TMP/input.json"; printf "%s" "$MOCK_LIVE" > "$TMP/live"',
  'hold(){ echo "HOLD_GENERIC_$1" >&2; exit 2; }',
  genericDefs,
  String.raw`
main(){ if [[ "$1" == target ]];then cat "$TMP/live";else printf '%s' "$MOCK_RELAY";fi; }
tree(){ if [[ "$MOCK_HOLD" == tree && "$2" == "$MOCK_NEW" ]];then echo drift;else echo same;fi; }
gh(){
 case "$1:$2" in
  api:repos/target/pulls/1007)
   if [[ "$(main target)" == "$MOCK_OLD" ]];then printf '%s' "$MOCK_OPEN";else printf '%s' "$MOCK_MERGED";fi;;
  api:repos/target) printf '%s' "$MOCK_MERGE_METHOD";;
  api:repos/target/git/commits/"$MOCK_NEW") printf '%s' "$MOCK_PARENTS";;
  pr:merge)
   [[ "$3:$4:$5:$6:$7:$8" == "1007:-R:target:--merge:--match-head-commit:$MOCK_HEAD" ]] || return 19
   echo MERGE_ONCE; printf '%s' "$MOCK_NEW" > "$TMP/live";;
  *) echo UNEXPECTED_GH >&2; return 19;;
 esac
}
generic_fetch(){ echo "FETCH $1" >&2; }
fetch_retention_helpers(){ echo "FETCH retention helpers" >&2; }
cmp(){ return 0; }
node(){
 if [[ "$1" == */ci.mjs ]];then printf '%s' "$MOCK_CI";else echo FUNNEL >&2;fi
}
generic_hosted_disabled(){ [[ "$MOCK_HOLD" != hosted ]] || hold HOSTED_PILOT_ACTIVE; }
bash(){
 if [[ "$1" == */pause.sh ]];then
  if [[ "$2" == VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION ]];then echo PAUSE_READ >&2;
  elif [[ "$2" == VERIFY_PAUSED_RECOVERY_INVARIANTS ]];then
   [[ "$3:$4:$5" == "$MOCK_NEW:$MOCK_RELAY:$MOCK_OLD" ]] || return 19
   echo RECOVERY_READ >&2;
  else return 19;fi
 elif [[ "$1" == */retention.sh ]];then echo "RETENTION $3";
 elif [[ "$1" == */successor.sh ]];then
  [[ "$2:$3:$4" == "VERIFY_PAUSED_CUTOVER_EVIDENCE:$MOCK_OLD:$MOCK_RELAY" ]] || return 19
  [[ "$MOCK_HOLD" != evidence ]] || hold STALE_OR_ACTIVE_CUSTODY
  if [[ "$MOCK_HOLD" == transient || "$MOCK_HOLD" == persistent ]];then
   local n=0
   if [[ -f "$TMP/attempt" ]];then n="$(cat "$TMP/attempt")";fi
   n=$((n+1));printf '%s' "$n" > "$TMP/attempt"
   if [[ "$MOCK_HOLD" == persistent || "$n" == 1 ]];then
    echo 'HOLD_SOURCE_ONLY_CUTOVER stage=ADMISSION reason=PAUSE_EVIDENCE_STALE_OR_ACTIVE' >&2
    return 2
   fi
  fi
  echo FRESH_CUSTODY;
 elif [[ "$1" == */readback.sh ]];then
  [[ "$2:$3:$4" == "$MOCK_NEW:$MOCK_RELAY:PAUSED" ]] || return 19
  echo FINAL_READBACK;
 else return 19;fi
}
sleep(){ [[ "$1" == 5 ]] || return 19; echo READONLY_REFRESH_SLEEP >&2; }
pin_set(){ echo "PIN $1 $2 $3 $4"; }
guard_baseline_scope(){ [[ "$1" == "$MOCK_NEW" ]]; }
generic_adopt "$TMP/input.json"
`
 ].join("\n");
 return spawnSync("bash",["-c",shell],{encoding:"utf8",timeout:15000,env:{...process.env,MOCK_SCOPE:JSON.stringify(scope),MOCK_OPEN:JSON.stringify(open),MOCK_MERGED:JSON.stringify(merged),MOCK_CI:JSON.stringify(ci),MOCK_PARENTS:JSON.stringify(parents),MOCK_OLD:genericOld,MOCK_HEAD:genericHead,MOCK_NEW:genericNew,MOCK_LIVE:live,MOCK_RELAY:relay,MOCK_HOLD:holdAt,MOCK_MERGE_METHOD:mergeMethod}});
}
test("T217 S009 generic paused adoption merges once, converges existing pins and proves both retention boundaries",()=>{
 const x=runGeneric();assert.equal(x.status,0,x.stdout+x.stderr);
 assert.equal(x.stdout.match(/MERGE_ONCE/g)?.length,1);
 const order=["EXACT_PAUSED_TARGET_CI_VERIFIED","RETENTION "+genericOld,"FRESH_CUSTODY","MERGE_ONCE","PIN target","PIN relay","RETENTION "+genericNew,"FINAL_READBACK","PHASE5B_EXACT_PAUSED_TARGET_ADOPTED"];
 let last=-1;for(const mark of order){const i=x.stdout.indexOf(mark);assert.ok(i>last,mark+" missing or out of order: "+x.stdout);last=i;}
 const resumed=runGeneric({live:genericNew});assert.equal(resumed.status,0,resumed.stdout+resumed.stderr);
 assert.doesNotMatch(resumed.stdout,/MERGE_ONCE|FRESH_CUSTODY/);
 assert.ok(!resumed.stdout.includes("RETENTION "+genericOld));
 assert.match(resumed.stdout,/PIN target.*\nPIN relay/);
 assert.match(resumed.stdout,/PHASE5B_EXACT_PAUSED_TARGET_ADOPTED/);
});
test("T217 generic release fails early on draft, stale refs, missing positive core CI, active custody and unexpected merge tree",()=>{
 const cases=[
  [{open:{...genericOpen,draft:true}},"OWNER_READY_REQUIRED"],
  [{open:{...genericOpen,draft:null}},"OWNER_READY_REQUIRED"],
  [{open:{...genericOpen,base:{...genericOpen.base,sha:genericNew}}},"PR_BASE_OR_MERGEABILITY"],
  [{open:{...genericOpen,head:{...genericOpen.head,sha:genericNew}}},"PR_IDENTITY_DRIFT"],
  [{scope:{...genericScope,head:genericNew}},"EXACT_RELEASE_SCOPE"],
  [{relay:genericNew},"MAIN_DRIFT"],
  [{mergeMethod:"false"},"ANCESTRY_PRESERVING_MERGE_REQUIRED"],
  [{ci:{...genericPassed,completeObservedCiPassed:false}},"EXACT_APPLICABLE_CI"],
  [{ci:{...genericPassed,checkInventory:{required:genericPassed.checkInventory.required.slice(1)}}},"EXACT_APPLICABLE_CI"],
  [{ci:{...genericPassed,checkInventory:{required:genericPassed.checkInventory.required.map((j,i)=>i===0?{...j,runId:99}:j)}}},"EXACT_APPLICABLE_CI"],
  [{holdAt:"hosted"},"HOSTED_PILOT_ACTIVE"],
  [{holdAt:"evidence"},"STALE_OR_ACTIVE_CUSTODY"]
 ];
 for(const [args,reason] of cases){const x=runGeneric(args);assert.equal(x.status,2,x.stdout+x.stderr);assert.match(x.stderr,new RegExp(reason));assert.doesNotMatch(x.stdout,/MERGE_ONCE|PIN target|ADOPTED/);if(reason==="OWNER_READY_REQUIRED")assert.doesNotMatch(x.stderr,/FETCH|FUNNEL/);}
 for(const [args,reason] of [[{parents:{parents:[{sha:genericHead}]}},"MERGED_PARENT_DRIFT"],[{holdAt:"tree"},"MERGED_TREE_DRIFT"],[{live:genericNew,merged:{...genericMerged,merge_commit_sha:genericOld}},"EXACT_MERGE_NOT_PROVEN"]]){
  const x=runGeneric(args);assert.equal(x.status,2,x.stdout+x.stderr);assert.match(x.stderr,new RegExp(reason));assert.doesNotMatch(x.stdout,/PIN target|ADOPTED/);
 }
});
test("F046 paused adoption refreshes only explicit stale/active premerge evidence and never repeats retention or merge",()=>{
 const x=runGeneric({holdAt:"transient"});assert.equal(x.status,0,x.stdout+x.stderr);
 assert.equal(x.stderr.match(/REFRESH_PAUSED_CUSTODY_READONLY/g)?.length,1);
 assert.equal(x.stderr.match(/FUNNEL/g)?.length,2);
 assert.equal(x.stdout.split("RETENTION "+genericOld).length-1,1);
 assert.equal(x.stdout.match(/MERGE_ONCE/g)?.length,1);
 const y=runGeneric({holdAt:"persistent"});assert.equal(y.status,2,y.stdout+y.stderr);
 assert.match(y.stderr,/FRESH_PAUSED_CUSTODY_NOT_OBSERVED_NO_CANCEL/);
 assert.equal(y.stderr.match(/FUNNEL/g)?.length,3);
 assert.equal(y.stdout.split("RETENTION "+genericOld).length-1,1);
 assert.doesNotMatch(y.stdout,/MERGE_ONCE|PIN target|ADOPTED/);
 const z=runGeneric({holdAt:"evidence"});assert.equal(z.status,2,z.stdout+z.stderr);
 assert.equal(z.stderr.match(/FUNNEL/g)?.length,1);
 assert.doesNotMatch(z.stderr,/REFRESH_PAUSED_CUSTODY_READONLY/);
 assert.doesNotMatch(z.stdout,/MERGE_ONCE|PIN target|ADOPTED/);
});
test("T217 generic release helper fetch binds exact candidate path, byte hash and declared length",()=>{
 const body="verified helper bytes\n";
 const hash=spawnSync("git",["hash-object","--stdin"],{input:body,encoding:"utf8"}).stdout.trim();
 const path="scripts/phase5b_retention_recovery_v39.mjs",meta={type:"file",path,encoding:"base64",sha:hash,size:Buffer.byteLength(body),content:Buffer.from(body).toString("base64")};
 const shell=[
  "set -Eeuo pipefail",
  'R=target; H="$MOCK_HEAD"; TMP="$(mktemp -d)"; trap \'rm -rf "$TMP"\' EXIT',
  'hold(){ echo "HOLD_GENERIC_$1" >&2;exit 2; }',
  genericDefs,
  'gh(){ [[ "$1:$2" == "api:repos/target/contents/$MOCK_PATH?ref=$MOCK_HEAD" ]] || return 19; printf "%s" "$MOCK_META"; }',
  'generic_fetch "$MOCK_PATH" exact; cat "$TMP/exact"'
 ].join("\n");
 const run=m=>spawnSync("bash",["-c",shell],{encoding:"utf8",timeout:5000,env:{...process.env,MOCK_PATH:path,MOCK_HEAD:genericHead,MOCK_META:JSON.stringify(m)}});
 const x=run(meta);assert.equal(x.status,0,x.stderr);assert.equal(x.stdout,body);
 for(const bad of [{...meta,path:"other"},{...meta,sha:"a".repeat(40)},{...meta,size:meta.size+1},{...meta,content:Buffer.from("different").toString("base64")}])assert.notEqual(run(bad).status,0);
});
