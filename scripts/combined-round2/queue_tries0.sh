#!/bin/bash
source /home/user/work/scripts/trylib.sh
try t00_base 2 sep "v1 recipe, no new inputs" DROP_FEATS=h_days_to_holiday
try t02_hist 2 sep "history+plane inputs only" DROP_FEATS=h_days_to_holiday EXTRA=feat/zx_hist_2h.parquet
echo QDONE0
