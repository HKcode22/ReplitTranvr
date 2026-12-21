#!/usr/bin/env bash
# Owner-operated, one-command adoption of exact-head green relay PR #46.
# S049: pin actual current PR head, not its outdated December 20 CI comment.
# Does not affect Travnr main/pilot, PostgreSQL, paid jobs, or external cron config.
# Idempotent: if merge succeeds but pin update fails, rerun exactly this script.
set -Eeuo pipefail
set +x
umask 077

TARGET='HKcode22/ReplitTranvr'
RELAY='HKcode22/TravnrClockRelay'
TARGET_SHA='7c17d960b1188ae5ef48dc0cb3021007d9402016'
RELAY_BASE='e22cd1bca36a93bbb46bc22962a13b982b01ffec'
RELAY_LEGACY_PIN='2d96b22345908aa4334335aa899aec71b2fec2cb'
PR_HEAD='ad1235958a53c1c54018badddafb3e0386c25734'
PR=46
PIN='P6_RELAY_APPROVED_EXECUTABLE_SHA'
stop(){ printf 'UV022_RETENTION_CUTOVER_REFUSED %s\n' "$1" >&2; exit 2; }
command -v gh >/dev/null || stop 'GITHUB_CLI_NOT_AVAILABLE'

# Exact immutable target; the relay change is independent of the UV022 branch.
test "$(gh api "repos/$TARGET/git/ref/heads/main" --jq '.object.sha')" = "$TARGET_SHA" || stop 'TARGET_MAIN_DRIFT'
test "$(gh api "repos/$TARGET/actions/runs/50745393920" --jq '.conclusion')" = success || stop 'ORIGINAL_RETENTION_READBACK_NOT_GREEN'
pr_head_now="$(gh api "repos/$RELAY/pulls/$PR" --jq '.head.sha')"
test "$pr_head_now" = "$PR_HEAD" || stop 'EXACT_PR_HEAD_DRIFT'
test "$(gh api "repos/$RELAY/pulls/$PR" --jq '.base.ref')" = main || stop 'PR_NOT_FOR_RELAY_MAIN'
test "$(gh api "repos/$RELAY/pulls/$PR" --jq '.head.repo.full_name')" = "$RELAY" || stop 'UNEXPECTED_PR_SOURCE_REPO'
for run in 50700148882 50700148935 50700149004 50700148847; do
  result="$(gh api "repos/$RELAY/actions/runs/$run" --jq '[.head_sha,.conclusion,.event,.run_attempt|tostring] | join("|")')"
  test "$result" = "$PR_HEAD|success|pull_request|1" || stop "PR_CI_${run}_UNVERIFIED"
done

relay_main="$(gh api "repos/$RELAY/git/ref/heads/main" --jq '.object.sha')"
merged="$(gh api "repos/$RELAY/pulls/$PR" --jq '.merged')"
if [[ "$relay_main" == "$RELAY_BASE" ]]; then
  test "$merged" = false || stop 'PR_MERGE_STATE_INCONSISTENT'
  test "$(gh api "repos/$RELAY/pulls/$PR" --jq '.state')" = open || stop 'PR_NOT_OPEN'
  test "$(gh api "repos/$RELAY/pulls/$PR" --jq '.draft')" = false || stop 'PR_IS_DRAFT'
  test "$(gh api "repos/$RELAY/pulls/$PR" --jq '.mergeable')" = true || stop 'PR_NOT_MERGEABLE'
  test "$(gh api "repos/$RELAY/pulls/$PR" --jq '.base.sha')" = "$RELAY_BASE" || stop 'BASE_SHA_DRIFT'
else
  test "$merged" = true || stop 'RELAY_MAIN_NOT_APPROVED_SUCCESSOR'
  test "$relay_main" = "$(gh api "repos/$RELAY/pulls/$PR" --jq '.merge_commit_sha')" || stop 'MERGED_PR_NOT_LATEST_RELAY_MAIN'
fi

# One existing relay with an actual rolling independent wake, not an inert
# merged backstop. Refuse a disabled or misrouted existing controller.
test "$(gh api "repos/$RELAY/actions/variables/TRAVNR_RELAY_MODE" --jq '.value')" = MULTI_LANE || stop 'RELAY_NOT_MULTI_LANE'
test "$(gh api "repos/$RELAY/actions/variables/TRAVNR_RELAY_ROLLING_ENABLED" --jq '.value')" = 1 || stop 'RELAY_ROLLING_DISABLED'
test "$(gh api "repos/$RELAY/actions/variables/TRAVNR_RELAY_ROLLING_ROUTE" --jq '.value')" = INDEPENDENT_WAKE || stop 'RELAY_NOT_INDEPENDENT_WAKE'
test "$(gh api "repos/$RELAY/actions/variables/TRAVNR_APPROVED_TARGET_MAIN_SHA" --jq '.value')" = "$TARGET_SHA" || stop 'RELAY_TARGET_SHA_DRIFT'
forward_ready="$(gh api "repos/$RELAY/environments/travnr-target-forward/variables/TRAVNR_TARGET_FORWARD_ENV_READY" --jq '.value' 2>/dev/null || true)"
if [[ -z "$forward_ready" ]]; then
  forward_ready="$(gh api "repos/$RELAY/actions/variables/TRAVNR_TARGET_FORWARD_ENV_READY" --jq '.value' 2>/dev/null || true)"
fi
test "$forward_ready" = 1 || stop 'FORWARD_ENV_NOT_READY'


# Enumerate and verify ALL existing repo and environment variable scopes.
# We never create new secrets, variables, environments, schedulers or roles.
env_list="$(gh api --paginate "repos/$RELAY/environments?per_page=100" --jq '.environments[].name')" || stop 'RELAY_ENVIRONMENT_LIST_UNAVAILABLE'
[[ -n "$env_list" ]] || stop 'NO_RELAY_ENVIRONMENTS'
# Only the existing relay runtime's four known protected pin scopes matter.
# Unrelated GH deployment environments with spaces are not a launch gate.
contains_env(){
  [[ $'\n'"$env_list"$'\n' == *$'\n'"$1"$'\n'* ]]
}
contains_env 'travnr-target-forward' || stop 'TARGET_FORWARD_ENV_MISSING'
scopes=("repos/$RELAY/actions/variables")
for env in travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal; do
  if contains_env "$env"; then
    scopes+=("repos/$RELAY/environments/$env/variables")
  fi
done
pins=()
for scope in "${scopes[@]}"; do
  # Repository/environments Actions variable APIs cap pages at 30.
  value="$(gh api --paginate "$scope?per_page=30" --jq '.variables[] | select(.name=="P6_RELAY_APPROVED_EXECUTABLE_SHA") | .value')"
  [[ -z "$value" ]] && continue
  [[ "$value" == "$RELAY_BASE" || "$value" == "$RELAY_LEGACY_PIN" || "$value" == "$relay_main" ]] || stop 'EXISTING_PIN_VALUE_DRIFT'
  pins+=("$scope/$PIN")
done
((${#pins[@]} > 0)) || stop 'EXISTING_PIN_MISSING'
[[ "${pins[0]}" == "repos/$RELAY/actions/variables/$PIN" ]] || stop 'REPOSITORY_PIN_MISSING'

# Start the short, ordered cutover only after verifying existing permissions,
# reviewed PR, CI, target main and all existing pin values.
if [[ "$relay_main" == "$RELAY_BASE" ]]; then
  gh pr merge "$PR" -R "$RELAY" --merge --match-head-commit "$PR_HEAD" || stop 'MERGE_UNKNOWN_RESTART_TO_RECOVER'
fi
new_sha="$(gh api "repos/$RELAY/git/ref/heads/main" --jq '.object.sha')"
test "$new_sha" != "$RELAY_BASE" || stop 'MERGE_NOT_VISIBLE'
test "$new_sha" = "$(gh api "repos/$RELAY/pulls/$PR" --jq '.merge_commit_sha')" || stop 'MERGE_IDENTITY_DRIFT'
for url in "${pins[@]}"; do
  value="$(gh api "$url" --jq '.value')"
  if [[ "$value" != "$new_sha" ]]; then
    [[ "$value" == "$RELAY_BASE" || "$value" == "$RELAY_LEGACY_PIN" ]] || stop 'PIN_CHANGED_DURING_CUTOVER'
    gh api --method PATCH "$url" -f "name=$PIN" -f "value=$new_sha" >/dev/null || stop 'PIN_PATCH_UNKNOWN_RESTART_TO_RECOVER'
  fi
  test "$(gh api "$url" --jq '.value')" = "$new_sha" || stop 'PIN_READBACK_MISMATCH'
done

test "$(gh api "repos/$RELAY/git/ref/heads/main" --jq '.object.sha')" = "$new_sha" || stop 'RELAY_MAIN_CHANGED_DURING_CUTOVER'
test "$(gh api "repos/$TARGET/git/ref/heads/main" --jq '.object.sha')" = "$TARGET_SHA" || stop 'TARGET_MAIN_CHANGED_DURING_CUTOVER'
printf 'UV022_RETENTION_BACKSTOP_RELAY_CODE_AND_PIN_ADOPTED=%s\n' "$new_sha"
printf 'EXISTING_RELAY_PIN_SCOPES_VERIFIED=%s\n' "${#pins[@]}"
echo 'No paid SOURCE/POST request, PostgreSQL write, cron creation or workflow cancellation was initiated by this script.'
echo 'Actual NEXT rolling-root retention receipt must independently confirm schedule and due-only behavior.'
