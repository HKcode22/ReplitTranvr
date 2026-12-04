#!/usr/bin/env bash
# Exact, paused/nonpaid recovery release only. No conditional production
# authority, migration, paid resume, replay, cancellation, or policy rewrite.
# Owner shell is required for protected variable writes; do not use Agent.
set -Eeuo pipefail
shopt -s inherit_errexit
set +x
umask 077
R=HKcode22/ReplitTranvr
L=HKcode22/TravnrClockRelay
OLD=1ce885f1f7f2f0f826f02c9f87bb80212591b6fb
ROLD=879494843b02699ef3e3bebd0acd8f6ddf9551d0
RH=b2dec744491d5438a8041adc38f74d9fcc9f3b64
H="${2:-}"
ENV=phase6-protected-runtime
B=9bc4bb025830c0e83602a6ced8005e443b5710c5
stage=ADMISSION
hold(){ echo "HOLD_P5B_COORDINATED_CUTOVER stage=$stage reason=$1" >&2;exit 2; }
trap 'echo "P5B_CUTOVER_INTERRUPTED stage=$stage; inspect exact PR and pins; no automatic paid resume" >&2' ERR
[[ ( "${1:-}" == DEPLOY_EXACT_TESTED_RECOVERY_PAUSED_ONLY || "${1:-}" == ENSURE_POSTMERGE_CURRENT_MAIN_RETENTION_BASELINE_PAUSED_ONLY || "${1:-}" == RECONCILE_EXACT_PAUSED_CURRENT_MAIN_PINS ) && "$H" =~ ^[a-f0-9]{40}$ ]] || hold EXACT_MODE
[[ "$(gh api user --jq .login)" == HKcode22 ]] || hold OWNER
main(){ gh api "repos/$1/git/ref/heads/main" --jq .object.sha; }
tree(){ gh api "repos/$1/git/commits/$2" --jq .tree.sha; }
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
# Complete authenticated pages, as in the existing exact post-cutover readback.
# Never convert partial metadata or normalized shell strings into a valid pin.
vars(){
 local repo="$1" env="$2" endpoint pages
 if [[ "$env" == repo ]];then endpoint="repos/$repo/actions/variables";else endpoint="repos/$repo/environments/$env/variables";fi
 pages="$(gh api --paginate --slurp "$endpoint?per_page=100" 2>/dev/null)" || return 3
 jq -sce '
  if length!=1 then error("variable document count") else .[0] end |
  if type=="array" and length>0 and all(.[];
   (.variables|type)=="array" and (.total_count|type)=="number" and
   .total_count>=0 and .total_count==(.total_count|floor)) then
   . as $p | [.[].variables[]] as $v |
   if all($p[];.total_count==$p[0].total_count) and ($v|length)==$p[0].total_count and
    all($v[];(.name|type)=="string" and (.name|length)>0 and (.value|type)=="string" and .value!="__ABSENT__") and
    ([$v[].name]|unique|length)==($v|length)
   then $v|map({name,value}) else error("variable metadata") end
  else error("variable pages") end' <<<"$pages" 2>/dev/null
}
# Return an enum, never raw observed values through shell substitution.
match_value(){
 jq -er --arg k "$2" --arg expected "$3" '[.[]|select(.name==$k)|.value] |
 if length==0 then "ABSENT" elif length!=1 then error("duplicate variable") elif .[0]==$expected then "MATCH" else "MISMATCH" end' <<<"$1" 2>/dev/null
}
# One comparison of complete JSON strings; only an authenticated absent
# override may inherit the repository value. Legacy disabled keys may be absent.
guard_value(){
 local j="$1" e="$2" k="$3" expected="$4" mode="${5:-required}" result prefix
 result="$(match_value "$j" "$k" "$expected")" || hold VARIABLE_VALUE_UNVERIFIED
 if [[ "$result" == MATCH || ( "$result" == ABSENT && ( "$mode" == disabled || "$e" != repo ) ) ]];then return 0;fi
 [[ "$mode" != disabled ]] || hold LEGACY_ROUTE_ACTIVE
 if [[ "$e" == repo ]];then prefix=REPO;else prefix=ENV;fi
 hold "${prefix}_$k"
}
guard_keys(){
 local j="$1" e="$2" expected="$3" keylist="$4" k
 local -a keys
 read -ra keys <<<"$keylist"
 for k in "${keys[@]}";do guard_value "$j" "$e" "$k" "$expected";done
}
TARGET_EXECUTABLE_PINS="P6_PHASE5B_RUNTIME_EXECUTABLE_SHA P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA P7_EXPIRY_APPROVED_MAIN_SHA"
TARGET_RETENTION_FLAGS="P6_FULL_RETENTION_BACKSTOP_ENABLED P5_PRIMARY_FIDS_BACKSTOP_ENABLED P5_PRIMARY_FIDS_EXPIRY_ENABLED P7_EXPIRY_ENABLED"
guard_set(){
 local repo="$1" expected="$2" keylist="$3";shift 3
 local e j
 for e in repo "$@";do
  j="$(vars "$repo" "$e")" || hold VARIABLE_LIST_UNVERIFIED
  guard_keys "$j" "$e" "$expected" "$keylist"
 done
}
guard(){ local repo="$1" key="$2" expected="$3";shift 3;guard_set "$repo" "$expected" "$key" "$@"; }
guard_paused(){
 local j="$1" e="$2" k
 guard_keys "$j" "$e" false "P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED P6_PRIVATE_POST_PARENT_ENABLED"
 for k in P5_AUTO_SOURCE_DISPATCH_ENABLED P5_POST_AUTO_DISPATCH_ENABLED;do
  guard_value "$j" "$e" "$k" false disabled
 done
}
# Both pause and retention checks at a single action boundary use the
# same complete target snapshot. A later boundary always reads it again.
guard_target_paused_retention(){
 local head="${1:-}" e j
 for e in repo "$ENV";do
  j="$(vars "$R" "$e")" || hold VARIABLE_LIST_UNVERIFIED
  guard_paused "$j" "$e"
  guard_keys "$j" "$e" true "$TARGET_RETENTION_FLAGS"
  if [[ -n "$head" ]];then guard_keys "$j" "$e" "$head" "$TARGET_EXECUTABLE_PINS";fi
 done
}
paused_retention(){
 guard_target_paused_retention
 guard "$L" TRAVNR_RELAY_PRIMARY_ENABLED 1 travnr-target-forward travnr-cron-audit
}
# At the same before/after retention boundary, use a single complete inventory
# per scope for every applicable predicate. Do not cache across the action.
guard_baseline_scope(){
 local head="$1" e j
 [[ -n "$head" ]] || hold BASELINE_HEAD_REQUIRED
 guard_target_paused_retention "$head"
 for e in repo travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal;do
  j="$(vars "$L" "$e")" || hold VARIABLE_LIST_UNVERIFIED
  guard_value "$j" "$e" TRAVNR_APPROVED_TARGET_MAIN_SHA "$head"
  if [[ "$e" == repo || "$e" == travnr-target-forward || "$e" == travnr-cron-audit ]];then
   guard_value "$j" "$e" TRAVNR_RELAY_PRIMARY_ENABLED 1
  fi
 done
}
# BEGIN EXACT POSTMERGE RETENTION ONLY
# This opt-in owner mode reuses the same immutable reviewed baseline helper
# as the existing coordinated cutover. No release, new provider, paid arm,
# migration, role, secret change, or uncertain ACK retry.
if [[ "${1:-}" == ENSURE_POSTMERGE_CURRENT_MAIN_RETENTION_BASELINE_PAUSED_ONLY ]];then
 stage=POSTMERGE_FULL_RETENTION_BASELINE
 [[ "$(main "$R")" == "$H" ]] || hold MAIN_CHANGED
 guard_baseline_scope "$H"
 gh api "repos/$R/git/blobs/$B" --jq .content | base64 --decode > "$TMP/baseline.sh"
 [[ "$(git hash-object "$TMP/baseline.sh")" == "$B" ]] || hold BASELINE_BLOB_DRIFT
 bash -n "$TMP/baseline.sh" || hold BASELINE_SHELL_DRIFT
 bash "$TMP/baseline.sh" ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE "$H"
 [[ "$(main "$R")" == "$H" ]] || hold MAIN_CHANGED_AFTER_BASELINE
 guard_baseline_scope "$H"
 echo "P5B_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE_VERIFIED_NOT_SCIENCE main=$H"
 exit 0
fi
# END EXACT POSTMERGE RETENTION ONLY
pr(){ gh pr view "$2" -R "$1" --json headRefOid,baseRefOid,state,mergeCommit,isDraft,mergeable,statusCheckRollup; }
statecheck(){
 local repo="$1" num="$2" old="$3" head="$4" j state now
 j="$(pr "$repo" "$num")";state="$(jq -r .state <<<"$j")";now="$(main "$repo")"
 [[ "$(jq -r .headRefOid <<<"$j")" == "$head" ]] || hold PR_HEAD_DRIFT
 if [[ "$state" == OPEN ]];then
  [[ "$now" == "$old" && "$(jq -r .baseRefOid <<<"$j")" == "$old" ]] || hold BASE_DRIFT
 elif [[ "$state" == MERGED ]];then
  [[ "$now" == "$(jq -r .mergeCommit.oid <<<"$j")" && "$(tree "$repo" "$now")" == "$(tree "$repo" "$head")" ]] || hold MERGED_TREE_DRIFT
 else hold PR_STATE;fi
 printf '%s\n' "$state"
}
# Target PR checks reuse the established offline rerun policy. Relay and
# original paid-operation histories retain their first-attempt constraints.
ci(){
 local repo="$1" head="$2" minimum="$3" pages j
 pages="$(gh api --paginate --slurp "repos/$repo/actions/runs?head_sha=$head&event=pull_request&per_page=100" 2>/dev/null)" || hold EXACT_CI_NOT_ALL_GREEN
 j="$(jq -ce --arg h "$head" --arg target "$R" --arg repo "$repo" --argjson n "$minimum" '
  if type=="array" and length>0 and all(.[];
   type=="object" and (.total_count|type)=="number" and .total_count>=0 and .total_count==(.total_count|floor) and
   (.workflow_runs|type)=="array" and (.workflow_runs|length)<=100) then
   . as $pages | $pages[0].total_count as $total | [$pages[].workflow_runs[]] as $runs |
   if all($pages[];.total_count==$total) and
    ($pages|length)==(if $total==0 then 1 else (($total+99)/100|floor) end) and
    ($runs|length)==$total and $total>=$n and
    ([ $runs[].id ]|unique|length)==($runs|length) and
    all($runs[];(.id|type)=="number" and .id>0 and .id==(.id|floor) and .head_sha==$h and .event=="pull_request" and
     .status=="completed" and .conclusion=="success" and (.run_attempt|type)=="number" and
     .run_attempt>=1 and .run_attempt==(.run_attempt|floor) and ($repo==$target or .run_attempt==1)) then
    {total_count:$total,workflow_runs:$runs}
   else error("incomplete or inconsistent workflow pages") end
  else error("malformed workflow pages") end' <<<"$pages" 2>/dev/null)" || hold EXACT_CI_NOT_ALL_GREEN
 if [[ "$repo" == "$R" ]];then
  jq -e '([.workflow_runs[].name] as $n | ["V3.9 Offline Safety","Phase5B source diagnostics offline tests","Phase5B conditional T24 existing witness path real PG16 (NO paid)","Phase5 V0091 genuine-source-to-V0087 scoped enrollment PG16 (NO PROVIDER)","Phase5B exact executable successor compatibility","Phase5B Phase7 actual role executable admission"] | all(. as $x|$n|index($x)!=null))' <<<"$j" >/dev/null || hold MANDATORY_CI_MISSING
 fi
 echo "EXACT_CI_PASS repo=$repo head=$head count=$(jq -r .total_count <<<"$j")"
}
# BEGIN TESTED QUIET FUNCTIONS
# All status reads must be successful and well-shaped. A transport error is
# never zero active runs. Fixed paths/counts only; do not log API responses.
active(){
 local repo="$1" wf="$2" k q n total=0
 for k in queued in_progress waiting requested pending;do
  q="$(gh api "repos/$repo/actions/workflows/$wf/runs?branch=main&status=$k&per_page=1")" || return 3
  n="$(jq -er '.total_count | select(type=="number" and .>=0 and .==floor)' <<<"$q")" || return 3
  [[ "$n" =~ ^[0-9]+$ ]] || return 3
  total=$((total+n))
 done
 printf '%s\n' "$total"
}
# A known active run is the only retryable outcome. No merge, dispatch,
# cancellation, variable change, or database operation occurs in this loop.
scan_quiet(){
 local includeRelay="$1" wf n
 for wf in phase5-source-upcoming-queue-main-scheduled-readonly.yml phase6-rolling-controller-bounded-session.yml phase5-one-signed-day-source-child-dispatch.yml phase5-one-signed-future-post-v0083-main-manual.yml;do
  n="$(active "$R" "$wf")" || return 3
  if [[ "$n" != 0 ]];then
   echo "P5B_QUIET_WAIT target_workflow=$wf active=$n" >&2
   return 4
  fi
 done
 if [[ "$includeRelay" == relay ]];then
  n="$(active "$L" external-clock.yml)" || return 3
  if [[ "$n" != 0 ]];then
   echo "P5B_QUIET_WAIT relay_workflow=external-clock.yml active=$n" >&2
   return 4
  fi
 fi
 return 0
}
wait_quiet(){
 local includeRelay="$1" tries="$2" delay="$3" i rc
 for ((i=1;i<=tries;i++));do
  if scan_quiet "$includeRelay";then return 0;else rc=$?;fi
  [[ "$rc" == 4 ]] || hold ACTIVE_STATUS_UNVERIFIED
  [[ "$i" != "$tries" ]] || hold QUIET_WINDOW_NOT_OBSERVED_NO_CANCEL
  sleep "$delay"
 done
 hold QUIET_WINDOW_NOT_OBSERVED_NO_CANCEL
}
# Preserve original strict no-active semantics before a fresh target merge.
drain(){
 local rc
 if scan_quiet target;then return 0;else rc=$?;fi
 [[ "$rc" == 4 ]] || hold ACTIVE_STATUS_UNVERIFIED
 hold ACTIVE_PARENT_OR_CHILD_NO_CANCEL
}
# END TESTED QUIET FUNCTIONS
merge_exact(){
 local repo="$1" num="$2" old="$3" head="$4" j
 [[ "$(statecheck "$repo" "$num" "$old" "$head")" == OPEN ]] || return 0
 j="$(pr "$repo" "$num")"
 jq -e '.mergeable=="MERGEABLE" and (.statusCheckRollup|length)>0 and all(.statusCheckRollup[];.status=="COMPLETED" and (.conclusion=="SUCCESS" or .conclusion=="SKIPPED" or .conclusion=="NEUTRAL"))' <<<"$j" >/dev/null || hold CHECK_ROLLUP
 # Draft promotion is an explicit owner action, never a cutover side effect.
 jq -e '.isDraft==false' <<<"$j" >/dev/null || hold OWNER_DRAFT_PROMOTION_REQUIRED
 if [[ "$(gh api "repos/$repo" --jq .allow_merge_commit)" == true ]];then gh pr merge "$num" -R "$repo" --merge --match-head-commit "$head"
 elif [[ "$(gh api "repos/$repo" --jq .allow_squash_merge)" == true ]];then gh pr merge "$num" -R "$repo" --squash --match-head-commit "$head"
 else hold NO_REVIEWED_MERGE_METHOD;fi
 [[ "$(statecheck "$repo" "$num" "$old" "$head")" == MERGED ]] || hold MERGE_NOT_PROVEN
}
pin(){ local repo="$1" key="$2" old="$3" new="$4";shift 4;pin_set "$repo" "$old" "$new" "$key" "$@"; }
pin_set(){
 local repo="$1" old="$2" new="$3" keylist="$4";shift 4
 local e j k result previous n
 local -a keys change_scope=() change_key=()
 read -ra keys <<<"$keylist"
 # Validate every key in every complete inventory before the first write.
 # The existing exact post-write guard is fresh, not the pre-write snapshot.
 for e in repo "$@";do
  j="$(vars "$repo" "$e")" || hold VARIABLE_LIST_UNVERIFIED
  for k in "${keys[@]}";do
   result="$(match_value "$j" "$k" "$new")" || hold VARIABLE_VALUE_UNVERIFIED
   if [[ "$result" == MATCH || ( "$e" != repo && "$result" == ABSENT ) ]];then continue;fi
   previous="$(match_value "$j" "$k" "$old")" || hold VARIABLE_VALUE_UNVERIFIED
   if [[ "$e" == repo ]];then
    [[ "$previous" == MATCH ]] || hold UNEXPECTED_REPO_PIN
   else
    [[ "$previous" == MATCH ]] || hold UNEXPECTED_ENV_PIN
   fi
   change_scope+=("$e");change_key+=("$k")
  done
 done
 for n in "${!change_scope[@]}";do
  e="${change_scope[$n]}";k="${change_key[$n]}"
  if [[ "$e" == repo ]];then gh variable set "$k" -R "$repo" --body "$new"
  else gh variable set "$k" -R "$repo" --env "$e" --body "$new";fi
 done
 guard_set "$repo" "$new" "$keylist" "$@"
}


# BEGIN CURRENT MAIN PIN RECOVERY
# Repair the already-reviewed #1005/#1006 main, not another release.
# Preserve the broad pause; independent wake is repinned last.
recovery_pin_allowed(){
 local j="$1" scope="$2" key="$3" previous="$4" next="$5" x
 x="$(match_value "$j" "$key" "$next")" || hold VARIABLE_VALUE_UNVERIFIED
 if [[ "$x" == MATCH || ( "$scope" != repo && "$x" == ABSENT ) ]];then return;fi
 [[ "$(match_value "$j" "$key" "$previous")" == MATCH ]] || hold UNREVIEWED_RECOVERY_PIN
}
recovery_target_scope(){
 local j="$1" e="$2"
 guard_paused "$j" "$e"
 guard_keys "$j" "$e" true "$TARGET_RETENTION_FLAGS"
 guard_value "$j" "$e" P6_NONPAID_SOURCE_SCHEDULE_ENABLED false
 guard_value "$j" "$e" P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED 0 disabled
 guard_value "$j" "$e" P5_T24_AUTO_DISPATCH_ENABLED false disabled
 guard_value "$j" "$e" P6_ROLLING_DIRECT_RECOVERY_ENABLED 0
 guard_value "$j" "$e" P5_PRIMARY_FIDS_EXPIRY_APPROVAL APPLY_REVIEWED_PRIMARY_FIDS_EXPIRY_ONLY_NO_PROVIDER
 guard_value "$j" "$e" P6_PRIVATE_EPOCH_EXPIRY_MODE APPLY_DUE_ONLY
 guard_value "$j" "$e" P6_PRIVATE_EPOCH_EXPIRY_APPROVAL APPLY_REVIEWED_PRIVATE_EPOCH_EXPIRY_ONLY_NO_PROVIDER
 guard_value "$j" "$e" P7_EXPIRY_APPROVAL APPLY_P7_DUE_ONLY_NO_PROVIDER
}
reconcile_current_main_pins(){
 local previous=0cc61dc1b15331b8bdf325f91ea9928ccd32df8f relay=f66fc6294c16f86fb14aa2f202535992c3701373
 local e j k controller_safe=1 x
 local -a relay_envs=(travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal)
 [[ "$H" == 4101bdc1b5382f22890cedfa1fe7cd1acb44878c && "$(main "$R")" == "$H" && "$(main "$L")" == "$relay" ]] || hold EXACT_CURRENT_RECOVERY_SCOPE
 stage=CURRENT_MAIN_PRECHECK
 # All seven scopes must be validated before any write. Already-converged
 # pins are accepted, but an unknown third predecessor is not.
 for e in repo "$ENV";do
  j="$(vars "$R" "$e")" || hold VARIABLE_LIST_UNVERIFIED
  recovery_target_scope "$j" "$e"
  for k in $TARGET_EXECUTABLE_PINS;do recovery_pin_allowed "$j" "$e" "$k" "$previous" "$H";done
  # Do not reactivate a separate legacy scheduled root. If its disabled
  # state or prior controller flag is unknown, leave the flag untouched.
  x="$(match_value "$j" P6_ROLLING_SCHEDULED_ROOT_ENABLED 0)"
  if [[ "$x" != MATCH && "$x" != ABSENT ]];then controller_safe=0;fi
  x="$(match_value "$j" P6_ROLLING_CONTROLLER_ENABLED 1)"
  if [[ "$x" != MATCH && ( "$e" == repo || "$x" != ABSENT ) && "$(match_value "$j" P6_ROLLING_CONTROLLER_ENABLED 0)" != MATCH ]];then controller_safe=0;fi
 done
 for e in repo "${relay_envs[@]}";do
  j="$(vars "$L" "$e")" || hold VARIABLE_LIST_UNVERIFIED
  recovery_pin_allowed "$j" "$e" TRAVNR_APPROVED_TARGET_MAIN_SHA "$previous" "$H"
  guard_keys "$j" "$e" 1 "TRAVNR_RELAY_PRIMARY_ENABLED TRAVNR_RELAY_ROLLING_ENABLED"
  if [[ "$e" == repo || "$e" == travnr-target-forward || "$e" == travnr-cron-audit ]];then guard_value "$j" "$e" P6_RELAY_APPROVED_EXECUTABLE_SHA "$relay";fi
  if [[ "$e" == repo || "$e" == travnr-target-forward ]];then guard_value "$j" "$e" TRAVNR_RELAY_ROLLING_ROUTE INDEPENDENT_WAKE;fi
 done
 wait_quiet target 12 15
 [[ "$(main "$R")" == "$H" && "$(main "$L")" == "$relay" ]] || hold CURRENT_RECOVERY_MAIN_DRIFT
 stage=CURRENT_TARGET_PINS
 pin_set "$R" "$previous" "$H" "$TARGET_EXECUTABLE_PINS" "$ENV"
 for e in repo "$ENV";do
  j="$(vars "$R" "$e")" || hold VARIABLE_LIST_UNVERIFIED
  recovery_target_scope "$j" "$e"
  x="$(match_value "$j" P6_ROLLING_SCHEDULED_ROOT_ENABLED 0)"
  if [[ "$x" != MATCH && "$x" != ABSENT ]];then controller_safe=0;fi
 done
 [[ "$(main "$R")" == "$H" && "$(main "$L")" == "$relay" ]] || hold CURRENT_RECOVERY_MAIN_DRIFT
 if [[ "$controller_safe" == 1 ]];then
  stage=CURRENT_GROUPED_CONTROLLER
  pin "$R" P6_ROLLING_CONTROLLER_ENABLED 0 1 "$ENV"
  echo "CURRENT_GROUPED_CONTROLLER_RESTORED_NONPAID"
 else
  echo "CURRENT_GROUPED_CONTROLLER_UNCHANGED_NATIVE_ROOT_OR_FLAG_UNVERIFIED"
 fi
 stage=CURRENT_RELAY_TARGET_PIN
 pin "$L" TRAVNR_APPROVED_TARGET_MAIN_SHA "$previous" "$H" "${relay_envs[@]}"
 guard_baseline_scope "$H"
 [[ "$(main "$R")" == "$H" && "$(main "$L")" == "$relay" ]] || hold CURRENT_RECOVERY_MAIN_DRIFT
 echo "EXACT_CURRENT_MAIN_SHA_PINS_CONVERGED_PAUSED target=$H relay=$relay"
}
# END CURRENT MAIN PIN RECOVERY
if [[ "${1:-}" == RECONCILE_EXACT_PAUSED_CURRENT_MAIN_PINS ]];then
 [[ "$#" == 2 ]] || hold EXACT_MODE
 reconcile_current_main_pins
 stage=CURRENT_MAIN_RETENTION_BASELINE
 gh api "repos/$R/git/blobs/$B" --jq .content | base64 --decode > "$TMP/baseline.sh"
 [[ "$(git hash-object "$TMP/baseline.sh")" == "$B" ]] || hold BASELINE_BLOB_DRIFT
 bash -n "$TMP/baseline.sh" || hold BASELINE_SHELL_DRIFT
 bash "$TMP/baseline.sh" ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE "$H"
 guard_baseline_scope "$H"
 [[ "$(main "$R")" == "$H" && "$(main "$L")" == f66fc6294c16f86fb14aa2f202535992c3701373 ]] || hold CURRENT_RECOVERY_MAIN_DRIFT
 echo "EXACT_CURRENT_MAIN_NONPAID_RETENTION_BASELINE_VERIFIED_NOT_SCIENCE main=$H"
 exit 0
fi

stage=EXACT_BOTH_CI_AND_PAUSED_PRECHECK
# Minimum is not a replacement for checking every returned exact run.
ci "$R" "$H" 46
ci "$L" "$RH" 4
ts="$(statecheck "$R" 976 "$OLD" "$H")"
ls="$(statecheck "$L" 30 "$ROLD" "$RH")"
paused_retention
if [[ "$ts" == OPEN ]];then drain;else wait_quiet target 12 15;fi
guard "$L" TRAVNR_RELAY_ROLLING_ENABLED 1 travnr-target-forward travnr-cron-audit
guard "$L" TRAVNR_RELAY_ROLLING_ROUTE INDEPENDENT_WAKE travnr-target-forward
gh api "repos/$R/git/blobs/$B" --jq .content | base64 --decode > "$TMP/baseline.sh"
[[ "$(git hash-object "$TMP/baseline.sh")" == "$B" ]] || hold BASELINE_BLOB
bash -n "$TMP/baseline.sh"
if [[ "$ts" == OPEN ]];then
 stage=PREMERGE_BASELINE
 guard_set "$R" "$OLD" "$TARGET_EXECUTABLE_PINS" "$ENV"
 guard "$L" TRAVNR_APPROVED_TARGET_MAIN_SHA "$OLD" travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal
 bash "$TMP/baseline.sh" ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE "$OLD"
 paused_retention;drain
 stage=TARGET_MERGE
 merge_exact "$R" 976 "$OLD" "$H"
fi
NEW="$(main "$R")"
[[ "$(statecheck "$R" 976 "$OLD" "$H")" == MERGED ]] || hold TARGET_NOT_MERGED
stage=TARGET_PINS
paused_retention
pin_set "$R" "$OLD" "$NEW" "$TARGET_EXECUTABLE_PINS" "$ENV"
pin "$L" TRAVNR_APPROVED_TARGET_MAIN_SHA "$OLD" "$NEW" travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal
stage=NEW_MAIN_RETENTION
bash "$TMP/baseline.sh" ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE "$NEW"
stage=RELAY_MERGE_AND_PIN
paused_retention
if [[ "$ls" == OPEN ]];then
 guard "$L" P6_RELAY_APPROVED_EXECUTABLE_SHA "$ROLD" travnr-target-forward travnr-cron-audit
 # Target is already exactly merged and retention verified. Wait on read-only
 # status before the relay merge; do not repeat the lengthy target cutover.
 wait_quiet relay 12 15
 paused_retention
 guard "$L" P6_RELAY_APPROVED_EXECUTABLE_SHA "$ROLD" travnr-target-forward travnr-cron-audit
 # Last status check is immediately before merge; if another scheduled run
 # arrives during variable readback, wait again under the same bounds.
 wait_quiet relay 12 15
 merge_exact "$L" 30 "$ROLD" "$RH"
fi
RNEW="$(main "$L")"
[[ "$(statecheck "$L" 30 "$ROLD" "$RH")" == MERGED ]] || hold RELAY_NOT_MERGED
pin "$L" P6_RELAY_APPROVED_EXECUTABLE_SHA "$ROLD" "$RNEW" travnr-target-forward travnr-cron-audit
stage=FINAL_READBACK
paused_retention;wait_quiet target 12 15
[[ "$(main "$R")" == "$NEW" && "$(main "$L")" == "$RNEW" ]] || hold FINAL_MAIN_DRIFT
guard "$L" TRAVNR_APPROVED_TARGET_MAIN_SHA "$NEW" travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal
guard "$L" TRAVNR_RELAY_ROLLING_ENABLED 1 travnr-target-forward travnr-cron-audit
guard "$L" TRAVNR_RELAY_ROLLING_ROUTE INDEPENDENT_WAKE travnr-target-forward
bash "$TMP/baseline.sh" ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE "$NEW"
echo "PHASE5B_TESTED_CODE_AND_RELAY_DEPLOYED_PAUSED target=$NEW relay=$RNEW"
echo "NO_MIGRATION_INSTALL_NO_PAID_RESUME_NO_CONDITIONAL_PRODUCTION_AUTHORITY; verify independent next pulse and actual scientific chain separately"
