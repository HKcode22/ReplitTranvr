#!/bin/bash
# Single ordered queue of round-2 tries. Finished tries are skipped, so it can be restarted at any time.
source /home/user/work/scripts/trylib.sh
H2="EXTRA=feat/zx_hist_2h.parquet"; L2="EXTRA=feat/zx_live_2h.parquet"; B2="EXTRA=feat/zx_hist_2h.parquet,feat/zx_live_2h.parquet"
B6="EXTRA=feat/zx_hist_6h.parquet,feat/zx_live_6h.parquet"; B24="EXTRA=feat/zx_hist_24h.parquet,feat/zx_live_24h.parquet"
NOTAIL="ZDROP=z_tail,z_prev,z_legs_today,z_seats,z_age,z_eng,z_mfr,z_model,z_type60"
NH=DROP_FEATS=h_days_to_holiday
try t01_all 2 sep "all new inputs (history+plane+FAA+NWS)" $NH $B2
for p in sep jul jan; do try t20_base 6 $p "v1 6h recipe, no new inputs"; try t21_all 6 $p "all new inputs" $B6; done
for p in sep jul jan; do try t30_base 24 $p "v1 24h combined (holiday) component, no new inputs"; try t31_all_notail 24 $p "new inputs except plane/tail (not firm at 24h); usual plane for the flight number kept" $B24 $NOTAIL; done
for p in sep jul jan; do
  try t02_hist 2 $p "history+plane inputs only" $NH $H2
  try t03_live 2 $p "FAA+NWS inputs only" $NH $L2
done
for p in sep jul jan; do
  try t10_nofaa 2 $p "all minus FAA programs" $NH $B2 ZDROP=z_o_gs,z_o_gdp,z_o_dly,z_d_gs,z_d_gdp,z_d_dly,z_o_prog,z_d_prog,z_nas,z_o_plan,z_d_plan
  try t11_nonws 2 $p "all minus NWS outlooks/warnings" $NH $B2 ZDROP=z_o_spc,z_d_spc,z_o_nws,z_d_nws
  try t04_noplane 2 $p "all minus plane type/age/model record" $NH $B2 ZDROP=z_seats,z_age,z_eng,z_mfr,z_model,z_type60
  try t05_notail 2 $p "all minus this plane's 7/30-day record" $NH $B2 ZDROP=z_tail
  try t06_noprev 2 $p "all minus plane's evening before + legs today" $NH $B2 ZDROP=z_prev,z_legs_today
  try t07_noyday 2 $p "all minus airline/airport yesterday" $NH $B2 ZDROP=z_car_d,z_org_d1,z_dst_d1,z_orgcar
  try t08_nopad 2 $p "all minus schedule padding + taxi" $NH $B2 ZDROP=z_pad,z_org_taxiout
  try t09_nobusy 2 $p "all minus busier-than-usual" $NH $B2 ZDROP=z_org_hour_vs,z_dst_arrhour,z_org_day_vs,z_car_day_vs
done
for p in sep jul jan; do
  try t40_allrows 2 $p "all inputs, fit on every training row (no 3M sample)" $NH $B2 -- --max-fit-rows 9000000
  try t41_slow 2 $p "all inputs, 1600 rounds at learning rate 0.03" $NH $B2 -- --params '{"rounds":1600,"lgb":{"learning_rate":0.03}}'
  try t42_leaves 2 $p "all inputs, 255 leaves, min 100 per leaf" $NH $B2 -- --params '{"lgb":{"num_leaves":255,"min_data_in_leaf":100}}'
done
echo PLAN_DONE $(date -u +%H:%M)
