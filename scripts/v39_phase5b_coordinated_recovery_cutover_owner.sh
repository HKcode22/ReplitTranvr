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
B=8df852a34c08ba91a6b3a0441b2718579901a5ca
stage=ADMISSION
hold(){ echo "HOLD_P5B_COORDINATED_CUTOVER stage=$stage reason=$1" >&2;exit 2; }
trap 'echo "P5B_CUTOVER_INTERRUPTED stage=$stage; inspect exact PR and pins; no automatic paid resume" >&2' ERR
[[ ( "${1:-}" == DEPLOY_EXACT_TESTED_RECOVERY_PAUSED_ONLY || "${1:-}" == ENSURE_POSTMERGE_CURRENT_MAIN_RETENTION_BASELINE_PAUSED_ONLY ) && "$H" =~ ^[a-f0-9]{40}$ ]] || hold EXACT_MODE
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
# One fresh inventory per scope within a guard, not one API read per key.
# Callers still repeat fresh guard stages before and after consequential actions.
guard_set(){
 local repo="$1" expected="$2" keylist="$3";shift 3
 local e j k result prefix
 local -a keys
 read -ra keys <<<"$keylist"
 for e in repo "$@";do
  j="$(vars "$repo" "$e")" || hold VARIABLE_LIST_UNVERIFIED
  if [[ "$e" == repo ]];then prefix=REPO;else prefix=ENV;fi
  for k in "${keys[@]}";do
   result="$(match_value "$j" "$k" "$expected")" || hold VARIABLE_VALUE_UNVERIFIED
   [[ "$result" == MATCH || ( "$e" != repo && "$result" == ABSENT ) ]] || hold "${prefix}_$k"
  done
 done
}
guard(){ local repo="$1" key="$2" expected="$3";shift 3;guard_set "$repo" "$expected" "$key" "$@"; }
paused(){
 local j e k result prefix
 for e in repo "$ENV";do
  j="$(vars "$R" "$e")" || hold VARIABLE_LIST_UNVERIFIED
  if [[ "$e" == repo ]];then prefix=REPO;else prefix=ENV;fi
  for k in P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED P6_PRIVATE_POST_PARENT_ENABLED;do
   result="$(match_value "$j" "$k" false)" || hold VARIABLE_VALUE_UNVERIFIED
   [[ "$result" == MATCH || ( "$e" != repo && "$result" == ABSENT ) ]] || hold "${prefix}_$k"
  done
  for k in P5_AUTO_SOURCE_DISPATCH_ENABLED P5_POST_AUTO_DISPATCH_ENABLED;do
   result="$(match_value "$j" "$k" false)" || hold VARIABLE_VALUE_UNVERIFIED
   [[ "$result" == MATCH || "$result" == ABSENT ]] || hold LEGACY_ROUTE_ACTIVE
  done
 done
}
retention(){
 guard_set "$R" true "P6_FULL_RETENTION_BACKSTOP_ENABLED P5_PRIMARY_FIDS_BACKSTOP_ENABLED P5_PRIMARY_FIDS_EXPIRY_ENABLED P7_EXPIRY_ENABLED" "$ENV"
 guard "$L" TRAVNR_RELAY_PRIMARY_ENABLED 1 travnr-target-forward travnr-cron-audit
}
# BEGIN EXACT POSTMERGE RETENTION ONLY
# This opt-in owner mode reuses the same immutable reviewed baseline helper
# as the existing coordinated cutover. No release, new provider, paid arm,
# migration, role, secret change, or uncertain ACK retry.
if [[ "${1:-}" == ENSURE_POSTMERGE_CURRENT_MAIN_RETENTION_BASELINE_PAUSED_ONLY ]];then
 stage=POSTMERGE_FULL_RETENTION_BASELINE
 [[ "$(main "$R")" == "$H" ]] || hold MAIN_CHANGED
 paused;retention
 guard_set "$R" "$H" "P6_PHASE5B_RUNTIME_EXECUTABLE_SHA P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA P7_EXPIRY_APPROVED_MAIN_SHA" "$ENV"
 guard "$L" TRAVNR_APPROVED_TARGET_MAIN_SHA "$H" travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal
 gh api "repos/$R/git/blobs/$B" --jq .content | base64 --decode > "$TMP/baseline.sh"
 [[ "$(git hash-object "$TMP/baseline.sh")" == "$B" ]] || hold BASELINE_BLOB_DRIFT
 bash -n "$TMP/baseline.sh" || hold BASELINE_SHELL_DRIFT
 bash "$TMP/baseline.sh" ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE "$H"
 [[ "$(main "$R")" == "$H" ]] || hold MAIN_CHANGED_AFTER_BASELINE
 paused;retention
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
ci(){
 local repo="$1" head="$2" minimum="$3" j
 j="$(gh api "repos/$repo/actions/runs?head_sha=$head&event=pull_request&per_page=100")"
 jq -e --arg h "$head" --argjson n "$minimum" '.total_count<=100 and (.workflow_runs|length)==.total_count and .total_count>=$n and all(.workflow_runs[];.head_sha==$h and .status=="completed" and .conclusion=="success" and .run_attempt==1)' <<<"$j" >/dev/null || hold EXACT_CI_NOT_ALL_GREEN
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
pin(){
 local repo="$1" key="$2" old="$3" new="$4";shift 4
 local e j result previous
 local -a change=()
 # Verify all existing scopes before mutating any of them. Reuse the same
 # validated JSON comparison for old/new/absent, with no raw value export.
 for e in repo "$@";do
  j="$(vars "$repo" "$e")" || hold VARIABLE_LIST_UNVERIFIED
  result="$(match_value "$j" "$key" "$new")" || hold VARIABLE_VALUE_UNVERIFIED
  if [[ "$result" == MATCH || ( "$e" != repo && "$result" == ABSENT ) ]];then continue;fi
  previous="$(match_value "$j" "$key" "$old")" || hold VARIABLE_VALUE_UNVERIFIED
  if [[ "$e" == repo ]];then
   [[ "$previous" == MATCH ]] || hold UNEXPECTED_REPO_PIN
  else
   [[ "$previous" == MATCH ]] || hold UNEXPECTED_ENV_PIN
  fi
  change+=("$e")
 done
 for e in "${change[@]}";do
  if [[ "$e" == repo ]];then gh variable set "$key" -R "$repo" --body "$new"
  else gh variable set "$key" -R "$repo" --env "$e" --body "$new";fi
 done
 guard "$repo" "$key" "$new" "$@"
}

stage=EXACT_BOTH_CI_AND_PAUSED_PRECHECK
# Minimum is not a replacement for checking every returned exact run.
ci "$R" "$H" 46
ci "$L" "$RH" 4
ts="$(statecheck "$R" 976 "$OLD" "$H")"
ls="$(statecheck "$L" 30 "$ROLD" "$RH")"
paused;retention
if [[ "$ts" == OPEN ]];then drain;else wait_quiet target 12 15;fi
guard "$L" TRAVNR_RELAY_ROLLING_ENABLED 1 travnr-target-forward travnr-cron-audit
guard "$L" TRAVNR_RELAY_ROLLING_ROUTE INDEPENDENT_WAKE travnr-target-forward
gh api "repos/$R/git/blobs/$B" --jq .content | base64 --decode > "$TMP/baseline.sh"
[[ "$(git hash-object "$TMP/baseline.sh")" == "$B" ]] || hold BASELINE_BLOB
bash -n "$TMP/baseline.sh"
if [[ "$ts" == OPEN ]];then
 stage=PREMERGE_BASELINE
 guard_set "$R" "$OLD" "P6_PHASE5B_RUNTIME_EXECUTABLE_SHA P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA P7_EXPIRY_APPROVED_MAIN_SHA" "$ENV"
 guard "$L" TRAVNR_APPROVED_TARGET_MAIN_SHA "$OLD" travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal
 bash "$TMP/baseline.sh" ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE "$OLD"
 paused;retention;drain
 stage=TARGET_MERGE
 merge_exact "$R" 976 "$OLD" "$H"
fi
NEW="$(main "$R")"
[[ "$(statecheck "$R" 976 "$OLD" "$H")" == MERGED ]] || hold TARGET_NOT_MERGED
stage=TARGET_PINS
paused;retention
pin "$R" P6_PHASE5B_RUNTIME_EXECUTABLE_SHA "$OLD" "$NEW" "$ENV"
pin "$R" P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA "$OLD" "$NEW" "$ENV"
pin "$R" P7_EXPIRY_APPROVED_MAIN_SHA "$OLD" "$NEW" "$ENV"
pin "$L" TRAVNR_APPROVED_TARGET_MAIN_SHA "$OLD" "$NEW" travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal
stage=NEW_MAIN_RETENTION
bash "$TMP/baseline.sh" ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE "$NEW"
stage=RELAY_MERGE_AND_PIN
paused;retention
if [[ "$ls" == OPEN ]];then
 guard "$L" P6_RELAY_APPROVED_EXECUTABLE_SHA "$ROLD" travnr-target-forward travnr-cron-audit
 # Target is already exactly merged and retention verified. Wait on read-only
 # status before the relay merge; do not repeat the lengthy target cutover.
 wait_quiet relay 12 15
 paused;retention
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
paused;retention;wait_quiet target 12 15
[[ "$(main "$R")" == "$NEW" && "$(main "$L")" == "$RNEW" ]] || hold FINAL_MAIN_DRIFT
guard "$L" TRAVNR_APPROVED_TARGET_MAIN_SHA "$NEW" travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal
guard "$L" TRAVNR_RELAY_ROLLING_ENABLED 1 travnr-target-forward travnr-cron-audit
guard "$L" TRAVNR_RELAY_ROLLING_ROUTE INDEPENDENT_WAKE travnr-target-forward
bash "$TMP/baseline.sh" ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE "$NEW"
echo "PHASE5B_TESTED_CODE_AND_RELAY_DEPLOYED_PAUSED target=$NEW relay=$RNEW"
echo "NO_MIGRATION_INSTALL_NO_PAID_RESUME_NO_CONDITIONAL_PRODUCTION_AUTHORITY; verify independent next pulse and actual scientific chain separately"
