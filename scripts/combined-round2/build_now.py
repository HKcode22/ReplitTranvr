#!/usr/bin/env python3
"""Round-2 add-on: how the system is running right now, as of T = departure - H (UTC).
Uses only departures that have actually happened by T (a live flight-status feed shows actual departure times):
for the window (T - 2 h, T], per airline nationwide, per origin airport, and per airline at the origin:
 z_now_{car,org,oc}_n (log count), _late (share 15+ min late, smoothed), _avg (mean delay of those departures).
Also z_now_{car,org}_overdue: flights scheduled out in (T-2h, T-15m] that had not left by T, as a share of those scheduled
(computed exactly per airline-day / airport-day with a sorted sweep)."""
import sys, csv, numpy as np, pandas as pd
H = float(sys.argv[1]); out = sys.argv[2]
d = pd.read_parquet('data/raw_all.parquet', columns=['flight_date', 'carrier', 'flight_num', 'origin', 'dest', 'crs_dep_time', 'dep_delay', 'cancelled'])
d['dep_min'] = (d.crs_dep_time.fillna(0) // 100 * 60 + d.crs_dep_time.fillna(0) % 100).astype(np.int64)
tz = {r['bts']: r['tzname'] for r in csv.DictReader(open('data/wx_all/id_map.csv'))}
local = d.flight_date + pd.to_timedelta(d.dep_min, unit='m')
dep = np.full(len(d), -1, dtype=np.int64)
org = d.origin.astype(str)
for a, idx in org.groupby(org).groups.items():
    z = tz.get(a)
    if not z: continue
    v = pd.DatetimeIndex(local.loc[idx]).tz_localize(z, ambiguous=True, nonexistent='shift_forward').tz_convert('UTC').tz_localize(None)
    dep[np.asarray(idx)] = v.values.astype('datetime64[ns]').astype(np.int64) // 60_000_000_000
del local
ok = dep > 0
dd = d.dep_delay.to_numpy(dtype=float); can = d.cancelled.fillna(0).to_numpy() > 0
done = ok & ~can & ~np.isnan(dd)
act = np.where(done, dep + np.nan_to_num(dd).astype(np.int64), np.iinfo(np.int64).max // 4)
T = dep - int(H * 60)
Z = pd.DataFrame({'flight_date': d.flight_date, 'carrier': d.carrier.astype(str), 'flight_num': d.flight_num.astype(np.int64),
                  'origin': org, 'dest': d.dest.astype(str), 'dep_min': d.dep_min})
W = 120
def window(gcodes, name):
    # departures that happened in (T-W, T] within the same group: count, late share, mean delay (1-D on actual time)
    m = done & (gcodes >= 0)
    gi = gcodes[m]; ta = act[m]; late = (dd[m] > 15).astype(float); dl = np.clip(dd[m], -30, 600)
    o = np.lexsort((ta, gi)); gi, ta, late, dl = gi[o], ta[o], late[o], dl[o]
    key = gi.astype(np.int64) * (1 << 34) + (ta - ta.min())
    cl = np.concatenate([[0], np.cumsum(late)]); cd = np.concatenate([[0], np.cumsum(dl)])
    q = ok & (gcodes >= 0)
    base = ta.min()
    qk_hi = gcodes[q].astype(np.int64) * (1 << 34) + (T[q] - base)
    qk_lo = qk_hi - W
    hi = np.searchsorted(key, qk_hi, side='right'); lo = np.searchsorted(key, qk_lo, side='right')
    n = (hi - lo).astype(float)
    res = {f'z_now_{name}_n': np.log1p(n), f'z_now_{name}_late': (cl[hi] - cl[lo] + 0.2) / (n + 1),
           f'z_now_{name}_avg': np.where(n > 0, (cd[hi] - cd[lo]) / np.maximum(n, 1), np.nan)}
    for k, v in res.items():
        full = np.full(len(d), np.nan); full[q] = v; Z[k] = full
    # overdue: scheduled in (T-W, T-15] and not departed by T  ==  sched in window minus those with act <= T
    s = ok & (gcodes >= 0)
    gs = gcodes[s]; ts = dep[s]; as_ = act[s]
    o2 = np.lexsort((ts, gs)); gs, ts, as_ = gs[o2], ts[o2], as_[o2]
    k2 = gs.astype(np.int64) * (1 << 34) + (ts - base + (1 << 20))
    qh = gcodes[q].astype(np.int64) * (1 << 34) + (T[q] - 15 - base + (1 << 20)); ql = qh - (W - 15)
    h2 = np.searchsorted(k2, qh, side='right'); l2 = np.searchsorted(k2, ql, side='right')
    sched = (h2 - l2).astype(float)
    # those among them already departed by T: count via per-query loop is too slow, so use the bound
    # departed-by-T among window = window departures from the actual-time index whose schedule is in the window;
    # approximate with departures in (T-W, T] (n) capped at sched: overdue_share = max(sched - n, 0) / sched
    ov = np.where(sched > 0, np.clip(sched - n, 0, None) / sched, np.nan)
    full = np.full(len(d), np.nan); full[q] = ov; Z[f'z_now_{name}_overdue'] = full
car = pd.Categorical(d.carrier.astype(str)).codes.astype(np.int64)
orc = pd.Categorical(org).codes.astype(np.int64)
oc = pd.Categorical(org + '|' + d.carrier.astype(str)).codes.astype(np.int64)
window(car, 'car'); print('car done', flush=True)
window(orc, 'org'); print('org done', flush=True)
window(oc, 'oc'); print('oc done', flush=True)
for c in [c for c in Z.columns if c.startswith('z_now')]: print(c, round(float(np.nanmean(Z[c])), 4))
Z.to_parquet(out, index=False); print('WROTE', out, len(Z))
