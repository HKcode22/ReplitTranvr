#!/bin/bash
# Our combined v3 recipe at 2 h, trained on 2025 only, calibrated on Jan 2026, scoring Feb-Mar 2026 (Hamza's comparison window).
cd /home/user/work
while pgrep -f "run_hamza_fit.sh|run_hamza_dest.sh" >/dev/null; do sleep 15; done
while pgrep -f "train_combined.py" >/dev/null; do sleep 10; done
o=out/r4/ours_v3_2h_febmar; [ -f $o/result.json ] && exit 0
env EXTRA=feat/zx_hist_2h.parquet,feat/zx_live_2h.parquet,feat/zx_in_2h.parquet DROP_FEATS=h_days_to_holiday \
  python3 -I scripts/train_combined.py feat/early_2h.parquet,feat/wx2_2h.parquet --train 2025-01:2025-12 --calib 2026-01 --eval 2026-02:2026-03 \
  --heads cancel,material,dot --max-fit-rows 2000000 --features combined --learner lgbm --save-preds --out $o 2>&1 | grep -E "^(dot|cancel|material|extra)|Error|Trace"
echo OURS_DONE $(date -u +%H:%M)
