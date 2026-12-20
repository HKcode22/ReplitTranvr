#!/bin/bash
# Robustness: does the combined model's gain over Murtada's recipe hold in summer 2025 and winter 2026?
cd /home/user/work
while pgrep -f queue_early.sh >/dev/null; do sleep 30; done
T="python3 -I scripts/train_combined.py"
run(){ n=$1; shift; echo "== $n $(date -u +%H:%M)"; $T "$@" --out out/dev/$n 2>&1 | grep -v Warn | grep -E "^(dot|cancel|material)"; }
S="--train 2025-01:2025-05 --calib 2025-06 --eval 2025-07 --heads dot --max-fit-rows 3000000"
W="--train 2025-01:2025-11 --calib 2025-12 --eval 2026-01 --heads dot --max-fit-rows 3000000"
for h in 2 6 24; do
  if [ $h = 24 ]; then L=feat/wx_24h.parquet; else L=feat/wx2_${h}h.parquet; fi
  run r3_summer_${h}h_murtada feat/early_${h}h.parquet $S --features murtada --learner hgb
  run r3_summer_${h}h_comb feat/early_${h}h.parquet $S --features combined --learner lgbm
  run r3_winter_${h}h_murtada feat/early_${h}h.parquet,$L $W --features murtada --learner hgb
  run r3_winter_${h}h_comb feat/early_${h}h.parquet,$L $W --features combined --learner lgbm
done
echo ALLDONE
