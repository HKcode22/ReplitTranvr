# Grade the sealed round-2 predictions (April and June 2026): v1 vs v2 per horizon, blank-tail flights removed.
import sys, json, glob, numpy as np, pandas as pd
sys.path.insert(0, 'scripts'); import evaluate as ev
import os
r = pd.read_parquet('data/raw_all.parquet', columns=['flight_date', 'carrier', 'flight_num', 'origin', 'dest', 'crs_dep_time', 'tail', 'dis'],
                    filters=[('flight_date', '>=', pd.Timestamp('2026-04-01')), ('flight_date', '<', pd.Timestamp('2026-07-01'))])
r['dep_min'] = (r.crs_dep_time.fillna(0) // 100 * 60 + r.crs_dep_time.fillna(0) % 100).astype(np.int64)
r['flight'] = r.carrier.astype(str) + r.flight_num.astype(str); r['blank'] = r['tail'].isna()
r = r[['flight_date', 'flight', 'origin', 'dest', 'dep_min', 'dis', 'blank']].astype({'origin': str, 'dest': str})
r = r.drop_duplicates(['flight_date', 'flight', 'origin', 'dest', 'dep_min'], keep=False)
K = ['flight_date', 'flight', 'origin', 'dest', 'dep_min']; out = {}
for m, ym in [('apr', '2026-04'), ('jun', '2026-06')]:
    for h in (2, 6, 24):
        P = {}
        for v in ('v1', 'v2'):
            f = f'out/holdout/{v}_{h}h_{m}/pred_dot_{ym}.parquet'
            if not os.path.exists(f): break
            x = pd.read_parquet(f).drop_duplicates(K, keep=False); P[v] = x[K + ['p']].rename(columns={'p': v})
        if len(P) < 2: continue
        x = P['v1'].merge(P['v2'], on=K).merge(r, on=K)
        for tag, sub in [('all', x), ('no_blank_tail', x[~x.blank])]:
            y = sub.dis.to_numpy().astype(int); days = sub.flight_date.dt.strftime('%Y-%m-%d').to_numpy(); prior = y.mean()
            res = {v: ev.metrics(sub[v].to_numpy(), y, days, prior) for v in ('v1', 'v2')}
            res['diff_v2_minus_v1_top10_ci95'] = ev.paired_diff_boot(sub.v2.to_numpy(), sub.v1.to_numpy(), y, days)
            res['flights'] = len(sub); out[f'{m}_{h}h_{tag}'] = res
            print(m, h, tag, len(sub), 'v1 %.4f v2 %.4f' % (res['v1']['top10_precision'], res['v2']['top10_precision']),
                  'auc %.4f %.4f' % (res['v1']['auc'], res['v2']['auc']), 'CI', [round(c, 4) for c in res['diff_v2_minus_v1_top10_ci95']], flush=True)
json.dump(out, open('out/holdout/grade.json', 'w'), indent=1)
