#!/bin/bash
# Murtada's official pipeline (unchanged) at 2h, 6h, 24h with October 2026 held out; then combined-model feature tables.
cd /home/user/work
M=/tmp/murtada/ml/disruption-model
for h in 2 6 24; do
  o=out/m_full_${h}h; mkdir -p $o
  if [ $h -lt 24 ]; then X="TRAVNR_CHAIN=1 TRAVNR_ARRIVALS=1"; else X=""; fi
  env TRAVNR_WEATHER=data/wx TRAVNR_TAF=1 TRAVNR_LANDED=1 TRAVNR_EXPORT_GBM=1 $X python3 -I scripts/run_murtada.py $M $o -- --data data/bts --out $o/model --horizon-hours $h --test-month 2026-10 > $o/log.txt 2>&1
  echo "done murtada $h $?"
done
for h in 2 6 24; do
  if [ $h -lt 24 ]; then X="TRAVNR_CHAIN=1 TRAVNR_ARRIVALS=1"; else X=""; fi
  env TRAVNR_WEATHER=data/wx TRAVNR_TAF=1 TRAVNR_LANDED=1 $X python3 -I scripts/build_features.py $M $h feat/wx_${h}h.parquet data/bts > out/feat_wx_${h}h.log 2>&1
  echo "done feat $h $?"
done
