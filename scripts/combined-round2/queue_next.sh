#!/bin/bash
source /home/user/work/scripts/trylib.sh
while pgrep -f "train_combined.py" >/dev/null; do sleep 15; done
# log the 24h Jul base run that finished outside a queue
[ -f out/tries/t30_base_24h_jul/result.json ] && ! grep -q "^t30_base	24	jul" out/tries/TRY_LOG.tsv && python3 - <<'PY'
import json
r=json.load(open('out/tries/t30_base_24h_jul/result.json'))['heads']['dot']
for m,v in r.items():
    if m=='importance': continue
    c=v['calibrated']; open('out/tries/TRY_LOG.tsv','a').write('\t'.join(map(str,['t30_base',24,'jul',m,round(c['top10_precision'],4),round(c['top10_recall'],4),round(c['auc'],4),round(c['brier_skill'],4),'v1 24h combined (holiday) component, no new inputs','']))+'\n')
PY
B24="EXTRA=feat/zx_hist_24h.parquet,feat/zx_live_24h.parquet"; NOTAIL="ZDROP=z_tail,z_prev,z_legs_today,z_seats,z_age,z_eng,z_mfr,z_model,z_type60"
for p in jul jan; do try t30_base 24 $p "v1 24h combined (holiday) component, no new inputs"; try t31_all_notail 24 $p "new inputs except plane/tail (not firm at 24h); usual plane for the flight number kept" $B24 $NOTAIL; done
bash scripts/queue_holdout.sh
bash scripts/queue_plan.sh
bash scripts/queue_plan2.sh
echo NEXT_DONE $(date -u +%H:%M)
