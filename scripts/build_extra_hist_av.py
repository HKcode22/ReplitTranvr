#!/usr/bin/env python3
"""Dec 30 availability-lag copy of build_extra_hist.py (run from the training folder).
Round-2 add-on inputs from history, plane registry and the timetable, for one horizon H (hours).
Every outcome-based input uses only days that are fully over by the prediction time:
lag L = 1 day when the prediction time falls on the flight's own local date, else 2 days.
Output: feat/zx_hist_{H}h.parquet keyed by flight_date, carrier, flight_num, origin, dest, dep_min."""
import sys, numpy as np, pandas as pd
H = float(sys.argv[1]); out = sys.argv[2]
d = pd.read_parquet('data/raw_all.parquet')
d['dep_min'] = (d.crs_dep_time.fillna(0) // 100 * 60 + d.crs_dep_time.fillna(0) % 100).astype(np.int32)
d['arr_min'] = (d.crs_arr_time.fillna(0) // 100 * 60 + d.crs_arr_time.fillna(0) % 100).astype(np.int32)
asof = d.dep_min.to_numpy() - H * 60
L_old = np.where(asof >= 0, 1, 2).astype(np.int32)
# Dec 30 (availability lag): yesterday counts only once the live national record for it is final, 120 min after
# the west coast's midnight (10:00 UTC in winter); before then the outcome rollups use the day before (L=2).
def pacific_offsets():
    """Each origin's clock offset from Pacific time (minutes), by month, from the feature table's tzdiff
    (dest minus origin) on flights to west-coast airports, then one hop through hubs."""
    w = pd.read_parquet('feat/wx2_6h.parquet', columns=['flight_date', 'origin', 'dest', 'tzdiff'])
    w['m'] = pd.to_datetime(w.flight_date).dt.month
    pt = {'LAX', 'SFO', 'SEA', 'SAN', 'LAS', 'PDX', 'OAK', 'SJC', 'SMF', 'BUR', 'ONT', 'SNA'}
    rel = w[w.dest.isin(pt)].groupby(['origin', 'm']).tzdiff.median().mul(-1).to_dict()
    hub = w[w.dest.isin(['DFW', 'ORD', 'ATL', 'DEN', 'CLT', 'IAH', 'MSP', 'DTW', 'PHX', 'SLC', 'SEA', 'ANC', 'HNL'])]
    for (o, d_, m), t in hub.groupby(['origin', 'dest', 'm']).tzdiff.median().items():
        if (o, m) not in rel and (d_, m) in rel: rel[(o, m)] = rel[(d_, m)] - t
    r = pd.Series(rel).rename('rel_pt_min'); r.index.names = ['origin', 'm']
    return r.reset_index()
r = pacific_offsets(); d['_m'] = d.flight_date.dt.month
rel = d[['origin', '_m']].merge(r.rename(columns={'m': '_m'}), how='left', on=['origin', '_m']).rel_pt_min
rel = rel.fillna(d[['origin']].merge(r.groupby('origin').rel_pt_min.median().reset_index(), how='left').rel_pt_min).fillna(120).to_numpy()
A = 120 + rel
L = np.where(asof >= np.maximum(A, 0), 1, 2).astype(np.int32)
print('rows with L changed 1->2:', float(((L_old == 1) & (L == 2)).mean()))
day0 = d.flight_date.min(); di = ((d.flight_date - day0).dt.days).to_numpy().astype(np.int32); N = di.max() + 1
canc = (d.cancelled.fillna(0) > 0).to_numpy().astype(np.float32); dis = d.dis.to_numpy().astype(np.float32)
one = np.ones(len(d), np.float32)
kdi = (di + (d.dep_min.to_numpy() + np.nan_to_num(d.crs_elapsed.to_numpy(), nan=180) + 180) // 1440).astype(np.int32)  # day the outcome is surely known

def roll(codes, vals, window, lag, mask=None, outcome=True):
    """sum of vals over days [day-lag-window+1, day-lag] for the row's key, using a dense key x day cumulative table"""
    codes = np.asarray(codes); ok = codes >= 0 if mask is None else (codes >= 0) & mask
    K = codes.max() + 1; res = []
    for v in vals:
        M = np.zeros((K, N + 1), np.float32)
        dd = kdi if outcome else di
        np.add.at(M, (codes[ok], np.minimum(dd[ok], N - 1) + 1), v[ok])
        C = np.cumsum(M, axis=1)
        b = di - lag; a = b - window + 1
        bb = np.clip(b, -1, N - 1) + 1; aa = np.clip(a, 0, N)
        s = C[np.maximum(codes, 0), bb] - C[np.maximum(codes, 0), aa]
        s[(b < 0) | (codes < 0)] = 0
        res.append(s); del M, C
    return res

Z = pd.DataFrame({'flight_date': d.flight_date, 'carrier': d.carrier.astype(str), 'flight_num': d.flight_num.astype(np.int64),
                  'origin': d.origin.astype(str), 'dest': d.dest.astype(str), 'dep_min': d.dep_min.astype(np.int64)})
# ---- plane: this tail's record over the past 30 days, and plane facts from the FAA registry
tail = d['tail'].astype(str).where(d['tail'].notna(), None)
tc = pd.Series(pd.Categorical(tail)).cat.codes.to_numpy()
n, b, c = roll(tc, [one, dis, canc], 30, L)
Z['z_tail30_rate'] = (b + 2) / (n + 10); Z['z_tail30_canc'] = (c + 0.2) / (n + 10); Z['z_tail30_n'] = np.log1p(n)
n7, b7 = roll(tc, [one, dis], 7, L)
Z['z_tail7_rate'] = (b7 + 1) / (n7 + 5)
for c_ in ['z_tail30_rate', 'z_tail30_canc', 'z_tail30_n', 'z_tail7_rate']: Z.loc[tc < 0, c_] = np.nan
t = pd.read_parquet('data/faa/tails.parquet').drop_duplicates('tail').set_index('tail')
m = pd.DataFrame({'tail': tail}).join(t, on='tail')
yr = d.flight_date.dt.year.to_numpy()
Z['z_seats'] = m.seats.to_numpy(np.float32); Z['z_age'] = (yr - m.year.to_numpy(np.float64)).astype(np.float32)
Z.loc[(Z.z_age < 0) | (Z.z_age > 60), 'z_age'] = np.nan
Z['z_eng'] = pd.to_numeric(m.eng, errors='coerce').to_numpy(np.float32)
mfr = m.mfr.fillna('').str.upper()
Z['z_mfr'] = np.select([mfr.str.contains('BOEING'), mfr.str.contains('AIRBUS'), mfr.str.contains('EMBRAER'),
                        mfr.str.contains('BOMBARDIER|CANADAIR|MITSUBISHI'), mfr.str.contains('MCDONNELL|DOUGLAS')], [1, 2, 3, 4, 5], 0).astype(np.float32)
Z.loc[m.mfr.isna().to_numpy(), 'z_mfr'] = np.nan
model = (m.mfr.fillna('?').str.strip() + '|' + m.model.fillna('?').str.strip())
top = model.value_counts().index[:80]
Z['z_model'] = pd.Categorical(model.where(model.isin(top), 'other'), categories=list(top) + ['other']).codes.astype(np.float32)
Z.loc[m.mfr.isna().to_numpy(), 'z_model'] = np.nan
# the model's own record for this airline over 60 days (as of the lag day)
cm = pd.Series(pd.Categorical(d.carrier.astype(str) + '|' + model)).cat.codes.to_numpy()
n, b, c = roll(np.where(m.mfr.isna().to_numpy(), -1, cm), [one, dis, canc], 60, L)
Z['z_type60_rate'] = np.where(n > 0, (b + 2) / (n + 10), np.nan); Z['z_type60_canc'] = np.where(n > 0, (c + 0.2) / (n + 10), np.nan)
# ---- the plane this flight number usually gets (past 28 days up to 2 days back): usable at 24 h, when the tail is not firm
fk = pd.Series(pd.Categorical(d.carrier.astype(str) + '|' + d.flight_num.astype(str) + '|' + d.origin.astype(str))).cat.codes.to_numpy()
L2 = np.full(len(d), 2, np.int32)
for nm, v in [('seats', Z.z_seats.to_numpy()), ('age', Z.z_age.to_numpy()), ('type60', Z.z_type60_rate.to_numpy())]:
    okv = ~np.isnan(v)
    n_, s_ = roll(fk, [okv.astype(np.float32), np.nan_to_num(v).astype(np.float32)], 28, L2, outcome=False)
    Z[f'z_ftyp_{nm}'] = np.where(n_ > 0, s_ / np.maximum(n_, 1), np.nan)
# ---- the plane's evening before (only when the prediction time is on the flight's own day)
s = pd.DataFrame({'tc': tc, 'di': di, 'arr': d.arr_min.to_numpy(), 'ad': d.arr_delay.to_numpy(), 'cn': canc, 'dep': d.dep_min.to_numpy(),
                  'land': d.dep_min.to_numpy() + np.nan_to_num(d.crs_elapsed.to_numpy(), nan=180)})
s = s[s.tc >= 0]
g = s.sort_values(['tc', 'di', 'dep']).groupby(['tc', 'di'])
last = g.tail(1).set_index(['tc', 'di'])
legs = g.size(); cn = g.cn.max()
key = pd.MultiIndex.from_arrays([tc, di - 1])
la = last.reindex(key)
pe = np.asarray(L_old == 1) & ((la.land.to_numpy() - 1440 + 180) <= asof)   # last leg surely landed before T
Z['z_prev_last_arrdelay'] = np.where(pe, np.clip(la.ad.to_numpy(), -60, 300), np.nan)
Z['z_prev_last_arr_late'] = np.where(pe & la.arr.notna().to_numpy(), ((la.arr.to_numpy() >= 1380) | (la.arr.to_numpy() < 180)).astype(float), np.nan)
Z['z_prev_legs'] = np.where(pe, legs.reindex(key).to_numpy(), np.nan)
Z['z_prev_any_canc'] = np.where(pe, cn.reindex(key).to_numpy(), np.nan)
Z['z_legs_today'] = legs.reindex(pd.MultiIndex.from_arrays([tc, di])).to_numpy()   # tail's schedule for the day (known from the airline at 2/6 h)
# ---- airline and airports: the last full day(s) before the prediction time
cc = pd.Series(pd.Categorical(d.carrier.astype(str))).cat.codes.to_numpy()
for w, nm in [(1, 'd1'), (3, 'd3')]:
    n, b, c = roll(cc, [one, dis, canc], w, L)
    Z[f'z_car_{nm}_rate'] = (b + 2) / (n + 10); Z[f'z_car_{nm}_canc'] = (c + 0.2) / (n + 10)
oc = pd.Series(pd.Categorical(d.origin.astype(str))).cat.codes.to_numpy()
n, b, c = roll(oc, [one, dis, canc], 1, L); Z['z_org_d1_rate'] = (b + 2) / (n + 10); Z['z_org_d1_canc'] = (c + 0.2) / (n + 10)
dc = pd.Series(pd.Categorical(d.dest.astype(str), categories=pd.Categorical(d.origin.astype(str)).categories)).cat.codes.to_numpy()
n, b, c = roll(dc, [one, dis, canc], 1, L); Z['z_dst_d1_rate'] = (b + 2) / (n + 10); Z['z_dst_d1_canc'] = (c + 0.2) / (n + 10)
occ = pd.Series(pd.Categorical(d.origin.astype(str) + '|' + d.carrier.astype(str))).cat.codes.to_numpy()
n, b, c = roll(occ, [one, dis, canc], 1, L); Z['z_orgcar_d1_rate'] = (b + 2) / (n + 10); Z['z_orgcar_d1_canc'] = (c + 0.2) / (n + 10)
# ---- airline schedule padding: scheduled block time vs the typical actual block time on this route and airline (60 days)
rc = pd.Series(pd.Categorical(d.carrier.astype(str) + '|' + d.origin.astype(str) + '|' + d.dest.astype(str))).cat.codes.to_numpy()
ae = d.act_elapsed.to_numpy(); okae = ~np.isnan(ae)
n, sm = roll(rc, [okae.astype(np.float32), np.nan_to_num(ae).astype(np.float32)], 60, L)
mean_ae = np.where(n >= 5, sm / np.maximum(n, 1), np.nan)
Z['z_pad'] = d.crs_elapsed.to_numpy() - mean_ae
Z['z_pad_ratio'] = d.crs_elapsed.to_numpy() / mean_ae
to = d.taxi_out.to_numpy(); okto = ~np.isnan(to)
n, sm = roll(oc, [okto.astype(np.float32), np.nan_to_num(to).astype(np.float32)], 30, L)
Z['z_org_taxiout30'] = np.where(n > 0, sm / np.maximum(n, 1), np.nan)
# ---- busier than usual (timetable only, known ahead): this hour and day vs the same weekday-hour over the prior 4 weeks
hr = (d.dep_min // 60).to_numpy(); ahr = (d.arr_min // 60).to_numpy() % 24
def vs_typ(keycodes, hours):
    k = pd.DataFrame({'k': keycodes, 'di': di, 'h': hours})
    cnt = k.groupby(['k', 'di', 'h']).size()
    cur = cnt.reindex(pd.MultiIndex.from_arrays([keycodes, di, hours])).to_numpy()
    prev = np.zeros(len(k))
    for w in (7, 14, 21, 28):
        prev += np.nan_to_num(cnt.reindex(pd.MultiIndex.from_arrays([keycodes, di - w, hours])).to_numpy())
    return np.where(di >= 28, cur / np.maximum(prev / 4, 1), np.nan)
Z['z_org_hour_vs_typ'] = vs_typ(oc, hr)
Z['z_dst_arrhour_vs_typ'] = vs_typ(dc, ahr)
Z['z_org_day_vs_typ'] = vs_typ(oc, np.zeros(len(d), int))
Z['z_car_day_vs_typ'] = vs_typ(cc, np.zeros(len(d), int))
for c_ in Z.columns:
    if c_.startswith('z_'): Z[c_] = Z[c_].astype(np.float32)
Z = Z.drop_duplicates(['flight_date', 'carrier', 'flight_num', 'origin', 'dest', 'dep_min'], keep='last')
Z.to_parquet(out, index=False); print('wrote', out, Z.shape)
print(Z.filter(like='z_').describe().T[['count', 'mean', 'min', 'max']].to_string())
