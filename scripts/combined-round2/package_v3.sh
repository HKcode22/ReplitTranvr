#!/bin/bash
# Package v3 as models/combined/v3 (new folder; v1 and v2 untouched). 2 h and 6 h are v3; 24 h is a copy of v2's 24 h files.
set -e
cd /home/user/work
P=pkg/v3; mkdir -p $P
for h in 2 6; do
  for head in dot cancel material; do
    d=out/prod_v3/c$h; b=h${h}_${head}_c${h}v3
    python3 scripts/compact_lgbm.py $d/model_${head}.txt $P/$b.model.json && gzip -9f $P/$b.model.json
    cp $d/meta_${head}.json $P/$b.meta.json && gzip -9f $P/$b.meta.json
    DF=""; [ $h == 2 ] && DF=h_days_to_holiday
    EXTRA=feat/zx_hist_${h}h.parquet,feat/zx_live_${h}h.parquet,feat/zx_in_${h}h.parquet python3 -I scripts/make_parity2.py feat/wx2_${h}h.parquet 2026-10 $d $head 40 $P/parity_$b.json $DF
  done
done
for head in dot cancel material; do b=h24_${head}_c24v2
  cp pkg/v2/$b.model.json.gz pkg/v2/$b.meta.json.gz $P/; cp pkg/v2/parity_$b.json $P/; done
cp pkg/v2/support.json.gz $P/
python3 - <<'PY'
import json, glob, gzip
P = 'pkg/v3'; fx = []
for f in sorted(glob.glob(P + '/parity_*.json')):
    b = f.split('parity_')[1][:-5]; h = int(b.split('_')[0][1:]); head = b.split('_')[1]
    d = json.load(open(f)); fx.append({"name": b, "hours": h, "head": head, "component": 0, "rows": [r for r in d["rows"] if r["p"] is not None]})
gzip.open(P + '/parity.json.gz', 'wt').write(json.dumps(fx))
run = {2: 'c2v3', 6: 'c6v3', 24: 'c24v2'}
man = {"version": "travnr-combined-v3", "created": "2026-12-21",
       "label": {"dot": "arrived 15+ min late, cancelled or diverted", "cancel": "cancelled", "material": "cancelled or departed 60+ min late"},
       "trainedOn": "BTS Oct 2025 to Aug 2026; isotonic calibration on Sep 2026; 2 h and 6 h graded blind on Apr and Jun 2026 against v2; 24 h is v2",
       "inputs": "v2 inputs plus the inbound plane's leg as of prediction time (z_in_*), passed in input.extra; see research/model-showdown/round2/V3_INPUTS.md",
       "horizons": [{"hours": h, "heads": {hd: [{"kind": "lgbm", "model": f"h{h}_{hd}_{run[h]}.model.json", "meta": f"h{h}_{hd}_{run[h]}.meta.json", "trainingRun": run[h]}]
                    for hd in ["dot", "cancel", "material"]}} for h in [2, 6, 24]]}
json.dump(man, open(P + '/manifest.json', 'w'), indent=1)
print('packaged', len(fx), 'parity sets', sum(len(x['rows']) for x in fx), 'rows')
PY
