#!/usr/bin/env bash
# S116: G01 COMPLETE REGISTERED-WORKFLOW AUDIT, READ ONLY.
# Supersedes using the destructive/inert S102 pause script for inspection.
# Never changes any GitHub workflow, branch, secret, Cron service, DB or provider.
set -Eeuo pipefail
set +x
umask 077
export GH_PROMPT_DISABLED=1
R='HKcode22/ReplitTranvr'
UV="$(sed -n 's/.*"branch": *"\([^"]*\)".*/\1/p' "$(dirname "${BASH_SOURCE[0]}")/../config/phase6b/release-branch.json")"
MAIN='7c17d960b1188ae5ef48dc0cb3021007d9402016'
hold(){ printf 'G01_AUDIT_HOLD_%s\n' "$1" >&2; exit 2; }
command -v gh >/dev/null || hold GH_CLI_MISSING
command -v node >/dev/null || hold NODE_MISSING
gh auth status >/dev/null 2>&1 || hold GH_AUTH_MISSING
[[ "$(gh api "repos/$R/git/ref/heads/main" --jq '.object.sha')" == "$MAIN" ]] ||
 hold ORIGINAL_MAIN_HEAD_DRIFT
UVSHA="$(gh api "repos/$R/git/ref/heads/$UV" --jq '.object.sha')"
PILOTSHA="$(gh api "repos/$R/git/ref/heads/pilot" --jq '.object.sha')"
[[ "$UVSHA" =~ ^[a-f0-9]{40}$ && "$PILOTSHA" =~ ^[a-f0-9]{40}$ ]] ||
 hold BRANCH_REF_INVALID
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
# Get the FULL registered Actions catalog, including historical disabled files.
gh api --paginate "repos/$R/actions/workflows?per_page=100" \
 --jq '.workflows[] | [.id,.path,.state] | @tsv' > "$TMP/workflows.tsv" ||
 hold WORKFLOW_INVENTORY_UNAVAILABLE
gh api "repos/$R/contents/.github/workflows?ref=pilot" \
 --jq '.[].path' > "$TMP/pilot-paths" || hold PILOT_FILE_LIST_UNAVAILABLE
[[ $(wc -l < "$TMP/workflows.tsv") -ge 270 &&
   $(wc -l < "$TMP/pilot-paths") -ge 50 ]] ||
 hold INCOMPLETE_WORKFLOW_OR_PILOT_LIST
# The SAME registered workflow path has a different file on main and UV022.
# It is strictly manual-only in both, and protected children still require B.
manual='.github/workflows/phase6-private-transport-two-login-readonly-manual.yml'
for ref in main "$UV"; do
 gh api "repos/$R/contents/$manual?ref=$ref" --jq '.content' |
  tr -d '\r\n' | base64 --decode > "$TMP/manual-$([[ "$ref" == main ]] && echo main || echo uv022)" ||
  hold REGISTERED_MANUAL_FILE_UNREADABLE
done
# IMPORTANT: here-doc must attach to Node. Putting "|| hold" before
# the heredoc terminator sends shell text into Node stdin and bypasses
# the intended validator. A malformed validator must HOLD, not go GREEN.
if node - "$TMP/manual-main" "$TMP/manual-uv022" <<'CHECK_MANUAL'
const fs=require("fs");
const [a,b]=process.argv.slice(2).map(p=>fs.readFileSync(p,"utf8"));
for(const s of [a,b]){
 if(!/^on:\s*$/m.test(s)||!/^  workflow_dispatch:/m.test(s)||
    /^  (schedule|push|pull_request|repository_dispatch|workflow_call):/m.test(s))process.exit(2);
}
if(!a.includes("main-only real READ ONLY")||!b.includes("UV022_BRANCH_ONLY_NO_MAIN_APPROVAL")||
 !b.includes("UV022_NONPAID_BRANCH_PROBE_NO_GO"))process.exit(2);
CHECK_MANUAL
then
 echo 'G01_AUDIT_REGISTERED_MANUAL_BOTH_DEFINITIONS_INERT=TRUE'
else
 hold REGISTERED_MANUAL_ORIGINAL_MAIN_NOT_INERT
fi
# Explicitly allow only genuinely isolated UV022 offline CI, the registered
# manual-only STOP-default workflow, and the originally reviewed nonpaid
# independent legal expiry when those are NOT pilot paths.
count=0; pilotActive=0; uvCi=0; allowedManual=0; legalExpiry=0; unexpected=0
while IFS=$'\t' read -r id path state; do
 [[ "$id" =~ ^[0-9]+$ && "$path" == .github/workflows/* ]] ||
  hold REGISTERED_WORKFLOW_LINE_CORRUPT
 count=$((count+1))
 if grep -Fxq "$path" "$TMP/pilot-paths"; then
  [[ "$state" == active ]] && pilotActive=$((pilotActive+1))
  continue
 fi
 case "$path" in
  .github/workflows/uv022-offline.yml)
   [[ "$id" == 454313106 && "$state" == active ]] ||
    { echo "HOLD UV022 CI: $id $state";unexpected=$((unexpected+1)); }
   uvCi=$((uvCi+1))
   ;;
  .github/workflows/phase6-private-transport-two-login-readonly-manual.yml)
   [[ "$id" == 418997269 && ( "$state" == active || "$state" == disabled_manually ) ]] ||
    { echo "HOLD UV022 manual: $id $state";unexpected=$((unexpected+1)); }
   allowedManual=$((allowedManual+1))
   ;;
  .github/workflows/phase5-primary-fids-expiry-no-provider.yml)
   [[ "$id" == 420741885 && ( "$state" == active || "$state" == disabled_manually ) ]] ||
    { echo "HOLD original no-provider legal expiry: $id $state";unexpected=$((unexpected+1)); }
   legalExpiry=$((legalExpiry+1))
   ;;
  *)
   if [[ "$state" == active ]]; then
    printf 'G01_AUDIT_UNEXPECTED_ACTIVE_NONPILOT %s %s\n' "$id" "$path"
    unexpected=$((unexpected+1))
   fi
   ;;
 esac
done < "$TMP/workflows.tsv"
[[ "$count" -ge 270 && "$uvCi" == 1 && "$allowedManual" == 1 &&
   "$legalExpiry" == 1 && "$pilotActive" -ge 1 && "$unexpected" == 0 ]] ||
 hold UNEXPECTED_REGISTERED_ACTIVE_OR_MISSING_EXCEPTION
# Reconcile all FIVE original producer/rollout identities separately by path.
for id in 413126485 413002093 417935834 418975799 419615536; do
 [[ "$(gh api "repos/$R/actions/workflows/$id" --jq .state)" == disabled_manually ]] ||
  hold ORIGINAL_PAID_OR_AUTONOMOUS_NOT_DISABLED
done
# An already started paid or scheduled main run is NOT canceled by disabling
# its workflow. Fail closed if any main run is still queued/running.
for state in in_progress queued requested waiting pending; do
 n="$(gh api "repos/$R/actions/runs?branch=main&status=$state&per_page=1" --jq .total_count)" ||
  hold MAIN_LIVE_RUN_READ_UNAVAILABLE
 [[ "$n" == 0 ]] || hold "MAIN_PENDING_OR_ACTIVE_$state"
done
# The pilot is still running its own correct exact-head CI, not merely listed.
gh api "repos/$R/actions/runs?branch=pilot&per_page=30" \
 --jq ".workflow_runs[] | select(.head_sha==\"$PILOTSHA\" and .status==\"completed\" and .conclusion==\"success\") | [.id,.name] | @tsv" > "$TMP/pilot-success" ||
 hold PILOT_RUNS_UNREADABLE
[[ $(wc -l < "$TMP/pilot-success") -ge 1 ]] ||
 hold PILOT_CURRENT_HEAD_HAS_NO_SUCCESS
printf 'G01_AUDIT_VERIFIED_REGISTERED_TOTAL=%s PILOT_ACTIVE=%s UV022_CI_ACTIVE=%s MANUAL_ALLOWED=%s LEGAL_NONPAID_EXCEPTION=%s\n' \
 "$count" "$pilotActive" "$uvCi" "$allowedManual" "$legalExpiry"
printf 'G01_AUDIT_MAIN_PAID_STOPPED_PILOT_AND_UV022_CI_ACTIVE=TRUE\n'
printf 'G01_AUDIT_UV022_HEAD=%s PILOT_HEAD=%s\n' "$UVSHA" "$PILOTSHA"
echo 'G01_SCOPE_ONLY_NOT_PROTECTED_ADMISSION_NOT_RETENTION_NOT_G04'
