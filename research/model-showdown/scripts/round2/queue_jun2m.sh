#!/bin/bash
# June 2026 blind runs at 2M fit rows for BOTH v2 and v3 (3M runs out of memory for v3 here). Same seed, same windows.
cd /home/user/work
while pgrep -f "train_combined.py" >/dev/null; do sleep 10; done
T="python3 -I scripts/train_combined.py"; W="--train 2025-05:2026-04 --calib 2026-05 --eval 2026-06"
for h in 2 6; do
  for v in v2 v3; do
    o=out/holdout/${v}m2_${h}h_jun; [ -f $o/frozen_hashes.txt ] && continue
    E=(EXTRA=feat/zx_hist_${h}h.parquet,feat/zx_live_${h}h.parquet); [ $v == v3 ] && E=(EXTRA=feat/zx_hist_${h}h.parquet,feat/zx_live_${h}h.parquet,feat/zx_in_${h}h.parquet)
    [ $h == 2 ] && E+=(DROP_FEATS=h_days_to_holiday)
    echo "== $v $h jun 2M $(date -u +%H:%M)"
    env "${E[@]}" $T feat/early_${h}h.parquet,feat/wx2_${h}h.parquet $W --heads dot --max-fit-rows 2000000 --features combined --learner lgbm --blind --out $o 2>&1 | grep -E "^(dot|Traceback)|Error"
  done
done
sed -e "s#('apr', '2026-04'), ('jun', '2026-06')#('jun', '2026-06')#" -e "s#out/holdout/{v}_{h}h_{m}#out/holdout/{v}m2_{h}h_{m}#" -e "s#grade_v3.json#grade_v3_jun2m.json#" scripts/grade_r3.py > scripts/grade_r3_jun2m.py
python3 -I scripts/grade_r3_jun2m.py > out/holdout/grade_v3_jun2m.log 2>&1; echo GRADE_DONE $(date -u +%H:%M) >> out/holdout/grade_v3_jun2m.log
