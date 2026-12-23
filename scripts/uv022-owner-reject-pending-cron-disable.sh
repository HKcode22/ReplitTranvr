#!/usr/bin/env bash
# S107: reject ONLY mistakenly queued Cron DISABLE_EXACT run.
# No Cron service mutation, no paid API, no SQL, no main workflow enable.
set -Eeuo pipefail
set +x
export GH_PROMPT_DISABLED=1
C='HKcode22/TravnrClockRelay'
T='HKcode22/ReplitTranvr'
RUN=51261770028
ENV_ID=27701383133
WF_ID=422263744
SHA=3592253be2a1078f7369c9736353a03479bafd71
command -v gh >/dev/null; gh auth status >/dev/null 2>&1
[[ "$(gh api "repos/$C/git/ref/heads/main" --jq '.object.sha')" == "$SHA" ]] ||
 { echo 'HOLD_RELAY_SHA_DRIFT'; exit 2; }
[[ "$(gh api "repos/$C/actions/runs/$RUN" --jq '.workflow_id')" == "$WF_ID" ]] ||
 { echo 'HOLD_UNEXPECTED_CRON_ADMIN'; exit 2; }
state=$(gh api "repos/$C/actions/runs/$RUN" --jq '.status')
if [[ "$state" == waiting || "$state" == pending ]]; then
 actual=$(gh api "repos/$C/actions/runs/$RUN/pending_deployments" \
   --jq ".[] | select(.environment.id==$ENV_ID) | .environment.id")
 [[ "$actual" == "$ENV_ID" ]] ||
   { echo 'HOLD_EXPECTED_PROTECTED_ENVIRONMENT_NOT_PENDING'; exit 2; }
 # Reject, NEVER approve. Do not retry unknown POSTs; inspect state instead.
 gh api -X POST "repos/$C/actions/runs/$RUN/pending_deployments" \
   -F "environment_ids[]=$ENV_ID" -f state=rejected \
   -f comment='Owner reversal: preserve Cron backup, reject S102 DISABLE_EXACT' \
   --jq '.[] | {state,environment:.environment.name}' ||
   { echo 'HOLD_REJECTION_ACK_UNKNOWN_INSPECT_GITHUB'; exit 2; }
fi
state=$(gh api "repos/$C/actions/runs/$RUN" --jq '.status')
conclusion=$(gh api "repos/$C/actions/runs/$RUN" --jq '.conclusion')
printf 'CRON_DISABLE_ADMIN_STATUS=%s CONCLUSION=%s\n' "$state" "$conclusion"
[[ "$state" == completed ]] || { echo 'HOLD_ADMIN_NOT_TERMINAL_NEVER_APPROVE'; exit 2; }
# Leave Cron jobs 8890475/8890476 alone; do not set repo forwarding GO.
gh api "repos/$C/actions/workflows/external-clock.yml" --jq '{name,state,id}'
gh api "repos/$T/actions/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml" \
 --jq '{name,state,id}'
gh api "repos/$C/actions/runs?per_page=8" \
 --jq '.workflow_runs[] | {id,created_at,display_title,status,conclusion}'
echo 'CRON SERVICE JOB ENABLED STATES/EXPIRY NOT VERIFIED HERE'
echo 'UV022 SHARED GH PROTECTED WORKFLOW DISABLED; DO NOT ENABLE ITS MAIN CRON BLINDLY'
echo 'OLD MAIN COLLECTOR REMAINS PAUSED; PILOT CI PRESERVED'
