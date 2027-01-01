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
INSERT INTO uv022_test.study VALUES ('incident',false,false,1004,1000,64),('independent',true,false,1002,1000,64),('concurrency',false,false,1002,1000,64),('rollback',false,false,1002,1000,64);
INSERT INTO uv022_test.opportunity(study_id,id,starts_at,ends_at,units,fixture_scope_verified,fixture_rights_reviewed,retention_eligible_seconds,retention_max_seconds) VALUES
 ('incident','q1',clock_timestamp()-interval '1 hour',clock_timestamp()+interval '1 hour',2,true,true,1200,1800),
 ('incident','q2',clock_timestamp()-interval '1 hour',clock_timestamp()+interval '1 hour',3,true,true,1200,1800),
 ('incident','expired',clock_timestamp()-interval '2 hours',clock_timestamp()-interval '1 hour',2,true,true,1200,1800),
 ('concurrency','same',clock_timestamp()-interval '1 hour',clock_timestamp()+interval '1 hour',2,true,true,1200,1800),
 ('rollback','q',clock_timestamp()-interval '1 hour',clock_timestamp()+interval '1 hour',2,true,true,1200,1800);
INSERT INTO uv022_test.temporary_original
 SELECT 'incident','primary','old-'||g,clock_timestamp()-interval '2 hours',clock_timestamp()-interval '1 hour',true,true,false FROM generate_series(1,55) g;
INSERT INTO uv022_test.temporary_original(study_id,lane,id,earliest_delete_at,hard_deadline_at,deletion_authorized,dependency_closure_verified,mutation_uncertain) VALUES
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


# UV020 observed-scale admission regression (176 due opportunities, 55 overdue).
# No historical request replay: all IDs, clocks and budget are synthetic.
q "insert into uv022_test.study values('uv020-scale',false,false,1352,1000,64); insert into uv022_test.opportunity(study_id,id,starts_at,ends_at,units,fixture_scope_verified,fixture_rights_reviewed,retention_eligible_seconds,retention_max_seconds) select 'uv020-scale','q-'||g,clock_timestamp()-interval '1 minute',clock_timestamp()+interval '10 minutes',2,true,true,1200,1800 from generate_series(1,176) g; insert into uv022_test.temporary_original select 'uv020-scale','primary','old-'||g,clock_timestamp()-interval '2 hours',clock_timestamp()-interval '1 hour',true,true,false from generate_series(1,55) g" >/dev/null
expect "select count(*) from uv022_test.read_due_originals('uv020-scale',176)" 0
expect "select uv022_test.reserve_source('uv020-scale','q-1')" HOLD_OVERDUE_RETENTION
expect "select count(*) from uv022_test.reservation where study_id='uv020-scale'" 0
expect "select remaining_units from uv022_test.study where id='uv020-scale'" 1352
expect "select removed from uv022_test.retire_due('uv020-scale','primary',32)" 32
expect "select count(*) from uv022_test.read_due_originals('uv020-scale',176)" 0
expect "select removed from uv022_test.retire_due('uv020-scale','primary',32)" 23
expect "select count(*) from uv022_test.read_due_originals('uv020-scale',176)" 176
expect "select uv022_test.reserve_source('uv020-scale','q-1')" RESERVED_TEST_ONLY
expect "select count(*) from uv022_test.read_due_originals('uv020-scale',176)" 175
expect "select uv022_test.reserve_source('uv020-scale','q-1')" HOLD_NO_REPLAY
expect "select remaining_units from uv022_test.study where id='uv020-scale'" 1350
echo 'UV022_PG16_UV020_176_OPPORTUNITY_55_OVERDUE_ADMISSION_RECOVERY_TEST_ONLY'

# F026/F048: exact bytes and eligible candidates committed in one transaction.
expect "select uv022_test.bind_and_enqueue('incident','q2','unreserved',decode('6162','hex'),12,array['m1'])" NO_COMMITTED_RESERVATION
expect "select uv022_test.bind_and_enqueue('incident','q1','original1',decode('6162','hex'),12,array['m1'])" NO_DISPATCH_CLAIM
expect "select uv022_test.claim_dispatch('incident','q1')" DISPATCH_CLAIMED_TEST_ONLY
expect "select uv022_test.claim_dispatch('incident','q1')" HOLD_NO_REPLAY
expect "select uv022_test.bind_and_enqueue('incident','q1','original1',decode('6162','hex'),12,array(select 'member-'||g from generate_series(1,8) g))" BOUND_AND_ENQUEUED_TEST_ONLY
expect "select member_count||':'||eligible_count from uv022_test.source_binding where study_id='incident' and opportunity_id='q1'" 12:8
expect "select count(*) from uv022_test.pre_candidate where study_id='incident' and opportunity_id='q1'" 8
expect "select uv022_test.bind_and_enqueue('incident','q1','original2',decode('6162','hex'),12,array['m1'])" HOLD_NO_REPLAY
expect "select uv022_test.reserve_source('rollback','q')" RESERVED_TEST_ONLY
expect "select uv022_test.claim_dispatch('rollback','q')" DISPATCH_CLAIMED_TEST_ONLY
q "begin; select uv022_test.bind_and_enqueue('rollback','q','rollback-original',decode('6162','hex'),2,array['m1','m2']); rollback;" >/dev/null
expect "select count(*) from uv022_test.source_binding where study_id='rollback'" 0
expect "select count(*) from uv022_test.pre_candidate where study_id='rollback'" 0
expect "select count(*) from uv022_test.temporary_original where study_id='rollback'" 0
expect "select count(*) from uv022_test.source_outcome where study_id='rollback'" 0
if q "select uv022_test.bind_and_enqueue('rollback','q','invalid',decode('6162','hex'),2,array['m1','m1'])" >/dev/null 2>&1; then echo 'Duplicate candidate accepted' >&2; exit 1; fi
expect "select count(*) from uv022_test.source_binding where study_id='rollback'" 0
expect "select uv022_test.bind_and_enqueue('rollback','q','valid',decode('6162','hex'),2,array['m1','m2'])" BOUND_AND_ENQUEUED_TEST_ONLY
expect "select count(*) from uv022_test.pre_candidate where study_id='rollback'" 2
echo 'UV022_PG16_ATOMIC_SOURCE_ENROLLMENT_PASS_NO_PROVIDER'

# F003/F010/F034: exact request pin, fresh due selection and final dispatch.
q "insert into uv022_test.study values('scheduler-fixture',false,false,1010,1000,64)" >/dev/null
q "insert into uv022_test.opportunity(study_id,id,starts_at,ends_at,units,fixture_scope_verified,fixture_rights_reviewed,retention_eligible_seconds,retention_max_seconds,request_sha256) values ('scheduler-fixture','first',clock_timestamp()-interval '1 minute',clock_timestamp()+interval '5 minutes',2,true,true,0,1800,repeat('a',64)),('scheduler-fixture','second',clock_timestamp()-interval '1 minute',clock_timestamp()+interval '10 minutes',2,true,true,0,1800,repeat('b',64)),('scheduler-fixture','future',clock_timestamp()+interval '1 hour',clock_timestamp()+interval '2 hours',2,true,true,0,1800,repeat('c',64)),('scheduler-fixture','expired',clock_timestamp()-interval '2 hours',clock_timestamp()-interval '1 hour',2,true,true,0,1800,repeat('d',64)),('scheduler-fixture','unapproved',clock_timestamp()-interval '1 minute',clock_timestamp()+interval '2 minutes',2,false,true,0,1800,repeat('e',64))" >/dev/null
expect "select string_agg(opportunity_id,',' order by opportunity_id) from uv022_test.read_due_originals('scheduler-fixture',2)" first,second
expect "select opportunity_id from uv022_test.read_due_originals('scheduler-fixture',1)" first
expect "select uv022_test.reserve_source('scheduler-fixture','first')" HOLD_SCOPE_OR_STOP
expect "select uv022_test.reserve_source('scheduler-fixture','first',repeat('f',64))" HOLD_SCOPE_OR_STOP
expect "select remaining_units from uv022_test.study where id='scheduler-fixture'" 1010
expect "select uv022_test.reserve_source('scheduler-fixture','first',repeat('a',64))" RESERVED_TEST_ONLY
expect "select uv022_test.claim_dispatch('scheduler-fixture','first',repeat('f',64))" HOLD_SCOPE_OR_STOP
expect "select count(*) from uv022_test.read_dispatch_evidence('scheduler-fixture','first',repeat('a',64))" 0
expect "select uv022_test.claim_dispatch('scheduler-fixture','first',repeat('a',64))" DISPATCH_CLAIMED_TEST_ONLY
expect "select count(*) from uv022_test.read_dispatch_evidence('scheduler-fixture','first',repeat('a',64))" 1
expect "select count(*) from uv022_test.read_dispatch_evidence('scheduler-fixture','first',repeat('f',64))" 0
expect "select uv022_test.claim_dispatch('scheduler-fixture','first',repeat('a',64))" HOLD_NO_REPLAY
expect "select opportunity_id from uv022_test.read_due_originals('scheduler-fixture',2)" second
q "update uv022_test.study set paid_stop=true where id='scheduler-fixture'" >/dev/null
expect "select count(*) from uv022_test.read_due_originals('scheduler-fixture',2)" 0
expect "select remaining_units from uv022_test.study where id='scheduler-fixture'" 1008
echo 'UV022_PG16_REQUEST_PIN_AND_DUE_SELECTION_TEST_ONLY'

# An empty provider answer is not a lost airport list (item 178).
UV022_TEST_DATABASE_URL="postgresql://postgres:${PGPASSWORD:-}@127.0.0.1:5432/uv022_offline" node tests/uv022-empty-answers-pg.mjs
# Both fill counts keep every record in the denominator (items 185, 188).
UV022_TEST_DATABASE_URL="postgresql://postgres:${PGPASSWORD:-}@127.0.0.1:5432/uv022_offline" node tests/uv022-fill-counts-pg.mjs
# The owner's data audit traces a record to its response and catches a change.
UV022_TEST_DATABASE_URL="postgresql://postgres:${PGPASSWORD:-}@127.0.0.1:5432/uv022_offline" node tests/uv022-owner-data-audit-pg.mjs

# Fixture-only setup for real distinct login connections and loopback HTTP.
q "insert into uv022_test.study values('http-fixture',false,false,1006,1000,64); insert into uv022_test.opportunity(study_id,id,starts_at,ends_at,units,fixture_scope_verified,fixture_rights_reviewed,retention_eligible_seconds,retention_max_seconds) values ('http-fixture','ok',clock_timestamp()-interval '1 hour',clock_timestamp()+interval '1 hour',2,true,true,0,1800),('http-fixture','empty',clock_timestamp()-interval '1 hour',clock_timestamp()+interval '1 hour',2,true,true,0,1800)" >/dev/null
node tests/pg16-source.mjs

# Optional free-source original custody under real disposable PG16 logins.
"${P[@]}" -f migrations/disposable/uv022_supplemental.sql >/dev/null
bash tests/pg16-supplemental.sh
node tests/pg16-supplemental.mjs
