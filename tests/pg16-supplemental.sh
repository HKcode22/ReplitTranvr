#!/usr/bin/env bash
# C009/S019/F026: disposable PG16 only, already-existing fixture roles.
# No live source, real rights approval, new role or schema migration.
set -Eeuo pipefail
set +x
admin() { psql -X -h 127.0.0.1 -p 5432 -U postgres -d uv022_offline -v ON_ERROR_STOP=1 -At -c "$1"; }
role() {
  local who="$1" pass="$2" sql="$3"
  PGPASSWORD="$pass" psql -X -h 127.0.0.1 -p 5432 -U "$who" -d uv022_offline -v ON_ERROR_STOP=1 -At -c "$sql"
}
source_call() { role uv022_source_ci uv022_source_fixture_only "$1"; }
reader_call() { role uv022_reader_ci uv022_reader_fixture_only "$1"; }
expiry_call() { role uv022_retention_ci uv022_retention_fixture_only "$1"; }
expect() { local got="$1" wanted="$2"; if [[ "$got" != "$wanted" ]]; then echo UV022_PG16_SUPPLEMENTAL_ASSERTION_FAILED >&2; exit 1; fi; }
admin "INSERT INTO uv022_test.study VALUES ('free-supp',true,false,1000,1000,64)" >/dev/null
admin "INSERT INTO uv022_test.supplemental_plan(study_id,request_sha256,source_kind,source_ref,manifest_sha256,rights_sha256,fixture_reviewed,starts_at,ends_at,earliest_delete_at,hard_deadline_at) VALUES ('free-supp',repeat('a',64),'NOAA_METAR','WSSS',repeat('b',64),repeat('c',64),true,clock_timestamp()-interval '1 minute',clock_timestamp()+interval '10 minutes',clock_timestamp()+interval '1 hour',clock_timestamp()+interval '2 hours'),('free-supp',repeat('d',64),'ADSB_LOL','4ca87c',repeat('e',64),repeat('f',64),true,clock_timestamp()-interval '1 minute',clock_timestamp()+interval '10 minutes',clock_timestamp()+interval '1 hour',clock_timestamp()+interval '2 hours')" >/dev/null
expect "$(source_call "SELECT count(*) FROM uv022_test.read_due_supplemental_original('free-supp','NOAA_METAR')")" 1
expect "$(source_call "SELECT count(*) FROM uv022_test.read_due_supplemental_original('free-supp','ADSB_LOL')")" 1
expect "$(source_call "SELECT uv022_test.claim_supplemental_original(repeat('a',64))->>'status'")" ADMITTED_ONE_GET
expect "$(source_call "SELECT count(*) FROM uv022_test.read_due_supplemental_original('free-supp','NOAA_METAR')")" 0
expect "$(source_call "SELECT uv022_test.claim_supplemental_original(repeat('d',64))->>'status'")" ADMITTED_ONE_GET
expect "$(source_call "SELECT uv022_test.claim_supplemental_original(repeat('a',64))->>'status'")" HOLD_NO_REPLAY
# Compare the actual database claim at the JS transport precision. The
# immediately preceding millisecond and a future fetch remain invalid.
claim_ms="$(admin "SELECT date_trunc('milliseconds',claimed_at)::text FROM uv022_test.supplemental_plan WHERE request_sha256=repeat('a',64)")"
expect "$(source_call "SELECT uv022_test.store_supplemental_original(repeat('a',64),decode('6162','hex'),encode(sha256(decode('6162','hex')),'hex'),'$claim_ms'::timestamptz-interval '1 millisecond')")" HOLD_CUSTODY
expect "$(source_call "SELECT uv022_test.store_supplemental_original(repeat('a',64),decode('6162','hex'),encode(sha256(decode('6162','hex')),'hex'),clock_timestamp()+interval '1 second')")" HOLD_CUSTODY
expect "$(source_call "SELECT uv022_test.store_supplemental_original(repeat('a',64),decode('6162','hex'),encode(sha256(decode('6162','hex')),'hex'),NULL)")" HOLD_CUSTODY
expect "$(source_call "SELECT uv022_test.store_supplemental_original(repeat('a',64),convert_to('[{"icaoId":"WSSS"}]','UTF8'),encode(sha256(convert_to('[{"icaoId":"WSSS"}]','UTF8')),'hex'),'$claim_ms'::timestamptz)")" COMMITTED
expect "$(source_call "SELECT uv022_test.store_supplemental_original(repeat('d',64),convert_to('{"ac":[],"total":0,"now":1797500000000}','UTF8'),encode(sha256(convert_to('{"ac":[],"total":0,"now":1797500000000}','UTF8')),'hex'),clock_timestamp())")" COMMITTED
expect "$(reader_call "SELECT count(*) FROM uv022_test.read_supplemental_original(repeat('a',64))")" 1
expect "$(reader_call "SELECT count(*) FROM uv022_test.read_supplemental_original(repeat('d',64))")" 1
expect "$(source_call "SELECT uv022_test.store_supplemental_original(repeat('a',64),decode('6162','hex'),encode(sha256(decode('6162','hex')),'hex'),clock_timestamp())")" HOLD_NO_REPLAY
if source_call 'SELECT response_bytes FROM uv022_test.supplemental_original' >/dev/null 2>&1; then echo SOURCE_CAN_READ_RAW >&2; exit 1; fi
if expiry_call 'SELECT response_bytes FROM uv022_test.supplemental_original' >/dev/null 2>&1; then echo RETENTION_CAN_READ_RAW >&2; exit 1; fi
if reader_call "SELECT uv022_test.claim_supplemental_original(repeat('a',64))" >/dev/null 2>&1; then echo READER_CAN_CLAIM >&2; exit 1; fi
expect "$(admin "SELECT count(*) FROM uv022_test.supplemental_original")" 2
admin "UPDATE uv022_test.temporary_original SET earliest_delete_at=clock_timestamp()-interval '1 second' WHERE study_id='free-supp'" >/dev/null
expect "$(expiry_call "SELECT removed FROM uv022_test.retire_due('free-supp','primary',32)")" 2
expect "$(reader_call "SELECT count(*) FROM uv022_test.read_supplemental_original(repeat('a',64))")" 0
expect "$(admin "SELECT count(*) FROM uv022_test.supplemental_original")" 0
expect "$(admin "SELECT count(*) FROM uv022_test.supplemental_attempt")" 2
expect "$(admin "SELECT count(*) FROM uv022_test.supplemental_plan")" 0
if source_call 'SELECT request_sha256 FROM uv022_test.supplemental_attempt' >/dev/null 2>&1; then echo SOURCE_CAN_READ_TOMBSTONES >&2; exit 1; fi
expect "$(source_call "SELECT uv022_test.claim_supplemental_original(repeat('d',64))->>'status'")" HOLD_NO_REPLAY
# Adverse source authority is held locally; none issues HTTP or opens a
# broader database actor. An unknown request still returns no due work.
expect "$(source_call "SELECT uv022_test.claim_supplemental_original(repeat('0',64))->>'status'")" NO_DUE_WORK
admin "INSERT INTO uv022_test.supplemental_plan(study_id,request_sha256,source_kind,source_ref,manifest_sha256,rights_sha256,fixture_reviewed,starts_at,ends_at,earliest_delete_at,hard_deadline_at) VALUES('free-supp',repeat('1',64),'NOAA_METAR','WSSS',repeat('b',64),repeat('c',64),false,clock_timestamp()-interval '1 minute',clock_timestamp()+interval '10 minutes',clock_timestamp()+interval '1 hour',clock_timestamp()+interval '2 hours')" >/dev/null
expect "$(source_call "SELECT uv022_test.claim_supplemental_original(repeat('1',64))->>'status'")" HOLD_SCOPE_OR_STOP
expect "$(admin "SELECT claimed_at IS NULL FROM uv022_test.supplemental_plan WHERE request_sha256=repeat('1',64)")" t
admin "INSERT INTO uv022_test.supplemental_plan(study_id,request_sha256,source_kind,source_ref,manifest_sha256,rights_sha256,fixture_reviewed,starts_at,ends_at,earliest_delete_at,hard_deadline_at) SELECT 'free-supp',repeat(v,64),'NOAA_METAR','WSSS',repeat('b',64),repeat('c',64),true,clock_timestamp()-interval '1 minute',clock_timestamp()+interval '10 minutes',clock_timestamp()+interval '1 hour',clock_timestamp()+interval '2 hours' FROM unnest(ARRAY['2','3','4']) v" >/dev/null
expect "$(source_call "SELECT uv022_test.claim_supplemental_original(repeat('2',64))->>'status'")" ADMITTED_ONE_GET
expect "$(source_call "SELECT uv022_test.store_supplemental_original(repeat('2',64),decode('6162','hex'),repeat('f',64),clock_timestamp())")" HOLD_CUSTODY
expect "$(source_call "SELECT uv022_test.claim_supplemental_original(repeat('2',64))->>'status'")" HOLD_NO_REPLAY
expect "$(reader_call "SELECT count(*) FROM uv022_test.read_supplemental_original(repeat('2',64))")" 0
admin "UPDATE uv022_test.study SET deletion_stop=true WHERE id='free-supp'" >/dev/null
expect "$(source_call "SELECT uv022_test.claim_supplemental_original(repeat('3',64))->>'status'")" HOLD_SCOPE_OR_STOP
admin "UPDATE uv022_test.study SET deletion_stop=false WHERE id='free-supp'" >/dev/null
D="$(mktemp -d)"
trap 'rm -rf -- "$D"' EXIT
source_call "SELECT uv022_test.claim_supplemental_original(repeat('4',64))->>'status'" >"$D/a" & A=$!
source_call "SELECT uv022_test.claim_supplemental_original(repeat('4',64))->>'status'" >"$D/b" & B=$!
wait "$A"; wait "$B"
expect "$(sort "$D/a" "$D/b" | paste -sd, -)" ADMITTED_ONE_GET,HOLD_NO_REPLAY
expect "$(admin "SELECT count(*) FROM uv022_test.supplemental_original")" 0
# Every admitted but missing/failed source has an expiry record even though
# no response body was ever stored. Use the existing retention role to purge
# only their temporary plans; immutable request hashes remain unreplayable.
expect "$(admin "SELECT count(*) FROM uv022_test.temporary_original WHERE study_id='free-supp' AND id IN ('supp-'||repeat('2',64),'supp-'||repeat('4',64))")" 2
admin "UPDATE uv022_test.temporary_original SET earliest_delete_at=clock_timestamp()-interval '1 second' WHERE study_id='free-supp' AND id IN ('supp-'||repeat('2',64),'supp-'||repeat('4',64))" >/dev/null
expect "$(expiry_call "SELECT removed FROM uv022_test.retire_due('free-supp','primary',32)")" 2
expect "$(admin "SELECT count(*) FROM uv022_test.supplemental_plan WHERE request_sha256 IN (repeat('2',64),repeat('4',64))")" 0
expect "$(admin "SELECT count(*) FROM uv022_test.supplemental_attempt WHERE request_sha256 IN (repeat('2',64),repeat('4',64))")" 2
expect "$(source_call "SELECT uv022_test.claim_supplemental_original(repeat('2',64))->>'status'")" HOLD_NO_REPLAY
expect "$(source_call "SELECT uv022_test.claim_supplemental_original(repeat('4',64))->>'status'")" HOLD_NO_REPLAY
echo UV022_PG16_SUPPLEMENTAL_NO_RAW_204_OR_UNKNOWN_RETIREMENT_AND_NO_REPLAY_PASS
echo UV022_PG16_SUPPLEMENTAL_DENIAL_DIGEST_STOP_AND_CONCURRENT_ONE_USE_PASS
admin "INSERT INTO uv022_test.supplemental_plan(study_id,request_sha256,source_kind,source_ref,manifest_sha256,rights_sha256,fixture_reviewed,starts_at,ends_at,earliest_delete_at,hard_deadline_at) VALUES ('free-supp',repeat('5',64),'NOAA_METAR','WSSS',repeat('b',64),repeat('c',64),true,clock_timestamp()-interval '4 hours',clock_timestamp()-interval '3 hours',clock_timestamp()-interval '2 hours',clock_timestamp()-interval '1 hour'),('free-supp',repeat('6',64),'ADSB_LOL','4ca87c',repeat('e',64),repeat('f',64),true,clock_timestamp()-interval '4 hours',clock_timestamp()-interval '3 hours',clock_timestamp()-interval '2 hours',clock_timestamp()-interval '1 hour')" >/dev/null
admin "UPDATE uv022_test.study SET deletion_stop=true WHERE id='free-supp'" >/dev/null
expect "$(expiry_call "SELECT uv022_test.retire_unclaimed_supplemental_plans('free-supp',1)")" 0
expect "$(admin "SELECT count(*) FROM uv022_test.supplemental_plan WHERE request_sha256 IN (repeat('5',64),repeat('6',64))")" 2
admin "UPDATE uv022_test.study SET deletion_stop=false WHERE id='free-supp'" >/dev/null
if source_call "SELECT uv022_test.retire_unclaimed_supplemental_plans('free-supp',1)" >/dev/null 2>&1; then echo SOURCE_CAN_PURGE_UNCLAIMED >&2; exit 1; fi
expect "$(reader_call "SELECT due_count FROM uv022_test.read_unclaimed_supplemental_expiry_status('free-supp')")" 2
expect "$(expiry_call "SELECT uv022_test.retire_unclaimed_supplemental_plans('free-supp',1)")" 1
expect "$(expiry_call "SELECT uv022_test.retire_unclaimed_supplemental_plans('free-supp',1)")" 1
expect "$(expiry_call "SELECT uv022_test.retire_unclaimed_supplemental_plans('free-supp',1)")" 0
expect "$(admin "SELECT count(*) FROM uv022_test.supplemental_plan WHERE request_sha256 IN (repeat('5',64),repeat('6',64))")" 0
expect "$(admin "SELECT count(*) FROM uv022_test.supplemental_attempt")" 4
expect "$(reader_call "SELECT due_count FROM uv022_test.read_unclaimed_supplemental_expiry_status('free-supp')")" 0
echo UV022_PG16_UNCLAIMED_OPTIONAL_PLAN_EXPIRY_EXISTING_RETENTION_ROLE_PASS
echo UV022_PG16_RESTRICTED_NOAA_ADSB_CUSTODY_RETENTION_NO_REPLAY_PASS
