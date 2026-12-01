#!/usr/bin/env bash
# Single owner entrypoint. Never auto-promote, reset, or arm a paid route.
set -Eeuo pipefail
set +x
umask 077
R=HKcode22/ReplitTranvr
B=d01dfe5e28e45a0bc44467d438007b9eff112759
H="${1:-}"
AUTHORITY="${2:-INDEPENDENT_REVIEW}"
stage=PRECHECK
hold(){ printf 'HOLD_DAY8_RELEASE stage=%s reason=%s\n' "$stage" "$1" >&2;exit 2; }
trap 'printf "HOLD_DAY8_RELEASE stage=%s line=%s; inspect actual state; do not blindly replay\n" "$stage" "$LINENO" >&2' ERR
[[ ( "$#" -eq 1 || "$#" -eq 2 ) && "$H" =~ ^[a-f0-9]{40}$ ]] || hold EXACT_HEAD_REQUIRED
[[ "$AUTHORITY" == INDEPENDENT_REVIEW || "$AUTHORITY" == OWNER_APPROVED_NONPAID ]] || hold EXACT_RELEASE_AUTHORITY_REQUIRED
for c in gh jq node git base64;do command -v "$c" >/dev/null || hold "MISSING_$c";done
test -f package.json && test -d node_modules && test -n "${DATABASE_URL:-}" || hold EXISTING_REPLIT_WORKSPACE_REQUIRED
test "$(gh api user --jq .login)" = HKcode22 || hold OWNER
D="$(mktemp -d)"
trap 'rm -rf -- "$D"' EXIT
fetch_exact(){
 local path="$1" out="$2" sha
 gh api "repos/$R/contents/$path?ref=$H" > "$D/meta.json"
 sha="$(jq -er 'select(.type=="file" and .encoding=="base64")|.sha' "$D/meta.json")"
 jq -er .content "$D/meta.json" | base64 --decode > "$out"
 test "$(git hash-object "$out")" = "$sha" || hold EXACT_FILE_HASH
}
fetch_exact review-tools/phase5b_day8_release_owner.sh "$D/self.sh"
cmp -s "$0" "$D/self.sh" || hold LAUNCHER_BYTES_CHANGED
stage=RELEASE_REVIEW
gh api "repos/$R/pulls/990" > "$D/pr.json"
jq -e --arg h "$H" '.head.sha==$h and .base.ref=="main"' "$D/pr.json" >/dev/null || hold PR_HEAD_CHANGED
gh api "repos/$R/actions/runs?head_sha=$H&event=pull_request&per_page=100" > "$D/ci.json"
fetch_exact review-tools/phase5b_day8_offline_ci.jq "$D/day8-ci.jq"
jq -e --arg h "$H" -f "$D/day8-ci.jq" "$D/ci.json" >/dev/null || hold CI_NOT_COMPLETE
if [[ "$AUTHORITY" == INDEPENDENT_REVIEW ]];then
gh api --paginate --slurp "repos/$R/pulls/990/reviews?per_page=100" > "$D/reviews.json"
jq -e --arg h "$H" --arg author "$(jq -r .user.login "$D/pr.json")" '[.[][]|select(.state=="APPROVED" or .state=="CHANGES_REQUESTED" or .state=="DISMISSED")]|sort_by(.id)|group_by(.user.login)|map(last)|any(.state=="APPROVED" and .commit_id==$h and .user.type=="User" and .user.login!=$author and .user.login!="HKcode22")' "$D/reviews.json" >/dev/null || hold INDEPENDENT_EXACT_HEAD_REVIEW_MISSING
else
 jq -e --arg h "$H" --arg r "$R" '.number==990 and .head.sha==$h and .head.repo.full_name==$r and .base.ref=="main" and .base.repo.full_name==$r and .user.login=="HKcode22"' "$D/pr.json" >/dev/null || hold OWNER_APPROVAL_SCOPE
 printf 'OWNER_APPROVED_NONPAID_RELEASE head=%s independentReview=false paidAdmission=false\n' "$H"
fi
jq -e '.draft==false' "$D/pr.json" >/dev/null || hold DRAFT_NO_AUTO_PROMOTION
now="$(date -u +%s)"
[[ "$now" -ge "$(date -u -d '2026-11-30 22:25:00' +%s)" && "$now" -lt "$(date -u -d '2026-12-01 15:50:00' +%s)" ]] || hold ORIGINAL_PREWINDOW_CLOSED
stage=FETCH_EXACT_HELPERS
fetch_exact scripts/v39_phase5b_source_only_successor_owner.sh "$D/cutover.sh"
fetch_exact scripts/v39_phase5b_day8_migration_stack_owner.mjs "$D/stack.mjs"
fetch_exact scripts/v39_phase5b_post_cutover_pin_readonly.sh "$D/pins.sh"
fetch_exact scripts/v39_phase5b_scientific_pause_owner.sh "$D/pause.sh"
fetch_exact scripts/v39_phase5b_prewindow_fence_owner.mjs "$D/prewindow-fence.mjs"
fetch_exact scripts/v39_phase5b_production_completion_986_owner.mjs "$D/completion.mjs"
fetch_exact scripts/v39_phase5b_conditional_post_commission_owner.mjs "$D/conditional-owner.mjs"
bash -n "$D/cutover.sh"
node --check "$D/stack.mjs"
stage=COORDINATED_CUTOVER
M="$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)"
if [[ "$M" == "$B" ]];then
 if [[ "$AUTHORITY" == OWNER_APPROVED_NONPAID ]];then
  bash "$D/cutover.sh" DEPLOY_EXACT_OWNER_APPROVED_PAUSED_TARGET_990 "$H"
 else
  bash "$D/cutover.sh" DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_990 "$H"
 fi
else
 jq -e --arg m "$M" '.merged==true and .merge_commit_sha==$m' "$D/pr.json" >/dev/null || hold UNRECOGNIZED_PRODUCTION_MAIN
 if [[ "$AUTHORITY" == OWNER_APPROVED_NONPAID ]];then
  bash "$D/cutover.sh" RECOVER_EXACT_MERGED_OWNER_APPROVED_PAUSED_TARGET_990 "$H"
 else
  bash "$D/pins.sh" "$M" f66fc6294c16f86fb14aa2f202535992c3701373 PAUSED || hold USE_EXISTING_CUTOVER_RECOVERY
  bash "$D/pause.sh" VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION "$M" f66fc6294c16f86fb14aa2f202535992c3701373
 fi
fi
M="$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)"
stage=MIGRATION_STACK
state="$(node "$D/stack.mjs" INSPECT_STACK_READONLY "$H" "$M")"
printf '%s\n' "$state"
case "$(jq -er .state <<<"$state")" in
 ABSENT_STACK_NO_GO)
  if [[ "$AUTHORITY" == OWNER_APPROVED_NONPAID ]];then
   node "$D/stack.mjs" INSTALL_OWNER_APPROVED_NONPAID_STACK_ONCE "$H" "$M"
  else
   node "$D/stack.mjs" INSTALL_REVIEWED_STACK_ONCE "$H" "$M"
  fi;;
 INSTALLED_STACK_READBACK_NO_GO) printf 'EXACT_STACK_ALREADY_INSTALLED_NOT_REPEATED\n';;
 *) hold UNKNOWN_STACK_NO_REPLAY;;
esac
stage=HOSTED_POLICY
if [[ "$AUTHORITY" == INDEPENDENT_REVIEW ]];then
policy="$(node "$D/stack.mjs" INSPECT_HOSTED_POLICY_READONLY "$H" "$M")"
printf '%s\n' "$policy"
if [[ "$(jq -er .status <<<"$policy")" == POLICY_ABSENT_READBACK_ONLY ]];then
 node "$D/stack.mjs" STAGE_REVIEWED_HOSTED_DAY8_ONCE "$H" "$M"
else
 jq -e '.exactPolicy==true' <<<"$policy" >/dev/null || hold EXISTING_POLICY_DRIFT
 printf 'EXACT_POLICY_EXISTS_VERIFY_STAGED_PINS_BEFORE_ARM_NO_REPLAY\n'
fi
else
 printf 'HOSTED_PAID_POLICY_NOT_STAGED_INDEPENDENT_AUTHORITY_REQUIRED\n'
fi
# V6 publication preparation is part of the reviewed owner release, not a
# separate hand-copied checkout. Never publish candidate/draft bytes.
stage=V6_WORKSPACE_SYNC
[[ "$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)" == "$M" ]] || hold MERGED_MAIN_DRIFT
gh api "repos/$R/pulls/990" | jq -e --arg h "$H" --arg m "$M" '.merged==true and .head.sha==$h and .merge_commit_sha==$m' >/dev/null || hold EXACT_MERGE_REQUIRED
[[ -z "$(git status --porcelain)" ]] || hold LOCAL_CHANGES_PRESERVED
cat > "$D/workspace-custody-check.mjs" <<'NODE'
import {pathToFileURL} from "node:url";
import {realpathSync} from "node:fs";
const m=await import(pathToFileURL(process.argv[2]).href);
m.assertFencedDay8CustodyClear(realpathSync(process.cwd()),process.argv[3]);
NODE
node "$D/workspace-custody-check.mjs" "$D/completion.mjs" "$M"
git fetch --no-tags "https://github.com/$R.git" "$M"
[[ "$(git rev-parse FETCH_HEAD)" == "$M" ]] || hold MERGED_FETCH_DRIFT
if [[ "$(git rev-parse HEAD)" != "$M" ]];then
 git branch "backup/pre-v6-$(date -u +%Y%m%d-%H%M%S)-$$" HEAD
 git switch --detach "$M"
fi
[[ "$(git rev-parse HEAD)" == "$M" ]] || hold WORKSPACE_DRIFT
PIN="$(sed -nE 's|^build = \["bash", "scripts/v39_phase5_callback_release_v6_reviewed_build_v39\.sh", "([0-9a-f]{40})"\]$|\1|p' .replit)"
[[ "$PIN" =~ ^[a-f0-9]{40}$ ]] || hold V6_BUILD_PIN
bash scripts/v39_phase5_callback_release_v6_reviewed_build_v39.sh "$PIN" --verify-only
printf 'V6_WORKSPACE_READY_FOR_PUBLICATION main=%s pin=%s\n' "$M" "$PIN"
printf 'PUBLISH_EXISTING_CALLBACK_APP_NEXT\n'
if [[ "$AUTHORITY" == OWNER_APPROVED_NONPAID ]];then
 printf 'OWNER_APPROVED_NONPAID_DEPLOYMENT_PREPARED=%s\nPAID_EXECUTION_NOT_ARMED\n' "$M"
else
 printf 'STAGED_RELEASE=%s\nPAID_EXECUTION_NOT_ARMED\n' "$M"
fi
