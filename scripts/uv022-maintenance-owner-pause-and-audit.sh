#!/usr/bin/env bash
# SUPERSEDED BY S103: the owner explicitly requires existing external Cron backup to remain alive.
# This prior S102 combined script would DISABLE those managed Cron jobs and is permanently inert.
# Use scripts/uv022-owner-preserve-cron-clock.sh instead. Preserve history below for audit.
echo 'HOLD_S102_CRON_DISABLE_SUPERSEDED_BY_S103_DO_NOT_RUN' >&2
exit 2

# S102 owner-only STOP. Never calls a provider or writes Replit PG.
set -Eeuo pipefail
set +x
export GH_PROMPT_DISABLED=1
R='HKcode22/ReplitTranvr'; C='HKcode22/TravnrClockRelay'
UV="$(sed -n 's/.*"branch": *"\([^"]*\)".*/\1/p' "$(dirname "${BASH_SOURCE[0]}")/../config/phase6b/release-branch.json")"
EXPECTED_UV='2f9b4c9112151266ef86e22fedc7612a898a0e7e'
EXPECTED_CLOCK='3592253be2a1078f7369c9736353a03479bafd71'
# Latest cron audit reported this *live lease*, unlike old configured until vars.
CRON_UNTIL='2026-12-30T08:00:00.000Z'
say(){ printf '%s %s\n' "$(date -u +%FT%TZ)" "$*"; }
command -v gh >/dev/null; command -v node >/dev/null; gh auth status >/dev/null 2>&1
say '1/4 READ-ONLY INVENTORY, EXACT BRANCH AND RUN EVIDENCE'
head_uv=$(gh api "repos/$R/git/ref/heads/$UV" --jq .object.sha)
head_clock=$(gh api "repos/$C/git/ref/heads/main" --jq .object.sha)
head_main=$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)
head_pilot=$(gh api "repos/$R/git/ref/heads/pilot" --jq .object.sha)
printf 'HEADS main=%s pilot=%s uv022=%s relay=%s\n' "$head_main" "$head_pilot" "$head_uv" "$head_clock"
[[ "$head_uv" == "$EXPECTED_UV" && "$head_clock" == "$EXPECTED_CLOCK" ]] ||
  { echo 'HOLD_SOURCE_OR_RELAY_HEAD_DRIFT — no changes made'; exit 2; }
pilot=$(mktemp); registry=$(mktemp)
trap 'rm -f "$pilot" "$registry"' EXIT
gh api "repos/$R/contents/.github/workflows?ref=pilot" --jq '.[].path' > "$pilot"
gh api --paginate "repos/$R/actions/workflows?per_page=100" \
  --jq '.workflows[] | [.id,.path,.state] | @tsv' > "$registry"
[[ $(wc -l < "$pilot") -ge 50 && $(wc -l < "$registry") -ge 270 ]] ||
  { echo 'HOLD_INCOMPLETE_PILOT_OR_WORKFLOW_INVENTORY'; exit 2; }
for b in main "$UV" pilot; do
  echo "RECENT_RUNS $b"
  gh api "repos/$R/actions/runs?branch=$b&per_page=3" \
    --jq '.workflow_runs[] | [.id,.name,.status,.conclusion,.head_sha] | @tsv'
done
echo 'KNOWN RED CLOCK AUDITS (do not infer failed clock from ACK-only)'
gh api "repos/$C/actions/runs?status=failure&per_page=4" \
  --jq '.workflow_runs[] | [.id,.name,.conclusion,.created_at] | @tsv'
say '2/4 STOP EXTERNAL FORWARDING, THEN DISABLE ALL NON-PILOT ROOT WORKFLOWS'
for pair in TRAVNR_RELAY_PRIMARY_ENABLED=0 TRAVNR_RELAY_ROLLING_ENABLED=0 \
 TRAVNR_EXTERNAL_LANE_COMMISSION_APPROVED=0 TRAVNR_UV022_CUTOVER_ENABLED=0 \
 TRAVNR_LEASE_CONTINUITY_ARMED=0 TRAVNR_CRON_AUDIT_ENABLED=0; do
 name=$(printf '%s' "$pair" | cut -d= -f1)
 value=$(printf '%s' "$pair" | cut -d= -f2)
 gh variable set "$name" --body "$value" -R "$C"
 [[ $(gh variable get "$name" -R "$C") == "$value" ]] || { echo "HOLD_RELAY_VAR $name"; exit 2; }
 printf 'RELAY_STOP_VAR %s\n' "$name"
done
rootfail=0; preserved=0; disabled=0
while IFS=$'\t' read -r id path state; do
  if grep -Fxq -- "$path" "$pilot"; then preserved=$((preserved+1)); continue; fi
  [[ "$state" == active ]] || continue
  if gh api -X PUT "repos/$R/actions/workflows/$id/disable" >/dev/null 2>&1 &&
     [[ $(gh api "repos/$R/actions/workflows/$id" --jq .state) == disabled_manually ]]; then
    disabled=$((disabled+1)); printf 'ROOT_DISABLED %s %s\n' "$id" "$path"
  else
    rootfail=$((rootfail+1)); printf 'HOLD_ROOT_DISABLE %s %s\n' "$id" "$path"
  fi
done < "$registry"
printf 'ROOT_RESULT disabled=%s preserved_pilot=%s failures=%s\n' "$disabled" "$preserved" "$rootfail"
say '3/4 STOP EXACT TWO EXISTING MANAGED CRON JOBS BEFORE DISABLING ADMIN WORKFLOW'
cronfail=0
for pair in PRIMARY_BACKSTOP:8890475 ROLLING_ROOT:8890476; do
  lane=$(printf '%s' "$pair" | cut -d: -f1)
  job=$(printf '%s' "$pair" | cut -d: -f2)
  stamp=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  if ! gh workflow run cron-admin.yml -R "$C" --ref main \
    -f operation=DISABLE_EXACT -f lane="$lane" -f job_id="$job" \
    -f expires_utc="$CRON_UNTIL" -f approved_relay_main_sha="$EXPECTED_CLOCK" \
    -f confirm=DISABLE_EXACT_MANAGED_CRON_JOB; then
      cronfail=$((cronfail+1)); echo "HOLD_CRON_DISPATCH $pair"; continue
  fi
  runid=''
  for _ in 1 2 3 4 5 6; do
    runid=$(gh api "repos/$C/actions/workflows/cron-admin.yml/runs?event=workflow_dispatch&per_page=10" \
      --jq ".workflow_runs[] | select(.created_at >= \"$stamp\") | .id" | head -n 1)
    [[ -n "$runid" ]] && break
    sleep 3
  done
  cron_log=''
  if [[ -n "$runid" ]] && gh run watch "$runid" -R "$C" --exit-status >/dev/null 2>&1; then
    cron_log=$(gh run view "$runid" -R "$C" --log 2>/dev/null || true)
  fi
  if [[ "$cron_log" == *"\"jobId\":$job"* ]] &&
     { [[ "$cron_log" == *'MANAGED_CRON_DISABLED_VERIFIED'* ]] ||
       [[ "$cron_log" == *'ALREADY_DISABLED_READBACK_NO_WRITE'* ]]; }; then
    printf 'CRON_DISABLED_READBACK lane=%s job=%s run=%s\n' "$lane" "$job" "$runid"
  else
    cronfail=$((cronfail+1)); echo "HOLD_CRON_READBACK_NO_REPLAY $pair $runid"
  fi
done
relayfail=0
while IFS=$'\t' read -r id path state; do
  if [[ "$cronfail" -gt 0 && "$path" == '.github/workflows/cron-admin.yml' ]]; then
    echo 'KEEP_CRON_ADMIN_ENABLED_FOR_EXACT_INSPECTION'; continue
  fi
  [[ "$state" == active ]] || continue
  if gh api -X PUT "repos/$C/actions/workflows/$id/disable" >/dev/null 2>&1 &&
    [[ $(gh api "repos/$C/actions/workflows/$id" --jq .state) == disabled_manually ]]; then
    printf 'RELAY_WORKFLOW_DISABLED %s %s\n' "$id" "$path"
  else
    relayfail=$((relayfail+1)); echo "HOLD_RELAY_WORKFLOW $path"
  fi
done < <(gh api --paginate "repos/$C/actions/workflows?per_page=100" --jq '.workflows[] | [.id,.path,.state] | @tsv')
say '4/4 REAL READ-ONLY SQL DUE AUDIT AND FINAL WORKFLOW STATES'
if [[ -n "${DATABASE_URL:-}" ]]; then
node --input-type=module <<'NODE'
import pg from 'pg';
const c=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:10000});
try {
 await c.connect();await c.query('BEGIN READ ONLY');await c.query("SET LOCAL statement_timeout='15s'");
 const r=await c.query("SELECT run_day_index AS day,horizon,state,count(*)::int AS rows,count(*) FILTER (WHERE state='PREPARED' AND last_reserved_attempt=0 AND github_run_id='00000' AND planned_dispatch_utc>clock_timestamp())::int AS future_prepared,count(*) FILTER (WHERE state='PREPARED' AND last_reserved_attempt=0 AND github_run_id='00000' AND planned_dispatch_utc<=clock_timestamp() AND hard_latest_dispatch_utc>clock_timestamp()+interval '10 seconds' AND prediction_cutoff_utc>clock_timestamp()+interval '240 seconds')::int AS due_by_time_only,min(planned_dispatch_utc) FILTER (WHERE planned_dispatch_utc>clock_timestamp() AND last_reserved_attempt=0) AS next_planned_utc FROM clean.phase5_fids_allowed_query_v39 WHERE run_day_index BETWEEN 27 AND 31 GROUP BY 1,2,3 ORDER BY 1,2,3");
 console.log('SOURCE_DUE_TIME_ONLY_NOT_SIGNED_PAID_GO',JSON.stringify(r.rows));
}catch(e){console.log('SQL_READONLY_HOLD',e.code||e.name);process.exitCode=2}
finally{try{await c.query('ROLLBACK')}catch{} await c.end().catch(()=>{})}
NODE
else echo 'DATABASE_URL_NOT_AVAILABLE — cannot infer empty schedule'; fi
for b in main "$UV" pilot; do
  echo "RUNNING $b"
  gh api "repos/$R/actions/runs?branch=$b&status=in_progress&per_page=20" \
     --jq '.workflow_runs[] | [.id,.name,.status] | @tsv' || true
done
while IFS= read -r p; do
 [[ -n "$p" ]] || continue
 if ! grep -Fxq -- "$p" "$pilot"; then echo "HOLD_ACTIVE_NONPILOT $p"; rootfail=$((rootfail+1)); fi
done < <(gh api --paginate "repos/$R/actions/workflows?per_page=100" \
 --jq '.workflows[] | select(.state=="active") | .path')
# Disabling a workflow prevents new runs but does not cancel existing runs.
# Do not kill an in-flight retention deletion; report any residual activity as not fully paused.
for b in main "$UV"; do
  for status in in_progress queued pending; do
    n=$(gh api "repos/$R/actions/runs?branch=$b&status=$status&per_page=30" --jq '.total_count')
    if (( n > 0 )); then
      echo "HOLD_DRAIN_REQUIRED branch=$b status=$status count=$n"
      rootfail=$((rootfail+1))
    fi
  done
done
for status in in_progress queued pending; do
  n=$(gh api "repos/$C/actions/runs?status=$status&per_page=30" --jq '.total_count')
  if (( n > 0 )); then echo "HOLD_RELAY_DRAIN_REQUIRED status=$status count=$n"; relayfail=$((relayfail+1)); fi
done
printf 'RESULT root_fail=%s cron_fail=%s relay_fail=%s\n' "$rootfail" "$cronfail" "$relayfail"
echo 'LAST PRIMARY-FIDS RETENTION READBACK 05:39:05Z: 0 live/eligible/hard-due; private/backup/PITR not verified'
if ((rootfail || cronfail || relayfail)); then
 echo 'PARTIAL STOP; inspect exact failures; NEVER blindly repeat uncertain cron mutations'; exit 2
fi
echo 'GITHUB WORKFLOWS + TWO MANAGED CRON JOBS DISABLED AT READBACK; CHECK REPLIT RUNTIME AND PRIVATE RETENTION SEPARATELY'
