#!/bin/bash
cd /home/user/work
while pgrep -f "train_combined.py" >/dev/null; do sleep 10; done
o=out/r4/ours_noplane_2h_febmar; [ -f $o/result.json ] && exit 0
NOPLANE="z_tail,z_prev,z_legs_today,z_seats,z_age,z_eng,z_mfr,z_model,z_type60,z_in,z_ftyp"
env EXTRA=feat/zx_hist_2h.parquet,feat/zx_live_2h.parquet DROP_FEATS=h_days_to_holiday ZDROP=$NOPLANE \
  python3 -I scripts/train_combined.py feat/early_2h.parquet,feat/wx2_2h.parquet --train 2025-01:2025-12 --calib 2026-01 --eval 2026-02:2026-03 \
  --heads cancel,material,dot --max-fit-rows 2000000 --features combined --learner lgbm --no-plane --save-preds --out $o 2>&1 | grep -E "^(dot|cancel|material|extra)|Error|Trace"
echo NOPLANE_DONE $(date -u +%H:%M)
