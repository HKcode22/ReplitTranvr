#!/bin/bash
# Production weights for v3 at 2 h and 6 h (v2 + inbound leg). Same windows as v2; 2M fit rows (3M exceeds the 14 GB machine with the extra inputs).
cd /home/user/work
while pgrep -f "train_combined.py" >/dev/null; do sleep 10; done
T="python3 -I scripts/train_combined.py"; W="--train 2025-10:2026-08 --calib 2026-09 --eval 2026-10"
for h in 2 6; do
  E=(EXTRA=feat/zx_hist_${h}h.parquet,feat/zx_live_${h}h.parquet,feat/zx_in_${h}h.parquet); [ $h == 2 ] && E+=(DROP_FEATS=h_days_to_holiday)
  o=out/prod_v3/c${h}; [ -f $o/model_material.txt ] && { echo skip $o; continue; }
  echo "== prod v3 $h $(date -u +%H:%M)"
  env "${E[@]}" $T feat/wx2_${h}h.parquet $W --heads dot,cancel,material --max-fit-rows 2000000 --features combined --learner lgbm --blind --out $o 2>&1 | grep -E "^(dot|cancel|material|extra|Traceback)|Error"
done
echo PROD3_DONE $(date -u +%H:%M)
