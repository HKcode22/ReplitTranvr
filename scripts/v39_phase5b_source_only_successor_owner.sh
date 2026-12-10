#!/usr/bin/env bash
# Exact owner decision for a code-only successor in its verified route state.
# No route/approval/secret changes, no migrations, no paid dispatch, no replay.
# The only workflow dispatch permitted is the existing due-only retention baseline.
set -Eeuo pipefail
shopt -s inherit_errexit
set +x
umask 077
R=HKcode22/ReplitTranvr
L=HKcode22/TravnrClockRelay
MODE="${1:-}"
# Owner authorization is limited to the paused, nonpaid #990 release.
OWNER_NONPAID=0
case "$MODE" in
 DEPLOY_EXACT_OWNER_APPROVED_PAUSED_TARGET_990) OWNER_NONPAID=1; MODE=DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_990;;
 RECOVER_EXACT_MERGED_OWNER_APPROVED_PAUSED_TARGET_990) OWNER_NONPAID=1; MODE=RECOVER_EXACT_MERGED_PAUSED_TARGET_990;;
esac
ROUTE_MODE=SOURCE_ONLY
TARGET_ONLY=0
TARGET_PR=977
OLD=f4fe806dbda9695f181aee3b16d7285c42e44f93
SUCCESSOR_BASE=""
RUNTIME_OLD=""
ROLD=9188891698958e03d6fc4bf964266f560c36a6d0
RH=6c6cbd36e9838ad519ba2c8403c0e2e12ed51f7f
if [[ "$MODE" == DEPLOY_EXACT_REVIEWED_SOURCE_ONLY_TARGET_979 ]];then
 TARGET_ONLY=1
 TARGET_PR=979
 OLD=c2bb8e18dfcf64ea815745da59ede62f53e448bb
 ROLD=2d96b22345908aa4334335aa899aec71b2fec2cb
elif [[ "$MODE" == DEPLOY_EXACT_REVIEWED_SOURCE_ONLY_TARGET_980 || "$MODE" == RECOVER_EXACT_MERGED_SOURCE_ONLY_TARGET_980 ]];then
 TARGET_ONLY=1
 TARGET_PR=980
 OLD=2b9cb404da863aede54d9069e440ff32bcf6d00e
 ROLD=2d96b22345908aa4334335aa899aec71b2fec2cb
elif [[ "$MODE" == DEPLOY_EXACT_REVIEWED_SOURCE_ONLY_TARGET_981 || "$MODE" == RECOVER_EXACT_MERGED_SOURCE_ONLY_TARGET_981 ]];then
 TARGET_ONLY=1
 TARGET_PR=981
 OLD=24df876fc612c0e4fdfb6f69585ed90bcc56f9b8
 ROLD=2d96b22345908aa4334335aa899aec71b2fec2cb
elif [[ "$MODE" == DEPLOY_EXACT_REVIEWED_SOURCE_ONLY_TARGET_982 || "$MODE" == RECOVER_EXACT_MERGED_SOURCE_ONLY_TARGET_982 || "$MODE" == DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_982 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_982 ]];then
 TARGET_ONLY=1
 TARGET_PR=982
 OLD=697501b9443837018414082434cbe798ab835f92
 ROLD=2d96b22345908aa4334335aa899aec71b2fec2cb
 if [[ "$MODE" == *_PAUSED_TARGET_982 ]];then ROUTE_MODE=PAUSED;fi
elif [[ "$MODE" == DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_983 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_983 ]];then
 TARGET_ONLY=1
 TARGET_PR=983
 OLD=9426eda5f749e43b1e798b1c308f5c428f696882
 ROLD=2d96b22345908aa4334335aa899aec71b2fec2cb
 ROUTE_MODE=PAUSED
elif [[ "$MODE" == DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_984 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_984 ]];then
 TARGET_ONLY=1
 TARGET_PR=984
 OLD=a02e3d6eddc378871f030848235746de160b71e5
 ROLD=2d96b22345908aa4334335aa899aec71b2fec2cb
 ROUTE_MODE=PAUSED
elif [[ "$MODE" == DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_987 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_987 || "$MODE" == VERIFY_EXACT_MERGED_PAUSED_TARGET_987_READONLY ]];then
 TARGET_ONLY=1
 TARGET_PR=987
 OLD=b7ca27f81d85525a0f473b25859748b5b68ab854
 ROLD=UNVERIFIED_RELAY_32
 RH=c1fe9bd517bf7227b1408acb641368a497128c76
 ROUTE_MODE=PAUSED
elif [[ "$MODE" == RECOVER_EXACT_MERGED_PAUSED_DAY8_SUCCESSOR || "$MODE" == VERIFY_PAUSED_DAY8_SUCCESSOR_BINDINGS_READONLY ]];then
 TARGET_ONLY=1
 TARGET_PR=989
 OLD=3fa7ace6ceed8711edf2becb3f4506d1dad684e4
 SUCCESSOR_BASE=3fa7ace6ceed8711edf2becb3f4506d1dad684e4
 RUNTIME_OLD=c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027
 ROLD=f66fc6294c16f86fb14aa2f202535992c3701373
 RH=3faa9a5757fb66f5d569217a14102b30546b74bd
 ROUTE_MODE=PAUSED
elif [[ "$MODE" == DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_990 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_990 ]];then
 TARGET_ONLY=1
 TARGET_PR=990
 OLD=d01dfe5e28e45a0bc44467d438007b9eff112759
 ROLD=f66fc6294c16f86fb14aa2f202535992c3701373
 RH=3faa9a5757fb66f5d569217a14102b30546b74bd
 ROUTE_MODE=PAUSED
elif [[ "$MODE" == DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_986 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_986 || "$MODE" == VERIFY_EXACT_MERGED_PAUSED_TARGET_986_READONLY ]];then
 TARGET_ONLY=1
 TARGET_PR=986
 OLD=86fac97f769c8fb3f4cc59ba0c0cca0c617b4269
 # Derived below only from the exact reviewed, already-merged relay #32.
 ROLD=UNVERIFIED_RELAY_32
 RH=c1fe9bd517bf7227b1408acb641368a497128c76
 ROUTE_MODE=PAUSED
elif [[ "$MODE" == DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_985 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_985 ]];then
 TARGET_ONLY=1
 TARGET_PR=985
 OLD=f441a5e6cde2a6bf8d3ca4be6b5b3219aa1c04fe
 ROLD=2d96b22345908aa4334335aa899aec71b2fec2cb
 ROUTE_MODE=PAUSED
fi
H="${2:-}"
ENV=phase6-protected-runtime
stage=ADMISSION
hold(){ echo "HOLD_SOURCE_ONLY_CUTOVER stage=$stage reason=$1" >&2;exit 2; }
trap 'echo "SOURCE_ONLY_CUTOVER_INTERRUPTED stage=$stage; inspect actual main and pins; never blindly replay" >&2' ERR
if [[ "$MODE" == VERIFY_EXACT_MERGED_PAUSED_TARGET_986_READONLY || "$MODE" == VERIFY_EXACT_MERGED_PAUSED_TARGET_987_READONLY || "$MODE" == VERIFY_PAUSED_DAY8_SUCCESSOR_BINDINGS_READONLY ]];then trap 'hold READONLY_VERIFICATION_UNACKNOWLEDGED' ERR;fi
gh(){ ( unset DATABASE_URL V39_DATABASE_RUNTIME_URL; command gh "$@" ); }
if [[ "$MODE" == VERIFY_PAUSED_CUTOVER_EVIDENCE ]];then
 [[ "$#" == 5 && "$H" =~ ^[a-f0-9]{40}$ && "$3" =~ ^[a-f0-9]{40}$ && -r "$4" && -r "$5" ]] || hold EXACT_EVIDENCE_SCOPE
else
 [[ ( "$MODE" == DEPLOY_EXACT_REVIEWED_SOURCE_ONLY_SUCCESSOR || "$MODE" == DEPLOY_EXACT_REVIEWED_SOURCE_ONLY_TARGET_979 || "$MODE" == DEPLOY_EXACT_REVIEWED_SOURCE_ONLY_TARGET_980 || "$MODE" == RECOVER_EXACT_MERGED_SOURCE_ONLY_TARGET_980 || "$MODE" == DEPLOY_EXACT_REVIEWED_SOURCE_ONLY_TARGET_981 || "$MODE" == RECOVER_EXACT_MERGED_SOURCE_ONLY_TARGET_981 || "$MODE" == DEPLOY_EXACT_REVIEWED_SOURCE_ONLY_TARGET_982 || "$MODE" == RECOVER_EXACT_MERGED_SOURCE_ONLY_TARGET_982 || "$MODE" == DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_982 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_982 || "$MODE" == DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_983 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_983 || "$MODE" == DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_984 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_984 || "$MODE" == DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_985 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_985 || "$MODE" == DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_986 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_986 || "$MODE" == VERIFY_EXACT_MERGED_PAUSED_TARGET_986_READONLY || "$MODE" == DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_987 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_987 || "$MODE" == VERIFY_EXACT_MERGED_PAUSED_TARGET_987_READONLY || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_DAY8_SUCCESSOR || "$MODE" == VERIFY_PAUSED_DAY8_SUCCESSOR_BINDINGS_READONLY || "$MODE" == DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_990 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_990 ) && "$H" =~ ^[a-f0-9]{40}$ && "$#" == 2 ]] || hold EXACT_MODE
 [[ "$(gh api user --jq .login)" == HKcode22 ]] || hold OWNER
fi
main(){ gh api "repos/$1/git/ref/heads/main" --jq .object.sha; }
tree(){ gh api "repos/$1/git/commits/$2" --jq .tree.sha; }
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
vars(){ local repo="$1" env="$2" endpoint; if [[ "$env" == repo ]];then endpoint="repos/$repo/actions/variables";else endpoint="repos/$repo/environments/$env/variables";fi
 gh api --paginate --slurp "$endpoint?per_page=100" | jq -ce '
  if type=="array" and length>0 and all(.[];
   (.variables|type)=="array" and (.total_count|type)=="number" and
   .total_count>=0 and .total_count==(.total_count|floor)) then
   . as $p | [.[].variables[]] as $v |
   if all($p[];.total_count==$p[0].total_count) and ($v|length)==$p[0].total_count and
    all($v[];(.name|type)=="string" and (.value|type)=="string" and .value!="__ABSENT__") and
    ([$v[].name]|unique|length)==($v|length)
   then $v|map({name,value}) else error("variable metadata") end
  else error("variable pages") end'
}
value(){ jq -er --arg k "$2" '[.[]|select(.name==$k)|.value]|if length==0 then "__ABSENT__" elif length==1 then .[0] else error("duplicate variable") end' <<<"$1"; }
v(){ gh variable get "$2" -R "$1"; }
effective(){
 local a j
 j="$(vars "$1" "$3")" || return 3
 a="$(value "$j" "$2")" || return 3
 if [[ "$a" == __ABSENT__ ]];then v "$1" "$2";else printf '%s\n' "$a";fi
}
guard(){ local repo="$1" key="$2" expected="$3";shift 3
 [[ "$(v "$repo" "$key")" == "$expected" ]] || hold "REPO_$key"
 local e;for e in "$@";do [[ "$(effective "$repo" "$key" "$e")" == "$expected" ]] || hold "ENV_$key";done
}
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
 # Current #990 is an offline pull-request suite. Its exact predicate below
 # accepts successful reruns; historical release/relay checks remain unchanged.
 if [[ "$repo" != "$R" || "${TARGET_ONLY:-0}" != 1 || "${TARGET_PR:-}" != 990 ]];then
 jq -e --arg h "$head" --argjson n "$minimum" '.total_count<=100 and (.workflow_runs|length)==.total_count and .total_count>=$n and all(.workflow_runs[];.head_sha==$h and .status=="completed" and .conclusion=="success" and .run_attempt==1)' <<<"$j" >/dev/null || hold EXACT_CI_NOT_ALL_GREEN
 fi
 if [[ "$repo" == "$R" && "$TARGET_ONLY" == 1 ]];then
  if [[ "$TARGET_PR" == 981 || "$TARGET_PR" == 982 || "$TARGET_PR" == 983 || "$TARGET_PR" == 984 || "$TARGET_PR" == 985 || "$TARGET_PR" == 986 || "$TARGET_PR" == 987 ]];then
   target_981_ci_ok "$j" "$head" || hold MANDATORY_981_CI_MISSING
   if [[ "$TARGET_PR" == 985 || "$TARGET_PR" == 986 || "$TARGET_PR" == 987 ]];then target_985_ci_ok "$j" "$head" || hold MANDATORY_985_PRESERVATION_AND_BUDGET_CI_MISSING;fi
   local run jobs
   run="$(jq -er '[.workflow_runs[]|select(.path==".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml")|.id]|if length==1 then .[0] else error("callback run") end' <<<"$j")"
   jobs="$(gh api "repos/$repo/actions/runs/$run/jobs?per_page=100")"
   target_981_callback_jobs_ok "$jobs" "$head" || hold CALLBACK_REFUSAL_NOT_VERIFIED
   if [[ "$TARGET_PR" == 986 || "$TARGET_PR" == 987 ]];then
    target_986_ci_ok "$j" "$head" || hold MANDATORY_986_CONDITIONAL_POST_CI_MISSING
    run="$(jq -er '[.workflow_runs[]|select(.path==".github/workflows/phase7-durable-derived-bundle-disposable-pg16.yml")|.id]|if length==1 then .[0] else error("durable PG16 run") end' <<<"$j")"
    jobs="$(gh api "repos/$repo/actions/runs/$run/jobs?per_page=100")"
    target_986_pg16_jobs_ok "$jobs" "$head" "$run" || hold V0116_ACTUAL_PG16_NOT_VERIFIED
    run="$(jq -er '[.workflow_runs[]|select(.path==".github/workflows/phase5b-conditional-post-commission.yml")|.id]|if length==1 then .[0] else error("conditional POST run") end' <<<"$j")"
    jobs="$(gh api "repos/$repo/actions/runs/$run/jobs?per_page=100")"
    target_986_commission_jobs_ok "$jobs" "$head" "$run" || hold CONDITIONAL_POST_OFFLINE_SCOPE_NOT_VERIFIED
    if [[ "$TARGET_PR" == 987 ]];then
     target_987_ci_ok "$j" "$head" || hold EXACT_987_CI_PATHS
     target_987_tree_ok "$head" || hold EXACT_987_TESTED_TREE
    fi
   fi
  elif [[ "$TARGET_PR" == 989 ]];then
   # Retain the prior explicit job-level callback/PG16/protected-POST checks, not just a green workflow count.
   target_989_ci_ok "$j" "$head" || hold EXACT_SUCCESSOR_CI_PATHS
   local run jobs
   run="$(jq -er '[.workflow_runs[]|select(.path==".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml")|.id]|if length==1 then .[0] else error("callback run") end' <<<"$j")"
   jobs="$(gh api "repos/$repo/actions/runs/$run/jobs?per_page=100")"
   target_981_callback_jobs_ok "$jobs" "$head" || hold CALLBACK_REFUSAL_NOT_VERIFIED
   run="$(jq -er '[.workflow_runs[]|select(.path==".github/workflows/phase7-durable-derived-bundle-disposable-pg16.yml")|.id]|if length==1 then .[0] else error("durable PG16 run") end' <<<"$j")"
   jobs="$(gh api "repos/$repo/actions/runs/$run/jobs?per_page=100")"
   target_986_pg16_jobs_ok "$jobs" "$head" "$run" || hold V0116_ACTUAL_PG16_NOT_VERIFIED
   run="$(jq -er '[.workflow_runs[]|select(.path==".github/workflows/phase5b-conditional-post-commission.yml")|.id]|if length==1 then .[0] else error("conditional POST run") end' <<<"$j")"
   jobs="$(gh api "repos/$repo/actions/runs/$run/jobs?per_page=100")"
   target_986_commission_jobs_ok "$jobs" "$head" "$run" || hold CONDITIONAL_POST_OFFLINE_SCOPE_NOT_VERIFIED
  elif [[ "$TARGET_PR" == 990 ]];then
   if [[ ! -f "$TMP/day8-ci.jq" ]];then
    local meta
    meta="$(gh api "repos/$R/contents/review-tools/phase5b_day8_offline_ci.jq?ref=$head")" || hold EXACT_990_CI_FILTER_UNAVAILABLE
    jq -er 'select(.type=="file" and .encoding=="base64")|.content' <<<"$meta" | base64 --decode > "$TMP/day8-ci.jq"
    [[ "$(git hash-object "$TMP/day8-ci.jq")" == "$(jq -er .sha <<<"$meta")" ]] || hold EXACT_990_CI_FILTER_HASH
   fi
   target_990_ci_ok "$j" "$head" "$TMP/day8-ci.jq" || hold EXACT_990_MANDATORY_CI_PATHS
   local run jobs attempt
   run="$(jq -er '[.workflow_runs[]|select(.path==".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml")|.id]|if length==1 then .[0] else error("callback run") end' <<<"$j")"
   attempt="$(jq -er --argjson run "$run" '.workflow_runs[]|select(.id==$run)|.run_attempt' <<<"$j")"
   jobs="$(gh api "repos/$repo/actions/runs/$run/attempts/$attempt/jobs?per_page=100")"
   target_990_job_ok "$jobs" "$head" "$run" "$attempt" verify-offline-reviewed-receiver-build "Build reviewed callback-only binary without provider or production credentials" || hold ACTUAL_V6_BUILD_REQUIRED
   run="$(jq -er '[.workflow_runs[]|select(.path==".github/workflows/phase5b-source-diagnostics-offline.yml")|.id]|if length==1 then .[0] else error("migration run") end' <<<"$j")"
   attempt="$(jq -er --argjson run "$run" '.workflow_runs[]|select(.id==$run)|.run_attempt' <<<"$j")"
   jobs="$(gh api "repos/$repo/actions/runs/$run/attempts/$attempt/jobs?per_page=100")"
   target_990_job_ok "$jobs" "$head" "$run" "$attempt" conditional-query-owner-real-pg16 "Run npx --no-install tsx --test tests/phase5b_conditional_query_scope_real_pg16_v39.mjs" || hold ACTUAL_MIGRATION_PG16_REQUIRED
   target_990_job_ok "$jobs" "$head" "$run" "$attempt" fixed-metadata-only "Full offline suite on exact clean recovery commit" || hold EXACT_OFFLINE_REQUIRED
  elif [[ "$TARGET_PR" == 980 ]];then
   target_980_ci_ok "$j" "$head" || hold MANDATORY_980_CI_MISSING
  else
   target_only_ci_ok "$j" "$head" || hold MANDATORY_CI_MISSING
  fi
 elif [[ "$repo" == "$R" ]];then
  jq -e '([.workflow_runs[].name] as $n | ["V3.9 Offline Safety","Phase5B source diagnostics offline tests","Phase5B conditional T24 existing witness path real PG16 (NO paid)","Phase5 V0091 genuine-source-to-V0087 scoped enrollment PG16 (NO PROVIDER)","Phase5B exact executable successor compatibility","Phase5B Phase7 actual role executable admission"] | all(. as $x|$n|index($x)!=null))' <<<"$j" >/dev/null || hold MANDATORY_CI_MISSING
 fi
 if [[ "$MODE" == VERIFY_EXACT_MERGED_PAUSED_TARGET_986_READONLY || "$MODE" == VERIFY_EXACT_MERGED_PAUSED_TARGET_987_READONLY || "$MODE" == VERIFY_PAUSED_DAY8_SUCCESSOR_BINDINGS_READONLY ]];then
  echo "EXACT_CI_PASS repo=$repo head=$head count=$(jq -r .total_count <<<"$j")" >&2
 else
  echo "EXACT_CI_PASS repo=$repo head=$head count=$(jq -r .total_count <<<"$j")"
 fi
}
merge_exact(){
 local repo="$1" num="$2" old="$3" head="$4" j
 [[ "$(statecheck "$repo" "$num" "$old" "$head")" == OPEN ]] || return 0
 j="$(pr "$repo" "$num")"
 if [[ "$num" == 990 ]];then
  # GitHub enforces its native branch requirements at merge. The local
  # exact-head scope must still pass, but unrelated rollup entries are
  # not extra local requirements.
  jq -e '.mergeable=="MERGEABLE" and (.statusCheckRollup|length)>0' <<<"$j" >/dev/null || hold CHECK_ROLLUP
  local currentCi
  currentCi="$(gh api "repos/$repo/actions/runs?head_sha=$head&event=pull_request&per_page=100")" || hold EXACT_990_MANDATORY_CI_PATHS
  target_990_ci_ok "$currentCi" "$head" "$TMP/day8-ci.jq" || hold EXACT_990_MANDATORY_CI_PATHS
 else
 jq -e '.mergeable=="MERGEABLE" and (.statusCheckRollup|length)>0 and all(.statusCheckRollup[];.status=="COMPLETED" and (.conclusion=="SUCCESS" or .conclusion=="SKIPPED" or .conclusion=="NEUTRAL"))' <<<"$j" >/dev/null || hold CHECK_ROLLUP
 fi
 if [[ "$num" == 990 ]];then
  # No automated draft promotion (may consume Codex quota); no self approval.
  [[ "$(jq -r .isDraft <<<"$j")" == false ]] || hold EXACT_990_DRAFT_NO_AUTO_REVIEW
  target_990_release_authority_ok "$head" || hold EXACT_990_RELEASE_AUTHORITY_REQUIRED
 else
  # Draft promotion stays an explicit owner action after the review-config check.
  [[ "$(jq -r .isDraft <<<"$j")" == false ]] || hold DRAFT_REQUIRES_OWNER_REVIEW_CONFIG_CHECK_AND_EXPLICIT_PROMOTION
 fi
 local method
 if [[ "$(gh api "repos/$repo" --jq .allow_merge_commit)" == true ]];then method=--merge
 elif [[ "$TARGET_PR" != 987 && "$TARGET_PR" != 990 && "$(gh api "repos/$repo" --jq .allow_squash_merge)" == true ]];then method=--squash
 else hold NO_REVIEWED_MERGE_METHOD;fi
 # Metadata reads may consume the original time margin. Draft promotion occurs
 # before this owner-only script, after its separate review-config check.
 # For #980, recertify quiet and fresh evidence at the final merge boundary.
 if [[ "$repo" == "$R" && ( "$num" == 980 || "$num" == 981 || "$num" == 982 || "$num" == 983 || "$num" == 984 || "$num" == 985 || "$num" == 986 || "$num" == 987 ) ]];then
  all_main_quiet || hold ACTIVE_NO_CANCEL
  if [[ "$ROUTE_MODE" == PAUSED ]];then
   if [[ "$num" == 987 ]];then
    prewindow_fence_time "$(date -u +%s)" || hold ORIGINAL_FENCE_WINDOW_UNSAFE
    node "$TMP/prewindow-fence.mjs" "$OLD" > "$TMP/prewindow-fence.json" || hold PRIOR_PILOT_FENCE_EVIDENCE
    node "$TMP/funnel.cjs" > "$TMP/funnel"
    cutover_pre_tasks_ok "$(cat "$TMP/funnel")" || hold STOP_OR_UNSETTLED_PRE_TASKS
    funnel_observed="$(jq -ser '.[]|select(.status=="P6_SOURCE_RESERVATION_AND_STOP_READONLY")|.at' "$TMP/funnel")"
   fi
   verify_paused "$OLD"
   all_main_quiet || hold ACTIVE_NO_CANCEL
   fresh_paused_cutover "$(cat "$TMP/paused")" "$funnel_observed" "$OLD" "$ROLD" || hold FINAL_PAUSED_EVIDENCE_STALE_OR_ACTIVE
   if [[ "$num" == 987 ]];then
    prewindow_fence_receipt_ok "$(cat "$TMP/prewindow-fence.json")" "$OLD" "$(date -u +%s)" || hold PRIOR_PILOT_FENCE_STALE
    target_987_tree_ok "$head" || hold EXACT_987_TESTED_TREE
    [[ "$(main "$R")" == "$OLD" ]] || hold BASE_DRIFT
    all_main_quiet || hold ACTIVE_NO_CANCEL
    prewindow_fence_receipt_ok "$(cat "$TMP/prewindow-fence.json")" "$OLD" "$(date -u +%s)" || hold PRIOR_PILOT_FENCE_STALE
    cat "$TMP/prewindow-fence.json"
   fi
  else
   fresh_980_gap "$(cat "$TMP/census")" "$funnel_observed" || hold FINAL_MERGE_EVIDENCE_STALE_OR_GAP
  fi
 fi
 if [[ "$repo" == "$R" && "$num" == 989 ]];then
  all_main_quiet || hold ACTIVE_NO_CANCEL
  verify_paused "$OLD"
  all_main_quiet || hold ACTIVE_NO_CANCEL
  fresh_paused_cutover "$(cat "$TMP/paused")" "$funnel_observed" "$OLD" "$ROLD" || hold FINAL_PAUSED_EVIDENCE_STALE_OR_ACTIVE
 fi
 if [[ "$repo" == "$R" && "$num" == 990 ]];then
  target_990_release_authority_ok "$head" || hold EXACT_990_RELEASE_AUTHORITY_REQUIRED
  all_main_quiet || hold ACTIVE_NO_CANCEL
  prewindow_fence_time "$(date -u +%s)" || hold ORIGINAL_FENCE_WINDOW_UNSAFE
  node "$TMP/prewindow-fence.mjs" "$OLD" > "$TMP/prewindow-fence.json" || hold PRIOR_PILOT_FENCE_EVIDENCE
  node "$TMP/funnel.cjs" > "$TMP/funnel"
  cutover_pre_tasks_ok "$(cat "$TMP/funnel")" || hold STOP_OR_UNSETTLED_PRE_TASKS
  funnel_observed="$(jq -ser '.[]|select(.status=="P6_SOURCE_RESERVATION_AND_STOP_READONLY")|.at' "$TMP/funnel")"
  verify_paused "$OLD"
  all_main_quiet || hold ACTIVE_NO_CANCEL
  fresh_paused_cutover "$(cat "$TMP/paused")" "$funnel_observed" "$OLD" "$ROLD" || hold FINAL_PAUSED_EVIDENCE_STALE_OR_ACTIVE
  prewindow_fence_receipt_ok "$(cat "$TMP/prewindow-fence.json")" "$OLD" "$(date -u +%s)" || hold PRIOR_PILOT_FENCE_STALE
 fi
 gh pr merge "$num" -R "$repo" "$method" --match-head-commit "$head"
 [[ "$(statecheck "$repo" "$num" "$old" "$head")" == MERGED ]] || hold MERGE_NOT_PROVEN
}
pin(){
 local repo="$1" key="$2" old="$3" new="$4";shift 4
 local x e
 x="$(v "$repo" "$key")";[[ "$x" == "$old" || "$x" == "$new" ]] || hold UNEXPECTED_REPO_PIN
 if [[ "$x" != "$new" ]];then gh variable set "$key" -R "$repo" --body "$new";fi
 for e in "$@";do
  local j
  j="$(vars "$repo" "$e")" || hold VARIABLE_LIST_UNVERIFIED
  x="$(value "$j" "$key")" || hold VARIABLE_VALUE_UNVERIFIED
  if [[ "$x" == __ABSENT__ ]];then continue;fi
  [[ "$x" == "$old" || "$x" == "$new" ]] || hold UNEXPECTED_ENV_PIN
  if [[ "$x" != "$new" ]];then gh variable set "$key" -R "$repo" --env "$e" --body "$new";fi
 done
 guard "$repo" "$key" "$new" "$@"
}

# BEGIN SOURCE ONLY TESTED GUARDS
# Exact paths, not dynamic run-name or a minimum count alone.
target_only_ci_ok(){
 local j="$1" h="$2"
 jq -e --arg h "$h" '
 .total_count<=100 and (.workflow_runs|length)==.total_count and .total_count>=12 and
 all(.workflow_runs[];.head_sha==$h and .status=="completed" and .conclusion=="success" and .run_attempt==1) and
 ([.workflow_runs[].path] as $p | [
 ".github/workflows/v39-phase0-offline.yml",
 ".github/workflows/phase5b-source-diagnostics-offline.yml",
 ".github/workflows/phase5b-phase7-role-successor.yml",
 ".github/workflows/phase5b-runtime-successor-compatibility.yml",
 ".github/workflows/phase5-one-signed-future-post-v0083-main-manual.yml",
 ".github/workflows/phase6-source-existing-p5-child-admission-offline-no-provider.yml",
 ".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml",
 ".github/workflows/phase5-public-frozen-private-flight-packet-leak-guard.yml",
 ".github/workflows/phase5-actual-source-native-flight-candidates-readonly-manual.yml",
 ".github/workflows/phase2g-yssy-p25-published-identity-readonly.yml",
 ".github/workflows/phase2g-yssy-p25-release-no-provider-ci.yml",
 ".github/workflows/phase2g-yssy-p25-release-postgres-ci.yml"
 ] | all(. as $x|$p|index($x)!=null))' <<<"$j" >/dev/null
}
# #980 adds real policy custody/redirect regressions: require their exact
# workflow paths in addition to the proven #979 set.
target_980_ci_ok(){
 local j="$1" h="$2"
 target_only_ci_ok "$j" "$h" &&
 jq -e '([.workflow_runs[].path] as $p | [
 ".github/workflows/phase6-private-later-enrollment.yml",
 ".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml",
 ".github/workflows/phase5-github-fids-source-release-guard-offline.yml",
 ".github/workflows/phase5-cd-github-one-queued-t24-witness-main-manual.yml",
 ".github/workflows/phase5-source-login-and-manual-owner-disposable-pg16.yml",
 ".github/workflows/phase5-v0080-github-runtime-prearm-real-pg16.yml",
 ".github/workflows/phase5-amendment-c-segmented-day-stage6-stage8-offline.yml",
 ".github/workflows/phase3-gate4-owned-handoff-ci.yml",
 ".github/workflows/phase5-v0082-atomic-segmented-day-pg16-no-provider.yml",
 ".github/workflows/phase5-stage9-v0079-db-prepare-offline.yml",
 ".github/workflows/phase5-stage8-v0079-daily-prepare-proposals-offline.yml"
 ] | all(. as $x|$p|index($x)!=null))' <<<"$j" >/dev/null
}
# #981: all prior workflow paths plus actual T24 witness, queue and endpoint
# acceptance. No absent, failed or retried workflow is accepted.
target_981_ci_ok(){
 local j="$1" h="$2"
 target_980_ci_ok "$j" "$h" &&
 jq -e '([.workflow_runs[].path] as $p | [
 ".github/workflows/phase5b-conditional-t24-witness-pg16.yml",
 ".github/workflows/phase5-v0088-real-queue-stage14-disposable-pg16.yml",
 ".github/workflows/phase5-v0091-source-bound-registration-disposable-pg16.yml",
 ".github/workflows/phase5-amendment-e-endpoint-evidence-review-offline.yml",
 ".github/workflows/phase6-admission-diagnostics-offline.yml",
 ".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml"
 ] | all(. as $x|($p|map(select(.==$x))|length)==1))' <<<"$j" >/dev/null
}
# #985 changes PRE writer compatibility, durable Packet B and the seven-category
# budget readback. These actual PG16 checks must be present, not merely replaced
# by an equal number of unrelated successful workflows.
target_985_ci_ok(){
 local j="$1" h="$2"
 target_981_ci_ok "$j" "$h" &&
 jq -e '([.workflow_runs[].path] as $p | [
 ".github/workflows/phase7-inert-storage-disposable-pg16.yml",
 ".github/workflows/phase7-durable-derived-bundle-disposable-pg16.yml",
 ".github/workflows/phase5-v0083-five-rest-category-atomic-pg16-no-provider.yml"
 ] | all(. as $x|($p|map(select(.==$x))|length)==1))' <<<"$j" >/dev/null
}
# #986 must prove the genuine new V0116 PG16 job and the separately scoped
# conditional POST offline producer. Skipped protected jobs never count as
# commissioning or paid execution on a pull-request check.
target_986_ci_ok(){
 local j="$1" h="$2"
 target_985_ci_ok "$j" "$h" &&
 jq -e '[.workflow_runs[]|select(.path==".github/workflows/phase5b-conditional-post-commission.yml")]|length==1' <<<"$j" >/dev/null
}
target_986_pg16_jobs_ok(){
 local j="$1" h="$2" run="$3"
 jq -e --arg h "$h" --argjson run "$run" '
 .total_count==2 and (.jobs|length)==2 and
 ([.jobs[].name]|sort)==["conditional-v0116-owner-real-pg16","disposable-only"] and
 all(.jobs[];.head_sha==$h and .run_id==$run and .run_attempt==1 and .status=="completed" and .conclusion=="success") and
 ([.jobs[]|select(.name=="conditional-v0116-owner-real-pg16")|.steps[]|
   select(.name=="Actual nonsuperuser V0116 install, rollback, readback, ACL and expiry")|.conclusion]==["success"])
 ' <<<"$j" >/dev/null
}
target_986_commission_jobs_ok(){
 local j="$1" h="$2" run="$3"
 jq -e --arg h "$h" --argjson run "$run" '
 .total_count==3 and (.jobs|length)==3 and
 ([.jobs[].name]|sort)==["conditional-post-offline-contract","publish-one-conditional-post","verify-conditional-post-commission"] and
 all(.jobs[];.head_sha==$h and .run_id==$run and .run_attempt==1 and .status=="completed") and
 all(.jobs[]|select(.name!="conditional-post-offline-contract");.conclusion=="skipped" and (.steps==null or .steps==[])) and
 ([.jobs[]|select(.name=="conditional-post-offline-contract")|.conclusion]==["success"]) and
 ([.jobs[]|select(.name=="conditional-post-offline-contract")|.steps[]|
   select(.name=="Conditional producer signatures clocks scope and workflow contracts")|.conclusion]==["success"])
 ' <<<"$j" >/dev/null
}
target_981_callback_jobs_ok(){
 local j="$1" h="$2"
 jq -e --arg h "$h" '
 .total_count==1 and (.jobs|length)==1 and
 .jobs[0].head_sha==$h and .jobs[0].name=="verify-offline-reviewed-receiver-build" and
 .jobs[0].status=="completed" and .jobs[0].conclusion=="success" and
 ([.jobs[0].steps[]|select(.name=="Prove source-equivalent callback-only build and historical constraints")|.conclusion]==["success"]) and
 ([.jobs[0].steps[]|select(.name=="Explicit worker-only callback admission or exact reviewed source")|.conclusion]==["success"]) and
 ([.jobs[0].steps[]|select(.name=="Build reviewed callback-only binary without provider or production credentials")|.conclusion]==["skipped"])
 ' <<<"$j" >/dev/null
}
# Exact successor #987: same existing release gates, all 34 exact CI paths.
target_987_ci_ok(){
 local j="$1" h="$2"
 jq -e --arg h "$h" --argjson paths '[".github/workflows/phase2g-yssy-p25-published-identity-readonly.yml",".github/workflows/phase2g-yssy-p25-release-no-provider-ci.yml",".github/workflows/phase2g-yssy-p25-release-postgres-ci.yml",".github/workflows/phase3-gate4-owned-handoff-ci.yml",".github/workflows/phase5-actual-source-native-flight-candidates-readonly-manual.yml",".github/workflows/phase5-amendment-c-segmented-day-stage6-stage8-offline.yml",".github/workflows/phase5-amendment-e-endpoint-evidence-review-offline.yml",".github/workflows/phase5-cd-github-one-queued-t24-witness-main-manual.yml",".github/workflows/phase5-github-fids-source-release-guard-offline.yml",".github/workflows/phase5-one-signed-future-post-v0083-main-manual.yml",".github/workflows/phase5-public-frozen-private-flight-packet-leak-guard.yml",".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml",".github/workflows/phase5-source-login-and-manual-owner-disposable-pg16.yml",".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml",".github/workflows/phase5-stage8-v0079-daily-prepare-proposals-offline.yml",".github/workflows/phase5-stage9-v0079-db-prepare-offline.yml",".github/workflows/phase5-v0080-github-runtime-prearm-real-pg16.yml",".github/workflows/phase5-v0082-atomic-segmented-day-pg16-no-provider.yml",".github/workflows/phase5-v0083-five-rest-category-atomic-pg16-no-provider.yml",".github/workflows/phase5-v0088-real-queue-stage14-disposable-pg16.yml",".github/workflows/phase5-v0089-guard-owner-disposable-pg16.yml",".github/workflows/phase5-v0091-source-bound-registration-disposable-pg16.yml",".github/workflows/phase5b-conditional-post-commission.yml",".github/workflows/phase5b-conditional-t24-witness-pg16.yml",".github/workflows/phase5b-phase7-role-successor.yml",".github/workflows/phase5b-runtime-successor-compatibility.yml",".github/workflows/phase5b-source-diagnostics-offline.yml",".github/workflows/phase6-admission-diagnostics-offline.yml",".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml",".github/workflows/phase6-private-later-enrollment.yml",".github/workflows/phase6-source-existing-p5-child-admission-offline-no-provider.yml",".github/workflows/phase7-durable-derived-bundle-disposable-pg16.yml",".github/workflows/phase7-inert-storage-disposable-pg16.yml",".github/workflows/v39-phase0-offline.yml"]' '
 .total_count==($paths|length) and (.workflow_runs|length)==($paths|length) and
 ([.workflow_runs[].path]|sort)==($paths|sort) and
 all(.workflow_runs[];.head_sha==$h and .event=="pull_request" and .status=="completed" and .conclusion=="success" and .run_attempt==1)
 ' <<<"$j" >/dev/null
}
target_987_tree_ok(){
 local h="$1" p m c t
 p="$(gh api "repos/$R/pulls/987")" || return 1
 jq -e --arg h "$h" --arg old "$OLD" --arg r "$R" '
 .number==987 and .head.sha==$h and .head.repo.full_name==$r and .base.ref=="main" and .base.repo.full_name==$r and
 (.state=="open" or (.state=="closed" and .merged==true)) and
 (if .state=="open" then .base.sha==$old else true end) and (.merge_commit_sha|test("^[a-f0-9]{40}$"))
 ' <<<"$p" >/dev/null || return 1
 m="$(jq -er .merge_commit_sha <<<"$p")" || return 1
 c="$(gh api "repos/$R/git/commits/$m")" || return 1
 t="$(tree "$R" "$h")" || return 1
 jq -e --arg h "$h" --arg old "$OLD" --arg t "$t" '.tree.sha==$t and (.parents|length)==2 and .parents[0].sha==$old and .parents[1].sha==$h' <<<"$c" >/dev/null
}
target_989_ci_ok(){
 local j="$1" h="$2"
 target_987_ci_ok "$j" "$h"
}
target_989_candidate_ok(){
 local h="$1" p
 p="$(gh api "repos/$R/pulls/989")" || return 1
 jq -e --arg h "$h" --arg base "$SUCCESSOR_BASE" --arg r "$R" '
  .number==989 and .state=="open" and .merged==false and
  .head.sha==$h and .head.repo.full_name==$r and
  .base.ref=="main" and .base.sha==$base and .base.repo.full_name==$r
 ' <<<"$p" >/dev/null && [[ "$(main "$R")" == "$SUCCESSOR_BASE" ]]
}
target_989_tree_ok(){
 local h="$1" expected_main="${2:-}" p m t c
 [[ -n "$expected_main" ]] || expected_main="$(main "$R")" || return 1
 p="$(gh api "repos/$R/pulls/989")" || return 1
 jq -e --arg h "$h" --arg r "$R" '
  .number==989 and .head.sha==$h and .head.repo.full_name==$r and .base.ref=="main" and .base.repo.full_name==$r and
  .state=="closed" and .merged==true and (.merge_commit_sha|test("^[a-f0-9]{40}$"))
 ' <<<"$p" >/dev/null || return 1
 m="$(jq -er .merge_commit_sha <<<"$p")" || return 1
 [[ "$m" == "$expected_main" ]] || return 1
 c="$(gh api "repos/$R/git/commits/$m")" || return 1
 t="$(tree "$R" "$h")" || return 1
 jq -e --arg h "$h" --arg base "$SUCCESSOR_BASE" --arg t "$t" \
  '.tree.sha==$t and (.parents|length)==2 and .parents[0].sha==$base and .parents[1].sha==$h' <<<"$c" >/dev/null
}
# #990: one authenticated applicable offline scope, shared by the owner steps.
target_990_ci_ok(){
 local j="$1" h="$2" filter="$3"
 jq -e --arg h "$h" -f "$filter" <<<"$j" >/dev/null
}
target_990_job_ok(){
 local j="$1" h="$2" run="$3" attempt="$4" name="$5" step="$6"
 jq -e --arg h "$h" --argjson run "$run" --argjson attempt "$attempt" --arg n "$name" --arg s "$step" '
  (.jobs|length)==.total_count and .total_count>0 and .total_count<=100 and
  ([.jobs[]|select(.name==$n)]|length)==1 and
  (.jobs[]|select(.name==$n)|.head_sha==$h and .run_id==$run and .run_attempt==$attempt and ($attempt|type)=="number" and $attempt>=1 and $attempt==($attempt|floor) and .status=="completed" and .conclusion=="success" and
   ([.steps[]|select(.name==$s and .status=="completed" and .conclusion=="success")]|length)==1)' <<<"$j" >/dev/null
}
target_990_review_ok(){
 local h="$1" p reviews
 p="$(gh api "repos/$R/pulls/990")" || return 1
 jq -e --arg h "$h" --arg r "$R" '.number==990 and .head.sha==$h and .head.repo.full_name==$r and .base.ref=="main" and .base.repo.full_name==$r and (.user.login|type=="string")' <<<"$p" >/dev/null || return 1
 reviews="$(gh api --paginate --slurp "repos/$R/pulls/990/reviews?per_page=100")" || return 1
 jq -e --arg h "$h" --arg author "$(jq -r .user.login <<<"$p")" '
  type=="array" and all(.[];type=="array") and
  ([.[][]|select(.state=="APPROVED" or .state=="CHANGES_REQUESTED" or .state=="DISMISSED")]|sort_by(.id)|group_by(.user.login)|map(last)) as $latest |
  any($latest[];.state=="APPROVED" and .commit_id==$h and .user.type=="User" and .user.login!=$author and .user.login!="HKcode22")' <<<"$reviews" >/dev/null
}
# Explicit owner approval is not an independent review. All hosted paid
# authority variables must be absent in both scopes in owner-only mode.
target_990_owner_pr_ok(){
 local p="$1" h="$2" actor="$3"
 [[ "$actor" == HKcode22 ]] || return 1
 jq -e --arg h "$h" --arg r "$R" '
  .number==990 and .head.sha==$h and .head.repo.full_name==$r and
  .base.ref=="main" and .base.repo.full_name==$r and .user.login=="HKcode22" and
  ((.state=="open" and .merged==false) or (.state=="closed" and .merged==true))' <<<"$p" >/dev/null
}
target_990_owner_disarmed_ok(){
 local rows="$1"
 jq -e 'type=="array" and all(.[];(.name|type)=="string") and
  all(.[]; .name as $n | (["P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA","P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA","P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256","P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED","P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM"]|index($n))==null)' <<<"$rows" >/dev/null
}
target_990_release_authority_ok(){
 local h="$1" p actor rows scope
 if [[ "$OWNER_NONPAID" != 1 ]];then target_990_review_ok "$h";return;fi
 [[ "$TARGET_PR" == 990 && "$ROUTE_MODE" == PAUSED ]] || return 1
 p="$(gh api "repos/$R/pulls/990")" || return 1
 actor="$(gh api user --jq .login)" || return 1
 target_990_owner_pr_ok "$p" "$h" "$actor" || return 1
 for scope in repo "$ENV";do
  rows="$(vars "$R" "$scope")" || return 1
  target_990_owner_disarmed_ok "$rows" || return 1
 done
}
target_990_tree_ok(){
 local h="$1" m="$2" p c t
 p="$(gh api "repos/$R/pulls/990")" || return 1
 jq -e --arg h "$h" --arg m "$m" --arg r "$R" '.number==990 and .state=="closed" and .merged==true and .head.sha==$h and .merge_commit_sha==$m and .base.ref=="main" and .head.repo.full_name==$r and .base.repo.full_name==$r' <<<"$p" >/dev/null || return 1
 c="$(gh api "repos/$R/git/commits/$m")" || return 1
 t="$(tree "$R" "$h")" || return 1
 jq -e --arg h "$h" --arg m "$m" --arg b "$OLD" --arg t "$t" '.sha==$m and .tree.sha==$t and (.parents|length)==2 and .parents[0].sha==$b and .parents[1].sha==$h' <<<"$c" >/dev/null
}
# Same original clock intervals as the independently clocked PG/GH reader.
prewindow_fence_time(){
 local n="$1" a b c d
 [[ "$n" =~ ^[0-9]+$ ]] || return 1
 a="$(date -u -d 2026-11-29T20:05:00Z +%s)" || return 1
 b="$(date -u -d 2026-11-30T08:10:00Z +%s)" || return 1
 c="$(date -u -d 2026-11-30T22:25:00Z +%s)" || return 1
 d="$(date -u -d 2026-12-01T15:50:00Z +%s)" || return 1
 (( (n>=a && n<b) || (n>=c && n<d) ))
}
prewindow_fence_receipt_ok(){
 local j="$1" h="$2" now="$3" observed db
 prewindow_fence_time "$now" || return 1
 jq -e --arg h "$h" '
 .schema=="v39.phase5b.prewindow-fence-readback.v1" and
 .status=="NO_PRIOR_PILOT_CONSUMPTION_OBSERVED_PREWINDOW_FENCE_REQUIRED" and .reviewedMainSha==$h and
 .databaseReadOnly==true and .providerCalls==0 and .databaseWrites==0 and .workflowDispatches==0 and .variableWrites==0 and
 .oldProcessTerminationProven==false and .oldCustodyRestored==false and .priorPaidAttemptInferredAbsentOutsideScope==false and .phase6PaidGo==false and
 (.counts|keys)==["originals","other_attempts","prearms","prepared","private_indexes","private_packets","source_attempts","unresolved_stops"] and
 all(.counts[];.==0) and (.actorOnlyRunIds|type)=="array" and
 (.actorOnlyRunIds|unique|length)==(.actorOnlyRunIds|length) and all(.actorOnlyRunIds[];type=="number" and .>0 and .==floor)
 ' <<<"$j" >/dev/null || return 1
 observed="$(jq -er .observedAtUtc <<<"$j")" || return 1
 db="$(jq -er .databaseObservedAtUtc <<<"$j")" || return 1
 observed="$(date -u -d "$observed" +%s)" || return 1
 db="$(date -u -d "$db" +%s)" || return 1
 prewindow_fence_time "$observed" && prewindow_fence_time "$db" && (( now>=observed && observed>=db && now-db<=60 ))
}
# Check all explicit scopes before the first mutation, not while partially
# converging a release. An absent environment override inherits.
pin_candidates_ok(){
 local repo="$1" key="$2" old="$3" new="$4" x e j;shift 4
 x="$(v "$repo" "$key")" || return 3
 [[ "$x" == "$old" || "$x" == "$new" ]] || return 4
 for e in "$@";do
  j="$(vars "$repo" "$e")" || return 3
  x="$(value "$j" "$key")" || return 3
  [[ "$x" == __ABSENT__ || "$x" == "$old" || "$x" == "$new" ]] || return 4
 done
}
target_980_pins_ok(){
 local old="$1" new="$2" k
 pin_candidates_ok "$R" P6_PHASE5B_RUNTIME_EXECUTABLE_SHA "${RUNTIME_OLD:-$old}" "$new" "$ENV" || return 1
 for k in P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA P7_EXPIRY_APPROVED_MAIN_SHA;do
  pin_candidates_ok "$R" "$k" "$old" "$new" "$ENV" || return 1
 done
 pin_candidates_ok "$L" TRAVNR_APPROVED_TARGET_MAIN_SHA "$old" "$new" travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal
}
# Database time, not runner wall clock, determines the prospective no-cutover gap.
# 90-minute stored prearm + 40-minute deployment reserve. Open due work is fatal.
gap_ok(){
 local j="$1"
 jq -e '
 .status=="SIGNED_CALENDAR_PREPARED_QUERY_AND_SPLIT_COUNTS_READONLY" and
 .calendarDays==31 and .providerCalls==0 and .databaseWrites==0 and
 (.observedAtUtc|type=="string") and
 ([.cells[]|select(.status=="PREPARED_DENOMINATOR_OBSERVED")]|length)>0 and
 ([.cells[]|select(.open_unreserved!=null)|.open_unreserved]|add)==0 and
 ([.cells[]|select(.future_unreserved!=null)|.future_unreserved]|add)>0 and
 ([.cells[]|select(.future_unreserved!=null and .future_unreserved>0)|.next_planned_utc] as $t |
   ($t|length)>0 and all($t[];type=="string") and
   (($t|min|sub("\\.[0-9]+Z$";"Z")|fromdateiso8601)-(.observedAtUtc|sub("\\.[0-9]+Z$";"Z")|fromdateiso8601))>=7800)
 ' <<<"$j" >/dev/null
}
quiet_endpoint(){
 local endpoint="$1" state q n
 for state in queued in_progress waiting requested pending;do
  q="$(gh api "repos/$endpoint?branch=main&status=$state&per_page=1")" || return 3
  n="$(jq -er '.total_count|select(type=="number" and .>=0 and .==floor)' <<<"$q")" || return 3
  [[ "$n" == 0 ]] || return 4
 done
}
all_main_quiet(){
 quiet_endpoint "$R/actions/runs" || return "$?"
 quiet_endpoint "$L/actions/runs"
}
# A target-main push CI triggered by our merge is offline and must not
# block the independent relay cutover. Still drain every prior operational
# parent/child/retention lane (same scope as the earlier tested procedure).
relay_stage_quiet(){
 local wf
 quiet_endpoint "$L/actions/runs" || return "$?"
 for wf in phase5-source-upcoming-queue-main-scheduled-readonly.yml phase6-rolling-controller-bounded-session.yml phase5-one-signed-day-source-child-dispatch.yml phase5-one-signed-future-post-v0083-main-manual.yml phase5-primary-fids-expiry-no-provider.yml;do
  quiet_endpoint "$R/actions/workflows/$wf/runs" || return "$?"
 done
}
wait_all_quiet(){
 local fn="${1:-all_main_quiet}" i rc
 [[ "$fn" == all_main_quiet || "$fn" == relay_stage_quiet ]] || hold INVALID_QUIET_SCOPE
 for ((i=1;i<=12;i++));do
  if "$fn";then return 0;else rc=$?;fi
  [[ "$rc" == 4 ]] || hold ACTIVE_STATUS_UNVERIFIED
  [[ "$i" != 12 ]] || hold ACTIVE_NO_CANCEL
  sleep 10
 done
}
# The durable queue retains terminal history; requiring an empty table
# would prohibit every future safe deployment after the first genuine PRE.
# Ordinary/source-enabled releases retain the strict historical custody
# predicate. A verified paused code-only cutover may preserve terminal,
# isolated QUARANTINED history with elapsed cutoff and lease, including a
# still-live source with independently unchanged expiry. This is not replay,
# write-outcome proof, source use, or permission to extend source retention.
cutover_pre_tasks_ok(){
 local j="$1" disposition="${2:-STRICT}"
 [[ "$disposition" == STRICT || "$disposition" == PAUSED_CODE_ONLY ]] || return 1
 jq -es --arg disposition "$disposition" '
  ([.[]|select(.status=="P6_SOURCE_RESERVATION_AND_STOP_READONLY")]) as $s |
  ([.[]|select(.status=="P6_PRIVATE_PACKET_AND_PRE_TASK_CUSTODY_READONLY")]) as $t |
  ($s|length)==1 and ($t|length)==1 and
  $s[0].unresolvedStops==0 and
  $s[0].providerCalls==0 and $s[0].productionWrites==0 and
  $t[0].providerCalls==0 and $t[0].productionWrites==0 and
  ($s[0].at|type=="string") and $s[0].at==$t[0].at and
  ($t[0].tasks|type=="array") and
  ([$t[0].tasks[]|[.horizon,.state]]|unique|length)==($t[0].tasks|length) and
  all($t[0].tasks[];
    (.horizon=="T-24h" or .horizon=="T-6h" or .horizon=="T-90m") and
    (.tasks|type=="number" and .>0 and .==floor) and
    (.tasks_with_snapshot_ref|type=="number" and .>=0 and .==floor) and
    (.linked_cutoff_safe_verified|type=="number" and .>=0 and .==floor) and
    ((.state=="VERIFIED_ON_TIME" and .tasks_with_snapshot_ref==.tasks and .linked_cutoff_safe_verified==.tasks) or
     (.state=="MISSED" and .tasks_with_snapshot_ref==0 and .linked_cutoff_safe_verified==0) or
     ($disposition=="PAUSED_CODE_ONLY" and .state=="QUARANTINED" and
      .tasks_with_snapshot_ref==0 and .linked_cutoff_safe_verified==0 and
      (.quarantined_expired_isolated|type=="number" and .>=0 and .==floor) and
      (if has("quarantined_live_source_isolated") then
        (.quarantined_live_source_isolated|type=="number" and .>=0 and .==floor)
       else true end) and
      (.quarantined_expired_isolated +
       (if has("quarantined_live_source_isolated") then .quarantined_live_source_isolated else 0 end))==.tasks)))
 ' <<<"$j" >/dev/null
}
# #980 final local wall clock is only a conservative freshness guard;
# the prospective schedule and initial gap remain bound to actual DB time.
fresh_980_gap(){
 local j="$1" task_at="$2" now observed task next
 gap_ok "$j" || return 1
 now="$(date -u +%s)" || return 1
 observed="$(jq -er '.observedAtUtc' <<<"$j")" || return 1
 observed="$(date -u -d "$observed" +%s)" || return 1
 task="$(date -u -d "$task_at" +%s)" || return 1
 next="$(jq -er '[.cells[]|select(.future_unreserved!=null and .future_unreserved>0)|.next_planned_utc]|min' <<<"$j")" || return 1
 next="$(date -u -d "$next" +%s)" || return 1
 [[ "$now" =~ ^[0-9]+$ && "$observed" =~ ^[0-9]+$ && "$task" =~ ^[0-9]+$ && "$next" =~ ^[0-9]+$ ]] || return 1
 (( now>=observed && now-observed<=60 && now>=task && now-task<=60 && next-now>=7800 ))
}
# I142/T138: a paused deployment needs fresh proven quiescence and reconciled
# tasks, not a new future paid slot. A flag alone is never drain evidence.
fresh_paused_cutover(){
 local j="$1" task_at="$2" main_sha="$3" relay_sha="$4" now observed task
 jq -e --arg m "$main_sha" --arg r "$relay_sha" '
  .schema=="v39.phase5b.scientific-pause-receipt.v1" and
  .status=="PAUSED_ADMISSIONS_AND_FUTURE_SOURCE_PUBLICATION_VERIFIED_READONLY" and
  .targetMainSha==$m and .relayMainSha==$r and
  .existingProtectedOverridesVerified==true and .retentionAndRuntimePinsPreserved==true and
  .publicationPauseScope=="FUTURE_SOURCE_DAY_PREPARATION_ONLY" and
  .drainState=="QUIESCENT" and (.activeAfter|type=="array" and length==0) and
  .snapshotOnly==true and .drainCompletionGuaranteed==false and
  .githubVariableWritesAttempted==0 and .githubVariableWritesConfirmed==0 and
  .githubDispatches==0 and .cancelledRuns==0 and .providerCalls==0 and .databaseWrites==0 and
  .policyBytesChanged==false and .phase6PaidGo==false and .automaticResume==false and
  (.observedAtUtc|type=="string")' <<<"$j" >/dev/null || return 1
 now="$(date -u +%s)" || return 1
 observed="$(jq -er .observedAtUtc <<<"$j")" || return 1
 observed="$(date -u -d "$observed" +%s)" || return 1
 task="$(date -u -d "$task_at" +%s)" || return 1
 [[ "$now" =~ ^[0-9]+$ && "$observed" =~ ^[0-9]+$ && "$task" =~ ^[0-9]+$ ]] || return 1
 (( now>=observed && now-observed<=60 && now>=task && now-task<=60 ))
}
# Already-merged recovery can have mixed old/new allowed pins. Read the actual
# route scopes independently before converging them; never re-enable SOURCE to
# satisfy a historical SOURCE_ONLY recovery command.
paused_routes_ok(){
 local endpoint pages key
 for endpoint in "repos/$R/actions/variables" "repos/$R/environments/$ENV/variables";do
  pages="$(gh api --paginate --slurp "$endpoint?per_page=100")" || return 3
  jq -e --arg scope "$endpoint" '
   type=="array" and length>0 and
   all(.[];(.variables|type)=="array" and (.total_count|type)=="number" and
     .total_count>=0 and .total_count==(.total_count|floor)) and
   (. as $p | [.[].variables[]] as $v |
    all($p[];.total_count==$p[0].total_count) and ($v|length)==$p[0].total_count and
    all($v[];(.name|type)=="string" and (.value|type)=="string") and
    ([$v[].name]|unique|length)==($v|length) and
    (["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED","P6_NONPAID_SOURCE_SCHEDULE_ENABLED"] |
      all(. as $k | [$v[]|select(.name==$k)|.value] |
        if ($scope|contains("/environments/")) then .==[] or .==["false"] else .==["false"] end)) and
    (["P5_AUTO_SOURCE_DISPATCH_ENABLED","P5_POST_AUTO_DISPATCH_ENABLED"] |
      all(. as $k | [$v[]|select(.name==$k)|.value] | .==[] or .==["false"])))
  ' <<<"$pages" >/dev/null || return 4
 done
}
# END SOURCE ONLY TESTED GUARDS
verify_paused(){
 bash "$TMP/pause.sh" VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION "$1" "$ROLD" > "$TMP/paused"
 jq -e '.status=="PAUSED_ADMISSIONS_AND_FUTURE_SOURCE_PUBLICATION_VERIFIED_READONLY"' "$TMP/paused" >/dev/null || hold PAUSED_READBACK_UNVERIFIED
}
verify_paused_recovery(){
 # Preserve the historical four-argument helper contract; only #989 has a split runtime predecessor.
 if [[ "$TARGET_PR" == 989 ]];then
  bash "$TMP/pause.sh" VERIFY_PAUSED_RECOVERY_INVARIANTS "$1" "$ROLD" "$OLD" "$RUNTIME_OLD" > "$TMP/paused-recovery"
 else
  bash "$TMP/pause.sh" VERIFY_PAUSED_RECOVERY_INVARIANTS "$1" "$ROLD" "$OLD" > "$TMP/paused-recovery"
 fi
 jq -e --arg m "$1" --arg r "$ROLD" --arg old "$OLD" --arg runtime "$RUNTIME_OLD" '
  .status=="PAUSED_RECOVERY_INVARIANTS_VERIFIED_READONLY" and
  .targetMainSha==$m and .relayMainSha==$r and .allowedPreviousTargetMainSha==$old and
  ($runtime=="" or .allowedPreviousRuntimeMainSha==$runtime) and
  .existingProtectedOverridesVerified==true and .retentionAndRuntimePinsPreserved==true and
  .githubVariableWritesAttempted==0 and .githubVariableWritesConfirmed==0
 ' "$TMP/paused-recovery" >/dev/null || hold PAUSED_RECOVERY_INVARIANTS_UNVERIFIED
}
blob(){ gh api "repos/$R/git/blobs/$1" --jq .content | base64 --decode > "$2"; [[ "$(git hash-object "$2")" == "$1" ]] || hold BLOB_MISMATCH; }
# A local evidence-only entrypoint for the existing coordinated owner release.
# Reuse the original task and freshness guards; no API, dispatch or mutation.
if [[ "$MODE" == VERIFY_PAUSED_CUTOVER_EVIDENCE ]];then
 cutover_pre_tasks_ok "$(cat "$5")" PAUSED_CODE_ONLY || hold STOP_OR_UNSETTLED_PRE_TASKS
 observed="$(jq -ser '.[]|select(.status=="P6_SOURCE_RESERVATION_AND_STOP_READONLY")|.at' "$5")"
 fresh_paused_cutover "$(cat "$4")" "$observed" "$H" "$3" || hold PAUSE_EVIDENCE_STALE_OR_ACTIVE
 jq -sc '
  [.[]|select(.status=="P6_PRIVATE_PACKET_AND_PRE_TASK_CUSTODY_READONLY")|.tasks[]|select(.state=="QUARANTINED")|{horizon,tasks,quarantined_expired_isolated,quarantined_live_source_isolated:(if has("quarantined_live_source_isolated") then .quarantined_live_source_isolated else 0 end)}] |
  {status:"PAUSED_CUTOVER_QUARANTINE_PRESERVED_NO_REPLAY",quarantinedGroups:.,scientificAcceptance:false,phase6PaidGo:false,productionWrites:0}' "$5"
 echo PAUSED_CUTOVER_EVIDENCE_VERIFIED_READONLY
 exit 0
fi
RETENTION_BASELINE_SCOPE=()
if [[ ( "$TARGET_PR" == 985 || "$TARGET_PR" == 986 || "$TARGET_PR" == 987 || "$TARGET_PR" == 989 || "$TARGET_PR" == 990 ) && "$ROUTE_MODE" == PAUSED ]];then RETENTION_BASELINE_SCOPE=(PAUSED_CODE_CUTOVER_ALLOW_ACKNOWLEDGED_LATE_CLEANUP);fi
if [[ "$TARGET_PR" == 986 || "$TARGET_PR" == 987 ]];then
 stage=VERIFY_COMPLETED_EXACT_RELAY_32
 relay_pr="$(gh api "repos/$L/pulls/32")"
 jq -e --arg h "$RH" '.number==32 and .merged==true and .state=="closed" and .base.ref=="main" and .head.sha==$h and (.merge_commit_sha|test("^[a-f0-9]{40}$"))' <<<"$relay_pr" >/dev/null || hold EXACT_RELAY_32_NOT_MERGED
 ROLD="$(jq -r .merge_commit_sha <<<"$relay_pr")"
 relay_live="$(main "$L")"
 relay_commit="$(gh api "repos/$L/git/commits/$ROLD")"
 relay_tree="$(tree "$L" "$RH")"
 jq -e --arg h "$RH" --arg t "$relay_tree" '.tree.sha==$t and (.parents|length)==2 and .parents[0].sha=="2d96b22345908aa4334335aa899aec71b2fec2cb" and .parents[1].sha==$h' <<<"$relay_commit" >/dev/null || hold EXACT_RELAY_32_TREE_OR_PARENTS
 relay_ci="$(gh api "repos/$L/actions/runs/46187894878")"
 jq -e --arg h "$RH" '.id==46187894878 and .head_sha==$h and .event=="pull_request" and .path==".github/workflows/external-clock.yml" and .run_attempt==1 and .status=="completed" and .conclusion=="success"' <<<"$relay_ci" >/dev/null || hold EXACT_RELAY_32_CI

 # Recognize only the exact relay-only successor of completed #32 on the
 # GET-only verifier. Mutation modes retain the original release boundary.
 if [[ "$relay_live" != "$ROLD" ]];then
  [[ ( "$MODE" == VERIFY_EXACT_MERGED_PAUSED_TARGET_986_READONLY || "$TARGET_PR" == 987 ) && "$ROLD" == 4a061e1521c786d579dec1ccfa32ed0adec83a34 && "$relay_live" == f66fc6294c16f86fb14aa2f202535992c3701373 ]] || hold RELAY_BASE_DRIFT
  relay_33="$(gh api "repos/$L/pulls/33")"
  jq -e '.number==33 and .merged==true and .state=="closed" and .base.ref=="main" and .base.sha=="4a061e1521c786d579dec1ccfa32ed0adec83a34" and .base.repo.full_name=="HKcode22/TravnrClockRelay" and .head.repo.full_name=="HKcode22/TravnrClockRelay" and .head.sha=="3faa9a5757fb66f5d569217a14102b30546b74bd" and .merge_commit_sha=="f66fc6294c16f86fb14aa2f202535992c3701373"' <<<"$relay_33" >/dev/null || hold EXACT_RELAY_33_NOT_MERGED
  relay_33_commit="$(gh api "repos/$L/git/commits/f66fc6294c16f86fb14aa2f202535992c3701373")"
  relay_33_tree="$(tree "$L" "3faa9a5757fb66f5d569217a14102b30546b74bd")"
  [[ "$relay_33_tree" == 0fa6e03d20a3ebb5776e8d87abda433a0c57f0d0 ]] || hold EXACT_RELAY_33_TREE_OR_PARENTS
  jq -e --arg t "$relay_33_tree" '.sha=="f66fc6294c16f86fb14aa2f202535992c3701373" and .tree.sha==$t and (.parents|length)==2 and .parents[0].sha=="4a061e1521c786d579dec1ccfa32ed0adec83a34" and .parents[1].sha=="3faa9a5757fb66f5d569217a14102b30546b74bd"' <<<"$relay_33_commit" >/dev/null || hold EXACT_RELAY_33_TREE_OR_PARENTS
  relay_33_ci="$(gh api "repos/$L/actions/runs/46331580752")"
  jq -e '.id==46331580752 and .head_sha=="3faa9a5757fb66f5d569217a14102b30546b74bd" and .event=="pull_request" and .path==".github/workflows/external-clock.yml" and .run_attempt==1 and .status=="completed" and .conclusion=="success"' <<<"$relay_33_ci" >/dev/null || hold EXACT_RELAY_33_CI
  ROLD="$relay_live"
 fi
 if [[ "$TARGET_PR" == 987 ]];then [[ "$ROLD" == f66fc6294c16f86fb14aa2f202535992c3701373 ]] || hold EXACT_RELAY_33_NOT_MERGED;fi
fi
if [[ "$TARGET_PR" == 989 || "$TARGET_PR" == 990 ]];then
 stage=VERIFY_EXACT_RELAY_33
 [[ "$(main "$L")" == "$ROLD" ]] || hold RELAY_MAIN_UNVERIFIED
 relay_33="$(gh api "repos/$L/pulls/33")"
 jq -e '.number==33 and .merged==true and .state=="closed" and .base.ref=="main" and .base.sha=="4a061e1521c786d579dec1ccfa32ed0adec83a34" and .base.repo.full_name=="HKcode22/TravnrClockRelay" and .head.repo.full_name=="HKcode22/TravnrClockRelay" and .head.sha=="3faa9a5757fb66f5d569217a14102b30546b74bd" and .merge_commit_sha=="f66fc6294c16f86fb14aa2f202535992c3701373"' <<<"$relay_33" >/dev/null || hold EXACT_RELAY_33_NOT_MERGED
 relay_33_commit="$(gh api "repos/$L/git/commits/$ROLD")"
 relay_33_tree="$(tree "$L" "$RH")"
 [[ "$relay_33_tree" == 0fa6e03d20a3ebb5776e8d87abda433a0c57f0d0 ]] || hold EXACT_RELAY_33_TREE_OR_PARENTS
 jq -e --arg t "$relay_33_tree" '.sha=="f66fc6294c16f86fb14aa2f202535992c3701373" and .tree.sha==$t and (.parents|length)==2 and .parents[0].sha=="4a061e1521c786d579dec1ccfa32ed0adec83a34" and .parents[1].sha=="3faa9a5757fb66f5d569217a14102b30546b74bd"' <<<"$relay_33_commit" >/dev/null || hold EXACT_RELAY_33_TREE_OR_PARENTS
 relay_33_ci="$(gh api "repos/$L/actions/runs/46331580752")"
 jq -e '.id==46331580752 and .head_sha=="3faa9a5757fb66f5d569217a14102b30546b74bd" and .event=="pull_request" and .path==".github/workflows/external-clock.yml" and .run_attempt==1 and .status=="completed" and .conclusion=="success"' <<<"$relay_33_ci" >/dev/null || hold EXACT_RELAY_33_CI
fi
stage=EXACT_CI
if [[ "$TARGET_ONLY" == 1 ]];then
 if [[ "$MODE" == VERIFY_PAUSED_DAY8_SUCCESSOR_BINDINGS_READONLY ]];then
  [[ "$(main "$R")" == "$H" && "$(main "$L")" == "$ROLD" ]] || hold EXACT_MAIN_DRIFT
  candidate_head="$(gh api "repos/$R/pulls/989" --jq .head.sha)" || hold PR_HEAD_DRIFT
  ci "$R" "$candidate_head" 34
  jobs="$(gh api "repos/$R/actions/runs?head_sha=$candidate_head&event=pull_request&per_page=100")" || hold EXACT_CI_NOT_ALL_GREEN
  target_989_ci_ok "$jobs" "$candidate_head" || hold EXACT_SUCCESSOR_CI_PATHS
  target_989_tree_ok "$candidate_head" "$H" || hold EXACT_SUCCESSOR_TESTED_TREE
  STATE=MERGED
 else
  if [[ "$TARGET_PR" == 990 ]];then ci "$R" "$H" 20;target_990_release_authority_ok "$H" || hold EXACT_990_RELEASE_AUTHORITY_REQUIRED
  elif [[ "$TARGET_PR" == 989 ]];then ci "$R" "$H" 34;target_989_ci_ok "$(gh api "repos/$R/actions/runs?head_sha=$H&event=pull_request&per_page=100")" "$H" || hold EXACT_SUCCESSOR_CI_PATHS
  elif [[ "$TARGET_PR" == 981 || "$TARGET_PR" == 982 || "$TARGET_PR" == 983 || "$TARGET_PR" == 984 || "$TARGET_PR" == 985 || "$TARGET_PR" == 986 || "$TARGET_PR" == 987 ]];then ci "$R" "$H" 29;elif [[ "$TARGET_PR" == 980 ]];then ci "$R" "$H" 23;else ci "$R" "$H" 12;fi
  [[ "$(main "$L")" == "$ROLD" ]] || hold RELAY_BASE_DRIFT
  STATE="$(statecheck "$R" "$TARGET_PR" "$OLD" "$H")"
  if [[ "$TARGET_PR" == 989 ]];then
   if [[ "$STATE" == OPEN ]];then target_989_candidate_ok "$H" || hold EXACT_SUCCESSOR_CANDIDATE_BASE
   else target_989_tree_ok "$H" || hold EXACT_SUCCESSOR_TESTED_TREE;fi
  elif [[ "$TARGET_PR" == 990 && "$STATE" == MERGED ]];then target_990_tree_ok "$H" "$(main "$R")" || hold EXACT_990_TESTED_TREE;fi
 fi
 if [[ "$MODE" == RECOVER_EXACT_MERGED_SOURCE_ONLY_TARGET_980 || "$MODE" == RECOVER_EXACT_MERGED_SOURCE_ONLY_TARGET_981 || "$MODE" == RECOVER_EXACT_MERGED_SOURCE_ONLY_TARGET_982 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_982 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_983 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_984 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_985 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_986 || "$MODE" == VERIFY_EXACT_MERGED_PAUSED_TARGET_986_READONLY || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_987 || "$MODE" == VERIFY_EXACT_MERGED_PAUSED_TARGET_987_READONLY || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_DAY8_SUCCESSOR || "$MODE" == VERIFY_PAUSED_DAY8_SUCCESSOR_BINDINGS_READONLY || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_990 ]];then
  [[ "$STATE" == MERGED ]] || hold RECOVERY_REQUIRES_EXACT_MERGED_TREE
 else
  [[ "$STATE" == OPEN ]] || hold NO_BLIND_REPLAY
 fi
else
 ci "$R" "$H" 31
 ci "$L" "$RH" 1
 [[ "$(statecheck "$R" "$TARGET_PR" "$OLD" "$H")" == OPEN && "$(statecheck "$L" 31 "$ROLD" "$RH")" == OPEN ]] || hold NO_BLIND_REPLAY
fi
if [[ "$MODE" == VERIFY_EXACT_MERGED_PAUSED_TARGET_986_READONLY || "$MODE" == VERIFY_EXACT_MERGED_PAUSED_TARGET_987_READONLY ]];then
 # A completed cutover may be observed while its correctly admitted SOURCE
 # children run. This path never converges pins, waits for quiescence, reads
 # owner DB tasks, or starts retention. Any incomplete pin remains a HOLD.
 stage=EXACT_MERGED_986_READONLY_PINS
 NEW="$(main "$R")"
 blob 4a29c7bb9ae3286d86fb7101ddbbf3a7b32b54a0 "$TMP/pause.sh"
 bash -n "$TMP/pause.sh"
 verify_paused "$NEW"
 jq -e --arg m "$NEW" --arg r "$ROLD" '
  .mode=="VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION" and
  .targetMainSha==$m and .relayMainSha==$r and
  .existingProtectedOverridesVerified==true and .retentionAndRuntimePinsPreserved==true and
  .runtimePinConvergenceCertified==true and .githubVariableWritesAttempted==0 and
  .githubVariableWritesConfirmed==0 and .githubDispatches==0 and .cancelledRuns==0 and
  .providerCalls==0 and .databaseWrites==0 and .phase6PaidGo==false
 ' "$TMP/paused" >/dev/null || hold EXACT_MERGED_PAUSED_PINS_UNVERIFIED
 [[ "$(statecheck "$R" "$TARGET_PR" "$OLD" "$H")" == MERGED && "$(main "$R")" == "$NEW" && "$(main "$L")" == "$ROLD" ]] || hold READONLY_FINAL_TREE_DRIFT
 jq -c --arg h "$H" --arg status "EXACT_MERGED_TARGET_${TARGET_PR}_PAUSED_PINS_VERIFIED_READONLY" '{
  schema:"v39.phase5b.exact-merged-target-readonly.v1",
  status:$status,
  reviewedHeadSha:$h,targetMainSha,relayMainSha,observedAtUtc,
  existingProtectedOverridesVerified,retentionAndRuntimePinsPreserved,runtimePinConvergenceCertified,
  activeBefore,activeAfter,drainState,cutoverReadinessCertified,
  githubVariableWritesAttempted,githubVariableWritesConfirmed,githubDispatches,cancelledRuns,
  providerCalls,databaseWrites,phase6PaidGo
 }' "$TMP/paused"
 exit 0
fi
if [[ "$MODE" == VERIFY_PAUSED_DAY8_SUCCESSOR_BINDINGS_READONLY ]];then
 stage=EXACT_SUCCESSOR_PIN_READBACK
 [[ "$STATE" == MERGED && "$(main "$R")" == "$H" && "$(main "$L")" == "$ROLD" ]] || hold READONLY_RELEASE_DRIFT
 blob 3ee5830338e6e121befdb6d324e9c61311dc28ea "$TMP/pins.sh"
 blob 4a29c7bb9ae3286d86fb7101ddbbf3a7b32b54a0 "$TMP/pause.sh"
 bash -n "$TMP/pins.sh";bash -n "$TMP/pause.sh"
 bash "$TMP/pins.sh" "$H" "$ROLD" PAUSED > "$TMP/pin-output"
 grep -Fxq 'P6_POST_CUTOVER_VARIABLE_READBACK_PASS_PAUSED_NO_WRITES' "$TMP/pin-output" || hold EXACT_SUCCESSOR_PIN_READBACK
 bash "$TMP/pause.sh" VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION "$H" "$ROLD" > "$TMP/paused"
 jq -e --arg m "$H" --arg r "$ROLD" '
  .status=="PAUSED_ADMISSIONS_AND_FUTURE_SOURCE_PUBLICATION_VERIFIED_READONLY" and
  .targetMainSha==$m and .relayMainSha==$r and .existingProtectedOverridesVerified==true and
  .retentionAndRuntimePinsPreserved==true and .runtimePinConvergenceCertified==true and
  .githubVariableWritesAttempted==0 and .githubVariableWritesConfirmed==0 and .githubDispatches==0 and
  .cancelledRuns==0 and .providerCalls==0 and .databaseWrites==0 and .phase6PaidGo==false and
  .automaticResume==false and .drainState=="QUIESCENT" and (.activeAfter|type)=="array" and (.activeAfter|length)==0
 ' "$TMP/paused" >/dev/null || hold EXACT_SUCCESSOR_PAUSED_BINDINGS
 jq -n --arg h "$H" --arg r "$ROLD" --arg status "PAUSED_DAY8_SUCCESSOR_BINDINGS_VERIFIED_READONLY" \
  '{schema:"v39.phase5b.day8-successor-paused-bindings.v1",status:$status,reviewedHeadSha:$h,targetMainSha:$h,relayMainSha:$r,
    exactCandidatePullRequest:989,exactCandidateCi:true,exactMergedTree:true,exactRuntimeAndRetentionPins:true,
    existingProtectedOverridesVerified:true,retentionAndRuntimePinsPreserved:true,routePauseVerified:true,drainState:"QUIESCENT",
    githubVariableWritesAttempted:0,githubVariableWritesConfirmed:0,githubDispatches:0,cancelledRuns:0,providerCalls:0,databaseWrites:0,phase6PaidGo:false,automaticResume:false}'
 exit 0
fi
blob 3ee5830338e6e121befdb6d324e9c61311dc28ea "$TMP/pins.sh"
blob 018a350036ebe0f2b326e322b586d4ef9b343dd1 "$TMP/census.mjs"
blob cc7121bbb91715ce066ae2c84e5656227853a473 "$TMP/funnel.cjs"
if [[ "$TARGET_PR" == 986 || "$TARGET_PR" == 987 || "$TARGET_PR" == 989 || "$TARGET_PR" == 990 ]];then
 blob acc63bb430cb57426a3c751b42df952a2678e531 "$TMP/retention.sh"
 blob 9a5ae4a6de595c85d5978918d7d18cb4c57af5ae "$TMP/v39_phase5b_retention_incident_readonly.mjs"
 blob 4633d63300741ad34352a8dcaed324d6faafd3c5 "$TMP/phase5b_retention_recovery_v39.mjs"
elif [[ "$TARGET_PR" == 985 ]];then
 blob acc63bb430cb57426a3c751b42df952a2678e531 "$TMP/retention.sh"
 blob 9a5ae4a6de595c85d5978918d7d18cb4c57af5ae "$TMP/v39_phase5b_retention_incident_readonly.mjs"
 blob 4633d63300741ad34352a8dcaed324d6faafd3c5 "$TMP/phase5b_retention_recovery_v39.mjs"
else
 blob 8df852a34c08ba91a6b3a0441b2718579901a5ca "$TMP/retention.sh"
fi
if [[ ( "$TARGET_PR" == 987 && "$MODE" == DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_987 ) || ( "$TARGET_PR" == 990 && "$MODE" == DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_990 ) ]];then
 prewindow_fence_time "$(date -u +%s)" || hold ORIGINAL_FENCE_WINDOW_UNSAFE
 fence_file="$(gh api "repos/$R/contents/scripts/v39_phase5b_prewindow_fence_owner.mjs?ref=$H")"
 jq -e '.type=="file" and .encoding=="base64" and .path=="scripts/v39_phase5b_prewindow_fence_owner.mjs" and (.sha|test("^[a-f0-9]{40}$")) and .size>0 and .size<=65536' <<<"$fence_file" >/dev/null || hold FENCE_BLOB_SCOPE
 jq -er .content <<<"$fence_file" | base64 --decode > "$TMP/prewindow-fence.mjs"
 [[ "$(git hash-object "$TMP/prewindow-fence.mjs")" == "$(jq -r .sha <<<"$fence_file")" ]] || hold BLOB_MISMATCH
 node --check "$TMP/prewindow-fence.mjs"
fi
if [[ "$ROUTE_MODE" == PAUSED ]];then
if [[ "$TARGET_PR" == 987 || "$TARGET_PR" == 989 || "$TARGET_PR" == 990 ]];then blob 4a29c7bb9ae3286d86fb7101ddbbf3a7b32b54a0 "$TMP/pause.sh";elif [[ "$TARGET_PR" == 984 || "$TARGET_PR" == 985 || "$TARGET_PR" == 986 || "$TARGET_PR" == 987 || "$TARGET_PR" == 989 ]];then blob c47c4d688d746f3e7c8f3119d3eb9068c3840c30 "$TMP/pause.sh";else blob 53d403000f7f199d1eecbcc6c84e5f1d3ffa7d26 "$TMP/pause.sh";fi
 bash -n "$TMP/pause.sh"
fi
bash -n "$TMP/pins.sh";bash -n "$TMP/retention.sh";node --check "$TMP/census.mjs";node --check "$TMP/funnel.cjs"
if [[ "$MODE" == RECOVER_EXACT_MERGED_SOURCE_ONLY_TARGET_980 || "$MODE" == RECOVER_EXACT_MERGED_SOURCE_ONLY_TARGET_981 || "$MODE" == RECOVER_EXACT_MERGED_SOURCE_ONLY_TARGET_982 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_982 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_983 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_984 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_985 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_986 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_987 || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_DAY8_SUCCESSOR || "$MODE" == RECOVER_EXACT_MERGED_PAUSED_TARGET_990 ]];then
 stage=EXACT_MERGED_980_RECOVERY
 NEW="$(main "$R")"
 target_980_pins_ok "$OLD" "$NEW" || hold PIN_SCOPE_DRIFT
 if [[ "$ROUTE_MODE" == PAUSED ]];then
  verify_paused_recovery "$NEW"
  paused_routes_ok || hold PAUSED_ROUTE_SCOPE_UNVERIFIED
 else
  guard "$R" P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED true "$ENV"
  guard "$R" P6_PRIVATE_POST_PARENT_ENABLED false "$ENV"
 fi
 # Already-merged recovery converges exact pins; it never merges again,
 # pauses SOURCE, or widens a paid window. No active job cancellation.
 wait_all_quiet
 node "$TMP/funnel.cjs" > "$TMP/funnel"
 cutover_pre_tasks_ok "$(cat "$TMP/funnel")" || hold STOP_OR_UNSETTLED_PRE_TASKS
 [[ "$(statecheck "$R" "$TARGET_PR" "$OLD" "$H")" == MERGED && "$(main "$L")" == "$ROLD" ]] || hold RECOVERY_TREE_DRIFT
 target_980_pins_ok "$OLD" "$NEW" || hold PIN_SCOPE_DRIFT
 if [[ "$ROUTE_MODE" == PAUSED ]];then
  verify_paused_recovery "$NEW"
  paused_routes_ok || hold PAUSED_ROUTE_SCOPE_UNVERIFIED
  all_main_quiet || hold ACTIVE_NO_CANCEL
  recovery_at="$(jq -ser '.[]|select(.status=="P6_SOURCE_RESERVATION_AND_STOP_READONLY")|.at' "$TMP/funnel")"
  recovery_epoch="$(date -u -d "$recovery_at" +%s)" || hold TASK_CENSUS_CLOCK
  now_epoch="$(date -u +%s)"
  (( now_epoch>=recovery_epoch && now_epoch-recovery_epoch<=60 )) || hold TASK_CENSUS_CLOCK
 fi
else
stage=EXACT_SOURCE_ONLY_OWNER_READBACK
bash "$TMP/pins.sh" "$OLD" "$ROLD" "$ROUTE_MODE" > "$TMP/pin-output"
grep -Fxq "P6_POST_CUTOVER_VARIABLE_READBACK_PASS_${ROUTE_MODE}_NO_WRITES" "$TMP/pin-output" || hold OLD_PIN_READBACK
if [[ "$ROUTE_MODE" == PAUSED ]];then verify_paused "$OLD";fi
# No raw originals, no writes; check actual STOP and any existing queue tasks.
node "$TMP/funnel.cjs" > "$TMP/funnel"
cutover_pre_tasks_ok "$(cat "$TMP/funnel")" || hold STOP_OR_UNSETTLED_PRE_TASKS
stage=PREMERGE_RETENTION
bash "$TMP/retention.sh" ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE "$OLD" "${RETENTION_BASELINE_SCOPE[@]}"
stage=QUIET_AND_GAP
# Do the potentially slow scoped pin enumeration before the final DB census.
if [[ "$TARGET_PR" == 980 || "$TARGET_PR" == 981 || "$TARGET_PR" == 982 || "$TARGET_PR" == 983 || "$TARGET_PR" == 984 || "$TARGET_PR" == 985 || "$TARGET_PR" == 986 || "$TARGET_PR" == 987 || "$TARGET_PR" == 989 || "$TARGET_PR" == 990 ]];then target_980_pins_ok "$OLD" "$OLD" || hold PIN_SCOPE_DRIFT;fi
wait_all_quiet
# Recheck STOP and task state after the retention baseline and wait. A
# pre-wait census is not evidence that no new task has appeared.
node "$TMP/funnel.cjs" > "$TMP/funnel"
cutover_pre_tasks_ok "$(cat "$TMP/funnel")" || hold STOP_OR_UNSETTLED_PRE_TASKS
funnel_observed="$(jq -ser '.[]|select(.status=="P6_SOURCE_RESERVATION_AND_STOP_READONLY")|.at' "$TMP/funnel")"
if [[ "$ROUTE_MODE" == PAUSED ]];then
 verify_paused "$OLD"
 fresh_paused_cutover "$(cat "$TMP/paused")" "$funnel_observed" "$OLD" "$ROLD" || hold PAUSED_EVIDENCE_STALE_OR_ACTIVE
else
node "$TMP/census.mjs" > "$TMP/census"
gap_ok "$(cat "$TMP/census")" || hold NO_SAFE_PROSPECTIVE_GAP
# Also require clock freshness to prevent stale census reuse after the quiet wait.
observed="$(jq -r .observedAtUtc "$TMP/census")"
[[ "$(date -u +%s)" -ge "$(date -u -d "$observed" +%s)" && "$(( $(date -u +%s)-$(date -u -d "$observed" +%s) ))" -le 60 ]] || hold CENSUS_CLOCK
now_epoch="$(date -u +%s)"
funnel_epoch="$(date -u -d "$funnel_observed" +%s)" || hold TASK_CENSUS_CLOCK
[[ "$now_epoch" -ge "$funnel_epoch" && "$((now_epoch-funnel_epoch))" -le 60 ]] || hold TASK_CENSUS_CLOCK
fi
all_main_quiet || hold ACTIVE_NO_CANCEL
stage=TARGET_MERGE
[[ "$(main "$L")" == "$ROLD" ]] || hold RELAY_BASE_DRIFT
merge_exact "$R" "$TARGET_PR" "$OLD" "$H"
NEW="$(main "$R")"
fi
stage=TARGET_RUNTIME_AND_RETENTION_PINS
pin "$R" P6_PHASE5B_RUNTIME_EXECUTABLE_SHA "${RUNTIME_OLD:-$OLD}" "$NEW" "$ENV"
pin "$R" P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA "$OLD" "$NEW" "$ENV"
pin "$R" P7_EXPIRY_APPROVED_MAIN_SHA "$OLD" "$NEW" "$ENV"
pin "$L" TRAVNR_APPROVED_TARGET_MAIN_SHA "$OLD" "$NEW" travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal
bash "$TMP/pins.sh" "$NEW" "$ROLD" "$ROUTE_MODE" > "$TMP/pin-output"
grep -Fxq "P6_POST_CUTOVER_VARIABLE_READBACK_PASS_${ROUTE_MODE}_NO_WRITES" "$TMP/pin-output" || hold NEW_TARGET_PIN_READBACK
stage=NEW_TARGET_RETENTION
bash "$TMP/retention.sh" ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE "$NEW" "${RETENTION_BASELINE_SCOPE[@]}"
if [[ ( "$TARGET_PR" == 985 || "$TARGET_PR" == 986 || "$TARGET_PR" == 987 || "$TARGET_PR" == 989 || "$TARGET_PR" == 990 ) && "$ROUTE_MODE" == PAUSED ]];then
 echo "PAUSED_TARGET_DEPLOYED_AND_RETENTION_READBACK main=$NEW; inspect the exact retention receipt for any preserved deadline incident"
else
 echo "${ROUTE_MODE}_TARGET_DEPLOYED_AND_RETENTION_BASELINE main=$NEW"
fi
if [[ "$TARGET_ONLY" == 1 ]];then
 stage=FINAL_TARGET_ONLY_READBACK
 [[ "$(main "$L")" == "$ROLD" ]] || hold RELAY_BASE_DRIFT
 bash "$TMP/pins.sh" "$NEW" "$ROLD" "$ROUTE_MODE" > "$TMP/pin-output"
 grep -Fxq "P6_POST_CUTOVER_VARIABLE_READBACK_PASS_${ROUTE_MODE}_NO_WRITES" "$TMP/pin-output" || hold FINAL_PIN_READBACK
 if [[ "$ROUTE_MODE" == PAUSED ]];then verify_paused "$NEW";fi
 if [[ "$TARGET_PR" == 987 ]];then
  target_987_tree_ok "$H" || hold EXACT_987_TESTED_TREE
  merged_at="$(gh api "repos/$R/pulls/987" --jq .merged_at)" || hold MERGE_CLOCK_UNVERIFIED
  merged_epoch="$(date -u -d "$merged_at" +%s)" || hold MERGE_CLOCK_UNVERIFIED
  prewindow_fence_time "$merged_epoch" || hold MERGE_CLOCK_OUTSIDE_FENCE_PINS_CONVERGED_NO_FRESH_LAUNCH
  echo "EXACT_987_PAUSED_RUNTIME_GENERATION_ADOPTED old=$OLD new=$NEW merged_at=$merged_at; old process termination NOT claimed; separate prospective admission still required"
 elif [[ "$TARGET_PR" == 989 ]];then
  target_989_tree_ok "$H" "$NEW" || hold EXACT_SUCCESSOR_TESTED_TREE
  echo "EXACT_DAY8_SUCCESSOR_PAUSED_RUNTIME_PINS_ADOPTED old=$OLD new=$NEW; existing claims preserved; no paid dispatch or route enable"
 elif [[ "$TARGET_PR" == 990 ]];then
  target_990_tree_ok "$H" "$NEW" || hold EXACT_990_TESTED_TREE
  target_990_release_authority_ok "$H" || hold EXACT_990_RELEASE_AUTHORITY_REQUIRED
  if [[ "$OWNER_NONPAID" == 1 ]];then
   echo "OWNER_APPROVED_NONPAID_990_PAUSED_RUNTIME_PINS_ADOPTED old=$OLD new=$NEW; independent paid authority NOT granted"
  else
   echo "EXACT_990_PAUSED_RUNTIME_PINS_ADOPTED old=$OLD new=$NEW; migrations and hosted policy/admission remain separate"
  fi
 fi
 echo "${ROUTE_MODE}_TARGET_SUCCESSOR_DEPLOYED target=$NEW relay_unchanged=$ROLD"
 echo "NO_PAID_DISPATCH_NO_ROUTE_CHANGE_NO_POLICY_REWRITE_NO_MIGRATION; source posture preserved; no paid restart or scientific acceptance inferred"
 exit 0
fi
# Do not unwind the successfully deployed target if the separate relay quiet
# window disappears. Report the exact stage and do not repeat target merge.
stage=RELAY_MERGE
wait_all_quiet relay_stage_quiet
node "$TMP/census.mjs" > "$TMP/census"
gap_ok "$(cat "$TMP/census")" || hold RELAY_NO_SAFE_PROSPECTIVE_GAP
relay_stage_quiet || hold ACTIVE_NO_CANCEL
merge_exact "$L" 31 "$ROLD" "$RH"
RNEW="$(main "$L")"
stage=RELAY_EXECUTABLE_PIN
pin "$L" P6_RELAY_APPROVED_EXECUTABLE_SHA "$ROLD" "$RNEW" travnr-target-forward travnr-cron-audit
stage=FINAL_READBACK
bash "$TMP/pins.sh" "$NEW" "$RNEW" SOURCE_ONLY > "$TMP/pin-output"
grep -Fxq P6_POST_CUTOVER_VARIABLE_READBACK_PASS_SOURCE_ONLY_NO_WRITES "$TMP/pin-output" || hold FINAL_PIN_READBACK
echo "SOURCE_ONLY_COORDINATED_CODE_DEPLOYED target=$NEW relay=$RNEW"
echo "NO_PAID_DISPATCH_NO_ROUTE_CHANGE_NO_POLICY_REWRITE_NO_MIGRATION; verify actual independent pulse and paid child separately"
