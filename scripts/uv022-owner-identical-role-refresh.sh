#!/usr/bin/env bash
# Owner-side exact candidate refresh. Existing SOURCE/PRE pins must already
# be rebound and the fresh candidate produced by the disarmed actor audit.
# Does not authorize POST, paid work or retention APPLY.
set -Eeuo pipefail
set +x
umask 077
export GH_PROMPT_DISABLED=1
R='HKcode22/ReplitTranvr'
B="$(sed -n 's/.*"branch": *"\([^"]*\)".*/\1/p' "$(dirname "${BASH_SOURCE[0]}")/../config/phase6b/release-branch.json")"
E='phase6-protected-runtime'
MANUAL='phase6-private-transport-two-login-readonly-manual.yml'
OLD='88d866d03f00a450c9f1e66660bafb2c14bcf163'
OLD_RUN='51861786958'
HOLD(){ echo "HOLD: $1"; exit 2; }
[[ "$#" == 3 && "$1" == '--apply-identical' ]] || HOLD 'usage --apply-identical EXACT_HEAD CANDIDATE_RUN'
S="$2"; RUN="$3"
[[ "$S" =~ ^[a-f0-9]{40}$ && "$RUN" =~ ^[1-9][0-9]+$ ]] || HOLD 'invalid scope'
head(){ gh api "repos/$R/git/ref/heads/$B" --jq .object.sha; }
[[ "$(head)" == "$S" ]] || HOLD 'branch changed'
CI=$(gh api "repos/$R/actions/workflows/454313106/runs?branch=$B&per_page=100" --jq "[.workflow_runs[] | select(.head_sha==\"$S\" and .status==\"completed\")] | sort_by(.id) | last | select(.conclusion==\"success\") | .id // empty")
[[ "$CI" =~ ^[1-9][0-9]+$ ]] || HOLD 'exact CI not green'
for job in regression pg16-disposable pg16-authentic-sql-contracts complete-main-offline pg16-day-publication; do
 [[ "$(gh api "repos/$R/actions/runs/$CI/jobs?per_page=100" --jq "[.jobs[] | select(.name==\"$job\" and .status==\"completed\" and .conclusion==\"success\")] | length")" == 1 ]] || HOLD "CI $job not green"
done
[[ "$(gh api "repos/$R/actions/runs/$RUN" --jq "[.workflow_id,.event,.head_branch,.head_sha,.status,.conclusion] | map(tostring) | join(\":\")")" == "418997269:workflow_dispatch:$B:$S:completed:success" ]] || HOLD 'wrong candidate run'
[[ "$(gh api "repos/$R/actions/runs/$RUN/jobs?per_page=100" --jq '[.jobs[] | select(.name=="protected-branch-existing-actors-readonly" and .conclusion=="success")] | length')" == 1 ]] || HOLD 'candidate audit not verified'
D=$(mktemp -d)
trap 'rm -rf "$D"' EXIT
gh run download "$OLD_RUN" -R "$R" --name "uv022-sql-role-contract-$OLD" --dir "$D/old"
gh run download "$RUN" -R "$R" --name "uv022-sql-role-contract-$S" --dir "$D/new"
P="$D/new/role-plan-CANDIDATE-NOT-APPROVED.json"
A="$D/new/read-only-review-evidence.json"
O="$D/old/role-plan-CANDIDATE-NOT-APPROVED.json"
chmod 600 "$P" "$A" "$O"
V='scripts/uv022-owner-identical-role-refresh.mjs'
BLOB=$(gh api "repos/$R/contents/$V?ref=$S" --jq .sha)
gh api "repos/$R/contents/$V?ref=$S" --jq .content | node -e 'const fs=require("node:fs");process.stdout.write(Buffer.from(fs.readFileSync(0,"utf8"),"base64"))' > "$D/verify.mjs"
[[ "$(git hash-object "$D/verify.mjs")" == "$BLOB" ]] || HOLD 'verifier blob mismatch'
RECEIPT=$(node "$D/verify.mjs" "$O" "$P" "$A" "$S")
DIGEST=$(printf '%s' "$RECEIPT" | jq -er '.planSha256')
[[ "$DIGEST" =~ ^[a-f0-9]{64}$ && "$(node -e 'const fs=require("node:fs"),{createHash}=require("node:crypto");process.stdout.write(createHash("sha256").update(fs.readFileSync(process.argv[1])).digest("hex"))' "$P")" == "$DIGEST" ]] || HOLD 'candidate digest mismatch'
[[ "$(head)" == "$S" ]] || HOLD 'branch changed during review'
echo "$RECEIPT"
node -e 'process.stdout.write(require("node:fs").readFileSync(process.argv[1]).toString("base64"))' "$P" | gh secret set UV022_PROTECTED_ROLE_PLAN_BASE64 -R "$R" --env "$E"
gh secret set UV022_PROTECTED_ROLE_PLAN_SHA256 -R "$R" --env "$E" --body "$DIGEST"
echo 'INSTALLED: identical previously reviewed role contracts, current executable pin'
[[ "$(head)" == "$S" ]] || HOLD 'branch changed; installed exact prior scope remains disarmed'
gh workflow run "$MANUAL" -R "$R" --ref "$B" -f confirm=UV022_AUDIT_EXISTING_ACTORS_NO_PAID -f approved_main_sha=UV022_BRANCH_ONLY_NO_MAIN_APPROVAL
echo 'REQUESTED: current installed-plan protected readback; NOT LIVE GO'
