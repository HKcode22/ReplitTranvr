#!/bin/bash
source /home/user/work/scripts/trylib.sh
while pgrep -f "queue_plan.sh" >/dev/null; do sleep 30; done
B2="EXTRA=feat/zx_hist_2h.parquet,feat/zx_live_2h.parquet"; NH=DROP_FEATS=h_days_to_holiday
LR="ZSEL=z_o_,z_d_,z_nas,z_seats,z_age,z_eng,z_mfr,z_model,z_org_hour_vs,z_dst_arrhour,z_org_day_vs,z_car_day_vs,z_legs_today"
for p in sep jul jan; do
  try t12_liveready 2 $p "inputs a live system has today for free or from AeroDataBox: FAA, NWS, plane facts, timetable" $NH $B2 $LR
done
echo PLAN2_DONE $(date -u +%H:%M)
