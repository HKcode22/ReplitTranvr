#!/bin/bash
# Steady pace (Karim, Dec 21 02:19 UTC): one test at a time, only the high-value tries.
source /home/user/work/scripts/trylib.sh
while pgrep -f "train_combined.py" >/dev/null; do sleep 10; done
NH=DROP_FEATS=h_days_to_holiday
I2="EXTRA=feat/zx_hist_2h.parquet,feat/zx_live_2h.parquet,feat/zx_in_2h.parquet"
D="all + inbound leg as of T (left yet, delay, overdue, turn, FAA/storm at its origin)"
grep -q "^t50_inbound	2	sep" out/tries/TRY_LOG.tsv || python3 scripts/log_orphan.py out/tries/t50_inbound_2h_sep t50_inbound 2 sep "$D" "$NH $I2"
for p in jul jan; do try t50_inbound 2 $p "$D" $NH $I2; done
[ -f feat/zx_now_2h.parquet ] || python3 -I scripts/build_now.py 2 feat/zx_now_2h.parquet
N2="$I2,feat/zx_now_2h.parquet"
for p in sep jul jan; do try t52_now 2 $p "all + inbound + system right now (airline/airport departures in last 2 h)" $NH $N2; done
echo LEAN_DONE $(date -u +%H:%M)
