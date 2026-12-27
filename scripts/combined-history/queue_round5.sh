#!/bin/bash
# Why does the combined model trail at 24 h in January 2026? Ablations.
cd /home/user/work
while pgrep -f queue_round4.sh >/dev/null; do sleep 30; done
T="python3 -I scripts/train_combined.py"
run(){ n=$1; shift; echo "== $n $(date -u +%H:%M)"; $T "$@" --out out/dev/$n 2>&1 | grep -v Warn | grep -E "^(dot|cancel|material)"; }
W="feat/early_24h.parquet,feat/wx_24h.parquet --train 2025-01:2025-11 --calib 2025-12 --eval 2026-01 --heads dot --max-fit-rows 3000000"
run r5_w24_comb_hgb $W --features combined --learner hgb
run r5_w24_murtada_lgbm $W --features murtada --learner lgbm
NO_MONTH=1 run r5_w24_comb_nomonth $W --features combined --learner lgbm
DROP_FEATS=h_days_to_holiday,h_route_day_deps,h_carrier_origin_hour_deps,h_origin_hour_deps run r5_w24_comb_nohamzasched $W --features combined --learner lgbm
DROP_FEATS=dep_min,x_origin_bank,x_dest_arr_bank,x_origin_daily_deps run r5_w24_comb_nobank $W --features combined --learner lgbm
echo ALLDONE
