#!/bin/bash
source /home/user/work/scripts/trylib.sh
while pgrep -f "queue_r3.sh" >/dev/null; do sleep 15; done
while pgrep -f "train_combined.py" >/dev/null; do sleep 10; done
NH=DROP_FEATS=h_days_to_holiday
V3="EXTRA=feat/zx_hist_2h.parquet,feat/zx_live_2h.parquet,feat/zx_in_2h.parquet"
ALL="EXTRA=feat/zx_hist_2h.parquet,feat/zx_live_2h.parquet,feat/zx_in_2h.parquet,feat/zx_now_2h.parquet,feat/zx_r3_2h.parquet"
for p in sep jul jan; do try t71_now_r3 2 $p "v3 + system right now + round-3 inputs" $NH $ALL; done
for p in sep jul jan; do try t72_slow 2 $p "v3, 1600 rounds at learning rate 0.03" $NH $V3 -- --params '{"rounds":1600,"lgb":{"learning_rate":0.03}}'; done
for p in sep jul jan; do try t73_leaves 2 $p "v3, 255 leaves, min 100 per leaf" $NH $V3 -- --params '{"lgb":{"num_leaves":255,"min_data_in_leaf":100}}'; done
echo R3B_DONE $(date -u +%H:%M)
