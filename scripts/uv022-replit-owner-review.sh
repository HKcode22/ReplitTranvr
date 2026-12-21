#!/usr/bin/env bash
# Single-process Replit-owner READ-ONLY candidate/staging review.
# Not a production deploy, paid call, role-grant tool or new scheduler.
# Output is persisted before any clone/install so a Replit Shell refresh
# does not discard every diagnostic. Never prints database URLs/secrets.
set -Eeuo pipefail
set +x
umask 077
if [ "$#" -ne 1 ] || [ "$1" != "--review-only" ]; then
  echo 'UV022_OWNER_REVIEW_USAGE: --review-only' >&2
  exit 2
fi
for cmd in gh git npm node python3 tee; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "UV022_OWNER_REVIEW_MISSING_TOOL: $cmd" >&2
    exit 2
  fi
done
REPO='HKcode22/ReplitTranvr'
BRANCH='phase6b/uv022-clean-restart'
MAIN_PIN='7c17d960b1188ae5ef48dc0cb3021007d9402016'
# Persist status in the existing Replit workspace, outside this script's
# disposable clone, rather than relying on $DIR surviving another shell.
BASE_DIR="${HOME:?}/workspace"
if [ ! -d "$BASE_DIR" ] || [ ! -w "$BASE_DIR" ]; then
  BASE_DIR="${HOME:?}"
fi
REPORT_DIR="$BASE_DIR/UV022_READONLY_REVIEWS"
mkdir -p "$REPORT_DIR"
chmod 700 "$REPORT_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
REPORT_FILE="$(mktemp "$REPORT_DIR/${STAMP}_XXXXXXXX.log")"
# The file is deliberately visible by path even if the terminal refreshes.
exec > >(tee -a "$REPORT_FILE") 2>&1
TMPROOT=''
finish(){
  local rc=$?
  trap - EXIT
  if [ -n "$TMPROOT" ]; then rm -rf -- "$TMPROOT"; fi
  printf 'UV022_OWNER_REVIEW_EXIT_CODE=%s\n' "$rc"
  printf 'UV022_OWNER_REVIEW_PERSISTED_LOG=%s\n' "$REPORT_FILE"
  exit "$rc"
}
trap finish EXIT
printf 'UV022_OWNER_REVIEW_PERSISTED_LOG=%s\n' "$REPORT_FILE"
printf '%s\n' 'UV022_REVIEW_NO_PROVIDER_NO_PRODUCTION_DB_WRITE_NO_DEPLOY_NO_GO'
TMPROOT="$(mktemp -d /tmp/uv022-replit-review.XXXXXXXX)"
# All state remains in this single script process; never depend on variables
# from a preceding shell command/block.
gh repo clone "$REPO" "$TMPROOT/source" -- --single-branch --branch "$BRANCH" --depth 1 >/dev/null
cd "$TMPROOT/source"
SRC_SHA="$(git rev-parse HEAD)"
test "$(git branch --show-current)" = "$BRANCH"
[[ "$SRC_SHA" =~ ^[0-9a-f]{40}$ ]]
git fetch --no-tags --depth 1 origin main >/dev/null 2>&1
MAIN_SHA="$(git rev-parse FETCH_HEAD)"
if [ "$MAIN_SHA" != "$MAIN_PIN" ]; then
  echo 'UV022_REVIEW_HOLD: reviewed existing-main baseline drifted; no staging'
  exit 2
fi
printf 'UV022_SOURCE_SHA=%s\n' "$SRC_SHA"
printf 'UV022_EXISTING_MAIN_SHA=%s\n' "$MAIN_SHA"
printf '%s\n' '=== EXACT-HEAD FOUR-JOB HOSTED CI (READ ONLY) ==='
# GitHub metadata, not a dispatch. A workflow-level green without every
# required completed job is insufficient to adopt a staged production tree.
RUN_JSON="$(gh api "repos/$REPO/actions/runs?branch=phase6b%2Fuv022-clean-restart&per_page=15")" || {
  echo 'UV022_REVIEW_HOLD: GitHub exact-head run unavailable'
  exit 2
}
RUN_ID="$(printf '%s' "$RUN_JSON" | node -e '
let v;try{v=JSON.parse(require("fs").readFileSync(0,"utf8"))}catch{process.exit(2)}
const sha=process.argv[1], b="phase6b/uv022-clean-restart";
const r=(v.workflow_runs||[]).filter(x=>x.head_sha===sha&&x.head_branch===b&&x.name==="UV022 offline regression")
 .sort((a,b)=>b.id-a.id)[0];
if(!r||r.status!=="completed"||r.conclusion!=="success")process.exit(2);
process.stdout.write(String(r.id));' "$SRC_SHA")" || {
  echo 'UV022_REVIEW_HOLD: exact current UV022 head lacks completed primary CI'
  exit 2
}
JOB_JSON="$(gh api "repos/$REPO/actions/runs/$RUN_ID/jobs?per_page=100")" || {
  echo 'UV022_REVIEW_HOLD: exact-head job evidence unavailable'
  exit 2
}
if ! printf '%s' "$JOB_JSON" | node -e '
let v;try{v=JSON.parse(require("fs").readFileSync(0,"utf8"))}catch{process.exit(2)}
const required=["regression","pg16-disposable","pg16-authentic-sql-contracts","complete-main-offline"];
if(!Array.isArray(v.jobs)||v.total_count!==v.jobs.length||
 !required.every(n=>v.jobs.filter(j=>j.name===n&&j.status==="completed"&&j.conclusion==="success").length===1))process.exit(2);'; then
  echo 'UV022_REVIEW_HOLD: all four exact-head jobs not observed PASS'
  exit 2
fi
printf 'UV022_EXACT_HEAD_FOUR_JOBS_PASS_RUN=%s\n' "$RUN_ID"
# Capture only the exact validated 40-character tree marker from the hosted
# build. Never echo job logs, credentials or private provider receipts.
HOSTED_TREE="$(gh run view "$RUN_ID" -R "$REPO" --log 2>/dev/null |
 sed -nE 's/.*COMPLETE_MAIN_OVERLAY_TREE ([a-f0-9]{40}).*/\1/p' | tail -n 1)" || {
  echo 'UV022_REVIEW_HOLD: hosted overlay tree readback unavailable'
  exit 2
}
if [[ ! "$HOSTED_TREE" =~ ^[a-f0-9]{40}$ ]]; then
  echo 'UV022_REVIEW_HOLD: missing exact hosted overlay tree pin'
  exit 2
fi
printf 'UV022_HOSTED_INTEGRATION_TREE=%s\n' "$HOSTED_TREE"
# Only the isolated clone has its package dependencies installed. Avoid
# echoing full npm logs (they can contain untrusted postinstall scripts).
if npm ci --ignore-scripts --no-audit --no-fund >"$TMPROOT/npm.log" 2>&1; then
  echo 'UV022_ISOLATED_DEPENDENCIES_INSTALLED'
else
  echo 'UV022_REVIEW_HOLD: isolated npm ci failed (no workspace change)'
  exit 2
fi
node scripts/uv022-verify-governance.mjs
printf '%s\n' '=== OWNER-SIDE GITHUB METADATA (READ ONLY) ==='
if ! node scripts/uv022-cutover-readiness.mjs --live; then
  echo 'UV022_GITHUB_CUTOVER_READONLY_UNAVAILABLE_OR_HELD'
fi
printf '%s\n' '=== ACTUAL PRIMARY/PRIVATE/P7 RETENTION GITHUB SQL RECEIPTS (READ ONLY) ==='
if ! node scripts/uv022-retention-receipt-audit.mjs --latest; then
  echo 'UV022_RETENTION_RECEIPT_GITHUB_LOG_UNAVAILABLE_NOT_A_NEW_RELEASE_GATE'
fi
printf '%s\n' '=== EXISTING REPLIT PROTECTED PLAN STATUS (NO SQL) ==='
node scripts/uv022-operator-audit.mjs --diagnose-preflight
if [ -n "${UV022_REVIEWED_ROLE_PLAN_PATH:-}${UV022_PROTECTED_ROLE_PLAN_BASE64:-}" ]; then
  for scope in 'lane:SOURCE' 'pre:T-6h' 'lane:PRIMARY_RETENTION'; do
    echo "UV022_PROTECTED_SCOPE=$scope"
    if ! node scripts/uv022-operator-audit.mjs --diagnose-configured-catalog-scope "$scope"; then
      echo "UV022_ROLE_SCOPE_HOLD=$scope"
    fi
  done
else
  echo 'UV022_REVIEWED_ROLE_PLAN_UNCONFIGURED: existing Replit DATABASE_URL is not a substitute for role-specific approved credentials'
fi
printf '%s\n' '=== STAGE EXISTING COMPLETE MAIN OFFLINE (NO DEPLOY) ==='
# The integrator refuses a locally modified recipe and wrong original main.
# This staged tree is NOT a production commit and must still be compared with
# the exact successful hosted CI artifact before any owner adoption.
bash scripts/uv022-integration-plan.sh "$MAIN_SHA" "$SRC_SHA" --stage "$TMPROOT/full-main" --expected-tree "$HOSTED_TREE" >"$TMPROOT/stage.log" 2>&1 || {
  echo 'UV022_REVIEW_HOLD: source-pinned complete-main staging failed'
  exit 2
}
node scripts/uv022-verify-automation-coverage.mjs --main-overlay "$TMPROOT/full-main"
TREE="$(git -C "$TMPROOT/full-main" write-tree)"
[[ "$TREE" =~ ^[0-9a-f]{40}$ ]]
printf 'UV022_STAGED_FULL_MAIN_TREE=%s\n' "$TREE"
test "$TREE" = "$HOSTED_TREE"
echo 'UV022_STAGING_MATCHES_HOSTED_EXACT_TREE_NOT_DEPLOYED'
echo 'UV022_REVIEW_COMPLETE_NO_PAID_NO_PRODUCTION_MUTATION'
