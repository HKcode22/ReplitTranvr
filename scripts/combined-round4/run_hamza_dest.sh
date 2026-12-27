#!/bin/bash
# Run Hamza's destination-network study (commit 1b1a8c3 code as on pilot) locally, following his workflow steps.
set -e
cd /home/user/hz
python3 scripts/download_bts.py --year 2025 --months 1 4 7 10 --out pilot-data
python3 scripts/download_bts.py --start 2026-01 --end 2026-06 --out pilot-data
node --max-old-space-size=4096 scripts/export-six-hub-weather.mjs joint-six-hub-cohort pilot-data
python3 - <<'PY'
import json
m=json.load(open('joint-six-hub-cohort/manifest.json'))
print('cohort sha', m['originalFlightCohortSha256'], m['originalFlightCohortSha256']=='0da6160aa1bcbd1bb7902236c5b8091fb231c8a882de0ce351321a352b7e9cac')
PY
python3 scripts/pilot_six_hub_faa.py joint-six-hub-cohort --events data/faa_events.parquet --plans data/faa_plans.parquet --source-dir joint-faa-original --audit-only
python3 scripts/pilot_six_hub_methistory.py joint-six-hub-cohort --source-dir joint-metar-original --audit-only --include-destination
echo SOURCES_DONE $(date -u +%H:%M)
