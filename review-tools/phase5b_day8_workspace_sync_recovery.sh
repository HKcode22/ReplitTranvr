#!/usr/bin/env bash
# S009: recover only the V6 workspace preparation after exact #990 adoption.
# No merge, migrations, policy, claim, workflow dispatch, provider or arm.
set -Eeuo pipefail
set +x
umask 077
R=HKcode22/ReplitTranvr
H=5cb08049526732c3ba93f2ab9a2db347858cbfa9
M=3984639013b4672e0fa4690c8e5b0eb78f91a453
B=d01dfe5e28e45a0bc44467d438007b9eff112759
HELPER=9e4e121c9aa718e1869d1cf6cee4245e749220cd
stage=PRECHECK
hold(){ printf 'HOLD_DAY8_WORKSPACE_RECOVERY stage=%s reason=%s\n' "$stage" "$1" >&2;exit 2; }
trap 'printf "HOLD_DAY8_WORKSPACE_RECOVERY stage=%s line=%s; inspect state, no paid replay\n" "$stage" "$LINENO" >&2' ERR
[[ "$#" == 0 ]] || hold EXACT_SCOPE
for c in gh jq node git base64;do command -v "$c" >/dev/null || hold "MISSING_$c";done
[[ -f package.json && -d node_modules ]] || hold EXISTING_WORKSPACE
[[ "$(gh api user --jq .login)" == HKcode22 ]] || hold OWNER
D="$(mktemp -d)"
trap 'rm -rf -- "$D"' EXIT
assert_main(){
 [[ "$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)" == "$M" ]] || hold MAIN_DRIFT
}
assert_clean(){ [[ -z "$(git status --porcelain)" ]] || hold LOCAL_CHANGES_PRESERVED; }
stage=EXACT_MERGE_READBACK
assert_main
gh api "repos/$R/pulls/990" | jq -e --arg h "$H" --arg m "$M" '.merged==true and .head.sha==$h and .merge_commit_sha==$m and .base.ref=="main"' >/dev/null || hold EXACT_MERGE_REQUIRED
gh api "repos/$R/git/commits/$M" > "$D/merged.json"
gh api "repos/$R/git/commits/$H" > "$D/candidate.json"
jq -e --arg b "$B" --arg h "$H" --slurpfile c "$D/candidate.json" '.tree.sha==$c[0].tree.sha and [.parents[].sha]==[$b,$h]' "$D/merged.json" >/dev/null || hold EXACT_TREE
stage=CUSTODY_CHECK
assert_clean
gh api "repos/$R/git/blobs/$HELPER" --jq .content | base64 --decode > "$D/completion.mjs"
[[ "$(git hash-object "$D/completion.mjs")" == "$HELPER" ]] || hold EXACT_HELPER_BLOB
cat > "$D/check.mjs" <<'NODE'
import {pathToFileURL} from 'node:url';
import {realpathSync} from 'node:fs';
const m=await import(pathToFileURL(process.argv[2]).href);
m.assertFencedDay8CustodyClear(realpathSync(process.cwd()),process.argv[3]);
NODE
# Use a real module file as argv[1]; never stdin '-' with realpathSync.
node "$D/check.mjs" "$D/completion.mjs" "$M"
stage=WORKSPACE_SYNC
git fetch --no-tags "https://github.com/$R.git" "$M"
[[ "$(git rev-parse FETCH_HEAD)" == "$M" ]] || hold MERGED_FETCH_DRIFT
assert_main;assert_clean
if [[ "$(git rev-parse HEAD)" != "$M" ]];then
 git branch "backup/pre-v6-$(date -u +%Y%m%d-%H%M%S)-$$" HEAD
 git switch --detach "$M"
fi
[[ "$(git rev-parse HEAD)" == "$M" ]] || hold WORKSPACE_DRIFT
assert_clean;assert_main
stage=V6_VERIFY
PIN="$(sed -nE 's|^build = \["bash", "scripts/v39_phase5_callback_release_v6_reviewed_build_v39\.sh", "([0-9a-f]{40})"\]$|\1|p' .replit)"
[[ "$PIN" == 5c4c608ef43d5536bc06edbd46e5ef6ec4989118 ]] || hold V6_BUILD_PIN
bash scripts/v39_phase5_callback_release_v6_reviewed_build_v39.sh "$PIN" --verify-only
assert_main
printf 'V6_WORKSPACE_READY_FOR_PUBLICATION main=%s pin=%s\n' "$M" "$PIN"
printf 'PUBLISH_EXISTING_CALLBACK_APP_NEXT\nPAID_EXECUTION_NOT_ARMED\n'
