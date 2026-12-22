#!/bin/bash
# FINAL: frozen candidate scored once on sealed October 2026 (blind: predictions saved and hashed, no outcomes read).
cd /home/user/work
T="python3 -I scripts/train_combined.py"
run(){ n=$1; shift; echo "== $n $(date -u +%H:%M)"; $T "$@" --out out/final/$n 2>&1 | grep -v Warn | grep -E "^(dot|cancel|material)"; }
mkdir -p out/final
F="--train 2025-10:2026-08 --calib 2026-09 --eval 2026-10 --blind --max-fit-rows 3000000"
DROP_FEATS=h_days_to_holiday run c2 feat/wx2_2h.parquet $F --features combined --learner lgbm --heads dot,cancel,material
run c6 feat/wx2_6h.parquet $F --features combined --learner lgbm --heads dot,cancel,material
run c24_hol feat/wx_24h.parquet $F --features combined --learner lgbm --heads dot,cancel,material
DROP_FEATS=h_days_to_holiday run c24_nohol feat/wx_24h.parquet $F --features combined --learner lgbm --heads dot,cancel,material
run c24_murtada feat/wx_24h.parquet $F --features murtada --learner hgb --heads dot
# live floor, predeclared in TEST_PLAN 3b: no plane-based inputs
P="--train 2025-10:2026-09 --eval 2026-10 --blind --max-fit-rows 3000000 --no-plane --heads dot"
run murtada_noplane_2h feat/wx2_2h.parquet $P --features murtada --learner hgb
run murtada_noplane_6h feat/wx2_6h.parquet $P --features murtada --learner hgb
DROP_FEATS=h_days_to_holiday run c2_noplane feat/wx2_2h.parquet $F --no-plane --features combined --learner lgbm --heads dot
run c6_noplane feat/wx2_6h.parquet $F --no-plane --features combined --learner lgbm --heads dot
echo ALLDONE
