#!/bin/bash
# c6 was stopped by a memory kill before it saved any October prediction; same frozen configuration, run again.
cd /home/user/work
while pgrep -f queue_final.sh >/dev/null; do sleep 20; done
T="python3 -I scripts/train_combined.py"
rm -rf out/final/c6
echo "== c6 rerun $(date -u +%H:%M)"
$T feat/wx2_6h.parquet --train 2025-10:2026-08 --calib 2026-09 --eval 2026-10 --blind --max-fit-rows 3000000 --features combined --learner lgbm --heads dot,cancel,material --out out/final/c6 2>&1 | grep -v Warn | grep -E "^(dot|cancel|material)"
echo ALLDONE
