#!/usr/bin/env bash
# Restore previously authorized routes after an exact reviewed merge. Supports aligned partially restored SOURCE without repausing it. No concurrent launcher.
# Existing retention helpers may perform authorized due-only expiry. No replay, new paid scope or secret writes.
set -Eeuo pipefail
shopt -s inherit_errexit
set +x
umask 077
R=HKcode22/ReplitTranvr
L=HKcode22/TravnrClockRelay
E=phase6-protected-runtime
# One independently enumerated release scope, shared with the existing
# coordinated adopter. No per-version workflow-count branches.
check_scope(){
 local file="$1"
 [[ -f "$file" && "$(wc -c < "$file")" -le 65536 ]] || return 2
 jq -se '
  length==1 and (.[0] |
   type=="object" and (keys|sort)==["base","ci","head","pullRequest","relay"] and
   (.base|type=="string" and test("^[0-9a-f]{40}$")) and
   (.head|type=="string" and test("^[0-9a-f]{40}$")) and .head!=.base and
   (.relay|type=="string" and test("^[0-9a-f]{40}$")) and
   (.pullRequest|type=="number" and .>=1 and .<=2147483647 and .==floor) and .ci.head==.head and
   (.ci.requiredPaths|type=="array" and length>0 and length==(unique|length)) and
   (.ci.checks.requiredJobs|type=="array" and length>0) and
   (.ci.checks.expectedTotal|type=="number" and .>=1 and .<=1000 and .==floor) and
   (.ci.checks.expectedTotal>=(.ci.checks.requiredJobs|length)) and
   (.ci.requiredPaths as $p |
    all([".github/workflows/v39-phase0-offline.yml",".github/workflows/phase5b-source-diagnostics-offline.yml",
      ".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml",".github/workflows/phase5b-runtime-successor-compatibility.yml"][];
      . as $k|any($p[];.==$k))) and
   (.ci.checks.requiredJobs as $j |
    all(["offline-safety","fixed-metadata-only","verify-offline-reviewed-receiver-build","phase5b-runtime-compatibility"][];
      . as $k|any($j[];.name==$k))))
 ' "$file" >/dev/null
}
[[ $# == 2 ]] || { echo "Usage: $0 --check-scope|--restore exact-reviewed-scope.json" >&2;exit 2; }
check_scope "$2" || { echo HOLD_EXACT_RELEASE_SCOPE >&2;exit 2; }
if [[ "$1" == --check-scope ]];then echo EXACT_RESTORE_SCOPE_SHAPE_VERIFIED_NO_AUTHORITY;exit 0;fi
[[ "$1" == --restore ]] || exit 2
SCOPE_FILE="$2"
OLD="$(jq -er .base "$SCOPE_FILE")"
H="$(jq -er .head "$SCOPE_FILE")"
PR="$(jq -er .pullRequest "$SCOPE_FILE")"
RM="$(jq -er .relay "$SCOPE_FILE")"
M="$OLD"
stage=PRECHECK
D="$(mktemp -d)"
trap 'rc=$?; rm -rf "$D"; if ((rc)); then printf "HOLD_OR_PARTIAL_CONFIGURATION stage=%s rc=%s; inspect state, do not blindly repeat\n" "$stage" "$rc" >&2; fi' EXIT
gh() (
 unset DATABASE_URL DATABASE_RUNTIME_URL V39_DATABASE_RUNTIME_URL
 unset AERODATABOX_API_KEY RAPIDAPI_KEY AERODATABOX_WEBHOOK_SECRET
 command gh "$@"
)
export -f gh
main_ok(){
 test "$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)" = "$M" || { echo HOLD_TARGET_MAIN_DRIFT >&2; return 2; }
 test "$(gh api "repos/$L/git/ref/heads/main" --jq .object.sha)" = "$RM" || { echo HOLD_RELAY_MAIN_DRIFT >&2; return 2; }
}
test "$(gh api user --jq .login)" = HKcode22
exec 9>"$HOME/.travnr-owner-coordinated-cutover.lock"
flock -n 9 || { echo HOLD_LOCAL_OWNER_LAUNCHER_ACTIVE >&2;exit 2; }
test -n "${DATABASE_URL:-}"
test -n "${AERODATABOX_API_KEY:-}"
test "${NODE_TLS_REJECT_UNAUTHORIZED:-}" != 0
# No adoption, cancellation, or paid dispatch here. Require the exact
# successful ancestry-preserving exact reviewed merge before any write.
TREE="$(gh api "repos/$R/git/commits/$H" --jq .tree.sha)"
[[ "$TREE" =~ ^[a-f0-9]{40}$ ]]
M="$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)"
[[ "$M" =~ ^[a-f0-9]{40}$ && "$M" != "$OLD" ]]
gh api "repos/$R/pulls/$PR" | jq -e --arg m "$M" --arg h "$H" '.state=="closed" and .merged==true and .merge_commit_sha==$m and .head.sha==$h' >/dev/null
gh api "repos/$R/git/commits/$M" | jq -e --arg o "$OLD" --arg h "$H" --arg t "$TREE" '(.parents|map(.sha))==[$o,$h] and .tree.sha==$t' >/dev/null
echo "EXACT_MERGE_VERIFIED pr=$PR main=$M"
# The independently specified relay pin must still be exact.

main_ok
blob(){
 gh api "repos/$R/git/blobs/$1" --jq .content | base64 --decode > "$2"
 test "$(git hash-object "$2")" = "$1"
}
mkdir -p "$D/scripts" "$D/server/lib/disruption" "$D/review-tools"
blob 710f9ce4b08b5c4aa499ab2ab691ee6f7e91022d "$D/scripts/budget.mjs"
blob 05b585226cd49ab95adeb940bf4ddbd43f6c98ce "$D/server/lib/disruption/phase6RollingRestSettlementReadback_v39.mjs"
blob c540f312e63bdd0418813389ef90fd373178a841 "$D/review-tools/account.mjs"
blob ac306bd0e3fd8c78ffa904c46efcb7039173ce0d "$D/pins.sh"
node --check "$D/scripts/budget.mjs"
node --check "$D/review-tools/account.mjs"
bash -n "$D/pins.sh"
readpins(){
 (unset DATABASE_URL DATABASE_RUNTIME_URL V39_DATABASE_RUNTIME_URL
  unset AERODATABOX_API_KEY RAPIDAPI_KEY AERODATABOX_WEBHOOK_SECRET
  bash "$D/pins.sh" "$M" "$RM" "$1")
}
loadvars(){
 local p="$1" dest="$2"
 gh api --paginate --slurp "$p?per_page=100" | jq -e '
  if type=="array" and length>0 and all(.[];(.variables|type)=="array" and (.total_count|type)=="number") then
   . as $p | [.[].variables[]] as $v |
   if all($p[];.total_count==$p[0].total_count) and ($v|length)==$p[0].total_count and
      ([$v[].name]|unique|length)==($v|length) and all($v[];(.name|type)=="string" and (.value|type)=="string")
   then $v else error("incomplete variable census") end
  else error("variable metadata") end' > "$dest"
}
v(){
 jq -r --arg k "$2" '[.[]|select(.name==$k)|.value] | if length==0 then "__ABSENT__" elif length==1 then .[0] else error("duplicate") end' "$1"
}
require(){
 local x
 x="$(v "$D/repo" "$1")"
 if [[ "$x" != "$2" ]];then
  printf 'HOLD_BASELINE_REQUIRED scope=repo key=%s reason=%s\n' "$1" "$([[ "$x" == __ABSENT__ ]] && echo ABSENT || echo UNEXPECTED_VALUE)" >&2
  return 2
 fi
 x="$(v "$D/env" "$1")"
 if [[ "$x" != __ABSENT__ && "$x" != "$2" ]];then
  printf 'HOLD_BASELINE_REQUIRED scope=protected-runtime key=%s reason=OVERRIDE_MISMATCH\n' "$1" >&2
  return 2
 fi
}
off(){
 local x f scope
 for f in "$D/repo" "$D/env"; do
  x="$(v "$f" "$1")"
  scope=repo; [[ "$f" != "$D/env" ]] || scope=protected-runtime
  if [[ "$x" != __ABSENT__ && "$x" != "$2" ]];then
   printf 'HOLD_BASELINE_DISABLED scope=%s key=%s reason=UNEXPECTED_VALUE\n' "$scope" "$1" >&2
   return 2
  fi
 done
}
route_before(){
 local x y
 x="$(v "$D/repo" "$1")"
 y="$(v "$D/env" "$1")"
 if [[ "$x" != true && "$x" != false ]];then
  printf 'HOLD_ROUTE_BASELINE scope=repo key=%s reason=NOT_BOOLEAN_OR_ABSENT\n' "$1" >&2
  return 2
 fi
 if [[ "$y" != __ABSENT__ && "$y" != "$x" ]];then
  printf 'HOLD_ROUTE_BASELINE scope=protected-runtime key=%s reason=OVERRIDE_MISMATCH\n' "$1" >&2
  return 2
 fi
 printf '%s\n' "$x"
}
checkcfg(){
 loadvars "repos/$R/actions/variables" "$D/repo"
 loadvars "repos/$R/environments/$E/variables" "$D/env"
 require P6_PHASE5B_RUNTIME_EXECUTABLE_SHA "$M"
 require P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED "$1"
 require P6_PRIVATE_POST_PARENT_ENABLED "${2:-false}"
 require P6_NONPAID_SOURCE_SCHEDULE_ENABLED "$3"
 require P6_PRIVATE_SOURCE_REVIEW_MODE stored
 require P6_NATIVE_LATER_RUNTIME_ENABLED 1
 require P6_STORED_SOURCE_NATIVE_AUDIT_ENABLED 1
 require P6_ROLLING_CONTROLLER_ENABLED 1
 require P6_ROLLING_DIRECT_RECOVERY_ENABLED 0
 off P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED 0
 off P5_AUTO_SOURCE_DISPATCH_ENABLED false
 off P5_POST_AUTO_DISPATCH_ENABLED false
 off P5_T24_AUTO_DISPATCH_ENABLED false
 off P6_CONDITIONAL_LATER_METADATA_READ_ENABLED 0
}

without_provider(){
 (unset AERODATABOX_API_KEY RAPIDAPI_KEY AERODATABOX_WEBHOOK_SECRET V39_DATABASE_RUNTIME_URL; "$@")
}
blob 2351177b51173ab0ffcacf2bc3f3b1cc081e2d8b "$D/pause.sh"
blob 6a930558923863d3ac5d220985285fe0865e78bc "$D/adopt.sh"
blob ee23c6c78004b2e7fe793ca2cfea07f7420e84ac "$D/ci.mjs"
cp -- "$SCOPE_FILE" "$D/scope.json"
check_scope "$D/scope.json"
for f in pause adopt; do bash -n "$D/$f.sh"; done
node --check "$D/ci.mjs"
jq -e .ci "$D/scope.json" > "$D/ci-scope.json"
stage=EXACT_CI_AND_PAUSED_READBACK
(unset DATABASE_URL DATABASE_RUNTIME_URL V39_DATABASE_RUNTIME_URL
 unset AERODATABOX_API_KEY RAPIDAPI_KEY AERODATABOX_WEBHOOK_SECRET
 node "$D/ci.mjs" --release-ci-github "$D/ci-scope.json"
) > "$D/ci.json"
jq -e --arg h "$H" '
 [
 [".github/workflows/v39-phase0-offline.yml","offline-safety"],
 [".github/workflows/phase5b-source-diagnostics-offline.yml","fixed-metadata-only"],
 [".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml","verify-offline-reviewed-receiver-build"],
 [".github/workflows/phase5b-runtime-successor-compatibility.yml","phase5b-runtime-compatibility"]
 ] as $core |
 . as $result | .head==$h and .completeObservedCiPassed==true and
 all($core[]; . as $c | any($result.required[]; .path==$c[0] and .state=="SUCCESS" and
 (.runId as $id | any($result.checkInventory.required[]; .runId==$id and .name==$c[1] and .state=="SUCCESS"))))
' "$D/ci.json" >/dev/null
# Never pause an already running route in order to restore a missing route.
test "${PREVIOUS_LAUNCHER_EXITED:-NO}" = YES
test "${RESUME_EXISTING_AUTHORIZED_ROUTES:-NO}" = YES
read_routes(){
 loadvars "repos/$R/actions/variables" "$D/repo"
 loadvars "repos/$R/environments/$E/variables" "$D/env"
 # Output only allowlisted route booleans; refuse unexpected/unaligned values.
 for key in P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED P6_PRIVATE_POST_PARENT_ENABLED P6_NONPAID_SOURCE_SCHEDULE_ENABLED;do
  printf 'ROUTE_READBACK %s repo=%s protected=%s\n' "$key" "$(jq -r --arg k "$key" '[.[]|select(.name==$k)|.value] | if length==0 then "ABSENT" elif length==1 and (.[0]=="true" or .[0]=="false") then .[0] else "UNEXPECTED" end' "$D/repo")" "$(jq -r --arg k "$key" '[.[]|select(.name==$k)|.value] | if length==0 then "ABSENT" elif length==1 and (.[0]=="true" or .[0]=="false") then .[0] else "UNEXPECTED" end' "$D/env")"
 done
 source_now="$(route_before P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED)"
 post_now="$(route_before P6_PRIVATE_POST_PARENT_ENABLED)"
 prep_now="$(route_before P6_NONPAID_SOURCE_SCHEDULE_ENABLED)"
 checkcfg "$source_now" "$post_now" "$prep_now"
 require P6_NATIVE_POST_PRODUCER_ENABLED 1
}
route_pins(){
 if [[ "$source_now:$post_now:$prep_now" == true:true:true ]];then readpins ACTIVE_BOTH
 elif [[ "$source_now:$post_now" == true:false ]];then readpins SOURCE_ONLY
 elif [[ "$source_now:$post_now" == false:false ]];then readpins PAUSED
 else echo HOLD_UNEXPECTED_POST_WITHOUT_SOURCE_OR_PREPARATION >&2;return 2
 fi
}
read_routes
route_pins > "$D/new-pin-receipt"
if [[ "$source_now:$post_now:$prep_now" == true:true:true ]];then
 echo "EXACT_EXISTING_ROUTES_ALREADY_ACTIVE_NO_WRITES pr=$PR main=$M relay=$RM"
 exit 0
fi
stage=RETENTION_BASELINE_READBACK
mkdir -p "$D/retention"
# Fetch exact current-main helper bytes. This existing retention-only helper
# accepts active SOURCE; do not use the paused-only adoption wrapper here.
for path in v39_phase5b_full_retention_baseline_owner.sh v39_phase5b_retention_incident_readonly.mjs phase5b_retention_recovery_v39.mjs;do
 meta="$(gh api "repos/$R/contents/scripts/$path?ref=$M")"
 b="$(jq -er --arg p "scripts/$path" 'select(.type=="file" and .path==$p and .encoding=="base64")|.sha' <<<"$meta")"
 [[ "$b" =~ ^[a-f0-9]{40}$ ]]
 blob "$b" "$D/retention/$path"
done
bash -n "$D/retention/v39_phase5b_full_retention_baseline_owner.sh"
without_provider bash "$D/retention/v39_phase5b_full_retention_baseline_owner.sh" ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE "$M"
main_ok
read_routes
route_pins > "$D/new-pin-receipt"
restore_switch(){
 local key="$1" before current
 main_ok
 loadvars "repos/$R/actions/variables" "$D/repo"
 loadvars "repos/$R/environments/$E/variables" "$D/env"
 before="$(route_before "$key")"
 if [[ "$before" == true ]];then echo "ALREADY_ACTIVE_NO_WRITE $key";return 0;fi
 require "$key" false
 current="$(v "$D/env" "$key")"
 if [[ "$current" != __ABSENT__ ]];then
  test "$current" = false
  gh variable set "$key" -R "$R" -e "$E" --body true
 fi
 gh variable set "$key" -R "$R" --body true
 loadvars "repos/$R/actions/variables" "$D/repo"
 loadvars "repos/$R/environments/$E/variables" "$D/env"
 require "$key" true
 echo "RESTORED $key"
}
stage=RESTORE_NONPAID
if [[ "$prep_now" == false ]];then restore_switch P6_NONPAID_SOURCE_SCHEDULE_ENABLED;fi
read_routes
test "$prep_now" = true
# Both paused admission switches alone do not prove that previously admitted
# paid children finished. Use the same two child workflow/status scopes as
# the existing coordinated cutover. A complete zero-row census is sufficient;
# do not cancel, replay, wait indefinitely, or drain a route already restored.
read_paused_paid_child_queues(){
 local w s raw total rows
 for w in phase5-one-signed-day-source-child-dispatch.yml phase5-one-signed-future-post-v0083-main-manual.yml;do
  for s in queued in_progress waiting requested pending;do
   raw="$(gh api "repos/$R/actions/workflows/$w/runs?branch=main&status=$s&per_page=100")" || {
    printf 'HOLD_PAID_CHILD_QUEUE_UNVERIFIED workflow=%s state=%s reason=READ_FAILED\n' "$w" "$s" >&2
    return 2
   }
   if ! jq -e '(.total_count|type)=="number" and .total_count>=0 and .total_count==(.total_count|floor) and (.workflow_runs|type)=="array" and (.workflow_runs|length)<=100 and (.workflow_runs|length)<=.total_count' <<<"$raw" >/dev/null 2>&1;then
    printf 'HOLD_PAID_CHILD_QUEUE_UNVERIFIED workflow=%s state=%s reason=METADATA\n' "$w" "$s" >&2
    return 2
   fi
   total="$(jq -r .total_count <<<"$raw")"
   rows="$(jq -r '.workflow_runs|length' <<<"$raw")"
   if [[ "$total" != "$rows" ]];then
    printf 'HOLD_PAID_CHILD_QUEUE_UNVERIFIED workflow=%s state=%s reason=INCOMPLETE_PAGE total=%s rows=%s\n' "$w" "$s" "$total" "$rows" >&2
    return 2
   fi
   if [[ "$total" != 0 ]];then
    printf 'HOLD_PREVIOUSLY_ADMITTED_PAID_CHILD workflow=%s state=%s count=%s\n' "$w" "$s" "$total" >&2
    return 2
   fi
  done
 done
 echo VERIFIED_PAID_CHILD_QUEUES_EMPTY_SNAPSHOT
}
# Fresh account and ledger after actual merge, due-only retention and drain.
# Process-arm and all independent approvals are preserved, not rewritten.
stage=BUDGET_AND_ACCOUNT
if [[ "$source_now:$post_now" != true:true ]];then
if [[ "$source_now:$post_now" == false:false ]];then
 stage=PAUSED_PAID_CHILD_CENSUS
 read_paused_paid_child_queues
 main_ok
 read_routes
 test "$source_now:$post_now:$prep_now" = false:false:true
fi
stage=BUDGET_LEDGER
budget_rc=0
(
 unset AERODATABOX_API_KEY RAPIDAPI_KEY AERODATABOX_WEBHOOK_SECRET V39_DATABASE_RUNTIME_URL P6_ADSB_LOL_API_KEY
 export ADB_AUTO_COLLECT=0 V39_PHASE6_PROCESS_ARMED=0 V39_PHASE6_OWNER_APPROVED=0
 node "$D/scripts/budget.mjs"
) > "$D/budget.json" || budget_rc=$?
# Show only fixed aggregate fields even on a structured HOLD. Never dump
# raw provider response, credentials or arbitrary stderr. The audited
# child already emits fixed redacted diagnostic error codes on exceptions.
if jq -e -s 'length==1 and (.[0]|type=="object" and (.status|type)=="string")' "$D/budget.json" >/dev/null 2>&1;then
 jq '{status,observedAtUtc,plannedUnits,irreversibleReservedUnits,fidsReservedUnits,otherReservedUnits,currentAndFutureDateUnreservedUpperBound,protectedFloor,cycleCeiling,mismatchCount,unresolvedDatabaseStops}' "$D/budget.json"
else
 echo "HOLD_BUDGET_LEDGER_RECEIPT_UNAVAILABLE rc=$budget_rc" >&2
 exit 2
fi
if ((budget_rc!=0));then
 echo "HOLD_BUDGET_LEDGER_CHECK rc=$budget_rc" >&2
 exit 2
fi
# If the ledger already establishes an actual STOP or invalid state, avoid
# unnecessary account queries. The complete fresh paired admission below
# remains unchanged and is required independently for each missing route.
jq -e '.status=="REST_LEDGER_RECONCILED_NOT_BILLING_OR_PAID_GO" and .mismatchCount==0 and .unresolvedDatabaseStops==0 and .readOnlyRepeatableRead==true and .providerCalls==0 and .databaseWrites==0 and .elapsedWindowsReusable==false and .protectedFloor==1000' "$D/budget.json" >/dev/null || { echo HOLD_BUDGET_LEDGER_OR_STOP >&2;exit 2; }
stage=FREE_PROVIDER_ACCOUNT
account_rc=0
(
 unset DATABASE_URL DATABASE_RUNTIME_URL V39_DATABASE_RUNTIME_URL
 unset GH_TOKEN GITHUB_TOKEN RAPIDAPI_KEY AERODATABOX_WEBHOOK_SECRET P6_ADSB_LOL_API_KEY
 export ADB_AUTO_COLLECT=0 V39_PHASE6_PROCESS_ARMED=0 V39_PHASE6_OWNER_APPROVED=0
 node "$D/review-tools/account.mjs"
) > "$D/account.json" || account_rc=$?
if jq -e -s 'length==1 and (.[0]|type=="object" and (.status|type)=="string")' "$D/account.json" >/dev/null 2>&1;then
 jq '{status,observedAtUtc,apiUnitsLimit,apiUnitsRemaining,alertCreditsRemaining,activeBillableSubscriptions,balancesStable,holdReasons,delta,providerFreeReads,providerPaidGets,providerMutations,attribution,elapsedMs,before:(.before|if type=="object" then {observedAtUtc,apiUnitsLimit,apiUnitsRemaining,requestsRemaining,alertCreditsRemaining} else null end),after:(.after|if type=="object" then {observedAtUtc,apiUnitsLimit,apiUnitsRemaining,requestsRemaining,alertCreditsRemaining} else null end)}' "$D/account.json"
else
 echo "HOLD_FREE_ACCOUNT_RECEIPT_UNAVAILABLE rc=$account_rc" >&2
 exit 2
fi
if ((account_rc!=0));then
 echo "HOLD_FREE_ACCOUNT_CHECK rc=$account_rc" >&2
 exit 2
fi
fi
budget_ok(){
 node --input-type=module - "$D/budget.json" "$D/account.json" <<'NODE'
import fs from "node:fs";
const b=JSON.parse(fs.readFileSync(process.argv[2],"utf8"));
const a=JSON.parse(fs.readFileSync(process.argv[3],"utf8"));
const now=Date.now();
const fresh=x=>Number.isFinite(Date.parse(x))&&now-Date.parse(x)>=0&&now-Date.parse(x)<=120000;
if(b.status!=="REST_LEDGER_RECONCILED_NOT_BILLING_OR_PAID_GO"||b.mismatchCount!==0||
 b.unresolvedDatabaseStops!==0||b.readOnlyRepeatableRead!==true||b.providerCalls!==0||b.databaseWrites!==0||
 b.elapsedWindowsReusable!==false||b.protectedFloor!==1000||
 a.status!=="FREE_ACCOUNT_PREARM_STABLE_ZERO_ACTIVE_SUBSCRIPTIONS_NO_PAID_PROVIDER"||
 a.balancesStable!==true||a.activeBillableSubscriptions!==0||a.providerFreeReads!==3||
 a.providerPaidGets!==0||a.providerMutations!==0||!Array.isArray(a.holdReasons)||a.holdReasons.length||
 ![b.currentAndFutureDateUnreservedUpperBound,b.protectedFloor,a.apiUnitsRemaining].every(x=>Number.isSafeInteger(x)&&x>=0)||
 a.apiUnitsRemaining<b.currentAndFutureDateUnreservedUpperBound+b.protectedFloor||
 !fresh(b.observedAtUtc)||!fresh(a.observedAtUtc)){
 console.error("HOLD_FRESH_LEDGER_ACCOUNT_FLOOR_OR_STOP");process.exit(2)
}
console.log("FRESH_BUDGET_ACCOUNT_FLOOR_AND_ZERO_STOP_VERIFIED");
NODE
}

stage=RESTORE_EXISTING_PAID_SOURCE
main_ok
read_routes
test "$prep_now" = true
if [[ "$source_now" == false ]];then
 budget_ok
 restore_switch P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED
else echo SOURCE_ALREADY_ACTIVE_NO_WRITE;fi
read_routes
test "$source_now:$prep_now" = true:true
stage=RESTORE_EXISTING_PAID_POST
main_ok
if [[ "$post_now" == false ]];then
 budget_ok
 restore_switch P6_PRIVATE_POST_PARENT_ENABLED
else echo POST_ALREADY_ACTIVE_NO_WRITE;fi
checkcfg true true true
require P6_NATIVE_POST_PRODUCER_ENABLED 1
main_ok
readpins ACTIVE_BOTH
printf 'EXISTING_AUTHORIZED_ROUTES_RESTORED pr=%s target=%s relay=%s\n' "$PR" "$M" "$RM"
echo FINAL_ROUTE_STATES source=true post=true nonpaid=true
echo NO_SECRET_WRITES_NO_MANUAL_PAID_DISPATCH_NO_REPLAY_NO_NEW_BUDGET
echo ACTUAL_ACQUISITION_AND_PRE_POST_PRESERVATION_REQUIRE_PROSPECTIVE_RECEIPTS
stage=COMPLETE
