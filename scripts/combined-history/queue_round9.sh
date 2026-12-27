#!/bin/bash
# 24 h: save predictions of three variants in three months, to test blends offline.
cd /home/user/work
while pgrep -f queue_round8.sh >/dev/null; do sleep 20; done
T="python3 -I scripts/train_combined.py"
run(){ n=$1; shift; echo "== $n $(date -u +%H:%M)"; $T "$@" --save-preds --out out/dev/$n 2>&1 | grep -v Warn | grep -E "^(dot|cancel|material)"; }
for per in w s sep; do
  case $per in
    w) A="feat/early_24h.parquet,feat/wx_24h.parquet --train 2025-01:2025-11 --calib 2025-12 --eval 2026-01";;
    s) A="feat/early_24h.parquet --train 2025-01:2025-05 --calib 2025-06 --eval 2025-07";;
    sep) A="feat/wx_24h.parquet --train 2025-10:2026-07 --calib 2026-08 --eval 2026-09";;
  esac
  run r9_${per}24_murtada $A --heads dot --max-fit-rows 3000000 --features murtada --learner hgb
  run r9_${per}24_hol $A --heads dot --max-fit-rows 3000000 --features combined --learner lgbm
  DROP_FEATS=h_days_to_holiday run r9_${per}24_nohol $A --heads dot --max-fit-rows 3000000 --features combined --learner lgbm
done
echo ALLDONE
