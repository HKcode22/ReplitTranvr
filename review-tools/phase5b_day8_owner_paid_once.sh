#!/usr/bin/env bash
# One explicit owner execution for the typed original Day8 paid admission.
# No merge, Replit publish, reinstall, paid replay or direct paid child dispatch.
set -Eeuo pipefail
set +x
umask 077
R=HKcode22/ReplitTranvr
H=5cb08049526732c3ba93f2ab9a2db347858cbfa9
M=3984639013b4672e0fa4690c8e5b0eb78f91a453
A="${1:-}"
N="${2:-}"
[[ "$#" == 2 && "$A" =~ ^[a-f0-9]{40}$ && "$N" =~ ^[0-9]+$ ]] || { echo HOLD_DAY8_OWNER_PAID_EXACT_AMENDMENT >&2; exit 2; }
for c in gh jq node git base64;do command -v "$c" >/dev/null;done
[[ "$(gh api user --jq .login)" == HKcode22 ]]
[[ "$(git rev-parse HEAD)" == "$M" && -z "$(git status --porcelain)" ]]
[[ "$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)" == "$M" ]]
D="$(mktemp -d)"
trap 'rm -rf -- "$D"' EXIT
fetch_exact(){
 local ref="$1" path="$2" out="$3" sha
 gh api "repos/$R/contents/$path?ref=$ref" > "$D/meta.json"
 sha="$(jq -er --arg p "$path" 'select(.type=="file" and .encoding=="base64" and .path==$p)|.sha' "$D/meta.json")"
 jq -er .content "$D/meta.json" | base64 --decode > "$out"
 [[ "$(git hash-object "$out")" == "$sha" ]]
}
fetch_exact "$A" review-tools/phase5b_day8_owner_paid_once.sh "$D/self.sh"
cmp -s "$0" "$D/self.sh"
fetch_exact "$A" scripts/v39_phase5b_day8_migration_stack_owner.mjs "$D/stack.mjs"
fetch_exact "$H" scripts/v39_phase5b_post_cutover_pin_readonly.sh "$D/pins.sh"
fetch_exact "$H" scripts/v39_phase5b_scientific_pause_owner.sh "$D/pause.sh"
fetch_exact "$H" scripts/v39_phase5b_prewindow_fence_owner.mjs "$D/prewindow-fence.mjs"
fetch_exact "$H" scripts/v39_phase5b_production_completion_986_owner.mjs "$D/completion.mjs"
fetch_exact "$H" scripts/v39_phase5b_conditional_post_commission_owner.mjs "$D/conditional-owner.mjs"
node --check "$D/stack.mjs"
node "$D/stack.mjs" COMMISSION_AND_ARM_OWNER_APPROVED_DAY8_ONCE "$H" "$M" "$A" "$N"
