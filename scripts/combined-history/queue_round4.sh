#!/bin/bash
# Does more training history help? (Sep 2026 development month, no calibration step)
cd /home/user/work
while pgrep -f queue_round3.sh >/dev/null; do sleep 30; done
T="python3 -I scripts/train_combined.py"
run(){ n=$1; shift; echo "== $n $(date -u +%H:%M)"; $T "$@" --out out/dev/$n 2>&1 | grep -v Warn | grep -E "^(dot|cancel|material)"; }
run r4_2h_base_nocal feat/wx2_2h.parquet --train 2025-10:2026-08 --eval 2026-09 --heads dot --features combined --learner lgbm --max-fit-rows 3000000
run r4_2h_moredata feat/early_2h.parquet,feat/wx2_2h.parquet --train 2025-01:2026-08 --eval 2026-09 --heads dot --features combined --learner lgbm --max-fit-rows 4000000
run r4_24h_base_nocal feat/wx_24h.parquet --train 2025-10:2026-08 --eval 2026-09 --heads dot --features combined --learner lgbm --max-fit-rows 3000000
run r4_24h_moredata feat/early_24h.parquet,feat/wx_24h.parquet --train 2025-01:2026-08 --eval 2026-09 --heads dot --features combined --learner lgbm --max-fit-rows 4000000
echo ALLDONE
