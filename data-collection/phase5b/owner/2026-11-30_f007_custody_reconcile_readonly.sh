#!/usr/bin/env bash
# F007 owner-only evidence census. No claim/lock/journal changes, dispatch,
# paid provider request, database write, process signal, or receipt creation.
set -Eeuo pipefail
set +x
umask 077

repo=HKcode22/ReplitTranvr
main=c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027
head=f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86
claim=P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM
claim_time=2026-11-30T04:13:27Z
for bin in gh git node jq stat ps grep base64 mktemp tr; do command -v "$bin" >/dev/null || { echo "HOLD_MISSING_TOOL=$bin"; exit 2; }; done
test -d node_modules/pg || { echo HOLD_LOCAL_PG_DEPENDENCY; exit 2; }
test "$(gh api user --jq .login)" = HKcode22 || { echo HOLD_GITHUB_ACTOR; exit 2; }
test "$(gh api "repos/$repo/git/ref/heads/main" --jq .object.sha)" = "$main" || { echo HOLD_REMOTE_MAIN; exit 2; }
value="$(gh api "repos/$repo/actions/variables/$claim" --jq .value)" || { echo HOLD_CLAIM_READ; exit 2; }
test "$value" = "$main:$head" || { echo HOLD_CLAIM_IDENTITY; exit 2; }
provider_audit_dir="$(mktemp -d)" || { echo HOLD_AUDIT_SCRATCH; exit 2; }
trap 'rm -rf -- "$provider_audit_dir"' EXIT
gh api -X GET "repos/$repo/contents/review-tools/p6_launch_free_account_audit_v39.mjs?ref=$main" --jq .content \
  | tr -d '\n' | base64 --decode > "$provider_audit_dir/account.mjs" \
  || { echo HOLD_FREE_AUDIT_DOWNLOAD; exit 2; }
test "$(git hash-object "$provider_audit_dir/account.mjs")" = c540f312e63bdd0418813389ef90fd373178a841 \
  || { echo HOLD_FREE_AUDIT_BLOB; exit 2; }
printf 'OBSERVED_AT_UTC=%s\nMAIN_AND_CLAIM=VERIFIED\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)"

# The original HOME may have been a different mount or account. Report only
# metadata for exact known roots. Never enumerate or print receipt contents.
passwd_home="$(getent passwd "$(id -u)" 2>/dev/null | cut -d: -f6 || true)"
printf 'IDENTITY uid=%s cwd=%s home=%s passwd_home=%s\n' "$(id -u)" "$(pwd -P)" "${HOME:-UNSET}" "${passwd_home:-UNSET}"
for base in "${HOME:-/nonexistent}" "${passwd_home:-/nonexistent}" /home/runner /home/runner/workspace; do
  test -d "$base" || continue
  stat -c 'BASE dev=%d inode=%i uid=%u mode=%a mtime=%Y path=%n' "$base"
  for path in \
    "$base/.phase5b-day8-fenced-production-evidence/$head" \
    "$base/.phase5b-day8-fenced-launches/$head" \
    "$base/.phase5b-day8-production-evidence/$head"; do
    if test -e "$path"; then
      stat -c 'CUSTODY dev=%d inode=%i uid=%u mode=%a size=%s mtime=%Y path=%n' "$path"
      for name in FENCED_DAY8_LAUNCH_INTENT.json FENCED_DAY8_LAUNCH_CLAIM.json COMPLETION.json runner.log exit-code; do
        test ! -e "$path/$name" || stat -c 'RECEIPT dev=%d inode=%i uid=%u mode=%a size=%s mtime=%Y path=%n' "$path/$name"
      done
    else printf 'CUSTODY_ABSENT=%s\n' "$path"; fi
  done
done
if test -d /proc; then
  matches=0
  for cmdline in /proc/[0-9]*/cmdline; do
    test -r "$cmdline" || continue
    if grep -aqF "$head" "$cmdline" && grep -aqF 'runner.mjs' "$cmdline"; then
      pid="${cmdline%/cmdline}"; pid="${pid##*/}"
      printf 'MATCHING_RUNNER_PID=%s\n' "$pid"
      ps -p "$pid" -o pid=,ppid=,stat=,lstart=,comm= || true
      matches=$((matches+1))
    fi
  done
  printf 'MATCHING_RUNNER_COUNT=%s\n' "$matches"
else echo PROC_UNAVAILABLE; fi

# Query each paid workflow directly, so unrelated high-volume cron runs cannot
# push a paid child off a generic first page. Any truncated history is a HOLD.
for workflow in phase5-one-signed-day-source-child-dispatch.yml phase5-one-signed-future-post-v0083-main-manual.yml; do
  runs="$(gh api -X GET "repos/$repo/actions/workflows/$workflow/runs?created=$claim_time..$(date -u +%Y-%m-%dT%H:%M:%SZ)&per_page=100")" || { echo HOLD_GITHUB_RUN_HISTORY; exit 2; }
  echo "$runs" | jq -ce --arg name "$workflow" --arg main "$main" '
    if (.total_count|type)!="number" or .total_count>100 or (.workflow_runs|length)!=.total_count or
       any(.workflow_runs[]; .head_sha!=$main or .run_attempt!=1 or .event!="workflow_dispatch")
    then error("HOLD_RUN_HISTORY_IDENTITY_OR_PAGINATION")
    else {workflow:$name,total_count,runs:[.workflow_runs[]|{id,head_sha,event,status,conclusion,created_at,run_attempt}]} end' \
    || { echo HOLD_GITHUB_RUN_HISTORY; exit 2; }
  while IFS= read -r run_id; do
    test -n "$run_id" || continue
    gh api -X GET "repos/$repo/actions/runs/$run_id/jobs?per_page=100" \
      | jq -ce --argjson run "$run_id" '
          if (.total_count|type)!="number" or .total_count>100 or (.jobs|length)!=.total_count
          then error("HOLD_JOB_PAGINATION")
          else {run_id:$run,jobs:[.jobs[]|{name,status,conclusion,steps:[.steps[]?|{name,status,conclusion}]}]} end' \
      || { echo HOLD_GITHUB_JOB_HISTORY; exit 2; }
  done < <(echo "$runs" | jq -r '.workflow_runs[].id')
done

test -n "${DATABASE_URL:-}" || { echo HOLD_DATABASE_URL_MISSING; exit 2; }
env -u AERODATABOX_API_KEY -u RAPIDAPI_KEY ADB_AUTO_COLLECT=0 V39_PHASE6_PROCESS_ARMED=0 V39_PHASE6_OWNER_APPROVED=0 \
  node --input-type=module <<'JS'
import pg from 'pg';
const c=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:8000,query_timeout:25000,application_name:'phase5b_f007_readonly_census'});
try {
  await c.connect();
  await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await c.query("SET LOCAL statement_timeout='20000ms'; SET LOCAL lock_timeout='2000ms'");
  const who=(await c.query("SELECT current_database() db,current_user actor,current_setting('transaction_read_only') ro,clock_timestamp() at")).rows[0];
  if(who?.db!=='neondb'||who.actor!=='neondb_owner'||who.ro!=='on')throw Error('HOLD_DB_IDENTITY');
  const counts=(await c.query(`SELECT
    (SELECT count(*)::int FROM clean.phase5_fids_allowed_query_v39 WHERE manifest_sha256=$1 AND run_day_index BETWEEN 5 AND 8) prepared,
    (SELECT count(*)::int FROM clean.phase5_fids_physical_attempt_v39 a LEFT JOIN clean.phase5_fids_allowed_query_v39 q USING(manifest_sha256,query_digest) WHERE a.manifest_sha256=$1 AND (q.run_day_index BETWEEN 5 AND 8 OR q.query_digest IS NULL)) source_attempts,
    (SELECT count(*)::int FROM clean.phase5_fids_github_prearm_v39 a LEFT JOIN clean.phase5_fids_allowed_query_v39 q USING(manifest_sha256,query_digest) WHERE a.manifest_sha256=$1 AND (q.run_day_index BETWEEN 5 AND 8 OR q.query_digest IS NULL)) prearms,
    (SELECT count(*)::int FROM clean.phase5_fids_original_binding_v39 a LEFT JOIN clean.phase5_fids_allowed_query_v39 q USING(manifest_sha256,query_digest) WHERE a.manifest_sha256=$1 AND (q.run_day_index BETWEEN 5 AND 8 OR q.query_digest IS NULL)) originals,
    (SELECT count(*)::int FROM clean.phase5_other_rest_physical_reservation_v39 WHERE manifest_sha256=$1) other_attempts,
    (SELECT count(*)::int FROM phase6_private.signed_run_day_index_revision_v39 WHERE manifest_sha256=$1 AND run_day_index BETWEEN 5 AND 8) private_indexes,
    (SELECT count(*)::int FROM phase6_private.frozen_native_packet_v39 WHERE manifest_sha256=$1 AND run_day_index BETWEEN 5 AND 8) private_packets,
    (SELECT count(*)::int FROM clean.adb_incident_stop WHERE NOT resolved) unresolved_stops`,
    ['a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e'])).rows[0];
  console.log(JSON.stringify({kind:'DB_READONLY',observedAtUtc:who.at,counts}));
  await c.query('ROLLBACK');
} catch(e) {console.error(/^HOLD_DB_[A-Z_]+$/.test(e?.message??'')?e.message:'HOLD_DB_READ_REDACTED');process.exitCode=2;try{await c.query('ROLLBACK')}catch{}} finally {await c.end().catch(()=>{});}
JS

# Existing free-only account reader obtains two balance reads and subscription
# inventory. It cannot attribute prior usage without an earlier balance proof.
test -n "${AERODATABOX_API_KEY:-}" || { echo HOLD_PROVIDER_KEY_MISSING; exit 2; }
env -u DATABASE_URL -u V39_DATABASE_RUNTIME_URL ADB_AUTO_COLLECT=0 V39_PHASE6_PROCESS_ARMED=0 V39_PHASE6_OWNER_APPROVED=0 \
  node "$provider_audit_dir/account.mjs" \
  | jq -c '{status,observedAtUtc,apiUnitsRemaining,apiUnitsLimit,balancesStable,activeBillableSubscriptions,holdReasons,attribution,providerFreeReads,providerPaidGets,providerMutations}'
echo F007_CENSUS_FINISHED_CUSTODY_AND_PRIOR_SPEND_REQUIRE_INTERPRETATION
