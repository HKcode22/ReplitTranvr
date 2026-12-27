#!/bin/bash
cd /home/user/hz
while pgrep -f run_hamza_dest.sh >/dev/null; do sleep 15; done
grep -q SOURCES_DONE /home/user/work/out/hamza_dest.log || { echo "sources failed"; exit 1; }
rm -rf combined-network-results
PYTHONPATH=scripts python3 scripts/pilot_combined_destination_network_models.py joint-six-hub-cohort joint-faa-original joint-metar-original data/faa_events.parquet data/faa_plans.parquet combined-network-results
echo FIT_DONE $(date -u +%H:%M)
