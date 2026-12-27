#!/bin/bash
# Sealed grade for round 2: April and June 2026, rolling origin, blind (predictions saved and hashed, outcomes never read here).
cd /home/user/work
while pgrep -f "train_combined.py" >/dev/null; do sleep 15; done
T="python3 -I scripts/train_combined.py"
NOTAIL="z_tail,z_prev,z_legs_today,z_seats,z_age,z_eng,z_mfr,z_model,z_type60"
for m in apr jun; do
  case $m in apr) W="--train 2025-03:2026-02 --calib 2026-03 --eval 2026-04";; jun) W="--train 2025-05:2026-04 --calib 2026-05 --eval 2026-06";; esac
  for h in 2 6 24; do
    F="feat/early_${h}h.parquet,feat/wx2_${h}h.parquet"; [ $h == 24 ] && F="feat/early_24h.parquet,feat/wx_24h.parquet"
    for v in v1 v2; do
      o=out/holdout/${v}_${h}h_${m}; [ -f $o/frozen_hashes.txt ] && { echo skip $o; continue; }
      E=(); [ $h == 2 ] && E+=(DROP_FEATS=h_days_to_holiday)
      [ $v == v2 ] && E+=(EXTRA=feat/zx_hist_${h}h.parquet,feat/zx_live_${h}h.parquet)
      [ $v == v2 ] && [ $h == 24 ] && E+=(ZDROP=$NOTAIL)
      echo "== $v $h $m $(date -u +%H:%M) ${E[*]}"
      env "${E[@]}" $T $F $W --heads dot --max-fit-rows 3000000 --features combined --learner lgbm --blind --out $o 2>&1 | grep -E "^(dot|extra|Traceback)|Error"
    done
  done
done
echo HOLDOUT_DONE $(date -u +%H:%M)
