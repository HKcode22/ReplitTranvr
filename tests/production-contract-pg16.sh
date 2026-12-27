#!/usr/bin/env bash
# Authentic historical SQL in a second, disposable LOCAL database only.
set -Eeuo pipefail
set +x
test "${GITHUB_ACTIONS:-}" = true
test "${PGPASSWORD:-}" = uv022_disposable_fixture_only
test -z "${AERODATABOX_API_KEY:-}${RAPIDAPI_KEY:-}${DATABASE_URL:-}"
export PGSSLMODE=disable
unset PGSERVICE PGSERVICEFILE PGOPTIONS PGHOSTADDR
D=(psql -X -h 127.0.0.1 -p 5432 -U postgres -v ON_ERROR_STOP=1)
test "$("${D[@]}" -d uv022_offline -At -c "select current_database()||':'||(current_setting('server_version_num')::int/10000)")" = uv022_offline:16
test -d .uv022-contracts/migrations
test "$(git -C .uv022-contracts rev-parse HEAD)" = 7c17d960b1188ae5ef48dc0cb3021007d9402016
"${D[@]}" -d postgres -c 'CREATE DATABASE neondb' >/dev/null
base=.uv022-contracts/migrations/baseline/B0062__v39_schema_baseline_20261001.sql
test "$(sha256sum "$base" | cut -d' ' -f1)" = d23d08926c9622276d9421b41362635a6a0b03d97f5b87e481f73f488185c314
"${D[@]}" -d neondb -f "$base" >/dev/null
node tests/authority-ddl-parity-pg16.mjs
for v in V0078 V0079 V0080 V0082 V0083 V0103 V0104 V0107 V0129; do
  files=(.uv022-contracts/migrations/staged/"${v}"__*.sql)
  test "${#files[@]}" = 1
  test -f "${files[0]}"
  "${D[@]}" -d neondb -f "${files[0]}" >/dev/null
done
# Reproduce the exact existing reviewed Phase5B membership-trigger
# hardening (scripts/v39_phase5b_membership_trigger_owner.cjs at pinned main).
# No direct membership grant; LOCAL fixture only, body remains unchanged.
"${D[@]}" -d neondb -c "ALTER FUNCTION clean.ensure_population_research_membership() SECURITY DEFINER; ALTER FUNCTION clean.ensure_population_research_membership() SET search_path TO pg_catalog, pg_temp; REVOKE EXECUTE ON FUNCTION clean.ensure_population_research_membership() FROM PUBLIC" >/dev/null
# Exact historical Phase7 storage DDL and installed V0116 envelope, local only.
p7=.uv022-contracts/data-collection/phase5/review-tools
test "$(git hash-object "$p7/p7_derived_release_storage_candidate_NOT_FOR_INSTALL.sql")" = 010ec630b0ee66e576ad28af99f60e60ff636dfd
test "$(git hash-object "$p7/p7_pre_fragment_storage_candidate_NOT_FOR_INSTALL.sql")" = 8d202ec52729100343f721da66a46a761e1a0101
"${D[@]}" -d neondb -f "$p7/p7_derived_release_storage_candidate_NOT_FOR_INSTALL.sql" >/dev/null
"${D[@]}" -d neondb -f "$p7/p7_pre_fragment_storage_candidate_NOT_FOR_INSTALL.sql" >/dev/null
"${D[@]}" -d neondb -f .uv022-contracts/migrations/staged/V0116__phase7_conditional_schedule_settlement_v39.sql >/dev/null
# Same existing exact restricted storage actors shared by both LOCAL tests.
"${D[@]}" -d neondb -c "CREATE ROLE phase7_bundle_writer_prod20261120 LOGIN PASSWORD 'uv022_bundle_fixture_only' NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS; CREATE ROLE phase7_bundle_reader_prod20261120 LOGIN PASSWORD 'uv022_bundle_fixture_only' NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS; GRANT USAGE ON SCHEMA phase7_private TO phase7_bundle_writer_prod20261120,phase7_bundle_reader_prod20261120; GRANT INSERT ON phase7_private.derived_release_bundle_v39 TO phase7_bundle_writer_prod20261120; GRANT SELECT ON phase7_private.derived_release_bundle_v39 TO phase7_bundle_reader_prod20261120" >/dev/null
# The end-to-end T-6h run needs this same database and roles, but not the two
# contract suites below; it runs as its own job.
if test "${UV022_PG16_ONLY:-}" = later-chain; then
  node --import tsx tests/later-chain-pg16.mjs
  exit 0
fi
node tests/production-contract-pg16.mjs
node tests/packet-storage-pg16.mjs
# Exact reviewed research-expiry functions and separate LOCAL fixture roles.
test "$(git hash-object "$p7/p7_research_expiry_candidate_NOT_FOR_INSTALL.sql")" = 0f09dfd0167118a2eed973d89b5e9c66edeef7b9
"${D[@]}" -d neondb -f "$p7/p7_research_expiry_candidate_NOT_FOR_INSTALL.sql" >/dev/null
"${D[@]}" -d neondb -c "CREATE ROLE phase7_expiry_reader_prod20261120 LOGIN PASSWORD 'uv022_expiry_fixture_only' NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS; CREATE ROLE phase7_expiry_writer_prod20261120 LOGIN PASSWORD 'uv022_expiry_fixture_only' NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS; GRANT USAGE ON SCHEMA phase7_private TO phase7_expiry_reader_prod20261120,phase7_expiry_writer_prod20261120; GRANT EXECUTE ON FUNCTION phase7_private.pre_link_expiry_status_v39(),phase7_private.research_expiry_status_v39() TO phase7_expiry_reader_prod20261120; GRANT EXECUTE ON FUNCTION phase7_private.sweep_due_pre_links_v39(integer),phase7_private.sweep_due_research_outputs_v39(integer) TO phase7_expiry_writer_prod20261120" >/dev/null
node tests/research-expiry-pg16.mjs
