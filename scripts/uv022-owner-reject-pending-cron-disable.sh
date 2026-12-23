#!/usr/bin/env bash
# S108: Reconcile the ONE mistakenly requested protected Cron DISABLE_EXACT.
# IMPORTANT: GitHub rejected it already on 2026-12-23; a failure conclusion
# with zero pending deployments is expected and is NOT a second failure.
# Never enable/disable/edit the two managed Cron service jobs here.
set -Eeuo pipefail
set +x
export GH_PROMPT_DISABLED=1
C='HKcode22/TravnrClockRelay'
RUN=51261770028
WF_ID=422263744
ENV_ID=27701383133
command -v gh >/dev/null
gh auth status >/dev/null 2>&1
state=$(gh api "repos/$C/actions/runs/$RUN" --jq '.status')
workflow=$(gh api "repos/$C/actions/runs/$RUN" --jq '.workflow_id')
[[ "$workflow" == "$WF_ID" ]] || { echo 'S108_HOLD_UNEXPECTED_WORKFLOW'; exit 2; }
if [[ "$state" == waiting || "$state" == pending ]]; then
  pending=$(gh api "repos/$C/actions/runs/$RUN/pending_deployments" \
    --jq ".[] | select(.environment.id==$ENV_ID) | .environment.id")
  [[ "$pending" == "$ENV_ID" ]] || { echo 'S108_HOLD_EXPECTED_ENV_NOT_PENDING'; exit 2; }
  # DO NOT inspect the response through the old broken --jq: that rejected
  # the run successfully but caused "expected an object but got string".
  # On an unknown HTTP outcome, do not retry; read back this exact run.
  gh api -X POST "repos/$C/actions/runs/$RUN/pending_deployments" \
    -F "environment_ids[]=$ENV_ID" -f state=rejected \
    -f comment='Owner reversed S102 Cron disable: preserve the independent backup' \
    >/dev/null || { echo 'S108_HOLD_UNKNOWN_REJECTION_POST_READBACK_REQUIRED'; exit 2; }
fi
state=$(gh api "repos/$C/actions/runs/$RUN" --jq '.status')
conclusion=$(gh api "repos/$C/actions/runs/$RUN" --jq '.conclusion')
pending_count=$(gh api "repos/$C/actions/runs/$RUN/pending_deployments" --jq 'length')
printf 'S108_CRON_ADMIN_RUN status=%s conclusion=%s pending=%s\n' "$state" "$conclusion" "$pending_count"
[[ "$state" == completed && "$pending_count" == 0 ]] ||
 { echo 'S108_HOLD_CRON_ADMIN_NOT_TERMINAL'; exit 2; }
[[ "$conclusion" == failure || "$conclusion" == cancelled || "$conclusion" == skipped ]] ||
 { echo 'S108_HOLD_UNEXPECTED_CRON_ADMIN_COMPLETION_MAY_HAVE_MUTATED_SERVICE'; exit 2; }
echo 'S108_OLD_CRON_DISABLE_REJECTED_OR_CANCELLED_NO_SERVICE_MUTATION_FROM_THIS_SCRIPT'
echo 'Both Cron job service enabled flags / lease are separate evidence and NOT proven here.'
