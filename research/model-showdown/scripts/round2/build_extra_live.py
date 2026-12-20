#!/usr/bin/env python3
"""Round-2 add-on inputs from FAA traffic programs and NWS products, as of the prediction time T = departure - H (UTC).
FAA advisories count only once sent (their signature time <= T). NWS watches/warnings count only once their event
start <= T (a conservative stand-in for the product's send time). SPC outlooks count only once issued (product time <= T).
Output: feat/zx_live_{H}h.parquet keyed like the feature tables."""
import sys, json, csv, glob, numpy as np, pandas as pd
H = float(sys.argv[1]); out = sys.argv[2]
d = pd.read_parquet('data/raw_all.parquet', columns=['flight_date', 'carrier', 'flight_num', 'origin', 'dest', 'crs_dep_time', 'crs_elapsed'])
import os
if os.environ.get('MONTHS'): d = d[d.flight_date.dt.strftime('%Y-%m').isin(os.environ['MONTHS'].split(','))].reset_index(drop=True)
d['dep_min'] = (d.crs_dep_time.fillna(0) // 100 * 60 + d.crs_dep_time.fillna(0) % 100).astype(np.int64)
tz = {r['bts']: r['tzname'] for r in csv.DictReader(open('data/wx_all/id_map.csv'))}
local = d.flight_date + pd.to_timedelta(d.dep_min, unit='m')
dep = pd.Series(pd.NaT, index=d.index, dtype='datetime64[ns]')
org = d.origin.astype(str)
for a, idx in org.groupby(org).groups.items():
    z = tz.get(a)
    if not z: continue
    v = pd.DatetimeIndex(local.loc[idx]).tz_localize(z, ambiguous=True, nonexistent='shift_forward').tz_convert('UTC').tz_localize(None)
    dep.loc[idx] = v.values
arr = dep + pd.to_timedelta(d.crs_elapsed.fillna(120), unit='m')
T = dep - pd.Timedelta(hours=H)
ns = lambda s: s.values.astype('datetime64[ns]').astype(np.int64)
Tn, depn, arrn = ns(T), ns(dep), ns(arr)
HR = 3600 * 10**9
Z = pd.DataFrame({'flight_date': d.flight_date, 'carrier': d.carrier.astype(str), 'flight_num': d.flight_num.astype(np.int64),
                  'origin': org, 'dest': d.dest.astype(str), 'dep_min': d.dep_min})
apt = {'o': org.to_numpy(), 'd': d.dest.astype(str).to_numpy()}
tgt = {'o': depn, 'd': arrn}
# ---------------- FAA programs
E = pd.read_parquet('data/faa_events.parquet')
for c in ['sig', 'start', 'end']: E[c] = pd.to_datetime(E[c]).values.astype('datetime64[ns]').astype(np.int64)
E.loc[E.start < 0, 'start'] = E.sig; E.loc[E.end < 0, 'end'] = E.start + 3 * HR
E['fam2'] = E.fam.replace({'ARR': 'DLY', 'SCH': 'DLY', 'AFP': 'GDP', 'CTOP': 'GDP'})
for side in ['o', 'd']:
    A, X = apt[side], tgt[side]
    for fam in ['GS', 'GDP', 'DLY']:
        X = depn if fam == 'GS' else tgt[side]   # a ground stop at either end holds the flight at its departure time
        e = E[E.fam2 == fam].sort_values('sig')
        val = np.zeros(len(d), np.float32); avg = np.full(len(d), np.nan, np.float32); age = np.full(len(d), 48, np.float32)
        stf = np.zeros(len(d), np.float32)
        for a, g in e.groupby('apt'):
            rows = np.flatnonzero(A == a)
            if not len(rows): continue
            sg = g.sig.to_numpy(); k = np.searchsorted(sg, Tn[rows], side='right') - 1
            ok = k >= 0; r, kk = rows[ok], k[ok]
            kind = g.kind.to_numpy()[kk]; st = g.start.to_numpy()[kk]; en = g.end.to_numpy()[kk]
            cover = (st - HR <= X[r]) & (X[r] <= en + (HR if fam == 'GS' else 0))
            v = np.where(kind == 'cnx', 0, np.where(cover, np.where(kind == 'prop', 0.5, 1.0), 0))
            val[r] = v; avg[r] = np.where(v > 0, g.avg.to_numpy()[kk], np.nan); stf[r] = np.where(v > 0, g.staff.to_numpy()[kk], 0)
            age[r] = np.minimum((Tn[r] - sg[kk]) / HR, 48)
        Z[f'z_{side}_{fam.lower()}'] = val; Z[f'z_{side}_{fam.lower()}_avg'] = avg; Z[f'z_{side}_{fam.lower()}_age'] = age
        if fam != 'DLY': Z[f'z_{side}_{fam.lower()}_staff'] = stf
    # program advisories for this airport in the 24 h before T (any kind): a trouble-prone day
    e = E[E.fam2.isin(['GS', 'GDP'])].sort_values('sig'); cnt = np.zeros(len(d), np.float32)
    for a, g in e.groupby('apt'):
        rows = np.flatnonzero(A == a)
        if not len(rows): continue
        sg = g.sig.to_numpy(); cnt[rows] = np.searchsorted(sg, Tn[rows], 'right') - np.searchsorted(sg, Tn[rows] - 24 * HR, 'left')
    Z[f'z_{side}_prog24'] = cnt
# nationwide: GS/GDP advisories sent in the 3 h before T
sg = np.sort(E[E.fam2.isin(['GS', 'GDP'])].sig.to_numpy())
Z['z_nas_prog3h'] = (np.searchsorted(sg, Tn, 'right') - np.searchsorted(sg, Tn - 3 * HR, 'left')).astype(np.float32)
# morning operations plan: latest plan sent <= T and within 18 h; 3 = program expected, 2 = possible, 1 = named as a constraint
P = pd.read_parquet('data/faa_plans.parquet'); P['sig'] = pd.to_datetime(P.sig).values.astype('datetime64[ns]').astype(np.int64)
plan_times = np.sort(P.sig.unique())
k = np.searchsorted(plan_times, Tn, 'right') - 1
latest = np.where(k >= 0, plan_times[np.maximum(k, 0)], -1); fresh = (k >= 0) & (Tn - latest <= 18 * HR)
lv = P.assign(l=P.lvl + 1).groupby(['sig', 'apt']).l.max()
for side in ['o', 'd']:
    key = pd.MultiIndex.from_arrays([latest, apt[side]])
    v = lv.reindex(key).to_numpy(); Z[f'z_{side}_plan'] = np.where(fresh, np.nan_to_num(v), np.nan).astype(np.float32)
# ---------------- NWS: SPC convective outlooks and watches/warnings by airport point
TH = {'TSTM': 1, 'MRGL': 2, 'SLGT': 3, 'ENH': 4, 'MDT': 5, 'HIGH': 6}
CAT = {'winter': ['WS', 'BZ', 'IS', 'WW', 'LE', 'ZR', 'WC'], 'wind': ['HW', 'WI', 'EW'], 'fog': ['FG', 'ZF'],
       'trop': ['HU', 'TR', 'SS', 'HI', 'TI'], 'svr': ['SV', 'TO'], 'flood': ['FF', 'FA'], 'heat': ['EH', 'HT', 'XH']}
LV = {'W': 3, 'A': 2, 'Y': 1, 'S': 1}
t0 = np.datetime64('2024-12-01').astype('datetime64[ns]').astype(np.int64)
feats = {f'z_{s}_spc': np.zeros(len(d), np.float32) for s in 'od'}
for s in 'od':
    for c in CAT: feats[f'z_{s}_nws_{c}'] = np.zeros(len(d), np.float32)
P2 = lambda x: pd.to_datetime(x).tz_localize(None).values.astype('datetime64[ns]').astype(np.int64) if len(x) else np.array([], np.int64)
for f in sorted(glob.glob('data/nws/*.json')):
    a = f.split('/')[-1][:-5]; j = json.load(open(f))
    for s in 'od':
        rows = np.flatnonzero(apt[s] == a)
        if not len(rows): continue
        X = tgt[s][rows]; Tr = Tn[rows]
        best = np.zeros(len(rows), np.float32)
        for day in (1, 2, 3):
            L = [o for o in (j.get(f'spc{day}') or []) if o['utc_expire'] >= '2024-12-01']
            if not L: continue
            iss = P2([o['utc_issue'] for o in L]); exp = P2([o['utc_expire'] for o in L]); pis = P2([o['utc_product_issue'] for o in L])
            th = np.array([TH.get(o['threshold'], 0) for o in L], np.float32)
            for q in range(len(L)):
                m = (X >= iss[q]) & (X < exp[q]) & (Tr >= pis[q])
                if m.any(): best[m] = np.maximum(best[m], th[q])
        feats[f'z_{s}_spc'][rows] = best
        V = [e for e in (j.get('vtec') or []) if e['issue'] and e['expire']]
        if not V: continue
        iss = P2([e['issue'] for e in V]); exp = P2([e['expire'] for e in V])
        for c, ph in CAT.items():
            out_ = np.zeros(len(rows), np.float32)
            for q, e in enumerate(V):
                if e['phenomena'] not in ph: continue
                m = (Tr >= iss[q]) & (iss[q] <= X + HR) & (exp[q] >= X - HR)
                if m.any(): out_[m] = np.maximum(out_[m], LV.get(e['significance'], 1))
            feats[f'z_{s}_nws_{c}'][rows] = out_
for k_, v in feats.items(): Z[k_] = v
Z = Z.drop_duplicates(['flight_date', 'carrier', 'flight_num', 'origin', 'dest', 'dep_min'], keep='last')
Z.to_parquet(out, index=False); print('wrote', out, Z.shape)
print(Z.filter(like='z_').describe().T[['count', 'mean', 'max']].to_string())
