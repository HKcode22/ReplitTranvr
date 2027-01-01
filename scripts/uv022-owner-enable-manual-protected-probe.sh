#!/usr/bin/env bash
# S109: separate registered protected manual-only UV022 branch workflow.
# Requires exact-head 4/4 OFFLINE CI. Enables NO main schedule; launches
# ONLY the nonpaid, no-live-DB clean-branch probe, not paid admission.
set -Eeuo pipefail
set +x
export GH_PROMPT_DISABLED=1
R='HKcode22/ReplitTranvr'
B="$(sed -n 's/.*"branch": *"\([^"]*\)".*/\1/p' "$(dirname "${BASH_SOURCE[0]}")/../config/phase6b/release-branch.json")"
NAME='phase6-private-transport-two-login-readonly-manual.yml'
ID=418997269
CI=454313106
echo "S109_MANUAL_BRANCH_PROBE_BEGIN"
command -v gh >/dev/null
gh auth status >/dev/null 2>&1
wf=$(gh api "repos/$R/actions/workflows/$ID" --jq .path)
[[ "$wf" == ".github/workflows/$NAME" ]] || {
  echo 'HOLD_REGISTERED_WORKFLOW_ID_CHANGED';exit 2;
}
mainfile=$(gh api "repos/$R/contents/.github/workflows/$NAME?ref=main" --jq .content | tr -d '\r\n' | base64 --decode)
branchfile=$(gh api "repos/$R/contents/.github/workflows/$NAME?ref=$B" --jq .content | tr -d '\r\n' | base64 --decode)
# Both definitions are MANUAL ONLY. The main copy has no schedule.
# Never pipe a large (1,216-line) registered branch workflow through
# grep -q while pipefail is set: grep -q closes early; printf receives
# SIGPIPE and the pipeline incorrectly reports HOLD_NO_MANUAL_DISPATCH.
# Here-strings preserve the exact anchored match without a broken pipe.
for source in "$mainfile" "$branchfile"; do
  grep -q '^  workflow_dispatch:' <<< "$source" ||
    { echo 'HOLD_NO_MANUAL_DISPATCH'; exit 2; }
  if grep -Eq '^  (schedule|push|pull_request|repository_dispatch|workflow_call):' <<< "$source"; then
    echo 'HOLD_MAIN_AUTOMATION_EVENT_CONFLICT';exit 2
  fi
done
grep -Fq 'UV022_BRANCH_ONLY_NO_MAIN_APPROVAL' <<< "$branchfile" ||
 { echo 'HOLD_BRANCH_INERT_INPUT_MISSING';exit 2; }
HEAD=$(gh api "repos/$R/git/ref/heads/$B" --jq .object.sha)
[[ "$HEAD" =~ ^[a-f0-9]{40}$ ]] || { echo 'HOLD_HEAD';exit 2; }
# Offline result must match this precise head and every job family.
runs=$(gh api "repos/$R/actions/workflows/$CI/runs?branch=$B&per_page=30" \
  --jq ".workflow_runs[] | select(.head_sha==\"$HEAD\" and .status==\"completed\" and .conclusion==\"success\") | .id")
[[ "$(printf '%s\n' "$runs" | grep -Ec '^[0-9]+$' || true)" == 1 ]] ||
 { echo 'HOLD_EXACT_HEAD_FOUR_JOB_CI_NOT_UNIQUELY_GREEN';exit 2; }
CI_RUN="$runs"
for job in regression pg16-disposable pg16-authentic-sql-contracts complete-main-offline pg16-day-publication; do
  n=$(gh api "repos/$R/actions/runs/$CI_RUN/jobs?per_page=100" \
    --jq ".jobs[] | select(.name==\"$job\" and .conclusion==\"success\") | .id" |
    grep -Ec '^[0-9]+$' || true)
  [[ "$n" == 1 ]] || { echo "HOLD_OFFLINE_CI_JOB_$job";exit 2; }
done
echo "S109_OFFLINE_EXACT_SHA_FOUR_JOB_GREEN=$HEAD run=$CI_RUN"
state=$(gh api "repos/$R/actions/workflows/$ID" --jq .state)
[[ "$state" == active || "$state" == disabled_manually ]] || {
 echo "HOLD_REGISTERED_MANUAL_STATE=$state";exit 2;
}
if [[ "$state" != active ]]; then
  gh api -X PUT "repos/$R/actions/workflows/$ID/enable" >/dev/null
fi
[[ "$(gh api "repos/$R/actions/workflows/$ID" --jq .state)" == active ]] ||
 { echo 'HOLD_MANUAL_WORKFLOW_ENABLE_ACK';exit 2; }
[[ "$(gh api "repos/$R/actions/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml" --jq .state)" == disabled_manually ]] ||
 { echo 'HOLD_UNSAFE_MAIN_SCHEDULE_SHARED_WORKFLOW';exit 2; }
# Do not infer that a dispatch ACK is a completed protected job.
gh workflow run "$NAME" -R "$R" --ref "$B" \
  -f confirm=UV022_NONPAID_BRANCH_PROBE_NO_GO \
  -f approved_main_sha=UV022_BRANCH_ONLY_NO_MAIN_APPROVAL
echo 'S109_BRANCH_MANUAL_NONPAID_PROBE_REQUESTED_NOT_LIVE_GO'
gh run list -R "$R" -w "$NAME" --branch "$B" --limit 6 \
 --json databaseId,headSha,status,conclusion,createdAt
