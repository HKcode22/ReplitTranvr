#!/usr/bin/env bash
# One owner-operated, immutable #985 repair and audit. Never changes the
# Replit worktree, enables paid routes, repeats a paid run, or installs V0114.
set -Eeuo pipefail
shopt -s inherit_errexit
set +x
umask 077
R=HKcode22/ReplitTranvr
L=HKcode22/TravnrClockRelay
H="${1:-}"
RH="${2:-}"
RP="${3:-}"
RCI="${4:-}"
stage=ADMISSION
hold(){ printf 'HOLD_PAUSED_BULK_REPAIR stage=%s reason=%s; inspect the reported stage before any retry\n' "$stage" "$1" >&2; exit 2; }
trap 'printf "PAUSED_BULK_REPAIR_INTERRUPTED stage=%s; no automatic replay or paid restart\n" "$stage" >&2' ERR
[[ "$#" == 4 && "$H" =~ ^[a-f0-9]{40}$ && "$RH" =~ ^[a-f0-9]{40}$ && "$RP" =~ ^[0-9]+$ && "$RCI" =~ ^[0-9]+$ ]] || hold EXACT_REVIEWED_ARGUMENTS
for tool in gh git node jq base64 mktemp timeout; do command -v "$tool" >/dev/null || hold REQUIRED_LOCAL_TOOL; done
[[ "$(gh api user --jq .login)" == HKcode22 ]] || hold OWNER
ROOT="$(pwd -P)"
[[ -f "$ROOT/package.json" && -d "$ROOT/node_modules/pg" ]] || hold RUN_IN_EXISTING_REPLIT_PROJECT_WITH_PG
[[ -n "${DATABASE_URL:-}" && "${NODE_TLS_REJECT_UNAUTHORIZED:-}" != 0 && "${GITHUB_ACTIONS:-}" != true ]] || hold EXISTING_OWNER_SHELL_DATABASE
D="$(mktemp -d)"
trap 'rm -rf -- "$D"' EXIT
RECEIPTS="$HOME/travnr-phase5b-repair-receipts-$H"
mkdir -p -- "$RECEIPTS"
chmod 700 "$RECEIPTS"
printf 'PAUSED_BULK_REPAIR_STARTED target_head=%s relay_head=%s relay_pr=%s\n' "$H" "$RH" "$RP"

# Content comes from an immutable reviewed commit, then is checked against
# that commit's Git blob. No checkout/reset/install or mutable branch download.
download(){
 local repo="$1" head="$2" path="$3" dest="$4" meta sha
 mkdir -p -- "$(dirname -- "$dest")"
 meta="$(gh api "repos/$repo/contents/$path?ref=$head")"
 sha="$(jq -er 'select(.type=="file" and .encoding=="base64")|.sha|select(test("^[a-f0-9]{40}$"))' <<<"$meta")"
 jq -er .content <<<"$meta" | base64 --decode > "$dest"
 [[ "$(git hash-object "$dest")" == "$sha" ]] || hold IMMUTABLE_BLOB_MISMATCH
}
blob(){
 local sha="$1" dest="$2"
 gh api "repos/$R/git/blobs/$sha" --jq .content | base64 --decode > "$dest"
 [[ "$(git hash-object "$dest")" == "$sha" ]] || hold FIXED_BLOB_MISMATCH
}
gh_only(){ env -u DATABASE_URL -u V39_DATABASE_RUNTIME_URL -u AERODATABOX_API_KEY -u RAPIDAPI_KEY -u AERODATABOX_WEBHOOK_SECRET ADB_AUTO_COLLECT=0 V39_PHASE6_PROCESS_ARMED=0 V39_PHASE6_OWNER_APPROVED=0 "$@"; }
download "$R" "$H" scripts/v39_phase5b_paused_bulk_repair_985_owner.sh "$D/self.sh"
[[ "$(git hash-object "${BASH_SOURCE[0]}")" == "$(git hash-object "$D/self.sh")" ]] || hold EXACT_BULK_EXECUTABLE
target_pr="$(gh api "repos/$R/pulls/985")"
relay_pr="$(gh api "repos/$L/pulls/$RP")"
jq -e --arg h "$H" '.head.sha==$h and .base.ref=="main" and (.state=="open" or .merged==true)' <<<"$target_pr" >/dev/null || hold TARGET_PR_IDENTITY
jq -e --arg h "$RH" '.head.sha==$h and .base.ref=="main" and (.state=="open" or .merged==true)' <<<"$relay_pr" >/dev/null || hold RELAY_PR_IDENTITY
gh api "repos/$L/actions/runs/$RCI" | jq -e --arg h "$RH" '.head_sha==$h and .event=="pull_request" and .run_attempt==1 and .status=="completed" and .conclusion=="success" and .path==".github/workflows/external-clock.yml"' >/dev/null || hold EXACT_RELAY_CI
download "$L" "$RH" owner-retention-relay-cutover.mjs "$D/relay-owner.mjs"

# An interrupted final relay merge has its own read-back recovery. Do not
# replay earlier database/actor/account operations just to finish its pins.
if jq -e '.merged==true' <<<"$relay_pr" >/dev/null; then
 stage=RELAY_PIN_RECOVERY
 NEW="$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)"
 jq -e --arg m "$NEW" '.merged==true and .merge_commit_sha==$m' <<<"$target_pr" >/dev/null || hold EXACT_TARGET_MERGE
 gh_only node "$D/relay-owner.mjs" RECOVER_EXACT_MERGED_RETENTION_RELAY_SUCCESSOR "$NEW" "$RH" "$RP" "$RCI" | tee "$RECEIPTS/relay-recovery.json"
 echo 'RELAY_PIN_RECOVERY_VERIFIED_PREVIOUS_TARGET_AUDITS_NOT_REPLAYED_NO_PAID_RESTART'
 exit 0
fi

stage=DOWNLOAD_REVIEWED_REPAIR
for path in scripts/v39_phase5b_source_only_successor_owner.sh scripts/v39_phase5b_v0115_owner_once_v39.mjs scripts/v39_phase5b_pre_actor_diagnostic_owner.mjs scripts/v39_phase5b_budget_reconcile_owner.mjs scripts/v39_phase5b_retention_p7_inventory_owner.mjs server/lib/disruption/phase6RollingRestSettlementReadback_v39.mjs migrations/staged/V0115__phase5b_conditional_t6_scoped_packet_b_read_v39.sql data-collection/phase5/review-tools/p7_pre_fragment_storage_candidate_NOT_FOR_INSTALL.sql; do
 download "$R" "$H" "$path" "$D/$path"
done
blob c47c4d688d746f3e7c8f3119d3eb9068c3840c30 "$D/pause.sh"
blob bf6dff6e0f654836069b4cc289e5c7e750b28213 "$D/free-account.mjs"
ln -s -- "$ROOT/package.json" "$D/package.json"
ln -s -- "$ROOT/node_modules" "$D/node_modules"
db_only(){ env -u AERODATABOX_API_KEY -u RAPIDAPI_KEY -u AERODATABOX_WEBHOOK_SECRET -u V39_DATABASE_RUNTIME_URL ADB_AUTO_COLLECT=0 V39_PHASE6_PROCESS_ARMED=0 V39_PHASE6_OWNER_APPROVED=0 "$@"; }

stage=EXACT_985_CI_AND_PAUSED_CUTOVER
mode=DEPLOY_EXACT_REVIEWED_PAUSED_TARGET_985
if jq -e '.merged==true' <<<"$target_pr" >/dev/null; then mode=RECOVER_EXACT_MERGED_PAUSED_TARGET_985; fi
db_only bash "$D/scripts/v39_phase5b_source_only_successor_owner.sh" "$mode" "$H" | tee "$RECEIPTS/target-cutover.log"
NEW="$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)"
stage=EXACT_V0115_INSTALL_OR_READBACK
(
 cd "$D"
 db_only node scripts/v39_phase5b_v0115_owner_once_v39.mjs INSTALL_V0115_ONCE "$NEW" "$H" "$D/pause.sh"
) | tee "$RECEIPTS/v0115.json"
jq -e '.status=="V0115_INSTALLED_EXACT_NO_GO" and .phase6PaidGo==false and .postIssuerCommissioned==false' "$RECEIPTS/v0115.json" >/dev/null || hold V0115_READBACK

# Audit failures remain explicit, but do not strand the independently safe
# retention-relay repair. No audit result below grants paid authorization.
audit_failed=0
stage=REAL_NONPAID_PRE_ACTOR_DIAGNOSTIC
if gh_only node "$D/scripts/v39_phase5b_pre_actor_diagnostic_owner.mjs" "$NEW" "$RECEIPTS" | tee "$RECEIPTS/pre-actors.json"; then :; else audit_failed=1; echo 'PRE_ACTOR_DIAGNOSTIC_NOT_VERIFIED_NO_PAID_GO'; fi
stage=READONLY_LEDGER_AND_PRESERVATION_AUDIT
if db_only node "$D/scripts/v39_phase5b_budget_reconcile_owner.mjs" | tee "$RECEIPTS/budget.json"; then :; else audit_failed=1; echo 'BUDGET_AUDIT_NOT_VERIFIED_NO_PAID_GO'; fi
if db_only node "$D/scripts/v39_phase5b_retention_p7_inventory_owner.mjs" | tee "$RECEIPTS/preservation.json"; then :; else audit_failed=1; echo 'PRESERVATION_INVENTORY_NOT_VERIFIED_NO_SCIENTIFIC_CLOSURE'; fi
stage=FREE_ACCOUNT_AUDIT
if env -u DATABASE_URL -u V39_DATABASE_RUNTIME_URL ADB_AUTO_COLLECT=0 V39_PHASE6_PROCESS_ARMED=0 V39_PHASE6_OWNER_APPROVED=0 node "$D/free-account.mjs" | tee "$RECEIPTS/free-account.json"; then
 if ! jq -e '.status=="FREE_ACCOUNT_PREARM_STABLE_ZERO_ACTIVE_SUBSCRIPTIONS_NO_PAID_PROVIDER" and .providerPaidGets==0 and .providerMutations==0' "$RECEIPTS/free-account.json" >/dev/null; then audit_failed=1; fi
else audit_failed=1; echo 'FREE_ACCOUNT_AUDIT_NOT_VERIFIED_NO_PAID_GO'; fi
if jq -e '.status=="REST_LEDGER_RECONCILED_NOT_BILLING_OR_PAID_GO" and .mismatchCount==0 and all([.irreversibleReservedUnits,.elapsedDateUnreservedUnits,.currentAndFutureDateUnreservedUpperBound,.protectedFloor][];type=="number" and .>=0 and .==floor)' "$RECEIPTS/budget.json" >/dev/null 2>&1 && jq -e '.status=="FREE_ACCOUNT_PREARM_STABLE_ZERO_ACTIVE_SUBSCRIPTIONS_NO_PAID_PROVIDER" and (.apiUnitsRemaining|type=="number" and .>=0 and .==floor)' "$RECEIPTS/free-account.json" >/dev/null 2>&1; then
 if jq -s '{reservedUnits:.[0].irreversibleReservedUnits,ledgerMismatches:.[0].mismatchCount,elapsedUnusedUnits:.[0].elapsedDateUnreservedUnits,remainingEnvelopeUpperBound:.[0].currentAndFutureDateUnreservedUpperBound,providerRemaining:.[1].apiUnitsRemaining,fullRemainingEnvelopeFitsWithoutReset:(.[1].apiUnitsRemaining >= (.[0].currentAndFutureDateUnreservedUpperBound + .[0].protectedFloor)),paidGo:false}' "$RECEIPTS/budget.json" "$RECEIPTS/free-account.json" | tee "$RECEIPTS/budget-provider-reconciliation.json"; then :; else audit_failed=1; fi
else audit_failed=1; echo 'BUDGET_PROVIDER_RECONCILIATION_UNVERIFIED_NO_PAID_GO';
fi

stage=EXACT_RETENTION_RELAY_CUTOVER
gh_only node "$D/relay-owner.mjs" APPLY_EXACT_RETENTION_RELAY_SUCCESSOR "$NEW" "$RH" "$RP" "$RCI" | tee "$RECEIPTS/relay-cutover.json"
printf 'PAUSED_ENGINEERING_DEPLOYMENT_VERIFIED target=%s relay_reviewed_head=%s audit_failed=%s receipts=%s paidGo=false automaticResume=false\n' "$NEW" "$RH" "$audit_failed" "$RECEIPTS"
if [[ "$audit_failed" != 0 ]]; then hold AUDIT_INCOMPLETE_SEE_SAVED_AGGREGATES_NO_PAID_GO; fi
echo 'PAUSED_BULK_ENGINEERING_REPAIR_AND_AUDIT_COMPLETE_NO_SCIENTIFIC_CLOSURE_NO_PAID_RESTART'
