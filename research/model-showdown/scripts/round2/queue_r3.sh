#!/bin/bash
# Round 3 tries: v3 (t50) plus round-3 inputs, practice months, one at a time.
source /home/user/work/scripts/trylib.sh
while pgrep -f "build_r3.py" >/dev/null; do sleep 10; done
[ -f feat/zx_r3_2h.parquet ] || { echo "no r3 file"; exit 1; }
NH=DROP_FEATS=h_days_to_holiday
R2="EXTRA=feat/zx_hist_2h.parquet,feat/zx_live_2h.parquet,feat/zx_in_2h.parquet,feat/zx_r3_2h.parquet"
for p in sep jul jan; do try t60_r3all 2 $p "v3 + airline cause record + spare-plane cover + demand vs capacity" $NH $R2; done
echo R3_PART1_DONE $(date -u +%H:%M)
