#!/bin/bash
cd /home/user/work
while pgrep -f queue_round5.sh >/dev/null; do sleep 20; done
T="python3 -I scripts/train_combined.py"
run(){ n=$1; shift; echo "== $n $(date -u +%H:%M)"; $T "$@" --out out/dev/$n 2>&1 | grep -v Warn | grep -E "^(dot|cancel|material)"; }
W="feat/early_24h.parquet,feat/wx_24h.parquet --train 2025-01:2025-11 --calib 2025-12 --eval 2026-01 --heads dot --max-fit-rows 3000000 --features combined --learner lgbm"
S24="feat/early_24h.parquet --train 2025-01:2025-05 --calib 2025-06 --eval 2025-07 --heads dot --max-fit-rows 3000000 --features combined --learner lgbm"
SEP2="feat/wx2_2h.parquet --train 2025-10:2026-07 --calib 2026-08 --eval 2026-09 --heads dot --max-fit-rows 3000000 --features combined --learner lgbm"
SEP24="feat/wx_24h.parquet --train 2025-10:2026-07 --calib 2026-08 --eval 2026-09 --heads dot --max-fit-rows 3000000 --features combined --learner lgbm"
DROP_FEATS=h_days_to_holiday run r6_w24_noholiday $W
DROP_FEATS=h_route_day_deps run r6_w24_noroute $W
DROP_FEATS=h_days_to_holiday,h_route_day_deps,h_carrier_origin_hour_deps,h_origin_hour_deps run r6_s24_nosched $S24
DROP_FEATS=h_days_to_holiday,h_route_day_deps,h_carrier_origin_hour_deps,h_origin_hour_deps run r6_sep2_nosched $SEP2
DROP_FEATS=h_days_to_holiday,h_route_day_deps,h_carrier_origin_hour_deps,h_origin_hour_deps run r6_sep24_nosched $SEP24
echo ALLDONE
