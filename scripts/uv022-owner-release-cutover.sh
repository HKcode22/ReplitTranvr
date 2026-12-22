#!/usr/bin/env bash
# UV022 S066 owner-operated protected relay cutover.
# One existing relay, existing restricted Replit PostgreSQL, no new infra.
# --audit: READ ONLY; --apply: owner's explicitly requested coordinated
# historical-main paid fanout stop + relay PR promotion/repin + branch wake.
# NO direct provider call, DB write, role grant, secret readback or replay.
set -Eeuo pipefail
set +x
umask 077
T='HKcode22/ReplitTranvr'
R='HKcode22/TravnrClockRelay'
TARGET_BRANCH='phase6b/uv022-clean-restart'
RELAY_BASE='540fddfdee5615ea0348da5a4aa893482bfbd08e'
RELAY_PR_HEAD='d7fa45a1fdcbea9af98d65997cd56bc080fce088'
RELAY_PR=47
MAIN_TARGET_SHA='7c17d960b1188ae5ef48dc0cb3021007d9402016'
RELAY_CI=50802024125
NEED_TARGET_JOBS=(regression complete-main-offline pg16-disposable pg16-authentic-sql-contracts)
stop(){ printf 'UV022_RELEASE_HOLD %s\n' "$1" >&2; exit 2; }
say(){ printf 'UV022_RELEASE %s\n' "$1"; }
[[ "${1:-}" == '--audit' || "${1:-}" == '--apply' ]] || stop 'USAGE__AUDIT_OR__APPLY'
mode=$1
command -v gh >/dev/null || stop 'GITHUB_CLI_MISSING'
gh auth status >/dev/null 2>&1 || stop 'GITHUB_AUTH_REQUIRED'
get(){ gh api "$1" --jq "$2" 2>/dev/null; }
sha(){ [[ "$1" =~ ^[0-9a-f]{40}$ ]]; }
RHEAD="$(get "repos/$R/git/ref/heads/main" '.object.sha')" || stop 'RELAY_MAIN_UNREADABLE'
MHEAD="$(get "repos/$T/git/ref/heads/main" '.object.sha')" || stop 'TARGET_MAIN_UNREADABLE'
BHEAD="$(get "repos/$T/git/ref/heads/$TARGET_BRANCH" '.object.sha')" || stop 'UV022_BRANCH_UNREADABLE'
sha "$RHEAD" && sha "$MHEAD" && sha "$BHEAD" || stop 'REPOSITORY_SHA_INVALID'
[[ "$MHEAD" == "$MAIN_TARGET_SHA" ]] || stop 'MAIN_RETENTION_IDENTITY_DRIFT'
say "UV022_BRANCH_HEAD=$BHEAD"
say "MAIN_RETENTION_HEAD=$MHEAD"
say "RELAY_MAIN_HEAD=$RHEAD"
PR_HEAD="$(get "repos/$R/pulls/$RELAY_PR" '.head.sha')" || stop 'RELAY_PR_UNREADABLE'
[[ "$PR_HEAD" == "$RELAY_PR_HEAD" ]] || stop 'RELAY_PR_HEAD_DRIFT'
PR_BASE="$(get "repos/$R/pulls/$RELAY_PR" '.base.ref')" || stop 'RELAY_PR_BASE_UNREADABLE'
[[ "$PR_BASE" == main ]] || stop 'RELAY_PR_BASE_MISMATCH'
RELAY_PR_CI_SHA="$(get "repos/$R/actions/runs/$RELAY_CI" '.head_sha')" || stop 'RELAY_CI_UNREADABLE'
RELAY_PR_CI="$(get "repos/$R/actions/runs/$RELAY_CI" '.conclusion')" || stop 'RELAY_CI_UNREADABLE'
[[ "$RELAY_PR_CI_SHA" == "$RELAY_PR_HEAD" && "$RELAY_PR_CI" == success ]] || stop 'RELAY_EXACT_HEAD_CI_NOT_GREEN'
# Exact branch offline result must have FOUR distinct green jobs, never
# rely on a green run from a previous source SHA or current head alone.
runs="$(gh api --paginate "repos/$T/actions/runs?branch=$TARGET_BRANCH&per_page=100" --jq '.workflow_runs[] | select(.head_sha == "'"$BHEAD"'" and .name == "UV022 offline regression" and .conclusion == "success") | .id' 2>/dev/null)" || stop 'BRANCH_RUNS_UNAVAILABLE'
CID="$(printf '%s\n' "$runs" | grep -E '^[0-9]+$' | head -1 || true)"
[[ -n "$CID" ]] || stop 'CURRENT_TARGET_EXACT_HEAD_CI_MISSING'
for name in "${NEED_TARGET_JOBS[@]}"; do
  count="$(gh api --paginate "repos/$T/actions/runs/$CID/jobs?per_page=100" --jq '.jobs[] | select(.name == "'"$name"'" and .conclusion == "success") | .id' 2>/dev/null | wc -l | tr -d ' ')" || stop 'CI_JOBS_READ_FAILED'
  [[ "$count" == 1 ]] || stop "CI_JOB_NOT_ONE_GREEN_$name"
done
say "UV022_OFFLINE_EXACT_HEAD_CI=$CID"
# Read existing relay protected authority *names*, never secret values.
pin="$(get "repos/$R/actions/variables/P6_RELAY_APPROVED_EXECUTABLE_SHA" '.value')" || stop 'RELAY_EXECUTABLE_PIN_UNAVAILABLE'
[[ "$pin" == "$RHEAD" || "$pin" == "$RELAY_BASE" ]] || stop 'RELAY_EXECUTABLE_PIN_UNKNOWN'
[[ "$RHEAD" == "$RELAY_BASE" || "$(get "repos/$R/pulls/$RELAY_PR" '.merge_commit_sha')" == "$RHEAD" ]] || stop 'UNEXPECTED_RELAY_MAIN'
for pair in 'TRAVNR_RELAY_MODE:MULTI_LANE' 'TRAVNR_RELAY_ROLLING_ENABLED:1' 'TRAVNR_RELAY_ROLLING_ROUTE:INDEPENDENT_WAKE' "TRAVNR_APPROVED_TARGET_MAIN_SHA:$MAIN_TARGET_SHA"; do
 key="${pair%%:*}"; expected="${pair#*:}"
 [[ "$(get "repos/$R/actions/variables/$key" '.value')" == "$expected" ]] || stop "RELAY_SCOPE_$key"
done
# A NO-PROVIDER relay routing cutover is NOT actor commissioning. The
# originally imported two UV022_PROTECTED_ROLE_PLAN_* names were an
# unnecessary *global* prerequisite for routing the existing clock and
# retention. Do not create them, request new credentials, mint reviewed
# code, or assert that their absence means the actual source/POST roles
# or Replit PostgreSQL are absent.
# Each genuine paid SOURCE/POST actor retains its own independent real
# connection, signed authority, STOP, rights, budget and role preflight.
# A withheld actor will remain a visible lane-local HOLD, not a fictitious
# global reason to keep the existing nonpaid clock misrouted.
say 'RELAY_ROUTING_PREFLIGHT_IS_NOT_PAID_ROLE_COMMISSIONING'
# PROVE every existing relay executable-pin scope is updateable BEFORE
# merging the relay. Never merge then discover a stale/unknown environment
# override that would interrupt the independent primary retention wake.
# The historical approved pin is only for safe recovery of a pre-existing
# scope, NOT authority to execute an unapproved relay SHA.
RELAY_LEGACY_PIN='2d96b22345908aa4334335aa899aec71b2fec2cb'
RELAY_PIN_SCOPES=()
RELAY_AUX_SCOPES_DEFERRED=()
# Only the repository and travnr-target-forward can authorize the
# independent-wake dispatch of PRIMARY_RETENTION and the UV022 branch.
# A distinct cron-audit/management/lease pin is its OWN approved executable
# scope: it must not veto the main retention+branch router, and we MUST NOT
# rewrite it to a new code SHA on the owner's behalf.
for named in "repository:repos/$R/actions/variables" \
 "travnr-target-forward:repos/$R/environments/travnr-target-forward/variables" \
 "travnr-cron-audit:repos/$R/environments/travnr-cron-audit/variables" \
 "travnr-cron-management:repos/$R/environments/travnr-cron-management/variables" \
 "travnr-cron-lease-renewal:repos/$R/environments/travnr-cron-lease-renewal/variables"; do
 label="${named%%:*}"
 scope="${named#*:}"
 prior="$(get "$scope/P6_RELAY_APPROVED_EXECUTABLE_SHA" '.value' || true)"
 if [[ -z "$prior" ]]; then
  [[ "$label" != repository ]] || stop 'RELAY_ROUTING_REPOSITORY_PIN_MISSING'
  say "RELAY_PIN_NOT_OVERRIDDEN_IN_SCOPE=$label"
  continue
 fi
 if [[ "$prior" == "$RELAY_BASE" || "$prior" == "$RHEAD" || "$prior" == "$RELAY_LEGACY_PIN" ]]; then
  RELAY_PIN_SCOPES+=("$scope")
 elif [[ "$label" == repository || "$label" == travnr-target-forward ]]; then
  # Actual routing-owner pin is foreign/unrecognized. NEVER overwrite it:
  # it could be a deliberate release hold. Report the exact scope without
  # echoing the SHA or demanding new secret/configuration from the owner.
  stop "RELAY_ROUTING_CRITICAL_PIN_DRIFT_$label"
 else
  # This auxiliary cron/audit/lease owner has a different pre-existing
  # code pin; leave it untouched and report its independent follow-up.
  RELAY_AUX_SCOPES_DEFERRED+=("$label")
  say "RELAY_AUXILIARY_PIN_OTHER_OWNER_PRESERVED=$label"
 fi
done
[[ "${#RELAY_PIN_SCOPES[@]}" -ge 1 && "${RELAY_PIN_SCOPES[0]}" == "repos/$R/actions/variables" ]] ||
 stop 'RELAY_ROUTING_REPOSITORY_PIN_MISSING'
say "RELAY_EXISTING_EXECUTABLE_PIN_SCOPES_PREFLIGHTED=${#RELAY_PIN_SCOPES[@]}"
# Confirm main legacy paid schedulers are explicitly off (not absent).
# Nonpaid optional T24/enrichment is not a global owner-release gate.
for name in P5_AUTO_SOURCE_DISPATCH_ENABLED P5_POST_AUTO_DISPATCH_ENABLED P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED P6_PRIVATE_POST_PARENT_ENABLED; do
 value="$(get "repos/$T/actions/variables/$name" '.value' || true)"
 if [[ "$value" != false ]]; then
   say "MAIN_LEGACY_PAID_CONTROL_REQUIRES_FALSE=$name"
   [[ "$mode" == --apply ]] || stop 'OLD_PAID_SCHEDULE_UNVERIFIED'
 fi
done
# Also inspect existing protected-environment overrides, which GitHub
# resolves after repository variables. An enabled env override would make a
# repository-only disable unsafe.
target_env_vars="$(gh api --paginate "repos/$T/environments/phase6-protected-runtime/variables?per_page=30" --jq '.variables[].name' 2>/dev/null)" || stop 'TARGET_PROTECTED_ENV_VARIABLES_UNAVAILABLE'
for name in P5_AUTO_SOURCE_DISPATCH_ENABLED P5_POST_AUTO_DISPATCH_ENABLED P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED P6_PRIVATE_POST_PARENT_ENABLED; do
 if printf '%s\n' "$target_env_vars" | grep -Fxq "$name"; then
  value="$(get "repos/$T/environments/phase6-protected-runtime/variables/$name" '.value')" || stop 'TARGET_ENV_CONTROL_UNREADABLE'
  if [[ "$value" != false ]]; then
   say "MAIN_ENV_LEGACY_PAID_CONTROL_REQUIRES_FALSE=$name"
   [[ "$mode" == --apply ]] || stop 'OLD_ENV_PAID_SCHEDULE_UNVERIFIED'
  fi
 fi
done
# No outstanding original paid intent may be replaced silently. Scans are
# branch- and workflow-scoped, and conservative on API outage.
for wf in phase5-source-upcoming-queue-main-scheduled-readonly.yml phase5-one-signed-day-source-child-dispatch.yml phase5-one-signed-future-post-v0083-main-manual.yml; do
 for state in queued in_progress waiting requested pending; do
  n="$(get "repos/$T/actions/workflows/$wf/runs?branch=main&status=$state&per_page=1" '.total_count')" || stop "MAIN_PAID_ACTIVE_READ_UNAVAILABLE_$wf"
  [[ "$n" =~ ^[0-9]+$ ]] || stop 'ACTIVE_COUNT_MALFORMED'
  [[ "$n" == 0 ]] || stop "ACTIVE_MAIN_PAID_INTENT_${wf}_${state}"
 done
done
if [[ "$mode" == --audit ]]; then
 say "READ_ONLY_PREFLIGHT_PASS_NO_MUTATION_RELAY_PR=$RELAY_PR"
 say 'CUTOVER_NEEDS_EXPLICIT__APPLY__AND_LIVE_CHILD_READBACK'
 exit 0
fi
# Complete the owner-authorized cutover. Disable old PAID *dispatch* only;
# never disable independent PRIMARY_RETENTION or its original main SHA.
for name in P5_AUTO_SOURCE_DISPATCH_ENABLED P5_POST_AUTO_DISPATCH_ENABLED P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED P6_PRIVATE_POST_PARENT_ENABLED; do
 gh variable set "$name" --repo "$T" --body false >/dev/null || stop "OLD_PAID_DISABLE_UNKNOWN_$name"
 [[ "$(get "repos/$T/actions/variables/$name" '.value')" == false ]] || stop "OLD_PAID_DISABLE_READBACK_$name"
done
# Disable *existing* protected-environment shadow values where present;
# do not add new environment variables or disable independent retention.
for name in P5_AUTO_SOURCE_DISPATCH_ENABLED P5_POST_AUTO_DISPATCH_ENABLED P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED P6_PRIVATE_POST_PARENT_ENABLED; do
 if printf '%s\n' "$target_env_vars" | grep -Fxq "$name"; then
  gh variable set "$name" --repo "$T" --env phase6-protected-runtime --body false >/dev/null || stop "OLD_ENV_PAID_DISABLE_UNKNOWN_$name"
  [[ "$(get "repos/$T/environments/phase6-protected-runtime/variables/$name" '.value')" == false ]] || stop 'OLD_ENV_PAID_DISABLE_READBACK'
 fi
done
# Verify no new main paid job started between first read and STOP update.
for wf in phase5-source-upcoming-queue-main-scheduled-readonly.yml phase5-one-signed-day-source-child-dispatch.yml phase5-one-signed-future-post-v0083-main-manual.yml; do
 for state in queued in_progress waiting requested pending; do
  n="$(get "repos/$T/actions/workflows/$wf/runs?branch=main&status=$state&per_page=1" '.total_count')" || stop 'MAIN_PAID_POST_STOP_SCAN_UNAVAILABLE'
  [[ "$n" == 0 ]] || stop "MAIN_PAID_AFTER_STOP_${wf}_${state}"
 done
done
# Prevent environment-specific overrides of reviewed repo cutover mode.
env_names="$(gh api --paginate "repos/$R/environments/travnr-target-forward/variables?per_page=30" --jq '.variables[].name' 2>/dev/null)" || stop 'RELAY_ENVIRONMENT_VARIABLES_UNAVAILABLE'
for name in TRAVNR_UV022_CUTOVER_ENABLED TRAVNR_UV022_APPROVED_BRANCH_SHA TRAVNR_UV022_LEGACY_ROUTES_PAUSED; do
 if printf '%s\n' "$env_names" | grep -Fxq "$name"; then stop "RELAY_CUTOVER_ENV_SHADOW_$name"; fi
done
# Update passive branch SHA before activation; code is still on old main.
gh variable set TRAVNR_UV022_APPROVED_BRANCH_SHA --repo "$R" --body "$BHEAD" >/dev/null || stop 'BRANCH_PIN_WRITE_UNKNOWN'
gh variable set TRAVNR_UV022_LEGACY_ROUTES_PAUSED --repo "$R" --body 1 >/dev/null || stop 'OLD_PAID_ROUTE_STOP_WRITE_UNKNOWN'
# Promote existing reviewed relay PR. A commit pin mismatch could suspend
# scheduled wake briefly; every affected SHA/variable is read back before
# proceeding, and the original main retention code is not changed.
if [[ "$RHEAD" == "$RELAY_BASE" ]]; then
 gh pr merge "$RELAY_PR" --repo "$R" --merge --match-head-commit "$RELAY_PR_HEAD" >/dev/null || stop 'MERGE_UNCERTAIN_INSPECT_PR_BEFORE_RETRY'
fi
MERGED="$(get "repos/$R/pulls/$RELAY_PR" '.merge_commit_sha')" || stop 'MERGE_SHA_UNREADABLE'
[[ "$(get "repos/$R/pulls/$RELAY_PR" '.merged')" == true ]] || stop 'PR_NOT_MERGED'
[[ "$MERGED" == "$(get "repos/$R/git/ref/heads/main" '.object.sha')" ]] || stop 'PR_MERGE_MAIN_DRIFT'
# Update every existing approved executable pin scope, never create roles.
for scope in "${RELAY_PIN_SCOPES[@]}"; do
 prior="$(get "$scope/P6_RELAY_APPROVED_EXECUTABLE_SHA" '.value')" || stop 'RELAY_PIN_READBACK_PRE_UPDATE_UNAVAILABLE'
 [[ "$prior" == "$RELAY_BASE" || "$prior" == "$MERGED" || "$prior" == "$RELAY_LEGACY_PIN" ]] || stop 'EXECUTABLE_PIN_SCOPE_DRIFT'
 if [[ "$prior" != "$MERGED" ]]; then
   gh api --method PATCH "$scope/P6_RELAY_APPROVED_EXECUTABLE_SHA" -f "name=P6_RELAY_APPROVED_EXECUTABLE_SHA" -f "value=$MERGED" >/dev/null || stop 'RELAY_PIN_UPDATE_UNKNOWN'
 fi
 [[ "$(get "$scope/P6_RELAY_APPROVED_EXECUTABLE_SHA" '.value')" == "$MERGED" ]] || stop 'RELAY_PIN_READBACK_MISMATCH'
done
# Last write turns on branch routing ONLY after old paid controls and new
# relay executable pins are read back. Retention still targets original main.
[[ "$(get "repos/$T/git/ref/heads/$TARGET_BRANCH" '.object.sha')" == "$BHEAD" ]] || stop 'BRANCH_SHA_CHANGED_PRE_ACTIVATION'
gh variable set TRAVNR_UV022_CUTOVER_ENABLED --repo "$R" --body 1 >/dev/null || stop 'RELAY_ENABLE_UNKNOWN'
[[ "$(get "repos/$R/actions/variables/TRAVNR_UV022_CUTOVER_ENABLED" '.value')" == 1 ]] || stop 'RELAY_ENABLE_READBACK'
gh workflow run external-clock.yml --repo "$R" --ref main -f lane=ROLLING_ROOT >/dev/null || stop 'LIVE_BRANCH_WAKE_DISPATCH_UNKNOWN_CHECK_RUNS'
say "EXTERNAL_RELAY_TARGET_BRANCH_ROUTING_ENABLED=$BHEAD"
say "RELAY_EXECUTABLE_SHA=$MERGED"
say 'LIVE_ROLLING_ROOT_REQUESTED_NOT_COLLECTION_PROOF'
# Zero-provider independent actor readback uses ONLY existing GitHub
# protected role credentials, and does not require new role-plan secrets.
# Its result is a lane-local diagnostic, not a clock release prerequisite.
# A failed/unknown dispatch cannot undo or double-run the relay cutover.
if gh workflow run phase6-autonomous-gh-controller-heartbeat-no-provider.yml \
  --repo "$T" --ref "$TARGET_BRANCH" \
  -f confirm=UV022_AUDIT_EXISTING_ACTORS_NO_PAID >/dev/null; then
  say 'ACTUAL_EXISTING_ACTOR_READONLY_GITHUB_DIAGNOSTIC_REQUESTED'
else
  say 'EXISTING_ACTOR_DIAGNOSTIC_REQUEST_UNKNOWN_NOT_PAID_GO'
fi
say 'NEXT: inspect actual ROLLING_ROOT -> UV022_BRANCH ACK, existing actor role census and native child/retention outcomes. Never infer paid GO from this command.'
