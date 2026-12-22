#!/bin/bash
cd /home/user/work
M=/tmp/murtada/ml/disruption-model
while pgrep -f queue_round2.sh >/dev/null; do sleep 30; done
for h in 2 6 24; do
  if [ $h -lt 24 ]; then X="TRAVNR_CHAIN=1 TRAVNR_ARRIVALS=1"; else X=""; fi
  env TRAVNR_WEATHER=data/wx_all TRAVNR_TAF=1 TRAVNR_LANDED=1 $X python3 -I scripts/build_features.py $M $h feat/early_${h}h.parquet data/bts_early > out/feat_early_${h}h.log 2>&1; echo "early feat $h $?"
done
echo ALLDONE
