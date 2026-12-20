#!/bin/bash
source /home/user/work/scripts/trylib.sh
while pgrep -f "queue_tries1.sh|queue_after.sh" >/dev/null; do sleep 20; done
B6="EXTRA=feat/zx_hist_6h.parquet,feat/zx_live_6h.parquet"; B24="EXTRA=feat/zx_hist_24h.parquet,feat/zx_live_24h.parquet"
NOTAIL="ZDROP=z_tail,z_prev,z_legs_today,z_seats,z_age,z_eng,z_mfr,z_model,z_type60"
for p in sep jul jan; do
  try t20_base 6 $p "v1 6h recipe, no new inputs"
  try t21_all 6 $p "all new inputs" $B6
done
for p in sep jul jan; do
  try t30_base 24 $p "v1 24h combined (holiday) component, no new inputs"
  try t31_all_notail 24 $p "new inputs except plane/tail (not firm at 24h)" $B24 $NOTAIL
done
echo QDONE2
