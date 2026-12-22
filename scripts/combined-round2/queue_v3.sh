#!/bin/bash
# v3 candidate = v2 + inbound-leg inputs. 6 h dev tries first, then blind April/June runs.
source /home/user/work/scripts/trylib.sh
while pgrep -f "train_combined.py" >/dev/null; do sleep 10; done
I6="EXTRA=feat/zx_hist_6h.parquet,feat/zx_live_6h.parquet,feat/zx_in_6h.parquet"
for p in sep jul jan; do try t51_inbound 6 $p "all + inbound leg as of T" $I6; done
T="python3 -I scripts/train_combined.py"
for m in apr jun; do
  case $m in apr) W="--train 2025-03:2026-02 --calib 2026-03 --eval 2026-04";; jun) W="--train 2025-05:2026-04 --calib 2026-05 --eval 2026-06";; esac
  for h in 2 6; do
    o=out/holdout/v3_${h}h_${m}; [ -f $o/frozen_hashes.txt ] && { echo skip $o; continue; }
    E=(EXTRA=feat/zx_hist_${h}h.parquet,feat/zx_live_${h}h.parquet,feat/zx_in_${h}h.parquet); [ $h == 2 ] && E+=(DROP_FEATS=h_days_to_holiday)
    echo "== v3 $h $m $(date -u +%H:%M) ${E[*]}"
    env "${E[@]}" $T feat/early_${h}h.parquet,feat/wx2_${h}h.parquet $W --heads dot --max-fit-rows 3000000 --features combined --learner lgbm --blind --out $o 2>&1 | grep -E "^(dot|extra|Traceback)|Error"
  done
done
echo V3_DONE $(date -u +%H:%M)
