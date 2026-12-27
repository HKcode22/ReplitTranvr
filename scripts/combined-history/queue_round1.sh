#!/bin/bash
cd /home/user/work
T="python3 -I scripts/train_combined.py"
run(){ n=$1; shift; echo "== $n $(date -u +%H:%M)"; $T "$@" --out out/dev/$n 2>&1 | grep -v Warn | grep -E "^(dot|cancel|material)"; }
while pgrep -f "wx_2h_murtadaHGB" >/dev/null; do sleep 15; done
run wx_2h_comb feat/wx_2h.parquet --train 2025-10:2026-07 --calib 2026-08 --eval 2026-09 --features combined --learner lgbm --heads dot,cancel,material --max-fit-rows 3000000
run wx_6h_murtadaHGB feat/wx_6h.parquet --train 2025-10:2026-07 --calib 2026-08 --eval 2026-09 --features murtada --learner hgb --heads dot --max-fit-rows 3000000
run wx_6h_comb feat/wx_6h.parquet --train 2025-10:2026-07 --calib 2026-08 --eval 2026-09 --features combined --learner lgbm --heads dot,cancel,material --max-fit-rows 3000000
run wx_24h_murtadaHGB feat/wx_24h.parquet --train 2025-10:2026-07 --calib 2026-08 --eval 2026-09 --features murtada --learner hgb --heads dot --max-fit-rows 3000000
run wx_24h_comb feat/wx_24h.parquet --train 2025-10:2026-07 --calib 2026-08 --eval 2026-09 --features combined --learner lgbm --heads dot,cancel,material --max-fit-rows 3000000
echo ALLDONE
