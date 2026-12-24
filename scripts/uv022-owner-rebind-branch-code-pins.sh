#!/usr/bin/env bash
# S136: rebind the two existing UV022 branch-only code pins to the exact
# accepted clean-branch SHA.  The protected jobs use phase6-protected-runtime,
# so that environment scope is authoritative over a repository secret with the
# same name.  This script never enables a paid path, grants SQL, or prints a
# secret value.
set -Eeuo pipefail
set +x
export GH_PROMPT_DISABLED=1

R='HKcode22/ReplitTranvr'
B='phase6b/uv022-clean-restart'
ENVIRONMENT='phase6-protected-runtime'
CI=454313106
MANUAL='phase6-private-transport-two-login-readonly-manual.yml'
AUDIT_CONFIRM='UV022_AUDIT_EXISTING_ACTORS_NO_PAID'

echo 'S136_BRANCH_CODE_PIN_REBIND_BEGIN'
command -v gh >/dev/null
gh auth status >/dev/null 2>&1

HEAD=$(gh api "repos/$R/git/ref/heads/$B" --jq .object.sha)
[[ "$HEAD" =~ ^[a-f0-9]{40}$ ]] || { echo 'HOLD_BRANCH_HEAD_INVALID'; exit 2; }

# Do not mutate an approval secret until one and only one exact-head run has
# passed the four required offline job families.
mapfile -t RUNS < <(gh api "repos/$R/actions/workflows/$CI/runs?branch=$B&per_page=100" \
  --jq ".workflow_runs[] | select(.head_sha==\"$HEAD\" and .status==\"completed\" and .conclusion==\"success\") | .id")
[[ "${#RUNS[@]}" == 1 ]] || {
  echo 'HOLD_EXACT_HEAD_FOUR_JOB_CI_NOT_UNIQUELY_GREEN'
  exit 2
}
CI_RUN=${RUNS[0]}
for job in regression pg16-disposable pg16-authentic-sql-contracts complete-main-offline; do
  mapfile -t JOBS < <(gh api "repos/$R/actions/runs/$CI_RUN/jobs?per_page=100" \
    --jq ".jobs[] | select(.name==\"$job\" and .conclusion==\"success\") | .id")
  [[ "${#JOBS[@]}" == 1 ]] || {
    echo "HOLD_OFFLINE_CI_JOB_$job"
    exit 2
  }
done
echo "S136_EXACT_HEAD_FOUR_JOB_GREEN run=$CI_RUN"

# These names are intentionally branch-only.  The repository copies keep
# non-environment branch jobs deterministic; the environment copies are the
# values consumed by every protected actor job in the current workflow.
for name in UV022_APPROVED_SOURCE_CODE_SHA UV022_APPROVED_PRE_CODE_SHA; do
  gh secret set "$name" --repo "$R" --env "$ENVIRONMENT" --body "$HEAD" >/dev/null
done
for name in UV022_APPROVED_SOURCE_CODE_SHA UV022_APPROVED_PRE_CODE_SHA; do
  gh secret set "$name" --repo "$R" --body "$HEAD" >/dev/null
done
echo 'S136_BRANCH_CODE_PINS_BOUND_REPOSITORY_AND_PROTECTED_ENVIRONMENT'

# Re-run only the existing read-only actor census.  A dispatch acknowledgement
# is not a deployment receipt; the caller must inspect the completed run.
gh workflow run "$MANUAL" -R "$R" --ref "$B" \
  -f confirm="$AUDIT_CONFIRM"
echo 'S136_NONPAID_ACTOR_AUDIT_REQUESTED_NOT_LIVE_GO'
gh run list -R "$R" -w "$MANUAL" --branch "$B" --limit 6 \
  --json databaseId,headSha,status,conclusion,createdAt
