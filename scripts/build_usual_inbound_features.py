#!/usr/bin/env python3
"""Training inputs "usual inbound" (ui*) for the 2 h model, from public BTS on-time data.

Same definitions as server/live/usual-inbound.mjs (feed side); parity checked on 1,500 Oct 2025
flights (all 17 inputs equal). For flight X at
T = scheduled departure - H hours (default 2):

  Pairs: over the 28 local days before X's date, each time a plane flew leg A then
  X's flight number from X's origin (same operating carrier, A lands at X's origin,
  A leaves < 24 h before X), count A's (flight number, origin). Rank by counts on the
  same weekday as X's date; if none, by all counts. share = count / total of that ranking.

  For the top-2 inbound flights, today's copy Y = same carrier, that number, from that
  origin, into X's origin, scheduled to land 0-20 h before X leaves (latest such):
    ui{k}_share  share of that inbound (NaN when X has no pairing history)
    ui{k}_found  1 if today's copy exists, else 0
    ui{k}_left   1 if Y has left by T (a cancelled Y counts as not left: when the
                 cancel was known is not in the data, so live ignores cancel status too)
    ui{k}_dly    minutes: Y's departure delay if left, else max(0, T - Y's scheduled
                 departure); NaN if not found
    ui{k}_slack  minutes: X's scheduled departure - (Y's scheduled arrival + max(0, delay)),
                 only if Y left; else NaN
  Pool, the carrier's flights into X's origin scheduled to land 30-240 min before X leaves:
    uip_n, uip_n_left, uip_mean_dly, uip_max_dly, uip_min_slack (min over the pool of
    X sched dep - (arrival sched + max(0, delay so far))), uip_n_tight (slack < 30 min);
    NaN aggregates when the pool is empty.
  ui_has_pairs  1 if X has any pairing history, else 0

Departure "left" uses BTS DepTime (gate out); live uses the provider's departure time.
Output parquet keyed like feat/zx_hist_*: flight_date, carrier, flight_num, origin, dest,
dep_min (operating carrier and number = Reporting_Airline + Flight_Number_Reporting_Airline),
plus mkt_carrier, mkt_flight_num for an alternative join.

Usage: python3 -I scripts/build_usual_inbound_features.py <prev month csv> <month csv> <out.parquet> [H]
"""
import csv, sys, re, bisect, collections, datetime as dt, math
from zoneinfo import ZoneInfo
import pandas as pd, numpy as np

import os
# Airport time zones: a text file with lines like `  ORD: "America/Chicago",` (for example the rules
# engine's generated airport-tz table). Required: set AIRPORT_TZ_FILE.
TZ_FILE = os.environ.get("AIRPORT_TZ_FILE")
if not TZ_FILE: sys.exit("set AIRPORT_TZ_FILE to an airport time-zone table")
TZ = {}
for line in open(TZ_FILE):
    m = re.match(r'\s+([A-Z0-9]{3}): "([^"]+)"', line)
    if m: TZ[m.group(1)] = ZoneInfo(m.group(2))
NAN = float("nan")

def utc_min(date, hhmm, ap):
    if hhmm in ("", None) or ap not in TZ: return None
    v = int(float(hhmm))
    if v == 2400: v = 0; date = date + dt.timedelta(days=1)
    t = dt.datetime(date.year, date.month, date.day, v // 100, v % 100, tzinfo=TZ[ap])
    return t.astimezone(dt.timezone.utc).timestamp() / 60.0

def load(paths):
    R = []
    for p in paths:
        with open(p, newline="") as f:
            for r in csv.DictReader(f):
                d = dt.date.fromisoformat(r["FlightDate"]); o, de = r["Origin"], r["Dest"]
                sdep = utc_min(d, r["CRSDepTime"], o)
                if sdep is None: continue
                sarr = utc_min(d, r["CRSArrTime"], de)
                if sarr is not None:
                    while sarr < sdep: sarr += 1440
                canc = r["Cancelled"] == "1.00"
                adep = None
                if not canc and r["DepTime"]:
                    adep = utc_min(d, r["DepTime"], o)
                    if adep is not None:
                        while adep < sdep - 720: adep += 1440
                        while adep > sdep + 2880: adep -= 1440
                crs = int(float(r["CRSDepTime"])) if r["CRSDepTime"] else 0
                R.append((r["Reporting_Airline"], r["Flight_Number_Reporting_Airline"], o, de, d, sdep, sarr, adep,
                          r["Tail_Number"].strip(), canc, r.get("IATA_Code_Marketing_Airline", ""),
                          r.get("Flight_Number_Marketing_Airline", ""), (crs // 100) * 60 + crs % 100))
    return R

C, N, O, DE, D, SDEP, SARR, ADEP, TAIL, CANC, MC, MN, DEPMIN = range(13)

def main():
    prev, cur, out = sys.argv[1], sys.argv[2], sys.argv[3]
    H = float(sys.argv[4]) if len(sys.argv) > 4 else 2.0
    rows = load([prev, cur])
    with open(cur, newline="") as f:
        first = dt.date.fromisoformat(next(csv.DictReader(f))["FlightDate"])
    month = (first.year, first.month)
    # plane sequences -> inbound pairs per target local date
    by_tail = collections.defaultdict(list)
    for i, r in enumerate(rows):
        if r[TAIL] and not r[CANC] and r[ADEP] is not None: by_tail[r[TAIL]].append(i)
    pair_by_day = collections.defaultdict(list)
    for idx in by_tail.values():
        idx.sort(key=lambda i: rows[i][SDEP])
        for a, b in zip(idx, idx[1:]):
            ra, rb = rows[a], rows[b]
            if ra[DE] == rb[O] and ra[C] == rb[C] and 0 < rb[SDEP] - ra[SDEP] < 1440:
                pair_by_day[rb[D]].append(((rb[C], rb[N], rb[O]), (ra[N], ra[O])))
    key_idx = collections.defaultdict(list)
    for i, r in enumerate(rows): key_idx[(r[C], r[N], r[O], r[D])].append(i)
    arr_by = collections.defaultdict(list)
    for i, r in enumerate(rows):
        if r[SARR] is not None: arr_by[(r[C], r[DE])].append((r[SARR], i))
    for v in arr_by.values(): v.sort()
    arr_keys = {k: [x[0] for x in v] for k, v in arr_by.items()}
    by_day = collections.defaultdict(list)
    for i, r in enumerate(rows):
        if (r[D].year, r[D].month) == month: by_day[r[D]].append(i)
    cols = collections.defaultdict(list)
    def left_dly(y, T):
        ry = rows[y]
        if ry[ADEP] is not None and ry[ADEP] <= T: return 1, ry[ADEP] - ry[SDEP]
        return 0, max(0.0, T - ry[SDEP])
    for day in sorted(by_day):
        allc = collections.defaultdict(collections.Counter); wdc = collections.defaultdict(collections.Counter)
        for k in range(1, 29):
            dd = day - dt.timedelta(days=k)
            same = dd.weekday() == day.weekday()
            for key, ink in pair_by_day.get(dd, ()):
                allc[key][ink] += 1
                if same: wdc[key][ink] += 1
        for i in by_day[day]:
            X = rows[i]; T = X[SDEP] - H * 60
            cnt = wdc.get((X[C], X[N], X[O])) or allc.get((X[C], X[N], X[O]))
            feats = {}
            ranked = cnt.most_common() if cnt else []
            # deterministic tie order: count desc, then number, then origin
            ranked.sort(key=lambda kv: (-kv[1], kv[0][0], kv[0][1]))
            tot = sum(c for _, c in ranked)
            for k in (1, 2):
                p = f"ui{k}_"
                if k > len(ranked):
                    feats.update({p + "share": NAN if not ranked else 0.0, p + "found": 0.0, p + "left": 0.0, p + "dly": NAN, p + "slack": NAN}); continue
                (n_in, o_in), c = ranked[k - 1]
                y = None
                for dd in (day, day - dt.timedelta(days=1)):
                    for j in key_idx.get((X[C], n_in, o_in, dd), ()):
                        rj = rows[j]
                        if rj[DE] == X[O] and rj[SARR] is not None and 0 <= X[SDEP] - rj[SARR] <= 1200:
                            if y is None or rj[SARR] > rows[y][SARR]: y = j
                feats[p + "share"] = c / tot
                if y is None:
                    feats.update({p + "found": 0.0, p + "left": 0.0, p + "dly": NAN, p + "slack": NAN}); continue
                lf, dl = left_dly(y, T)
                feats.update({p + "found": 1.0, p + "left": float(lf), p + "dly": dl,
                              p + "slack": (X[SDEP] - (rows[y][SARR] + max(0.0, dl))) if lf else NAN})
            ak = arr_keys.get((X[C], X[O]), [])
            lo, hi = bisect.bisect_left(ak, X[SDEP] - 240), bisect.bisect_right(ak, X[SDEP] - 30)
            dls, sls, nl = [], [], 0
            for j in range(lo, hi):
                y = arr_by[(X[C], X[O])][j][1]
                if y == i: continue
                lf, dl = left_dly(y, T); nl += lf
                dls.append(dl); sls.append(X[SDEP] - (rows[y][SARR] + max(0.0, dl)))
            feats.update({"uip_n": float(len(dls)), "uip_n_left": float(nl),
                          "uip_mean_dly": (sum(dls) / len(dls)) if dls else NAN, "uip_max_dly": max(dls) if dls else NAN,
                          "uip_min_slack": min(sls) if sls else NAN, "uip_n_tight": float(sum(1 for s in sls if s < 30)),
                          "ui_has_pairs": 1.0 if ranked else 0.0})
            cols["flight_date"].append(pd.Timestamp(X[D])); cols["carrier"].append(X[C]); cols["flight_num"].append(int(X[N]))
            cols["origin"].append(X[O]); cols["dest"].append(X[DE]); cols["dep_min"].append(int(X[DEPMIN]))
            cols["mkt_carrier"].append(X[MC]); cols["mkt_flight_num"].append(int(X[MN]) if X[MN] else -1)
            for k2, v in feats.items(): cols[k2].append(v)
    df = pd.DataFrame(cols)
    for c in df.columns:
        if c.startswith("ui"): df[c] = df[c].astype("float32")
    df.to_parquet(out, index=False)
    print(out, len(df), "rows", f"has_pairs {df.ui_has_pairs.mean():.3f} ui1_left {df.ui1_left.mean():.3f}")

if __name__ == "__main__":
    main()
