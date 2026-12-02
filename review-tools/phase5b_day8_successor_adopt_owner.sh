#!/usr/bin/env bash
# S009: exact owner-authorized or independently reviewed nonpaid #992 adoption AFTER original retirement.
# No auto promotion, admin bypass, policy/migration change, paid dispatch or replay.
set -Eeuo pipefail
set +x
umask 077
R=HKcode22/ReplitTranvr
L=HKcode22/TravnrClockRelay
OLD=3984639013b4672e0fa4690c8e5b0eb78f91a453
RELAY=f66fc6294c16f86fb14aa2f202535992c3701373
ENV=phase6-protected-runtime
MODE=""
H=""
AUTHORITY=INDEPENDENT_REVIEW
DISPOSITION=TERMINAL_COMPLETE
stage=ADMISSION
hold(){ echo "HOLD_DAY8_992_ADOPTION stage=$stage reason=$1" >&2;exit 2; }
gh(){ (unset DATABASE_URL V39_DATABASE_RUNTIME_URL; command gh "$@"); }
main(){ gh api "repos/$1/git/ref/heads/main" --jq .object.sha; }
tree(){ gh api "repos/$R/git/commits/$1" --jq .tree.sha; }

# BEGIN ADOPTION TESTED GUARDS
original_closed(){ [[ "$1" =~ ^[0-9]+$ ]] && (( $1 >= 1796286000 )); }
early_open(){ [[ "$1" =~ ^[0-9]+$ ]] && (( $1 < 1796177100 )); }
adoption_clock_ok(){
 case "$1" in
  EARLY_UNUSED_NO_REPLAY) early_open "$2";;
  TERMINAL_COMPLETE|UNRESOLVED_NO_REPLAY) original_closed "$2";;
  *) return 1;;
 esac
}
ci_ok(){
 jq -e --arg h "$1" '
 [".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml",
  ".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml",
  ".github/workflows/phase5b-runtime-successor-compatibility.yml",
  ".github/workflows/phase2g-yssy-p25-published-identity-readonly.yml",
  ".github/workflows/phase5-public-frozen-private-flight-packet-leak-guard.yml",
  ".github/workflows/phase5b-phase7-role-successor.yml",
  ".github/workflows/phase2g-yssy-p25-release-no-provider-ci.yml",
  ".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml",
  ".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml",
  ".github/workflows/phase2g-yssy-p25-release-postgres-ci.yml",
  ".github/workflows/phase5b-source-diagnostics-offline.yml",
  ".github/workflows/v39-phase0-offline.yml",
  ".github/workflows/phase5-v0082-atomic-segmented-day-pg16-no-provider.yml"] as $required |
 .total_count==($required|length) and (.workflow_runs|length)==($required|length) and
 ([.workflow_runs[].path]|sort)==($required|sort) and
 all(.workflow_runs[];.head_sha==$h and .event=="pull_request" and .status=="completed" and .conclusion=="success" and
   (.run_attempt|type)=="number" and .run_attempt>=1 and .run_attempt==(.run_attempt|floor))
 ' >/dev/null
}
review_ok(){
 jq -e --arg h "$1" --arg author "$2" '
 if type=="array" and all(.[];type=="array") then
  ([.[][]|select(.state=="APPROVED" or .state=="CHANGES_REQUESTED" or .state=="DISMISSED")]|sort_by(.id)|group_by(.user.login)|map(last)) as $latest |
  any($latest[];.state=="APPROVED" and .commit_id==$h and .user.type=="User" and .user.login!=$author and .user.login!="HKcode22")
 else false end
 ' >/dev/null
}
owner_release_ok(){
 local actor="$2"
 [[ "$actor" == HKcode22 ]] || return 1
 jq -e --arg r "$R" --arg h "$1" '
 .number==992 and .head.sha==$h and .head.repo.full_name==$r and
 .base.ref=="main" and .base.repo.full_name==$r and .user.login=="HKcode22" and
 ((.state=="open" and .merged==false) or (.state=="closed" and .merged==true))
 ' >/dev/null
}
original_disposition_ok(){
 local disposition="$1"
 jq -e --arg d "$disposition" '
 .status=="ORIGINAL_DAY8_RETIRED_NO_REPLAY" and
 .hostedEnabled==false and .originalPolicyAndCustodyPreserved==true and
 .ordinaryPhase6Paused==true and .phase6PaidGo==false and
 (.allOriginalOperationsAndSettlements|type)=="boolean" and
 (($d=="EARLY_UNUSED_NO_REPLAY" and .disposition=="RETIRE_ORIGINAL_DAY8_UNUSED_EARLY_NO_REPLAY" and
   .earlyUnusedVerified==true and .custodyRows==0 and .settlementRows==0 and .acknowledgedChildren==0 and
   .allOriginalOperationsAndSettlements==false and
   (.unused|type)=="object" and .unused.source_attempts_day8_or_unbound==0 and .unused.prearms_day8_or_unbound==0 and
   .unused.originals_day8_or_unbound==0 and .unused.other_rest_reservations_entire_manifest==0) or
  ($d=="UNRESOLVED_NO_REPLAY" and .disposition=="RETIRE_ORIGINAL_DAY8_UNRESOLVED_NO_REPLAY") or
  ($d=="TERMINAL_COMPLETE" and .disposition=="RETIRE_ORIGINAL_DAY8_TERMINAL" and .allOriginalOperationsAndSettlements==true)) and
 .scientificAcceptance==false and .unresolvedStops==0 and .providerCalls==0 and .databaseWrites==0 and
 (.variableWrites|type)=="number" and .variableWrites>=0 and .variableWrites<=3 and .variableWrites==(.variableWrites|floor)
 ' >/dev/null
}
retirement_mode(){
 case "$1" in
  EARLY_UNUSED_NO_REPLAY) printf '%s\n' RETIRE_ORIGINAL_DAY8_UNUSED_EARLY_NO_REPLAY;;
  TERMINAL_COMPLETE) printf '%s\n' RETIRE_ORIGINAL_DAY8_TERMINAL;;
  UNRESOLVED_NO_REPLAY) printf '%s\n' RETIRE_ORIGINAL_DAY8_UNRESOLVED_NO_REPLAY;;
  *) return 1;;
 esac
}
candidate_ok(){
 jq -e --arg r "$R" --arg h "$1" --arg old "$OLD" '
 .number==992 and .state=="open" and .merged==false and .draft==false and .auto_merge==null and .mergeable==true and
 .head.sha==$h and .head.repo.full_name==$r and .base.sha==$old and .base.ref=="main" and .base.repo.full_name==$r
 ' >/dev/null
}
merged_pr_ok(){
 jq -e --arg r "$R" --arg h "$1" --arg m "$2" '
 .number==992 and .state=="closed" and .merged==true and .merge_commit_sha==$m and
 .head.sha==$h and .head.repo.full_name==$r and .base.ref=="main" and .base.repo.full_name==$r
 ' >/dev/null
}
merged_tree_ok(){
 jq -e --arg h "$1" --arg old "$OLD" --arg t "$2" '
 .tree.sha==$t and (.parents|length)==2 and .parents[0].sha==$old and .parents[1].sha==$h
 ' >/dev/null
}
rows_ok(){
 jq -ce '
 if type=="array" and length>0 and all(.[];(.variables|type)=="array" and (.total_count|type)=="number" and .total_count>=0 and .total_count==(.total_count|floor))
 then . as $p | [.[].variables[]] as $v |
 if all($p[];.total_count==$p[0].total_count) and ($v|length)==$p[0].total_count and
 all($v[];(.name|type)=="string" and (.value|type)=="string" and .value!="__ABSENT__") and ([$v[].name]|unique|length)==($v|length)
 then $v else error("incomplete variables") end else error("invalid pages") end'
}
retired_ok(){
 local scope="$1"
 jq -e --arg scope "$scope" --arg old "$OLD" '
 . as $rows | def val($k): [$rows[]|select(.name==$k)|.value];
 (if $scope=="repo" then
   val("P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED")==["0"] and
   val("P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA")==[$old] and
   val("P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA")==[$old] and
   val("P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM")==[($old+":"+$old)] and
   val("P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256")==["0f6b1171d35123dabd87978a4cfe297895ff60b590a8935de4f734fbc6a1d087"] and
   val("P6_PRIVATE_SOURCE_PARENT_RO_ENABLED")==["false"]
 else
   all(["P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED","P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA","P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA","P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM","P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256"][];val(.)==[]) and
   (val("P6_PRIVATE_SOURCE_PARENT_RO_ENABLED")==[] or val("P6_PRIVATE_SOURCE_PARENT_RO_ENABLED")==["false"])
 end) and
 all(["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED","P6_NONPAID_SOURCE_SCHEDULE_ENABLED"][];
    val(.)==["false"] or ($scope!="repo" and val(.)==[])) and
 all(["P5_AUTO_SOURCE_DISPATCH_ENABLED","P5_POST_AUTO_DISPATCH_ENABLED","P5_T24_AUTO_DISPATCH_ENABLED"][];val(.)==[] or val(.)==["false"])
 ' >/dev/null
}
value(){ jq -er --arg k "$1" '[.[]|select(.name==$k)|.value]|if length==0 then "__ABSENT__" elif length==1 then .[0] else error("duplicate") end'; }
pin_allowed(){ [[ "$1" == "$2" || "$1" == "$3" || ( "$4" != repo && "$1" == __ABSENT__ ) ]]; }
task_ok(){
 jq -es '
 ([.[]|select(.status=="P6_SOURCE_RESERVATION_AND_STOP_READONLY")]) as $s |
 ([.[]|select(.status=="P6_PRIVATE_PACKET_AND_PRE_TASK_CUSTODY_READONLY")]) as $t |
 ($s|length)==1 and ($t|length)==1 and $s[0].unresolvedStops==0 and
 $s[0].providerCalls==0 and $s[0].productionWrites==0 and $t[0].providerCalls==0 and $t[0].productionWrites==0 and
 ($s[0].at|type)=="string" and $s[0].at==$t[0].at and ($t[0].tasks|type)=="array" and
 ([$t[0].tasks[]|[.horizon,.state]]|unique|length)==($t[0].tasks|length) and
 all($t[0].tasks[];(.horizon=="T-24h" or .horizon=="T-6h" or .horizon=="T-90m") and
   (.tasks|type)=="number" and .tasks>0 and .tasks==(.tasks|floor) and
   ((.state=="VERIFIED_ON_TIME" and .tasks_with_snapshot_ref==.tasks and .linked_cutoff_safe_verified==.tasks) or
    (.state=="MISSED" and .tasks_with_snapshot_ref==0 and .linked_cutoff_safe_verified==0)))
 ' >/dev/null
}
# END ADOPTION TESTED GUARDS
MODE="${1:-}";H="${2:-}"
case "$MODE" in
 ADOPT_OWNER_APPROVED_UNUSED_DAY8_EARLY_NO_REPLAY) AUTHORITY=OWNER_APPROVED_NONPAID_992; DISPOSITION=EARLY_UNUSED_NO_REPLAY; MODE=ADOPT_REVIEWED_RETIRED_992;;
 ADOPT_OWNER_APPROVED_RETIRED_992) AUTHORITY=OWNER_APPROVED_NONPAID_992; MODE=ADOPT_REVIEWED_RETIRED_992;;
 ADOPT_OWNER_APPROVED_RETIRED_992_UNRESOLVED_NO_REPLAY) AUTHORITY=OWNER_APPROVED_NONPAID_992; DISPOSITION=UNRESOLVED_NO_REPLAY; MODE=ADOPT_REVIEWED_RETIRED_992;;
 RECOVER_OWNER_APPROVED_MERGED_992) AUTHORITY=OWNER_APPROVED_NONPAID_992; MODE=RECOVER_REVIEWED_MERGED_992;;
 ADOPT_REVIEWED_RETIRED_992|RECOVER_REVIEWED_MERGED_992) ;;
 *) hold EXACT_MODE;;
esac
[[ "$#" == 2 && "$H" =~ ^[a-f0-9]{40}$ && ( "$MODE" == ADOPT_REVIEWED_RETIRED_992 || "$MODE" == RECOVER_REVIEWED_MERGED_992 ) ]] || hold EXACT_MODE
# An already merged, exactly retired release needs immediate pin recovery;
# recovery cannot merge or re-arm and still checks exact merge/tree/flags.
if [[ "$MODE" == ADOPT_REVIEWED_RETIRED_992 ]];then
 adoption_clock_ok "$DISPOSITION" "$(date -u +%s)" || hold ORIGINAL_WINDOW_OPEN
fi
[[ "$(gh api user --jq .login)" == HKcode22 ]] || hold OWNER
[[ "$(main "$L")" == "$RELAY" ]] || hold RELAY_DRIFT
[[ -f package.json && -d node_modules && -n "${DATABASE_URL:-}" ]] || hold OWNER_WORKSPACE
D="$(mktemp -d)"
trap 'rm -rf "$D"' EXIT
trap 'echo "DAY8_992_ADOPTION_INTERRUPTED stage=$stage; inspect exact main and pins; no automatic paid resume" >&2' ERR
blob(){ gh api "repos/$R/git/blobs/$1" --jq .content | base64 --decode > "$2"; [[ "$(git hash-object "$2")" == "$1" ]] || hold BLOB_DRIFT; }
fetch_exact(){
 local path="$1" dest="$2" sha
 sha="$(gh api "repos/$R/contents/$path?ref=$H" --jq '.sha')"
 [[ "$sha" =~ ^[a-f0-9]{40}$ ]] || hold BLOB_SCOPE
 blob "$sha" "$dest"
}
fetch_exact review-tools/phase5b_day8_successor_adopt_owner.sh "$D/self.sh"
cmp -s "$0" "$D/self.sh" || hold SELF_BLOB_DRIFT
fetch_exact review-tools/phase5b_day8_retire_owner.mjs "$D/retire.mjs"
blob 3ee5830338e6e121befdb6d324e9c61311dc28ea "$D/pins.sh"
blob 4a29c7bb9ae3286d86fb7101ddbbf3a7b32b54a0 "$D/pause.sh"
blob cc7121bbb91715ce066ae2c84e5656227853a473 "$D/funnel.cjs"
blob acc63bb430cb57426a3c751b42df952a2678e531 "$D/retention.sh"
blob 9a5ae4a6de595c85d5978918d7d18cb4c57af5ae "$D/v39_phase5b_retention_incident_readonly.mjs"
blob 4633d63300741ad34352a8dcaed324d6faafd3c5 "$D/phase5b_retention_recovery_v39.mjs"
vars(){
 local repo="$1" scope="$2" endpoint
 if [[ "$scope" == repo ]];then endpoint="repos/$repo/actions/variables";else endpoint="repos/$repo/environments/$scope/variables";fi
 gh api --paginate --slurp "$endpoint?per_page=100" | rows_ok
}
retired(){
 vars "$R" repo | retired_ok repo || hold HOSTED_NOT_RETIRED
 vars "$R" "$ENV" | retired_ok env || hold PROTECTED_HOSTED_NOT_RETIRED
}
ci_review(){
 local pr="$1"
 gh api "repos/$R/actions/runs?head_sha=$H&event=pull_request&per_page=100" | ci_ok "$H" || hold EXACT_APPLICABLE_CI
 if [[ "$AUTHORITY" == OWNER_APPROVED_NONPAID_992 ]];then
  owner_release_ok "$H" "$(gh api user --jq .login)" <<<"$pr" || hold EXACT_OWNER_NONPAID_992
 else
  gh api --paginate --slurp "repos/$R/pulls/992/reviews?per_page=100" | review_ok "$H" "$(jq -er .user.login <<<"$pr")" || hold INDEPENDENT_EXACT_REVIEW
 fi
}
quiet(){
 local repo status
 for repo in "$R" "$L";do
  for status in queued in_progress waiting requested pending;do
   gh api "repos/$repo/actions/runs?branch=main&status=$status&per_page=1" | jq -e '.total_count==0 and .workflow_runs==[]' >/dev/null || hold ACTIVE_OR_UNVERIFIED_NO_CANCEL
  done
 done
}
relay_envs=(travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal)
pin_keys=(P6_PHASE5B_RUNTIME_EXECUTABLE_SHA P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA P7_EXPIRY_APPROVED_MAIN_SHA)
check_pin(){
 local repo="$1" scope="$2" key="$3" target="$4" observed
 observed="$(vars "$repo" "$scope" | value "$key")"
 pin_allowed "$observed" "$OLD" "$target" "$scope" || hold PIN_DRIFT
}
pin(){
 local repo="$1" scope="$2" key="$3" observed
 [[ "$(main "$R")" == "$NEW" && "$(main "$L")" == "$RELAY" ]] || hold MAIN_DRIFT
 observed="$(vars "$repo" "$scope" | value "$key")"
 pin_allowed "$observed" "$OLD" "$NEW" "$scope" || hold PIN_DRIFT
 if [[ "$observed" == "$NEW" || "$observed" == __ABSENT__ ]];then return;fi
 if [[ "$scope" == repo ]];then gh variable set "$key" -R "$repo" --body "$NEW";else gh variable set "$key" -R "$repo" --env "$scope" --body "$NEW";fi
 [[ "$(vars "$repo" "$scope" | value "$key")" == "$NEW" ]] || hold PIN_ACK_UNKNOWN
}
all_pins(){
 local action="$1" target="$2" k e
 for k in "${pin_keys[@]}";do
  if [[ "$action" == check ]];then check_pin "$R" repo "$k" "$target";check_pin "$R" "$ENV" "$k" "$target";else pin "$R" repo "$k";pin "$R" "$ENV" "$k";fi
 done
 if [[ "$action" == check ]];then check_pin "$L" repo TRAVNR_APPROVED_TARGET_MAIN_SHA "$target";else pin "$L" repo TRAVNR_APPROVED_TARGET_MAIN_SHA;fi
 for e in "${relay_envs[@]}";do
  if [[ "$action" == check ]];then check_pin "$L" "$e" TRAVNR_APPROVED_TARGET_MAIN_SHA "$target";else pin "$L" "$e" TRAVNR_APPROVED_TARGET_MAIN_SHA;fi
 done
}
pr="$(gh api "repos/$R/pulls/992")"
ci_review "$pr"
if [[ "$MODE" == ADOPT_REVIEWED_RETIRED_992 ]];then
 stage=ORIGINAL_TERMINAL_PRECHECK
 [[ "$(main "$R")" == "$OLD" ]] || hold ORIGINAL_MAIN_DRIFT
 candidate_ok "$H" <<<"$pr" || hold EXACT_READY_PR_NO_AUTO_PROMOTION
 bash "$D/pins.sh" "$OLD" "$RELAY" PAUSED > "$D/pins"
 # S009: retire once and consume its actual receipt instead of requiring
 # a separate owner command followed by another identical custody census.
 # The existing helper keeps the original-close, exact policy, active-run,
 # final custody reconciliation and disable-only readback guards.
 stage=RETIRE_ORIGINAL
 retire_mode="$(retirement_mode "$DISPOSITION")" || hold ORIGINAL_DISPOSITION
 node "$D/retire.mjs" "$retire_mode" > "$D/original.json"
 cat "$D/original.json"
 original_disposition_ok "$DISPOSITION" < "$D/original.json" || hold ORIGINAL_DISPOSITION_NOT_PROVEN
 retired
 echo "ORIGINAL_RETIREMENT_DISPOSITION=$DISPOSITION"
 bash "$D/retention.sh" ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE "$OLD" PAUSED_CODE_CUTOVER_ALLOW_ACKNOWLEDGED_LATE_CLEANUP
 all_pins check "$OLD"
 stage=FINAL_MERGE_GUARD
 # Existing owner aggregate; no raw provider reads or new policy.
 node "$D/funnel.cjs" > "$D/funnel"
 task_ok < "$D/funnel" || hold STOP_OR_UNSETTLED_PRE_TASKS
 bash "$D/pause.sh" VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION "$OLD" "$RELAY" > "$D/paused"
 jq -e '.drainState=="QUIESCENT" and .activeAfter==[] and .githubVariableWritesConfirmed==0' "$D/paused" >/dev/null || hold ACTIVE_OR_PAUSE_DRIFT
 quiet
 retired
 pr="$(gh api "repos/$R/pulls/992")"
 candidate_ok "$H" <<<"$pr" || hold CANDIDATE_DRIFT
 ci_review "$pr"
 [[ "$(main "$R")" == "$OLD" && "$(main "$L")" == "$RELAY" ]] || hold MAIN_DRIFT
 at="$(jq -ser '.[]|select(.status=="P6_SOURCE_RESERVATION_AND_STOP_READONLY")|.at' "$D/funnel")"
 age="$(( $(date -u +%s) - $(date -u -d "$at" +%s) ))"
 ((age>=0 && age<=60)) || hold TASK_CENSUS_STALE
 [[ "$(gh api "repos/$R" --jq .allow_merge_commit)" == true ]] || hold MERGE_METHOD
 adoption_clock_ok "$DISPOSITION" "$(date -u +%s)" || hold ORIGINAL_WINDOW_OPEN
 stage=TARGET_MERGE
 gh pr merge 992 -R "$R" --merge --match-head-commit "$H"
else
 stage=EXACT_MERGED_RECOVERY
fi
NEW="$(main "$R")"
[[ "$NEW" != "$OLD" && "$NEW" =~ ^[a-f0-9]{40}$ ]] || hold MERGE_NOT_ACKNOWLEDGED
pr="$(gh api "repos/$R/pulls/992")"
merged_pr_ok "$H" "$NEW" <<<"$pr" || hold EXACT_MERGE_SCOPE
gh api "repos/$R/git/commits/$NEW" | merged_tree_ok "$H" "$(tree "$H")" || hold MERGE_TREE_DRIFT
retired
stage=PIN_CONVERGENCE
bash "$D/pause.sh" VERIFY_PAUSED_RECOVERY_INVARIANTS "$NEW" "$RELAY" "$OLD" > "$D/recovery"
all_pins check "$NEW"
# This is convergence of already-disabled admission and existing retention
# pins, not a restart. A post-merge STOP must not strand expiry on old pins.
all_pins write "$NEW"
stage=NEW_RETENTION_BASELINE
bash "$D/pins.sh" "$NEW" "$RELAY" PAUSED > "$D/pins"
bash "$D/retention.sh" ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE "$NEW" PAUSED_CODE_CUTOVER_ALLOW_ACKNOWLEDGED_LATE_CLEANUP
retired
echo "DAY8_992_RETIRED_SUCCESSOR_ADOPTED main=$NEW relay=$RELAY authority=$AUTHORITY mode=$MODE"
if [[ "$AUTHORITY" == OWNER_APPROVED_NONPAID_992 ]];then echo "independentEngineeringReview=false";fi
echo "NO_PAID_GO_NO_REPLAY_NO_MIGRATION_NO_REPUBLISH; verify new main worker evidence separately"
