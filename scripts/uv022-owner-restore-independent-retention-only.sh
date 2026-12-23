#!/usr/bin/env bash
# S112: exceptionally restore ONLY ORIGINAL-MAIN no-provider legal retention.
# UV020/main paid SOURCE/POST and its CI remain DISABLED; pilot/UV022 CI unaffected.
# This is a bounded workflow-state action, NOT a production-code/SQL/GO mutation.
set -Eeuo pipefail
set +x
umask 077
export GH_PROMPT_DISABLED=1
R='HKcode22/ReplitTranvr'
MAIN='7c17d960b1188ae5ef48dc0cb3021007d9402016'
ID=420741885
NAME='phase5-primary-fids-expiry-no-provider.yml'
hold(){ printf 'S112_RETENTION_HOLD_%s\n' "$1" >&2; exit 2; }
command -v gh >/dev/null || hold GITHUB_CLI
gh auth status >/dev/null 2>&1 || hold AUTH
[[ "$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)" == "$MAIN" ]] ||
  hold ORIGINAL_MAIN_DRIFT
wf=$(gh api "repos/$R/actions/workflows/$ID")
[[ "$(printf '%s' "$wf" | gh api --input - --jq .path 2>/dev/null || true)" == ".github/workflows/$NAME" ]] ||
  hold WRONG_WORKFLOW_ID
state=$(printf '%s' "$wf" | gh api --input - --jq .state 2>/dev/null || true)
[[ "$state" == active || "$state" == disabled_manually ]] || hold UNEXPECTED_WORKFLOW_STATE
for name in phase5-one-signed-day-source-child-dispatch.yml \
 phase5-one-signed-future-post-v0083-main-manual.yml \
 phase6-autonomous-gh-controller-heartbeat-no-provider.yml; do
 [[ "$(gh api "repos/$R/actions/workflows/$name" --jq .state)" == disabled_manually ]] ||
   hold PAID_OR_CONTROLLER_MAIN_NOT_DISABLED
done
# Immutable main workflow file, no-provider/reader-approved retention contract.
tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT
gh api "repos/$R/contents/.github/workflows/$NAME?ref=$MAIN" --jq .content |
  tr -d '\r\n' | base64 --decode > "$tmp" || hold PINNED_WORKFLOW_MISSING
grep -Fxq 'name: Phase5 primary FIDS expiry (STOP default, no provider)' "$tmp" ||
 hold WRONG_MAIN_WORKFLOW
grep -Fq "cron: '7,22,37,52 * * * *'" "$tmp" || hold ORIGINAL_DUE_CADENCE_DRIFT
for check in "AERODATABOX_API_KEY: ''" "RAPIDAPI_KEY: ''" \
 "AERODATABOX_WEBHOOK_SECRET: ''" "ADB_AUTO_COLLECT: '0'" \
 "V39_PHASE6_PROCESS_ARMED: '0'" "V39_PHASE6_OWNER_APPROVED: '0'"; do
 grep -Fq "$check" "$tmp" || hold NONPAID_ENV_CONTRACT_DRIFT
done
mapfile -t jobs < <(sed -n '/^jobs:/,$p' "$tmp" | \
 grep -E '^  [a-z][a-z0-9_-]+:$' | sed -E 's/^  ([^:]+):$/\1/')
[[ "${#jobs[@]}" == 2 && "${jobs[0]}" == primary-fids-expiry &&
 "${jobs[1]}" == phase7-expiry ]] || hold UNEXPECTED_MAIN_JOB
[[ "$(gh variable get P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA -R "$R")" == "$MAIN" ]] ||
 hold RETENTION_APPROVED_SHA
[[ "$(gh variable get P5_PRIMARY_FIDS_EXPIRY_ENABLED -R "$R")" == true ]] ||
 hold ORIGINAL_PRIMARY_EXPIRY_DISABLED
[[ "$(gh variable get P5_PRIMARY_FIDS_EXPIRY_APPROVAL -R "$R")" == \
 APPLY_REVIEWED_PRIMARY_FIDS_EXPIRY_ONLY_NO_PROVIDER ]] || hold ORIGINAL_RETENTION_APPROVAL_MISSING
# No variable, secret or role writes. The independent P7 lane retains its own
# runner guards and may stay skipped. Current primary/private APPLY is checked
# separately by real protected records, never inferred from enabling GitHub.
if [[ "$state" != active ]]; then
 gh api -X PUT "repos/$R/actions/workflows/$ID/enable" >/dev/null ||
  hold ENABLE_ACK_UNKNOWN_INSPECT_ID_420741885
fi
[[ "$(gh api "repos/$R/actions/workflows/$ID" --jq .state)" == active ]] ||
 hold ENABLE_READBACK
for name in phase5-one-signed-day-source-child-dispatch.yml \
 phase5-one-signed-future-post-v0083-main-manual.yml \
 phase6-autonomous-gh-controller-heartbeat-no-provider.yml; do
 [[ "$(gh api "repos/$R/actions/workflows/$name" --jq .state)" == disabled_manually ]] ||
  hold POSTENABLE_MAIN_OVERLAP
done
echo 'S112_ORIGINAL_LEGAL_RETENTION_ONLY_ENABLED_NO_PROVIDER'
echo 'S112_NO_SOURCE_POST_PAID_MAIN_REACTIVATION'
echo 'S112_ACTUAL_DUE_SQL_AND_PRIVATE_P7_READBACK_STILL_REQUIRED'
gh api "repos/$R/actions/workflows/$ID" --jq '{id,name,state,path}'
