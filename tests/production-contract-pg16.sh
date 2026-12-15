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
node tests/production-contract-pg16.mjs
