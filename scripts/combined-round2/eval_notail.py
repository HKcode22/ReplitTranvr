# Re-score saved predictions after removing flights whose tail number BTS left blank (those are all cancellations,
# so a blank tail tells the model the answer). Prints top-10% hit rate (per day) and AUC with and without them.
import sys, pandas as pd, numpy as np
sys.path.insert(0, 'scripts'); import evaluate as ev
r = pd.read_parquet('data/raw_all.parquet', columns=['flight_date', 'carrier', 'flight_num', 'origin', 'dest', 'crs_dep_time', 'tail'])
r['dep_min'] = (r.crs_dep_time.fillna(0) // 100 * 60 + r.crs_dep_time.fillna(0) % 100).astype(np.int64)
r['flight'] = r.carrier.astype(str) + r.flight_num.astype(str)
r = r[r['tail'].isna()][['flight_date', 'flight', 'origin', 'dest', 'dep_min']].astype({'origin': str, 'dest': str})
r['blank'] = 1
for p in sys.argv[1:]:
    x = pd.read_parquet(p)
    x = x.merge(r, on=['flight_date', 'flight', 'origin', 'dest', 'dep_min'], how='left'); b = x.blank.fillna(0).to_numpy() > 0
    days = x.flight_date.dt.strftime('%Y-%m-%d').to_numpy(); prior = x.y.mean()
    a = ev.metrics(x.p.to_numpy(), x.y.to_numpy(), days, prior); k = ~b
    c = ev.metrics(x.p.to_numpy()[k], x.y.to_numpy()[k], days[k], prior)
    print(p.split('/')[-2], 'blank-tail share %.4f' % b.mean(), 'top10 %.4f -> %.4f' % (a['top10_precision'], c['top10_precision']),
          'auc %.4f -> %.4f' % (a['auc'], c['auc']))
