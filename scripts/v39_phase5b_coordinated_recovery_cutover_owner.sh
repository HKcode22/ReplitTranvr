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
# Immutable historical fixed-release path only; current owner recovery uses exact H.
B=9bc4bb025830c0e83602a6ced8005e443b5710c5
stage=ADMISSION
hold(){ echo "HOLD_P5B_COORDINATED_CUTOVER stage=$stage reason=$1" >&2;exit 2; }
trap 'echo "P5B_CUTOVER_INTERRUPTED stage=$stage; inspect exact PR and pins; no automatic paid resume" >&2' ERR
if [[ "${1:-}" == ADOPT_EXACT_OWNER_PAUSED_TARGET_ONLY ]];then
 [[ "$#" == 3 && "$H" =~ ^[a-f0-9]{40}$ && -f "$3" && -r "$3" ]] || hold EXACT_RELEASE_SCOPE
else
 [[ ( "${1:-}" == DEPLOY_EXACT_TESTED_RECOVERY_PAUSED_ONLY || "${1:-}" == ENSURE_POSTMERGE_CURRENT_MAIN_RETENTION_BASELINE_PAUSED_ONLY ) && "$H" =~ ^[a-f0-9]{40}$ ]] || hold EXACT_MODE
fi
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
# BEGIN EXACT RELEASE FETCH
generic_fetch(){
 local path="$1" dest="$2" meta blob
 meta="$(gh api "repos/$R/contents/$path?ref=$H")" || hold RELEASE_HELPER_UNAVAILABLE
 blob="$(jq -er --arg p "$path" '
 select(.type=="file" and .path==$p and .encoding=="base64" and
 (.size|type=="number" and .>0 and .<=1048576 and .==floor) and
 (.sha|type=="string" and test("^[0-9a-f]{40}$")) and
 (.content|type=="string"))|.sha' <<<"$meta")" || hold RELEASE_HELPER_METADATA
 jq -er .content <<<"$meta" | base64 --decode > "$TMP/$dest"
 [[ "$(git hash-object "$TMP/$dest")" == "$blob" &&
    "$(wc -c < "$TMP/$dest")" == "$(jq -er .size <<<"$meta")" ]] || hold RELEASE_HELPER_BYTES
}
fetch_retention_helpers(){
 generic_fetch scripts/v39_phase5b_full_retention_baseline_owner.sh retention.sh
 generic_fetch scripts/v39_phase5b_retention_incident_readonly.mjs v39_phase5b_retention_incident_readonly.mjs
 generic_fetch scripts/phase5b_retention_recovery_v39.mjs phase5b_retention_recovery_v39.mjs
 bash -n "$TMP/retention.sh" || hold BASELINE_SHELL_DRIFT
}
# END EXACT RELEASE FETCH
# BEGIN EXACT POSTMERGE RETENTION ONLY
# This opt-in owner mode reuses the same exact-commit helper retrieval
# as the existing coordinated cutover; no rolling hard-coded helper pin. No release, new provider, paid arm,
# migration, role, secret change, or uncertain ACK retry.
if [[ "${1:-}" == ENSURE_POSTMERGE_CURRENT_MAIN_RETENTION_BASELINE_PAUSED_ONLY ]];then
 stage=POSTMERGE_FULL_RETENTION_BASELINE
 [[ "$(main "$R")" == "$H" ]] || hold MAIN_CHANGED
 guard_baseline_scope "$H"
 fetch_retention_helpers
 [[ "$(main "$R")" == "$H" ]] || hold MAIN_CHANGED
 bash "$TMP/retention.sh" ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE "$H"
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

stage=EXACT_BOTH_CI_AND_PAUSED_PRECHECK
# BEGIN GENERIC PAUSED TARGET ADOPTION
# Explicit authenticated owner, independently enumerated exact CI scope,
# immutable candidate bytes, same-repository target-only release. No
# automatic review/promotion, paid or policy authority, relay code merge,
# migration, replay or additional release approval system.
generic_scope(){
 local file="$1"
 [[ "$(wc -c < "$file")" -le 65536 ]] || hold RELEASE_SCOPE_SIZE
 cp -- "$file" "$TMP/scope.json"
 jq -se --arg h "$H" '
 length==1 and (.[0] | type=="object" and
 (keys|sort)==["base","ci","head","pullRequest","relay"] and
 .head==$h and .ci.head==$h and
 (.base|type=="string" and test("^[0-9a-f]{40}$")) and .base!=$h and
 (.relay|type=="string" and test("^[0-9a-f]{40}$")) and
 (.pullRequest|type=="number" and .>=1 and .<=2147483647 and .==floor) and
 (.ci|type=="object"))' "$TMP/scope.json" >/dev/null || hold EXACT_RELEASE_SCOPE
 OLD="$(jq -er .base "$TMP/scope.json")"
 ROLD="$(jq -er .relay "$TMP/scope.json")"
 TARGET_PR="$(jq -er .pullRequest "$TMP/scope.json")"
 jq -e .ci "$TMP/scope.json" > "$TMP/ci-scope.json"
}
generic_mains(){
 [[ "$(main "$R")" == "$1" && "$(main "$L")" == "$ROLD" ]] || hold MAIN_DRIFT
}
generic_pr(){
 local p
 p="$(gh api "repos/$R/pulls/$TARGET_PR")" || hold PR_METADATA_UNAVAILABLE
 jq -e --argjson n "$TARGET_PR" --arg r "$R" --arg h "$H" '
 .number==$n and .head.sha==$h and .head.repo.full_name==$r and
 .base.ref=="main" and .base.repo.full_name==$r' <<<"$p" >/dev/null || hold PR_IDENTITY_DRIFT
 if [[ "$1" == OPEN ]];then
  jq -e '.state=="open" and .merged==false' <<<"$p" >/dev/null || hold PR_STATE
  jq -e '.draft==false' <<<"$p" >/dev/null || hold OWNER_READY_REQUIRED
  jq -e --arg old "$OLD" '.base.sha==$old and .mergeable==true and .auto_merge==null' <<<"$p" >/dev/null || hold PR_BASE_OR_MERGEABILITY
 else
  jq -e --arg new "$2" '.state=="closed" and .merged==true and .merge_commit_sha==$new' <<<"$p" >/dev/null || hold EXACT_MERGE_NOT_PROVEN
 fi
}
generic_ci_ok(){
 # The existing I210 verifier checks complete workflow/check pagination and
 # independently specified applicable jobs; these core executable-release
 # jobs must also be positively successful in the supplied scope.
 jq -e --arg h "$H" '
 [
 [".github/workflows/v39-phase0-offline.yml","offline-safety"],
 [".github/workflows/phase5b-source-diagnostics-offline.yml","fixed-metadata-only"],
 [".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml","verify-offline-reviewed-receiver-build"],
 [".github/workflows/phase5b-runtime-successor-compatibility.yml","phase5b-runtime-compatibility"]
 ] as $core |
 . as $result | .head==$h and .completeObservedCiPassed==true and
 all($core[]; . as $c |
  any($result.required[]; .path==$c[0] and .state=="SUCCESS" and
   (.runId as $id | any($result.checkInventory.required[];
    .runId==$id and .name==$c[1] and .state=="SUCCESS"))))
 ' "$1" >/dev/null
}
generic_hosted_disabled(){
 local e j
 for e in repo "$ENV";do
  j="$(vars "$R" "$e")" || hold VARIABLE_LIST_UNVERIFIED
  guard_value "$j" "$e" P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED 0 disabled
  guard_value "$j" "$e" P5_T24_AUTO_DISPATCH_ENABLED false disabled
 done
}
generic_adopt(){
 local current new
 stage=EXACT_RELEASE_SCOPE
 generic_scope "$1"
 current="$(main "$R")"
 generic_mains "$current"
 # Fail early on an unpromoted/stale PR, before CI, DB or retention work.
 if [[ "$current" == "$OLD" ]];then
  generic_pr OPEN
  [[ "$(gh api "repos/$R" --jq .allow_merge_commit)" == true ]] || hold ANCESTRY_PRESERVING_MERGE_REQUIRED
 else
  generic_pr MERGED "$current"
 fi
 stage=EXACT_RELEASE_HELPERS
 generic_fetch scripts/v39_phase5b_coordinated_recovery_cutover_owner.sh self.sh
 cmp -s "$0" "$TMP/self.sh" || hold SELF_BYTES_NOT_REVIEWED
 generic_fetch scripts/v39_phase5b_progress_report_v39.mjs ci.mjs
 generic_fetch scripts/v39_phase5b_scientific_pause_owner.sh pause.sh
 generic_fetch scripts/v39_phase5b_source_only_successor_owner.sh successor.sh
 generic_fetch scripts/v39_phase5b_owner_source_to_pre_funnel_readonly.cjs funnel.cjs
 fetch_retention_helpers
 generic_fetch scripts/v39_phase5b_post_cutover_pin_readonly.sh readback.sh
 stage=EXACT_RELEASE_CI
 node "$TMP/ci.mjs" --release-ci-github "$TMP/ci-scope.json" > "$TMP/ci.json"
 generic_ci_ok "$TMP/ci.json" || hold EXACT_APPLICABLE_CI
 echo EXACT_PAUSED_TARGET_CI_VERIFIED
 if [[ "$current" == "$OLD" ]];then
  stage=PREMERGE_RETENTION
  generic_mains "$OLD"
  generic_hosted_disabled
  bash "$TMP/pause.sh" VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION "$OLD" "$ROLD" > "$TMP/paused.json"
  bash "$TMP/retention.sh" ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE "$OLD"
  stage=FRESH_PAUSED_CUSTODY
  # Scheduled nonpaid workers may be active during a snapshot, and unrelated
  # metadata reads can consume the existing 60-second evidence window.
  # Refresh only the premerge read-only evidence; never replay retention,
  # merge, a dispatch or pin writes. The original task/freshness guard remains
  # authoritative. Any other failure stops immediately.
  local attempt evidence_ok=0
  for attempt in 1 2 3;do
   generic_hosted_disabled
   generic_pr OPEN
   generic_mains "$OLD"
   bash "$TMP/pause.sh" VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION "$OLD" "$ROLD" > "$TMP/paused.json"
   node "$TMP/funnel.cjs" > "$TMP/funnel.jsonl"
   generic_pr OPEN
   generic_mains "$OLD"
   if ( bash "$TMP/successor.sh" VERIFY_PAUSED_CUTOVER_EVIDENCE "$OLD" "$ROLD" "$TMP/paused.json" "$TMP/funnel.jsonl" ) > "$TMP/evidence.out" 2> "$TMP/evidence.err";then
    cat "$TMP/evidence.out"
    evidence_ok=1
    break
   else
    # The verifier's explicit stale/active refusal is not a merge receipt.
    # Do not retry malformed evidence, STOP/task holds or unknown errors.
    if ! grep -Fxq 'HOLD_SOURCE_ONLY_CUTOVER stage=ADMISSION reason=PAUSE_EVIDENCE_STALE_OR_ACTIVE' "$TMP/evidence.err";then
     cat "$TMP/evidence.err" >&2
     hold PAUSED_CUSTODY_EVIDENCE_REJECTED
    fi
    cat "$TMP/evidence.err" >&2
    [[ "$attempt" != 3 ]] || hold FRESH_PAUSED_CUSTODY_NOT_OBSERVED_NO_CANCEL
    printf 'REFRESH_PAUSED_CUSTODY_READONLY attempt=%s\n' "$attempt" >&2
    sleep 5
   fi
  done
  [[ "$evidence_ok" == 1 ]] || hold FRESH_PAUSED_CUSTODY_NOT_OBSERVED_NO_CANCEL
  stage=TARGET_MERGE
  # Never squash or rebase a reviewed V6 source ancestor.
  gh pr merge "$TARGET_PR" -R "$R" --merge --match-head-commit "$H"
 fi
 stage=EXACT_MERGED_TREE
 new="$(main "$R")"
 generic_pr MERGED "$new"
 [[ "$new" != "$OLD" && "$new" =~ ^[a-f0-9]{40}$ ]] || hold MERGE_NOT_PROVEN
 gh api "repos/$R/git/commits/$new" | jq -e --arg old "$OLD" --arg h "$H" \
  '(.parents|map(.sha))==[$old,$h]' >/dev/null || hold MERGED_PARENT_DRIFT
 [[ "$(tree "$R" "$new")" == "$(tree "$R" "$H")" ]] || hold MERGED_TREE_DRIFT
 stage=PIN_CONVERGENCE
 generic_mains "$new"
 generic_hosted_disabled
 # On interrupted adoption, this existing helper admits only exact prior/new
 # pins; it never requires a new paid window or replays the merge.
 bash "$TMP/pause.sh" VERIFY_PAUSED_RECOVERY_INVARIANTS "$new" "$ROLD" "$OLD" > "$TMP/recovery.json"
 pin_set "$R" "$OLD" "$new" "$TARGET_EXECUTABLE_PINS" "$ENV"
 generic_mains "$new"
 pin_set "$L" "$OLD" "$new" TRAVNR_APPROVED_TARGET_MAIN_SHA \
  travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal
 stage=NEW_MAIN_RETENTION
 generic_mains "$new"
 guard_baseline_scope "$new"
 bash "$TMP/retention.sh" ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE "$new"
 stage=FINAL_READBACK
 generic_hosted_disabled
 bash "$TMP/readback.sh" "$new" "$ROLD" PAUSED
 echo "PHASE5B_EXACT_PAUSED_TARGET_ADOPTED target=$new relay=$ROLD pr=$TARGET_PR"
 echo "NO_PAID_GO_NO_REPLAY_NO_MIGRATION"
}
# END GENERIC PAUSED TARGET ADOPTION
if [[ "${1:-}" == ADOPT_EXACT_OWNER_PAUSED_TARGET_ONLY ]];then
 # Keep database credentials out of GitHub subprocesses.
 gh(){ ( unset DATABASE_URL V39_DATABASE_RUNTIME_URL; command gh "$@" ); }
 generic_adopt "$3"
 exit 0
fi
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
