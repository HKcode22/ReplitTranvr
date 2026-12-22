#!/bin/bash
cd /home/user/work
for h in 6 24; do [ -f feat/zx_live_${h}h.done ] || { python3 -I scripts/build_extra_live.py $h feat/zx_live_${h}h.parquet > out/zx_live_${h}h.log 2>&1 && touch feat/zx_live_${h}h.done; grep wrote out/zx_live_${h}h.log; }; done
for h in 6 24; do [ -f feat/zx_hist_${h}h.done ] || { python3 -I scripts/build_extra_hist.py $h feat/zx_hist_${h}h.parquet > out/zx_hist_${h}h.log 2>&1 && touch feat/zx_hist_${h}h.done; grep wrote out/zx_hist_${h}h.log; }; done
echo BUILDS_DONE $(date -u +%H:%M)
sed -i 's/^while pgrep.*$//' scripts/queue_tries1.sh scripts/queue_tries2.sh
bash scripts/queue_tries1.sh
bash scripts/queue_tries2.sh
echo MASTER_DONE $(date -u +%H:%M)
