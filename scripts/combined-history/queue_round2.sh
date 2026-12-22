#!/bin/bash
cd /home/user/work
M=/tmp/murtada/ml/disruption-model
for h in 2 6; do
  env TRAVNR_WEATHER=data/wx TRAVNR_TAF=1 TRAVNR_LANDED=1 TRAVNR_CHAIN=1 TRAVNR_ARRIVALS=1 python3 -I scripts/build_features.py $M $h feat/wx2_${h}h.parquet data/bts > out/feat_wx2_${h}h.log 2>&1; echo "feat $h $?"
done
T="python3 -I scripts/train_combined.py"
run(){ n=$1; shift; echo "== $n $(date -u +%H:%M)"; $T "$@" --out out/dev/$n 2>&1 | grep -v Warn | grep -E "^(dot|cancel|material)"; }
D="--train 2025-10:2026-07 --calib 2026-08 --eval 2026-09 --learner lgbm --heads dot --max-fit-rows 3000000"
run r2_2h_up feat/wx2_2h.parquet $D --features combined
NO_MONTH=1 run r2_2h_up_nomonth feat/wx2_2h.parquet $D --features combined
run r2_2h_up_research feat/wx2_2h.parquet $D --features research
run r2_2h_up_big feat/wx2_2h.parquet $D --features combined --params '{"rounds":2000,"lgb":{"learning_rate":0.03,"num_leaves":255,"min_data_in_leaf":400}}'
run r2_6h_up feat/wx2_6h.parquet $D --features combined
echo ALLDONE
