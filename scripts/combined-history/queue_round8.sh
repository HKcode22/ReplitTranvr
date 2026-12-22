#!/bin/bash
cd /home/user/work
while pgrep -f queue_round7.sh >/dev/null; do sleep 20; done
T="python3 -I scripts/train_combined.py"
run(){ n=$1; shift; echo "== $n $(date -u +%H:%M)"; $T "$@" --out out/dev/$n 2>&1 | grep -v Warn | grep -E "^(dot|cancel|material)"; }
export HOLIDAY_MODE=window
C="--heads dot --max-fit-rows 3000000 --features combined --learner lgbm"
run r8_w24 feat/early_24h.parquet,feat/wx_24h.parquet --train 2025-01:2025-11 --calib 2025-12 --eval 2026-01 $C
run r8_s24 feat/early_24h.parquet --train 2025-01:2025-05 --calib 2025-06 --eval 2025-07 $C
run r8_sep24 feat/wx_24h.parquet --train 2025-10:2026-07 --calib 2026-08 --eval 2026-09 $C
echo ALLDONE
