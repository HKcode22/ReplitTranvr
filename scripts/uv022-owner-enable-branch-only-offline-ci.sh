#!/usr/bin/env bash
# S109: exactly one UV022-only offline CI batch; no main/pilot automation changes.
set -Eeuo pipefail
set +x
export GH_PROMPT_DISABLED=1
R='HKcode22/ReplitTranvr'
B="$(sed -n 's/.*"branch": *"\([^"]*\)".*/\1/p' "$(dirname "${BASH_SOURCE[0]}")/../config/phase6b/release-branch.json")"
WF='uv022-offline.yml'
ID=454313106
command -v gh >/dev/null
gh auth status >/dev/null 2>&1
say(){ printf 'S109 %s\n' "$*"; }
# This workflow has no copy on main. Native main schedule cannot be enabled.
if gh api "repos/$R/contents/.github/workflows/$WF?ref=main" >/dev/null 2>&1; then
 say 'HOLD_WORKFLOW_EXISTS_ON_MAIN_REFUSE_ENABLE'; exit 2
fi
branchwf=$(gh api "repos/$R/contents/.github/workflows/$WF?ref=$B" --jq .path)
[[ "$branchwf" == ".github/workflows/$WF" ]] || { say 'HOLD_BRANCH_WORKFLOW_MISSING'; exit 2; }
state=$(gh api "repos/$R/actions/workflows/$ID" --jq .state)
actualpath=$(gh api "repos/$R/actions/workflows/$ID" --jq .path)
[[ "$actualpath" == ".github/workflows/$WF" ]] || { say 'HOLD_IDENTITY'; exit 2; }
[[ "$state" == active || "$state" == disabled_manually ]] || { say "HOLD_STATE_$state"; exit 2; }
if [[ "$state" != active ]]; then
 gh api -X PUT "repos/$R/actions/workflows/$ID/enable" >/dev/null
fi
[[ "$(gh api "repos/$R/actions/workflows/$ID" --jq .state)" == active ]] ||
 { say 'HOLD_ENABLE_READBACK'; exit 2; }
HEAD=$(gh api "repos/$R/git/ref/heads/$B" --jq .object.sha)
[[ "$HEAD" =~ ^[a-f0-9]{40}$ ]] || { say 'HOLD_HEAD'; exit 2; }
MARKER='.github/uv022-run-batch.trigger'
oldsha=''
if oldsha=$(gh api "repos/$R/contents/$MARKER?ref=$B" --jq .sha 2>/dev/null); then
 [[ "$oldsha" =~ ^[a-f0-9]{40}$ ]] || { say 'HOLD_MARKER_SHA'; exit 2; }
else oldsha=''; fi
label="S109 UV022 only offline CI; parent=$HEAD; utc=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
bytes=$(printf '%s\n' "$label" | base64 | tr -d '\r\n')
if [[ -n "$oldsha" ]]; then
 newsha=$(gh api -X PUT "repos/$R/contents/$MARKER" \
  -f "message=ci(uv022): one explicit isolated four-job offline batch" \
  -f "branch=$B" -f "content=$bytes" -f "sha=$oldsha" --jq .commit.sha) || {
    say 'HOLD_MARKER_WRITE_UNKNOWN_NO_BLIND_REPLAY'; exit 2;
  }
else
 newsha=$(gh api -X PUT "repos/$R/contents/$MARKER" \
  -f "message=ci(uv022): one explicit isolated four-job offline batch" \
  -f "branch=$B" -f "content=$bytes" --jq .commit.sha) || {
    say 'HOLD_MARKER_WRITE_UNKNOWN_NO_BLIND_REPLAY'; exit 2;
  }
fi
[[ "$newsha" =~ ^[a-f0-9]{40}$ ]] || { say 'HOLD_NEW_COMMIT'; exit 2; }
say "BRANCH_ONLY_OFFLINE_CI_SUBMITTED_SHA=$newsha"
say 'Four jobs: regression, disposable PG16, authentic SQL PG16, complete-main offline'
say 'No provider, existing production DB, paid request, protected admission or Cycle2 authorization.'
gh run list -R "$R" -w "$WF" --branch "$B" --limit 8 \
 --json databaseId,headSha,status,conclusion,workflowName,createdAt \
 --jq ".[] | select(.headSha==\"$newsha\") | {id:.databaseId,head:.headSha,status,conclusion,createdAt}"
say 'If absent, check Actions event ingestion; do NOT commit another marker blindly.'
