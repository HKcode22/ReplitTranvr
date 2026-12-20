#!/bin/bash
source /home/user/work/scripts/trylib.sh
while pgrep -f queue_build2.sh >/dev/null; do sleep 20; done
H2="EXTRA=feat/zx_hist_2h.parquet"; L2="EXTRA=feat/zx_live_2h.parquet"; B2="EXTRA=feat/zx_hist_2h.parquet,feat/zx_live_2h.parquet"
for p in sep jul jan; do
  try t00_base 2 $p "v1 recipe, no new inputs" DROP_FEATS=h_days_to_holiday
  try t01_all 2 $p "all new inputs (history+plane+FAA+NWS)" DROP_FEATS=h_days_to_holiday $B2
done
for p in sep jul jan; do
  try t02_hist 2 $p "history+plane inputs only" DROP_FEATS=h_days_to_holiday $H2
  try t03_live 2 $p "FAA+NWS inputs only" DROP_FEATS=h_days_to_holiday $L2
done
for p in sep jul jan; do
  try t04_noplane 2 $p "all minus plane type/age/model record" DROP_FEATS=h_days_to_holiday $B2 ZDROP=z_seats,z_age,z_eng,z_mfr,z_model,z_type60
  try t05_notail 2 $p "all minus this plane's 7/30-day record" DROP_FEATS=h_days_to_holiday $B2 ZDROP=z_tail
  try t06_noprev 2 $p "all minus plane's evening before + legs today" DROP_FEATS=h_days_to_holiday $B2 ZDROP=z_prev,z_legs_today
  try t07_noyday 2 $p "all minus airline/airport yesterday" DROP_FEATS=h_days_to_holiday $B2 ZDROP=z_car_d,z_org_d1,z_dst_d1,z_orgcar
  try t08_nopad 2 $p "all minus schedule padding + taxi" DROP_FEATS=h_days_to_holiday $B2 ZDROP=z_pad,z_org_taxiout
  try t09_nobusy 2 $p "all minus busier-than-usual" DROP_FEATS=h_days_to_holiday $B2 ZDROP=z_org_hour_vs,z_dst_arrhour,z_org_day_vs,z_car_day_vs
  try t10_nofaa 2 $p "all minus FAA programs" DROP_FEATS=h_days_to_holiday $B2 ZDROP=z_o_gs,z_o_gdp,z_o_dly,z_d_gs,z_d_gdp,z_d_dly,z_o_prog,z_d_prog,z_nas,z_o_plan,z_d_plan
  try t11_nonws 2 $p "all minus NWS outlooks/warnings" DROP_FEATS=h_days_to_holiday $B2 ZDROP=z_o_spc,z_d_spc,z_o_nws,z_d_nws
done
echo QDONE1
