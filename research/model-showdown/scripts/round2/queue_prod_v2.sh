#!/bin/bash
# Production weights for v2 (same windows as v1: train Oct 2025 to Aug 2026, calibrate Sep 2026); October predictions saved blind only for parity fixtures.
cd /home/user/work
T="python3 -I scripts/train_combined.py"; W="--train 2025-10:2026-08 --calib 2026-09 --eval 2026-10"
NOTAIL="z_tail,z_prev,z_legs_today,z_seats,z_age,z_eng,z_mfr,z_model,z_type60"
for h in 2 6 24; do
  F=feat/wx2_${h}h.parquet; [ $h == 24 ] && F=feat/wx_24h.parquet
  E=(EXTRA=feat/zx_hist_${h}h.parquet,feat/zx_live_${h}h.parquet); [ $h == 2 ] && E+=(DROP_FEATS=h_days_to_holiday); [ $h == 24 ] && E+=(ZDROP=$NOTAIL)
  o=out/prod_v2/c${h}; [ -f $o/model_material.txt ] && { echo skip $o; continue; }
  echo "== prod $h $(date -u +%H:%M)"
  env "${E[@]}" $T $F $W --heads dot,cancel,material --max-fit-rows 3000000 --features combined --learner lgbm --blind --out $o 2>&1 | grep -E "^(dot|cancel|material|extra|Traceback)|Error"
done
echo PROD_DONE $(date -u +%H:%M)
