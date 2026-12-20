#!/bin/bash
cd /home/user/work
while pgrep -f queue_round6.sh >/dev/null; do sleep 20; done
T="python3 -I scripts/train_combined.py"
run(){ n=$1; shift; echo "== $n $(date -u +%H:%M)"; $T "$@" --out out/dev/$n 2>&1 | grep -v Warn | grep -E "^(dot|cancel|material)"; }
export DROP_FEATS=h_days_to_holiday
C="--heads dot --max-fit-rows 3000000 --features combined --learner lgbm"
run r7_s24 feat/early_24h.parquet --train 2025-01:2025-05 --calib 2025-06 --eval 2025-07 $C
run r7_s2 feat/early_2h.parquet --train 2025-01:2025-05 --calib 2025-06 --eval 2025-07 $C
run r7_sep2 feat/wx2_2h.parquet --train 2025-10:2026-07 --calib 2026-08 --eval 2026-09 $C
run r7_sep24 feat/wx_24h.parquet --train 2025-10:2026-07 --calib 2026-08 --eval 2026-09 $C
run r7_w2 feat/early_2h.parquet,feat/wx2_2h.parquet --train 2025-01:2025-11 --calib 2025-12 --eval 2026-01 $C
run r7_w6 feat/early_6h.parquet,feat/wx2_6h.parquet --train 2025-01:2025-11 --calib 2025-12 --eval 2026-01 $C
echo ALLDONE
