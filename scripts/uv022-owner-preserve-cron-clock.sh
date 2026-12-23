#!/usr/bin/env bash
# S103 CORRECTION: keep existing external Cron backup alive; stop old target-main
# forwarding while UV022 collection is paused. No provider/PG writes, no new cron.
set -Eeuo pipefail
set +x
export GH_PROMPT_DISABLED=1
R='HKcode22/ReplitTranvr'
C='HKcode22/TravnrClockRelay'
CANCEL_RUN=51261770028
command -v gh >/dev/null
gh auth status >/dev/null 2>&1
say(){ printf 'S103 %s\n' "$*"; }
say 'Protect admin from delayed approval of OLD Cron-disable request'
gh variable set TRAVNR_CRON_MANAGEMENT_ENV_READY --body 0 -R "$C"
[[ $(gh variable get TRAVNR_CRON_MANAGEMENT_ENV_READY -R "$C") == 0 ]] || exit 2
status=$(gh api "repos/$C/actions/runs/$CANCEL_RUN" --jq .status)
if [[ $status == waiting || $status == queued || $status == in_progress || $status == requested || $status == pending ]]; then
  gh api -X POST "repos/$C/actions/runs/$CANCEL_RUN/cancel" >/dev/null || say 'Cancel returned error; verify run and explicitly reject pending environment approval'
fi
say 'Keep external Cron jobs untouched; isolate the target mode'
gh variable set TRAVNR_RELAY_MODE --body CLOCK_ONLY -R "$C"
for name in TRAVNR_RELAY_PRIMARY_ENABLED TRAVNR_RELAY_ROLLING_ENABLED \
 TRAVNR_UV022_CUTOVER_ENABLED TRAVNR_EXTERNAL_LANE_COMMISSION_APPROVED \
 TRAVNR_LEASE_CONTINUITY_ARMED; do
 gh variable set "$name" --body 0 -R "$C"
done
for pair in TRAVNR_RELAY_MODE:CLOCK_ONLY \
 TRAVNR_RELAY_PRIMARY_ENABLED:0 TRAVNR_RELAY_ROLLING_ENABLED:0 \
 TRAVNR_UV022_CUTOVER_ENABLED:0; do
 k=$(printf '%s' "$pair" | cut -d: -f1)
 v=$(printf '%s' "$pair" | cut -d: -f2)
 [[ $(gh variable get "$k" -R "$C") == "$v" ]] || { say "HOLD_VARIABLE $k"; exit 2; }
done
say 'Latest exact Cron-admin disable attempt (must NOT be approved)'
gh api "repos/$C/actions/runs/$CANCEL_RUN" --jq '{id,status,conclusion,html_url}'
say 'External relay workflow current state (must stay active)'
gh api "repos/$C/actions/workflows/external-clock.yml" --jq '{id,name,state}'
say 'Recent real clock invocations; completed/skipped != Cron enabled-state readback'
gh api "repos/$C/actions/workflows/external-clock.yml/runs?event=workflow_dispatch&per_page=8" \
 --jq '.workflow_runs[] | {id,created_at,status,conclusion,display_title}'
say 'Root main recent runs; disabling workflows does not delete historical runs'
gh api "repos/$R/actions/runs?branch=main&per_page=5" \
 --jq '.workflow_runs[] | {id,created_at,status,conclusion,name}'
say 'Cycle 1/2 checkout and standalone proof are separate. Cron service job enable states must be checked by protected Cron account audit; do NOT infer from relay ACK'
say 'NO DATABASE/PROVIDER/Cron service mutations. OLD PAUSE SCRIPT MUST NOT RUN AGAIN'
