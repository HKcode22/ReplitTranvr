(
set -Eeuo pipefail
set +x
umask 077
R=HKcode22/ReplitTranvr
L=HKcode22/TravnrClockRelay
E=phase6-protected-runtime
OLD=328d9b84f7afcd377624952d03e6062fe34c0ad2
H=4f7772a2676a2cb976be7ccb017800daa272eafe
REL=f66fc6294c16f86fb14aa2f202535992c3701373
OWNER_BLOB=6ae70823c90333cec8e9122b3fa0d1e6eb040429
hold() { echo "HOLD_PR1003_CUTOVER_$1" >&2; exit 2; }
for tool in gh jq git base64 bash; do command -v "$tool" >/dev/null || hold "MISSING_$tool"; done
[[ "$(gh api user --jq .login)" == HKcode22 ]] || hold OWNER
[[ "$(gh api "repos/$L/git/ref/heads/main" --jq .object.sha)" == "$REL" ]] || hold RELAY_MAIN_CHANGED
vars() {
  local url="$1" count lines data
  count="$(gh api "$url?per_page=100" --jq .total_count)" || hold VARIABLE_TOTAL
  [[ "$count" =~ ^[0-9]+$ ]] || hold VARIABLE_TOTAL_SHAPE
  lines="$(gh api --paginate "$url?per_page=100" --jq '.variables[]|{name,value}')" || hold VARIABLE_PAGINATION
  data="$(printf '%s\n' "$lines" | jq -s '.')" || hold VARIABLE_JSON
  jq -e --argjson count "$count" '(length==$count) and (([.[].name]|unique|length)==$count) and all(.[]; (.name|type)=="string" and (.value|type)=="string" and .value!="__MISSING__")' <<< "$data" >/dev/null || hold VARIABLE_INCOMPLETE
  printf '%s\n' "$data"
}
value() {
  jq -er --arg key "$2" '[.[]|select(.name==$key)|.value]|if length==0 then "__MISSING__" elif length==1 then .[0] else error("duplicate") end' <<< "$1"
}
require() { [[ "$(value "$1" "$2")" == "$3" ]] || hold "VAR_$2"; }
optional() {
  local got
  got="$(value "$1" "$2")" || hold "VAR_DUP_$2"
  [[ "$got" == __MISSING__ || "$got" == "$3" ]] || hold "OVERRIDE_$2"
}
T="$(vars "repos/$R/actions/variables")"
TE="$(vars "repos/$R/environments/$E/variables")"
LR="$(vars "repos/$L/actions/variables")"
for key in P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED P6_PRIVATE_POST_PARENT_ENABLED; do
  require "$T" "$key" false
  optional "$TE" "$key" false
done
for key in P5_AUTO_SOURCE_DISPATCH_ENABLED P5_POST_AUTO_DISPATCH_ENABLED; do
  optional "$T" "$key" false
  optional "$TE" "$key" false
done
for key in V39_PHASE6_PROCESS_ARMED V39_PHASE6_OWNER_APPROVED; do
  optional "$T" "$key" 0
  optional "$TE" "$key" 0
done
for key in P6_FULL_RETENTION_BACKSTOP_ENABLED P5_PRIMARY_FIDS_BACKSTOP_ENABLED P5_PRIMARY_FIDS_EXPIRY_ENABLED P7_EXPIRY_ENABLED; do
  require "$T" "$key" true
  optional "$TE" "$key" true
done
require "$LR" TRAVNR_RELAY_PRIMARY_ENABLED 1
for env in travnr-target-forward travnr-cron-audit; do
  vals="$(vars "repos/$L/environments/$env/variables")"
  optional "$vals" TRAVNR_RELAY_PRIMARY_ENABLED 1
done
C="$(gh api "repos/$R/commits/$H/check-runs?per_page=100")" || hold CI_READ
jq -e --arg h "$H" --argjson names '["actual-postgres","atomic-inert-category-input-freeze","authentic-pre-denominator-pg16","bounded-primary-fids-expiry-pg16","focused-guard","hosted-public-get","offline-safety","phase5b-runtime-compatibility","primary-fids-owner-commission-pg16","public-repo-private-data-hold","role-admission","source-quality-query-contract","verify-offline-reviewed-receiver-build"]' '.total_count==13 and (.check_runs|length)==13 and all(.check_runs[]; .head_sha==$h and .status=="completed" and .conclusion=="success" and .app.slug=="github-actions") and (([.check_runs[].name]|sort)==$names)' <<< "$C" >/dev/null || hold EXACT_CHECKS
W="$(gh api "repos/$R/actions/runs?head_sha=$H&event=pull_request&per_page=100")" || hold WORKFLOWS_READ
jq -e --arg h "$H" --argjson paths '[".github/workflows/phase2g-yssy-p25-published-identity-readonly.yml",".github/workflows/phase2g-yssy-p25-release-no-provider-ci.yml",".github/workflows/phase2g-yssy-p25-release-postgres-ci.yml",".github/workflows/phase5-day-source-quality-readonly-offline.yml",".github/workflows/phase5-public-frozen-private-flight-packet-leak-guard.yml",".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml",".github/workflows/phase5-v0093-cost-only-seven-freeze-real-pg16.yml",".github/workflows/phase5b-phase7-role-successor.yml",".github/workflows/phase5b-runtime-successor-compatibility.yml",".github/workflows/v39-phase0-offline.yml"]' '.total_count==10 and (.workflow_runs|length)==10 and all(.workflow_runs[]; .head_sha==$h and .event=="pull_request" and .status=="completed" and .conclusion=="success" and .run_attempt==1) and (([.workflow_runs[].path]|sort)==$paths)' <<< "$W" >/dev/null || hold EXACT_WORKFLOWS
CUR="$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)" || hold MAIN_READ
PR="$(gh api "repos/$R/pulls/1003")" || hold PR_READ
if [[ "$CUR" == "$OLD" ]]; then
  jq -e --arg h "$H" --arg old "$OLD" '.state=="open" and .draft==false and .head.sha==$h and .base.sha==$old and .base.ref=="main" and .mergeable==true' <<< "$PR" >/dev/null || hold PR_NOT_READY
  for key in P6_PHASE5B_RUNTIME_EXECUTABLE_SHA P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA P7_EXPIRY_APPROVED_MAIN_SHA; do
    require "$T" "$key" "$OLD"
    optional "$TE" "$key" "$OLD"
  done
  require "$LR" TRAVNR_APPROVED_TARGET_MAIN_SHA "$OLD"
  for env in travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal; do
    vals="$(vars "repos/$L/environments/$env/variables")"
    optional "$vals" TRAVNR_APPROVED_TARGET_MAIN_SHA "$OLD"
  done
  echo '=== MERGE EXACT REVIEWED NONPAID PR #1003 ==='
  gh pr merge 1003 -R "$R" --merge --match-head-commit "$H" || hold MERGE_OR_REVIEW
  NEW="$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)" || hold MERGED_MAIN_READ
else
  NEW="$CUR"
  jq -e --arg h "$H" --arg new "$NEW" '.merged==true and .head.sha==$h and .merge_commit_sha==$new' <<< "$PR" >/dev/null || hold UNKNOWN_MAIN_CHANGE
  echo '=== RESUME PREVIOUSLY MERGED EXACT PR #1003 ==='
fi
[[ "$NEW" != "$OLD" ]] || hold MERGE_NOT_VISIBLE
gh api "repos/$R/git/commits/$NEW" | jq -e --arg old "$OLD" --arg h "$H" '(.parents|length)==2 and .parents[0].sha==$old and .parents[1].sha==$h' >/dev/null || hold WRONG_MERGE_PARENTS
sync_repo() {
  local repo="$1" key="$2" current
  current="$(gh variable get "$key" -R "$repo")" || hold "READ_PIN_$key"
  [[ "$current" == "$OLD" || "$current" == "$NEW" ]] || hold "PIN_DRIFT_$key"
  if [[ "$current" == "$OLD" ]]; then gh variable set "$key" -R "$repo" -b "$NEW" || hold "SET_PIN_$key"; fi
}
sync_env() {
  local repo="$1" env="$2" key="$3" vals current
  vals="$(vars "repos/$repo/environments/$env/variables")"
  current="$(value "$vals" "$key")" || hold "ENV_PIN_DUP_$key"
  [[ "$current" == __MISSING__ || "$current" == "$OLD" || "$current" == "$NEW" ]] || hold "ENV_PIN_DRIFT_$key"
  if [[ "$current" == "$OLD" ]]; then gh variable set "$key" -R "$repo" -e "$env" -b "$NEW" || hold "ENV_PIN_SET_$key"; fi
}
echo '=== COORDINATE EXISTING MAIN, EXPIRY AND RELAY PINS ==='
for key in P6_PHASE5B_RUNTIME_EXECUTABLE_SHA P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA P7_EXPIRY_APPROVED_MAIN_SHA; do
  sync_repo "$R" "$key"
  sync_env "$R" "$E" "$key"
done
sync_repo "$L" TRAVNR_APPROVED_TARGET_MAIN_SHA
for env in travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal; do
  sync_env "$L" "$env" TRAVNR_APPROVED_TARGET_MAIN_SHA
done
T="$(vars "repos/$R/actions/variables")"
TE="$(vars "repos/$R/environments/$E/variables")"
LR="$(vars "repos/$L/actions/variables")"
for key in P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED P6_PRIVATE_POST_PARENT_ENABLED; do
  require "$T" "$key" false; optional "$TE" "$key" false
done
for key in P6_PHASE5B_RUNTIME_EXECUTABLE_SHA P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA P7_EXPIRY_APPROVED_MAIN_SHA; do
  require "$T" "$key" "$NEW"; optional "$TE" "$key" "$NEW"
done
require "$LR" TRAVNR_APPROVED_TARGET_MAIN_SHA "$NEW"
for env in travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal; do
  vals="$(vars "repos/$L/environments/$env/variables")"
  optional "$vals" TRAVNR_APPROVED_TARGET_MAIN_SHA "$NEW"
done
[[ "$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)" == "$NEW" ]] || hold FINAL_MAIN_DRIFT
[[ "$(gh api "repos/$L/git/ref/heads/main" --jq .object.sha)" == "$REL" ]] || hold FINAL_RELAY_DRIFT
BLOB_ON_MAIN="$(gh api "repos/$R/contents/scripts/v39_phase5b_coordinated_recovery_cutover_owner.sh?ref=$NEW" --jq .sha)" || hold BLOB_READ
[[ "$BLOB_ON_MAIN" == "$OWNER_BLOB" ]] || hold REVIEWED_SOURCE_CHANGED
D="$(mktemp -d)"; trap 'rm -rf "$D"' EXIT
gh api "repos/$R/git/blobs/$OWNER_BLOB" --jq .content | base64 --decode > "$D/owner.sh" || hold OWNER_BLOB_DOWNLOAD
[[ "$(git hash-object "$D/owner.sh")" == "$OWNER_BLOB" ]] || hold OWNER_BLOB_MISMATCH
bash -n "$D/owner.sh" || hold OWNER_SHELL_SYNTAX
echo '=== EXACT MAIN DUE-ONLY RETENTION BASELINE (NO PROVIDER) ==='
bash "$D/owner.sh" ENSURE_POSTMERGE_CURRENT_MAIN_RETENTION_BASELINE_PAUSED_ONLY "$NEW" || hold BASELINE_OR_READBACK
[[ "$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)" == "$NEW" ]] || hold FINAL_MAIN_READBACK
printf 'PR1003_NONPAID_CUTOVER_BASELINE_VERIFIED main=%s\n' "$NEW"
)
