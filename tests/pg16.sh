#!/usr/bin/env bash
# Only the ephemeral local PostgreSQL service in the UV022 offline CI job.
set -Eeuo pipefail
set +x
export PGSSLMODE=disable
unset PGSERVICE PGSERVICEFILE PGOPTIONS PGHOSTADDR
P=(psql -X -h 127.0.0.1 -p 5432 -U postgres -d uv022_offline -v ON_ERROR_STOP=1 -At)
q() { "${P[@]}" -c "$1"; }
expect() { local actual; actual="$(q "$1")"; if [[ "$actual" != "$2" ]]; then printf 'Expected %s, got %s\n' "$2" "$actual" >&2; exit 1; fi; }
expect "select current_database()||':'||(current_setting('server_version_num')::int/10000)" "uv022_offline:16"
"${P[@]}" -f migrations/disposable/uv022_schema.sql
"${P[@]}" <<'SQL'
INSERT INTO uv022_test.study VALUES ('incident',false,false,1004,1000),('independent',true,false,1002,1000),('concurrency',false,false,1002,1000),('rollback',false,false,1002,1000);
INSERT INTO uv022_test.opportunity VALUES
 ('incident','q1',clock_timestamp()-interval '1 hour',clock_timestamp()+interval '1 hour',2,true,true),
 ('incident','q2',clock_timestamp()-interval '1 hour',clock_timestamp()+interval '1 hour',3,true,true),
 ('incident','expired',clock_timestamp()-interval '2 hours',clock_timestamp()-interval '1 hour',2,true,true),
 ('concurrency','same',clock_timestamp()-interval '1 hour',clock_timestamp()+interval '1 hour',2,true,true),
 ('rollback','q',clock_timestamp()-interval '1 hour',clock_timestamp()+interval '1 hour',2,true,true);
INSERT INTO uv022_test.temporary_original
 SELECT 'incident','primary','old-'||g,clock_timestamp()-interval '2 hours',clock_timestamp()-interval '1 hour',true,true,false FROM generate_series(1,55) g;
INSERT INTO uv022_test.temporary_original VALUES
 ('incident','primary','fresh',clock_timestamp()+interval '1 hour',clock_timestamp()+interval '2 hours',true,true,false),
 ('independent','private','predeadline',clock_timestamp()-interval '1 minute',clock_timestamp()+interval '30 minutes',true,true,false),
 ('independent','private','uncertain',clock_timestamp()-interval '2 hours',clock_timestamp()-interval '1 hour',true,true,true),
 ('independent','research','blocked',clock_timestamp()-interval '2 hours',clock_timestamp()-interval '1 hour',true,false,false);
SQL
# Real atomic reservation refuses the exact UV020 incident count.
expect "select uv022_test.reserve_source('incident','q1')" HOLD_OVERDUE_RETENTION
expect "select count(*) from uv022_test.reservation where study_id='incident'" 0
expect "select removed from uv022_test.retire_due('incident','primary',32)" 32
# Each expect is a fresh psql connection after the deletion committed.
expect "select count(*) from uv022_test.temporary_original where study_id='incident' and hard_deadline_at<=clock_timestamp()" 23
expect "select committed_count from uv022_test.retirement_receipt where study_id='incident' order by receipt_id" 32
expect "select uv022_test.reserve_source('incident','q1')" HOLD_OVERDUE_RETENTION
expect "select removed from uv022_test.retire_due('incident','primary',32)" 23
expect "select count(*) from uv022_test.temporary_original where study_id='incident' and hard_deadline_at<=clock_timestamp()" 0
expect "select sum(committed_count) from uv022_test.retirement_receipt where study_id='incident'" 55
expect "select id from uv022_test.temporary_original where study_id='incident'" fresh
expect "select uv022_test.reserve_source('incident','q1')" RESERVED_TEST_ONLY
expect "select uv022_test.reserve_source('incident','q1')" HOLD_NO_REPLAY
expect "select uv022_test.reserve_source('incident','q2')" HOLD_BUDGET
expect "select uv022_test.reserve_source('incident','expired')" OUTSIDE_ORIGINAL_WINDOW
expect "select remaining_units from uv022_test.study where id='incident'" 1002
# Paid STOP does not stop lawful independent retention. Another lane's
# blocked row and an uncertain mutation are retained and not falsely cleared.
expect "select removed from uv022_test.retire_due('independent','private',32)" 1
expect "select id from uv022_test.temporary_original where study_id='independent' and lane='private'" uncertain
expect "select removed from uv022_test.retire_due('independent','research',32)" 0
expect "select count(*) from uv022_test.temporary_original where study_id='independent'" 2
q "update uv022_test.study set deletion_stop=true where id='independent'" >/dev/null
if q "select * from uv022_test.retire_due('independent','private',32)" >/dev/null 2>&1; then echo 'DELETION_STOP was bypassed' >&2; exit 1; fi
# Two concurrent contenders: one irreversible reservation, one refusal,
# and only one budget deduction. No provider request is made.
D="$(mktemp -d)"
trap 'rm -rf -- "$D"' EXIT
q "select uv022_test.reserve_source('concurrency','same')" >"$D/a" & A=$!
q "select uv022_test.reserve_source('concurrency','same')" >"$D/b" & B=$!
wait "$A"; wait "$B"
test "$(sort "$D/a" "$D/b" | paste -sd, -)" = "HOLD_NO_REPLAY,RESERVED_TEST_ONLY"
expect "select count(*) from uv022_test.reservation where study_id='concurrency'" 1
expect "select remaining_units from uv022_test.study where id='concurrency'" 1000
# An explicitly rolled-back transaction cannot leave an admitted attempt.
q "begin; select uv022_test.reserve_source('rollback','q'); rollback;" >/dev/null
expect "select count(*) from uv022_test.reservation where study_id='rollback'" 0
expect "select remaining_units from uv022_test.study where id='rollback'" 1002
echo 'UV022_PG16_RETENTION_RESERVATION_REGRESSIONS_PASS_NO_PROVIDER'
