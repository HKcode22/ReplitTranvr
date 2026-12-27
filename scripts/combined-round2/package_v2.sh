#!/bin/bash
# Package v2 production weights as models/combined/v2 (new folder; v1 untouched) with parity fixtures.
set -e
cd /home/user/work
P=pkg/v2; mkdir -p $P
NOTAIL="z_tail,z_prev,z_legs_today,z_seats,z_age,z_eng,z_mfr,z_model,z_type60"
for h in 2 6 24; do
  for head in dot cancel material; do
    d=out/prod_v2/c$h; b=h${h}_${head}_c${h}v2
    python3 scripts/compact_lgbm.py $d/model_${head}.txt $P/$b.model.json && gzip -9f $P/$b.model.json
    cp $d/meta_${head}.json $P/$b.meta.json && gzip -9f $P/$b.meta.json
    F=feat/wx2_${h}h.parquet; [ $h == 24 ] && F=feat/wx_24h.parquet
    DF=""; [ $h == 2 ] && DF=h_days_to_holiday
    EXTRA=feat/zx_hist_${h}h.parquet,feat/zx_live_${h}h.parquet python3 -I scripts/make_parity2.py $F 2026-10 $d $head 40 $P/parity_$b.json $DF
  done
done
cp pkg/v1/support.json.gz $P/ 2>/dev/null || cp /home/user/replittranvr/models/combined/v1/support.json.gz $P/
python3 - <<'PY'
import json, glob, gzip
P = 'pkg/v2'; fx = []
for f in sorted(glob.glob(P + '/parity_*.json')):
    b = f.split('parity_')[1][:-5]; h = int(b.split('_')[0][1:]); head = b.split('_')[1]
    d = json.load(open(f)); fx.append({"name": b, "hours": h, "head": head, "component": 0, "rows": [r for r in d["rows"] if r["p"] is not None]})
gzip.open(P + '/parity.json.gz', 'wt').write(json.dumps(fx))
man = {"version": "travnr-combined-v2", "created": "2026-12-20",
       "label": {"dot": "arrived 15+ min late, cancelled or diverted", "cancel": "cancelled", "material": "cancelled or departed 60+ min late"},
       "trainedOn": "BTS Oct 2025 to Aug 2026; isotonic calibration on Sep 2026; graded blind on Apr and Jun 2026 (rolling origin) against v1",
       "inputs": "v1 inputs plus round-2 inputs passed in input.extra (see research/model-showdown/round2/V2_INPUTS.md)",
       "horizons": [{"hours": h, "heads": {hd: [{"kind": "lgbm", "model": f"h{h}_{hd}_c{h}v2.model.json", "meta": f"h{h}_{hd}_c{h}v2.meta.json", "trainingRun": f"c{h}v2"}]
                    for hd in ["dot", "cancel", "material"]}} for h in [2, 6, 24]]}
json.dump(man, open(P + '/manifest.json', 'w'), indent=1)
print('packaged', len(fx), 'parity sets', sum(len(x['rows']) for x in fx), 'rows')
PY
