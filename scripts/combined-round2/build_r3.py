#!/usr/bin/env python3
"""Round-3 add-on inputs for horizon H (hours), all as of the prediction time.
A. z_cc_*: each airline's own record by delay cause (BTS cause codes): carrier-caused (crew, mechanical), late plane,
   air traffic system (NAS), and cancellations by code (A carrier, B weather, C NAS). Outcome days only once surely over
   (same lag rule as round 2). Per airline at the origin (28 d), airline nationwide (14 d), airline at origin in the same 4-hour band (56 d).
B. z_sp_*: spare-plane cover: the airline's share of its daily departures at the origin (hub share) and planes that start
   their day at the origin (base size), both as lagged 28-day averages, so the same at every horizon.
C. z_dc_*: demand against capacity: scheduled departures at the origin in the departure hour and the 3 hours before it,
   and scheduled arrivals at the destination in the arrival hour, each over that airport's usual busiest-hour actual count
   (lagged 28-day average of the daily peak hour).
Output feat/zx_r3_{H}h.parquet keyed like the other tables."""
import sys, numpy as np, pandas as pd
H = float(sys.argv[1]); out = sys.argv[2]
cols = ['flight_date', 'carrier', 'flight_num', 'origin', 'dest', 'crs_dep_time', 'crs_arr_time', 'crs_elapsed', 'dep_delay', 'arr_delay', 'cancelled', 'tail']
d = pd.read_parquet('data/raw_all.parquet', columns=cols)
K = ['flight_date', 'carrier', 'flight_num', 'origin', 'dest', 'dep_min']
d['dep_min'] = (d.crs_dep_time.fillna(0) // 100 * 60 + d.crs_dep_time.fillna(0) % 100).astype(np.int64)
c = pd.read_parquet('data/causes.parquet')
for x in (d, c):
    for k in ['carrier', 'origin', 'dest']: x[k] = x[k].astype(str)
pos = pd.Index(pd.util.hash_pandas_object(c[K], index=False)).get_indexer(pd.util.hash_pandas_object(d[K], index=False))
hit = pos >= 0; pp = np.where(hit, pos, 0)
def cv(col): v = c[col].to_numpy()[pp].astype(np.float32); v[~hit] = np.nan; return v
cd, ld, nd, wd = cv('CarrierDelay'), cv('LateAircraftDelay'), cv('NASDelay'), cv('WeatherDelay')
code = np.where(hit, c.ccode.to_numpy()[pp], ''); del c
print('cause match', hit.mean(), flush=True)
dep = d.dep_min.to_numpy(); asof = dep - H * 60
L = np.where(asof >= 0, 1, 2).astype(np.int32)
day0 = d.flight_date.min(); di = ((d.flight_date - day0).dt.days).to_numpy().astype(np.int32); N = di.max() + 1
kdi = (di + (dep + np.nan_to_num(d.crs_elapsed.to_numpy(), nan=180) + 180) // 1440).astype(np.int32)
canc = (d.cancelled.fillna(0) > 0).to_numpy()
one = np.ones(len(d), np.float32)
def roll(codes, vals, window, lag, outcome=True):
    codes = np.asarray(codes); ok = codes >= 0; Kc = codes.max() + 1; res = []
    dd = kdi if outcome else di
    for v in vals:
        M = np.zeros((Kc, N + 1), np.float32)
        np.add.at(M, (codes[ok], np.minimum(dd[ok], N - 1) + 1), v[ok])
        C = np.cumsum(M, axis=1); b = di - lag; a = b - window + 1
        s = C[np.maximum(codes, 0), np.clip(b, -1, N - 1) + 1] - C[np.maximum(codes, 0), np.clip(a, 0, N)]
        s[(b < 0) | (codes < 0)] = 0; res.append(s); del M, C
    return res
f = lambda a: np.nan_to_num(a, nan=0)
ev = {'carrier': (f(cd) >= 15).astype(np.float32), 'late': (f(ld) >= 15).astype(np.float32), 'nas': (f(nd) >= 15).astype(np.float32),
      'wx': (f(wd) >= 15).astype(np.float32), 'cancA': (canc & (code == 'A')).astype(np.float32),
      'cancB': (canc & (code == 'B')).astype(np.float32), 'cancC': (canc & (code == 'C')).astype(np.float32)}
Z = d[K].copy(); Z['flight_num'] = Z.flight_num.astype(np.int64)
car = pd.Categorical(d.carrier).codes.astype(np.int64); org = d.origin; dst = d.dest
co = pd.Categorical(d.carrier + '|' + org).codes.astype(np.int64)
band = (dep // 240).astype(str)
coh = pd.Categorical(d.carrier + '|' + org + '|' + band).codes.astype(np.int64)
for name, codes, win, keys in [('co28', co, 28, list(ev)), ('car14', car, 14, list(ev)), ('coh56', coh, 56, ['carrier', 'late', 'cancA'])]:
    r = roll(codes, [one] + [ev[k] for k in keys], win, L)
    n = r[0]
    for k, s in zip(keys, r[1:]):
        prior = float(ev[k].mean())
        Z[f'z_cc_{name}_{k}'] = ((s + 20 * prior) / (n + 20)).astype(np.float32)
    Z[f'z_cc_{name}_n'] = np.log1p(n).astype(np.float32)
    print(name, 'done', flush=True)
# B. spare-plane cover (schedule-based, lagged 28-day averages)
tc = pd.Series(pd.Categorical(d['tail'].astype(str).where(d['tail'].notna()))).cat.codes.to_numpy().copy()
tc[d['tail'].astype(str).str.len().to_numpy() <= 1] = -1
o_ = np.lexsort((dep, di, tc)); ts_, ds_ = tc[o_], di[o_]
st = np.ones(len(o_), bool); st[1:] = (ts_[1:] != ts_[:-1]) | (ds_[1:] != ds_[:-1])
first = np.zeros(len(d), bool); first[o_[st]] = True; first &= tc >= 0
cday = pd.Categorical(d.carrier).codes.astype(np.int64)
ncar = roll(cday, [one], 28, L, outcome=False)[0]
nco, nbase = roll(co, [one, first.astype(np.float32)], 28, L, outcome=False)
Z['z_sp_hub_share'] = (nco / np.maximum(ncar, 1)).astype(np.float32)
Z['z_sp_base_planes'] = (nbase / 28).astype(np.float32)
Z['z_sp_daily_deps'] = (nco / 28).astype(np.float32)
print('spare done', flush=True)
# C. demand vs capacity
hr = (dep // 60).astype(np.int64)
arr_min = (d.crs_arr_time.fillna(0) // 100 * 60 + d.crs_arr_time.fillna(0) % 100).astype(np.int64).to_numpy(); ahr = arr_min // 60
oc = pd.Categorical(org).codes.astype(np.int64); dcode = pd.Categorical(dst, categories=pd.Categorical(org).categories).codes.astype(np.int64)
def sched_count(acode, hour):   # scheduled count per airport-day-hour (known from the timetable)
    key = (acode * (N + 1) + di) * 24 + np.clip(hour, 0, 23)
    u, inv, cnt = np.unique(key, return_inverse=True, return_counts=True)
    return key, pd.Series(cnt, index=u)
kd, sd = sched_count(oc, hr); ka, sa = sched_count(dcode, ahr)
dep_now = sd.reindex(kd).to_numpy()
prev3 = sum(sd.reindex(kd - h).fillna(0).to_numpy() for h in (1, 2, 3))
arr_now = sa.reindex(ka).to_numpy()
# usual busiest-hour actual count per airport-day (outcome, lagged)
ok = ~canc & ~np.isnan(d.dep_delay.to_numpy())
ahd = np.clip((dep + np.nan_to_num(d.dep_delay.to_numpy())) // 60, 0, 23).astype(np.int64)
pk = pd.Series(1, index=pd.MultiIndex.from_arrays([oc[ok], di[ok], ahd[ok]])).groupby(level=[0, 1, 2]).sum().groupby(level=[0, 1]).max()
okA = ~canc & ~np.isnan(d.arr_delay.to_numpy())
aha = np.clip((arr_min + np.nan_to_num(d.arr_delay.to_numpy())) // 60, 0, 23).astype(np.int64)
pa = pd.Series(1, index=pd.MultiIndex.from_arrays([dcode[okA], di[okA], aha[okA]])).groupby(level=[0, 1, 2]).sum().groupby(level=[0, 1]).max()
def peak28(pkser, acode):
    A = acode.max() + 1; M = np.zeros((A, N + 1), np.float32); Mn = np.zeros((A, N + 1), np.float32)
    a_, dd_ = pkser.index.get_level_values(0).to_numpy(), pkser.index.get_level_values(1).to_numpy()
    m = a_ >= 0
    np.add.at(M, (a_[m], np.minimum(dd_[m] + 1, N - 1) + 1), pkser.to_numpy()[m].astype(np.float32))   # a day's peak is known the next day
    np.add.at(Mn, (a_[m], np.minimum(dd_[m] + 1, N - 1) + 1), 1)
    C = np.cumsum(M, axis=1); Cn = np.cumsum(Mn, axis=1)
    b = di - L; a = b - 27
    g = lambda X: X[np.maximum(acode, 0), np.clip(b, -1, N - 1) + 1] - X[np.maximum(acode, 0), np.clip(a, 0, N)]
    s, n = g(C), g(Cn); v = np.where(n > 0, s / np.maximum(n, 1), np.nan); v[acode < 0] = np.nan; return v
cap_d = peak28(pk, oc); cap_a = peak28(pa, dcode)
Z['z_dc_dep_ratio'] = (dep_now / cap_d).astype(np.float32)
Z['z_dc_prev3_ratio'] = (prev3 / (3 * cap_d)).astype(np.float32)
Z['z_dc_arr_ratio'] = (arr_now / cap_a).astype(np.float32)
Z['z_dc_dep_cap'] = cap_d.astype(np.float32); Z['z_dc_arr_cap'] = cap_a.astype(np.float32)
for k in [c_ for c_ in Z.columns if c_.startswith('z_')]: print(k, round(float(np.nanmean(Z[k])), 4))
Z.to_parquet(out, index=False); print('WROTE', out, len(Z))
