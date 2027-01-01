#!/usr/bin/env bash
# UV022 S124 owner-operated cutover after verified MERGED G04 relay PR49.
# One existing relay, existing restricted Replit PostgreSQL, no new infra.
# --audit: READ ONLY; --apply: owner's explicitly requested coordinated
# historical-main paid fanout stop + relay PR promotion/repin + branch wake.
# NO direct provider call, DB write, role grant, secret readback or replay.
set -Eeuo pipefail
set +x
umask 077
T='HKcode22/ReplitTranvr'
R='HKcode22/TravnrClockRelay'
TARGET_BRANCH="$(sed -n 's/.*"branch": *"\([^"]*\)".*/\1/p' "$(dirname "${BASH_SOURCE[0]}")/../config/phase6b/release-branch.json")"
RELAY_BASE='540fddfdee5615ea0348da5a4aa893482bfbd08e'
RELAY_PREVIOUS_MAIN='3592253be2a1078f7369c9736353a03479bafd71'
RELAY_MERGED='fa7d8502d0959f8ab58a0376368b2eecc1061973'
RELAY_PR_HEAD='983ff8528ffd0b50c50a5f546072da9c4c2edde4'
RELAY_PR=49
MAIN_TARGET_SHA='7c17d960b1188ae5ef48dc0cb3021007d9402016'
RELAY_CI=51350420091
RELAY_PR_CI=51349731193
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
RELAY_PR_CI_SHA="$(get "repos/$R/actions/runs/$RELAY_PR_CI" '.head_sha')" || stop 'RELAY_PR_CI_UNREADABLE'
RELAY_PR_CI_STATUS="$(get "repos/$R/actions/runs/$RELAY_PR_CI" '.conclusion')" || stop 'RELAY_PR_CI_UNREADABLE'
RELAY_MAIN_CI_SHA="$(get "repos/$R/actions/runs/$RELAY_CI" '.head_sha')" || stop 'RELAY_MAIN_CI_UNREADABLE'
RELAY_MAIN_CI_STATUS="$(get "repos/$R/actions/runs/$RELAY_CI" '.conclusion')" || stop 'RELAY_MAIN_CI_UNREADABLE'
[[ "$RELAY_PR_CI_SHA" == "$RELAY_PR_HEAD" && "$RELAY_PR_CI_STATUS" == success &&
   "$RELAY_MAIN_CI_SHA" == "$RELAY_MERGED" && "$RELAY_MAIN_CI_STATUS" == success ]] ||
 stop 'RELAY_EXACT_HEAD_CI_NOT_GREEN'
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
[[ "$pin" == "$RHEAD" || "$pin" == "$RELAY_BASE" || "$pin" == "$RELAY_PREVIOUS_MAIN" || "$pin" == c0d01ad5c6c412c12ebfd2f9f14812b912b64a0d ]] || stop 'RELAY_EXECUTABLE_PIN_UNKNOWN'
[[ "$RHEAD" == "$RELAY_MERGED" && "$(get "repos/$R/pulls/$RELAY_PR" '.merged')" == true &&
   "$(get "repos/$R/pulls/$RELAY_PR" '.merge_commit_sha')" == "$RELAY_MERGED" ]] ||
 stop 'UNEXPECTED_RELAY_MAIN'
for pair in 'TRAVNR_RELAY_MODE:MULTI_LANE' 'TRAVNR_RELAY_ROLLING_ROUTE:INDEPENDENT_WAKE' "TRAVNR_APPROVED_TARGET_MAIN_SHA:$MAIN_TARGET_SHA"; do
 key="${pair%%:*}"; expected="${pair#*:}"
 [[ "$(get "repos/$R/actions/variables/$key" '.value')" == "$expected" ]] || stop "RELAY_SCOPE_$key"
done
# S124: maintenance deliberately disarmed rolling and cutover. Never
# require an already enabled route in order to restore it, and never
# permit a rolling legacy route to start under an unapproved branch.
rollingBefore="$(get "repos/$R/actions/variables/TRAVNR_RELAY_ROLLING_ENABLED" '.value')" || stop 'ROLLING_STATE_UNAVAILABLE'
cutoverBefore="$(get "repos/$R/actions/variables/TRAVNR_UV022_CUTOVER_ENABLED" '.value')" || stop 'CUTOVER_STATE_UNAVAILABLE'
[[ "$rollingBefore" =~ ^[01]$ && "$cutoverBefore" =~ ^[01]$ ]] || stop 'RELAY_STATE_INVALID'
[[ "$rollingBefore" == 0 || "$cutoverBefore" == 1 ]] || stop 'LEGACY_ROLLING_ACTIVE'
# S120: live G04 cannot reach the registered UV022 root if the target
# manual workflow or original no-provider legal retention is disabled.
# Old main native-scheduled controller and paid SOURCE/POST MUST remain off.
for contract in 418997269:active 420741885:active \
  417935834:disabled_manually 413126485:disabled_manually 413002093:disabled_manually; do
 id="${contract%%:*}"; expected="${contract#*:}"
 [[ "$(get "repos/$T/actions/workflows/$id" '.state')" == "$expected" ]] ||
   stop "G04_TARGET_WORKFLOW_STATE_$id"
done
[[ "$(get "repos/$R/actions/variables/TRAVNR_TARGET_FORWARD_ENV_READY" '.value')" == 1 ]] ||
 stop 'G04_TARGET_FORWARD_ENV_NOT_READY'
# Clock policy is separate signed existing authority: do not extend, fabricate
# a lease, refresh a signed provider budget or adjust Cron cadence in this job.
policyFrom="$(get "repos/$R/actions/variables/TRAVNR_ROLLING_POLICY_FROM_UTC" '.value')" ||
 stop 'G04_ROLLING_POLICY_FROM_UNREADABLE'
policyUntil="$(get "repos/$R/actions/variables/TRAVNR_ROLLING_POLICY_UNTIL_UTC" '.value')" ||
 stop 'G04_ROLLING_POLICY_UNTIL_UNREADABLE'
if node - "$policyFrom" "$policyUntil" <<'VERIFY_G04_TIME'
const [from,until]=process.argv.slice(2).map(x=>Date.parse(x)),now=Date.now();
if(!Number.isFinite(from)||!Number.isFinite(until)||from>now||until<=now||
 until-from>60*86400000)process.exit(2);
VERIFY_G04_TIME
then
 say 'G04_CLOCK_POLICY_WINDOW_VERIFIED'
else
 stop 'G04_ROLLING_POLICY_NOT_CURRENT'
fi
say 'G04_REVIEWED_TARGET_MANUAL_RETENTION_AND_CLOCK_POLICY_CHECKED'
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
# The active relay workflow's job-level "if" and step-level env both use
# the GitHub Actions ${{ vars.P6_RELAY_APPROVED_EXECUTABLE_SHA }} context,
# NOT a shell-injected bare environment variable. GitHub explicitly states
# environment-level variables do not overwrite previously evaluated "vars"
# or "env" contexts. The repository executable SHA is the active approval
# binding. We have actual original-main relay independent-wake proof at
# that SHA (run 50941734098, job 157259242297), and PR49 preserves the
# same job/step binding. A preexisting DIFFERENT environment variable is
# *not* a second executable approval or a reason to stop this cutover.
# Preserve EVERY existing environment-level variable unchanged; never
# silently repin another owner's audit/forward/lease setting.
RELAY_PIN_SCOPES=("repos/$R/actions/variables")
RELAY_ENV_SCOPES_PRESERVED=0
for named in "travnr-target-forward:repos/$R/environments/travnr-target-forward/variables" \
 "travnr-cron-audit:repos/$R/environments/travnr-cron-audit/variables" \
 "travnr-cron-management:repos/$R/environments/travnr-cron-management/variables" \
 "travnr-cron-lease-renewal:repos/$R/environments/travnr-cron-lease-renewal/variables"; do
 label="${named%%:*}"
 scope="${named#*:}"
 prior="$(get "$scope/P6_RELAY_APPROVED_EXECUTABLE_SHA" '.value' || true)"
 if [[ -n "$prior" ]]; then
  RELAY_ENV_SCOPES_PRESERVED=$((RELAY_ENV_SCOPES_PRESERVED+1))
  say "RELAY_PREEXISTING_ENV_PIN_PRESERVED_NOT_ROUTING_AUTHORITY=$label"
 fi
done
# No unreviewed executable pin gets promoted. The already checked
# repository pin must still equal existing relay main or exact base, and
# it alone will be repinned to the tested merge SHA after PR49 already-merged source transition.
[[ "$pin" == "$RELAY_BASE" || "$pin" == "$RELAY_PREVIOUS_MAIN" || "$pin" == c0d01ad5c6c412c12ebfd2f9f14812b912b64a0d || "$pin" == "$RHEAD" ]] ||
 stop 'RELAY_ROUTING_REPOSITORY_PIN_DRIFT'
say "RELAY_EXISTING_EXECUTABLE_PIN_SCOPES_PREFLIGHTED=${#RELAY_PIN_SCOPES[@]}"
say "RELAY_PREEXISTING_ENV_PIN_SCOPES_PRESERVED=$RELAY_ENV_SCOPES_PRESERVED"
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
 if grep -Fxq "$name" <<< "$target_env_vars"; then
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
 if grep -Fxq "$name" <<< "$target_env_vars"; then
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
# The new branch cutover variables are explicit workflow "vars" context
# bindings, not runner shell environment fallbacks. Preserve preexisting
# environment-level duplicate variables (if any): GitHub does not allow
# environment-level variables to override that evaluated context. No new
# environment scan or extra configuration is needed just to route the clock.
# Update passive branch SHA before activation; code is still on old main.
gh variable set TRAVNR_UV022_APPROVED_BRANCH_SHA --repo "$R" --body "$BHEAD" >/dev/null || stop 'BRANCH_PIN_WRITE_UNKNOWN'
gh variable set TRAVNR_UV022_LEGACY_ROUTES_PAUSED --repo "$R" --body 1 >/dev/null || stop 'OLD_PAID_ROUTE_STOP_WRITE_UNKNOWN'
# G04 PR49 is ALREADY MERGED at exact tested main executable.
# Do not re-merge historical PR47 or mutate a source branch here.
MERGED="$RELAY_MERGED"
[[ "$(get "repos/$R/pulls/$RELAY_PR" '.merged')" == true &&
   "$(get "repos/$R/pulls/$RELAY_PR" '.merge_commit_sha')" == "$MERGED" &&
   "$(get "repos/$R/git/ref/heads/main" '.object.sha')" == "$MERGED" ]] ||
 stop 'PR49_MERGED_MAIN_DRIFT'
# Update every existing approved executable pin scope, never create roles.
for scope in "${RELAY_PIN_SCOPES[@]}"; do
 prior="$(get "$scope/P6_RELAY_APPROVED_EXECUTABLE_SHA" '.value')" || stop 'RELAY_PIN_READBACK_PRE_UPDATE_UNAVAILABLE'
 [[ "$prior" == "$RELAY_BASE" || "$prior" == "$RELAY_PREVIOUS_MAIN" || "$prior" == c0d01ad5c6c412c12ebfd2f9f14812b912b64a0d ||
   "$prior" == "$MERGED" ]] || stop 'EXECUTABLE_PIN_SCOPE_DRIFT'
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
# Enable rolling LAST, after legacy pause, branch pin, exact executable and cutover.
# The existing Cron and native schedule both use this same admitted route.
[[ "$(get "repos/$R/actions/variables/TRAVNR_UV022_LEGACY_ROUTES_PAUSED" '.value')" == 1 &&
   "$(get "repos/$R/actions/variables/TRAVNR_UV022_APPROVED_BRANCH_SHA" '.value')" == "$BHEAD" &&
   "$(get "repos/$R/actions/variables/P6_RELAY_APPROVED_EXECUTABLE_SHA" '.value')" == "$MERGED" ]] ||
 stop 'RELAY_FINAL_PIN_READBACK'
gh variable set TRAVNR_RELAY_ROLLING_ENABLED --repo "$R" --body 1 >/dev/null || stop 'ROLLING_ENABLE_UNKNOWN'
[[ "$(get "repos/$R/actions/variables/TRAVNR_RELAY_ROLLING_ENABLED" '.value')" == 1 ]] || stop 'ROLLING_ENABLE_READBACK'
if [[ "$rollingBefore" == 0 ]]; then
 gh workflow run external-clock.yml --repo "$R" --ref main -f lane=ROLLING_ROOT >/dev/null || stop 'LIVE_BRANCH_WAKE_DISPATCH_UNKNOWN_CHECK_RUNS'
else
 say 'ROLLING_ALREADY_ENABLED_OBSERVE_EXISTING_RUNS_NO_REDISPATCH'
fi
say "EXTERNAL_RELAY_TARGET_BRANCH_ROUTING_ENABLED=$BHEAD"
say "RELAY_EXECUTABLE_SHA=$MERGED"
if [[ "$rollingBefore" == 0 ]]; then say 'LIVE_ROLLING_ROOT_REQUESTED_NOT_COLLECTION_PROOF'; fi
# Zero-provider independent actor readback uses ONLY existing GitHub
# protected role credentials, and does not require new role-plan secrets.
# Its result is a lane-local diagnostic, not a clock release prerequisite.
# A failed/unknown dispatch cannot undo or double-run the relay cutover.
if gh workflow run phase6-private-transport-two-login-readonly-manual.yml \
  --repo "$T" --ref "$TARGET_BRANCH" \
  -f confirm=UV022_AUDIT_EXISTING_ACTORS_NO_PAID \
  -f approved_main_sha=UV022_BRANCH_ONLY_NO_MAIN_APPROVAL >/dev/null; then
  say 'ACTUAL_EXISTING_ACTOR_READONLY_GITHUB_DIAGNOSTIC_REQUESTED'
else
  say 'EXISTING_ACTOR_DIAGNOSTIC_REQUEST_UNKNOWN_NOT_PAID_GO'
fi
say 'NEXT: inspect actual ROLLING_ROOT -> UV022_BRANCH ACK, existing actor role census and native child/retention outcomes. Never infer paid GO from this command.'
