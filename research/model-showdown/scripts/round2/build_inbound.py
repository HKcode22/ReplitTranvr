#!/usr/bin/env python3
"""Round-2 add-on: the inbound plane's leg (the same tail's previous leg), as of T = departure - H (UTC).
Known live at T from the airline schedule plus a flight-status feed (AeroDataBox gives actual departure times):
 - z_in_turn: scheduled minutes between the inbound's scheduled arrival and this flight's scheduled departure
 - z_in_left: 1 if the inbound has actually departed by T, 0 if not yet (NaN when no inbound leg found)
 - z_in_depdelay: the inbound's departure delay, only if it departed by T
 - z_in_overdue: if the inbound was due out before T and has not left, minutes overdue at T (a floor on its delay)
 - z_in_late_vs_turn: best known inbound delay (actual, or overdue floor) minus the turn time
 - z_in_o_*: FAA program / storm state at the inbound's origin, taken from the inbound's own row (its T is earlier)
Inbound = same tail, previous scheduled departure within 20 h. Cancelled inbound legs count as not departed."""
import sys, os, csv, numpy as np, pandas as pd
H = float(sys.argv[1]); out = sys.argv[2]
d = pd.read_parquet('data/raw_all.parquet', columns=['flight_date', 'carrier', 'tail', 'flight_num', 'origin', 'dest',
                                                     'crs_dep_time', 'crs_elapsed', 'dep_delay', 'cancelled'])
d['dep_min'] = (d.crs_dep_time.fillna(0) // 100 * 60 + d.crs_dep_time.fillna(0) % 100).astype(np.int64)
tz = {r['bts']: r['tzname'] for r in csv.DictReader(open('data/wx_all/id_map.csv'))}
local = d.flight_date + pd.to_timedelta(d.dep_min, unit='m')
dep = np.full(len(d), np.iinfo(np.int64).min, dtype=np.int64)
org = d.origin.astype(str)
for a, idx in org.groupby(org).groups.items():
    z = tz.get(a)
    if not z: continue
    v = pd.DatetimeIndex(local.loc[idx]).tz_localize(z, ambiguous=True, nonexistent='shift_forward').tz_convert('UTC').tz_localize(None)
    dep[np.asarray(idx)] = v.values.astype('datetime64[ns]').astype(np.int64) // 60_000_000_000   # minutes since epoch
del local
ok = dep > -10**12
arr = dep + d.crs_elapsed.fillna(120).to_numpy().astype(np.int64)
T = dep - int(H * 60)
dd = d.dep_delay.to_numpy(dtype=float); can = d.cancelled.fillna(0).to_numpy() > 0
act = np.where(~can & ~np.isnan(dd), dep + np.nan_to_num(dd).astype(np.int64), np.iinfo(np.int64).max)  # actual departure (min)
tail = d['tail']
tc = pd.Series(pd.Categorical(tail.where(tail.notna() & (tail.astype(str).str.len() > 1)))).cat.codes.to_numpy()
order = np.lexsort((dep, tc))
tcs, deps = tc[order], dep[order]
prev = np.full(len(d), -1, dtype=np.int64)
same = (tcs[1:] == tcs[:-1]) & (tcs[1:] >= 0) & (deps[1:] - deps[:-1] <= 20 * 60) & (deps[1:] > deps[:-1]) & ok[order][1:] & ok[order][:-1]
prev[order[1:][same]] = order[:-1][same]
has = prev >= 0; j = np.where(has, prev, 0)
Z = pd.DataFrame({'flight_date': d.flight_date, 'carrier': d.carrier.astype(str), 'flight_num': d.flight_num.astype(np.int64),
                  'origin': org, 'dest': d.dest.astype(str), 'dep_min': d.dep_min})
nan = np.nan
turn = (dep - arr[j]).astype(float)
left = (act[j] <= T)
Z['z_in_turn'] = np.where(has, turn, nan)
Z['z_in_left'] = np.where(has, left.astype(float), nan)
Z['z_in_depdelay'] = np.where(has & left, dd[j], nan)
due = has & ~left & (dep[j] < T)
Z['z_in_overdue'] = np.where(has & ~left, np.where(due, (T - dep[j]).astype(float), 0.0), nan)
best = np.where(left, dd[j], np.where(due, (T - dep[j]).astype(float), 0.0))
Z['z_in_late_vs_turn'] = np.where(has, best - turn, nan)
print('inbound found', round(has.mean(), 4), 'left by T', round(np.nanmean(Z.z_in_left), 4), flush=True)
del d, tail, act
L = pd.read_parquet(f'feat/zx_live_{int(H)}h.parquet', columns=['flight_date', 'carrier', 'flight_num', 'origin', 'dest', 'dep_min',
                    'z_o_gs', 'z_o_gdp', 'z_o_dly', 'z_o_dly_avg', 'z_o_prog24', 'z_o_plan', 'z_o_spc', 'z_o_nws_svr', 'z_o_nws_winter', 'z_o_nws_trop'])
k = lambda F: pd.util.hash_pandas_object(F[['flight_date', 'carrier', 'flight_num', 'origin', 'dest', 'dep_min']], index=False).to_numpy()
kz = k(Z)
lk = pd.Series(np.arange(len(L)), index=k(L)); lk = lk[~lk.index.duplicated()]
pos = lk.reindex(kz[j]).fillna(-1).to_numpy().astype(np.int64)
for c in [c for c in L.columns if c.startswith('z_o_')]:
    v = L[c].to_numpy(dtype=float)
    Z['z_in_' + c[2:]] = np.where(has & (pos >= 0), v[np.maximum(pos, 0)], nan)
print('cols', [c for c in Z.columns if c.startswith('z_')], flush=True)
Z.to_parquet(out, index=False)
print('WROTE', out, len(Z))
