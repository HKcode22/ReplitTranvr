#!/usr/bin/env python3
"""Round 4 head-to-head on Hamza's exact six-hub flights (Feb-Mar 2026, 2 h before departure).
Hamza: MEAN of LightGBM_69 and CatBoost_69 slope-calibrated (his best, 'EXPANDED_DEST_NETWORK_SLOPE'), from his code run here.
Ours: combined v3 recipe trained on 2025, calibrated Jan 2026 (cancel and material heads).
Both judged on Hamza's own labels for the same flights."""
import hashlib, json, sys, numpy as np, pandas as pd
from sklearn.metrics import roc_auc_score, average_precision_score
HZ = '/home/user/hz'; OURS = sys.argv[1]; OUT = sys.argv[2]
coh = pd.read_csv(f'{HZ}/joint-six-hub-cohort/flights.csv')
coh['row'] = np.arange(len(coh))
def hz(t):
    a = pd.read_parquet(f'{HZ}/combined-network-results/{t}/LOCAL_preds_LightGBM_69.parquet')
    b = pd.read_parquet(f'{HZ}/combined-network-results/{t}/LOCAL_preds_CatBoost_69.parquet')
    assert (a.row.values == b.row.values).all()
    return pd.DataFrame({'row': a.row.values, 'p_hz': (a.p_slope.values + b.p_slope.values) / 2, 'y': a.y.values})
our = []
for m in ['2026-02', '2026-03']:
    for head in ['cancel', 'material', 'dot']:
        x = pd.read_parquet(f'{OURS}/pred_{head}_{m}.parquet')[['flight_date', 'carrier', 'flight', 'origin', 'dest', 'dep_min', 'p']].rename(columns={'p': f'p_{head}'})
        x = x.set_index(['flight_date', 'carrier', 'flight', 'origin', 'dest', 'dep_min'])
        our.append((m, head, x))
O = None
for m in ['2026-02', '2026-03']:
    parts = [x for mm, h, x in our if mm == m]
    j = parts[0].join(parts[1:], how='outer'); O = j if O is None else pd.concat([O, j])
O = O.reset_index()
for c in ['carrier', 'flight', 'origin', 'dest']: O[c] = O[c].astype(str)
num = O.flight.str[len('XX'):].where(O.flight.str[:2] == O.carrier, O.flight.str[len(O.carrier.iloc[0]):])
num = [f[len(c):] for f, c in zip(O.flight, O.carrier)]
day = pd.to_datetime(O.flight_date).dt.strftime('%Y-%m-%d')
hhmm = [f'{d // 60:02d}{d % 60:02d}' for d in O.dep_min]
O['identity'] = [hashlib.sha256('|'.join([a, b, c, d, e, f]).encode()).hexdigest() for a, b, c, d, e, f in zip(day, O.carrier, num, O.origin, O.dest, hhmm)]
O = O.drop_duplicates('identity', keep=False)
res = {}
R = pd.read_parquet('data/raw_all.parquet', columns=['flight_date','carrier','flight_num','origin','dest','crs_dep_time','tail'],
                    filters=[('flight_date','>=',pd.Timestamp('2026-02-01')),('flight_date','<',pd.Timestamp('2026-04-01'))])
R['dm'] = (R.crs_dep_time.fillna(0)//100*60 + R.crs_dep_time.fillna(0)%100).astype(int)
R['identity'] = [hashlib.sha256('|'.join([a.strftime('%Y-%m-%d'), str(b), str(c), str(d), str(e), f'{m//60:02d}{m%60:02d}']).encode()).hexdigest()
                 for a,b,c,d,e,m in zip(R.flight_date, R.carrier, R.flight_num, R.origin, R.dest, R.dm)]
blank = set(R.identity[R['tail'].isna() | (R['tail'].astype(str).str.len() <= 1)])
for t, head in [('cancellation', 'cancel'), ('material_60', 'material')]:
    H = hz(t).merge(coh[['row', 'identity', 'date', 'carrier', 'origin', 'dest', 'hour']], on='row')
    M = H.merge(O[['identity', f'p_{head}', 'p_dot']], on='identity', how='left')
    cov = M[f'p_{head}'].notna().mean()
    M = M[M[f'p_{head}'].notna() & M.y.notna()].copy(); M['blank_tail'] = M.identity.isin(blank); M['p_ours'] = M[f'p_{head}']; M['p_mix'] = (M.p_ours.rank(pct=True) + M.p_hz.rank(pct=True)) / 2
    def score(df, col):
        y = df.y.to_numpy().astype(int); p = df[col].to_numpy()
        # Hamza's capacity rule: 10% of each day's scheduled flights reviewed
        cap = df.groupby('date')[col].rank(ascending=False, method='first') <= np.ceil(df.groupby('date')[col].transform('size') * 0.10)
        return {'auc': roc_auc_score(y, p) if 0 < y.sum() < len(y) else None, 'ap': average_precision_score(y, p),
                'brier': float(np.mean((p - y) ** 2)) if col != 'p_mix' else None,
                'caught_in_daily_top10': int((cap & (y == 1)).sum()), 'events': int(y.sum()), 'top10_hit_rate': float(y[cap.to_numpy()].mean())}
    r = {'matched_share': cov, 'flights': len(M), 'blank_tail_flights': int(M.blank_tail.sum()), 'blank_tail_events': int(M.y[M.blank_tail].sum()),
         'hamza': score(M, 'p_hz'), 'ours': score(M, 'p_ours'), 'rank_average': score(M, 'p_mix')}
    Mn = M[~M.blank_tail]
    r['no_blank'] = {'hamza': score(Mn, 'p_hz'), 'ours': score(Mn, 'p_ours'), 'rank_average': score(Mn, 'p_mix')}
    M = Mn
    rng = np.random.default_rng(0); days = M.date.unique(); diffs = []
    g = {d: M[M.date == d] for d in days}
    for _ in range(300):
        s = pd.concat([g[d] for d in rng.choice(days, len(days))])
        diffs.append(score(s, 'p_ours')['caught_in_daily_top10'] - score(s, 'p_hz')['caught_in_daily_top10'])
    r['ours_minus_hamza_caught_ci95'] = [float(np.percentile(diffs, 2.5)), float(np.percentile(diffs, 97.5))]
    for key in ['origin', 'carrier']:
        r['by_' + key] = {}
        for v, s in M.groupby(key):
            if s.y.sum() >= 30 and len(s) >= 500:
                r['by_' + key][v] = {'flights': len(s), 'events': int(s.y.sum()), 'auc_hamza': roc_auc_score(s.y, s.p_hz), 'auc_ours': roc_auc_score(s.y, s.p_ours)}
    M.to_parquet(f'{OUT}_{t}.parquet'); res[t] = r
    print(t, json.dumps({k: v for k, v in r.items() if not k.startswith('by_')}, default=float))
json.dump(res, open(OUT + '.json', 'w'), indent=1, default=float)
