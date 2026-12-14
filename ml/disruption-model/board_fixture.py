"""Fixture for check_board.ts: every flight on a few dates of one BTS month,
with its real outcome, plus sample flights with the trainer's own airport counts.

    python3 -I ml/disruption-model/board_fixture.py BTS_DIR/2026_9.zip board-fixture.json 2026-09-03 2026-09-14 2026-09-27
"""
import importlib.util, json, os, re, sys
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
import numpy as np, pandas as pd

os.environ["TRAVNR_ARRIVALS"] = "1"
M = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("v3", os.path.join(M, "train_horizon_v3.py"))
v3 = importlib.util.module_from_spec(spec); sys.path.insert(0, M); spec.loader.exec_module(v3)
th, tm = v3.th, v3.tm

ts = open(os.path.join(M, "..", "..", "server", "lib", "disruption", "trainedModel", "airportTimeZones.ts")).read()
TZ = {}
for zone, codes in re.findall(r'"([^"]*)": "([A-Z ]+)"', ts):
    for c in codes.split():
        TZ[c] = zone

DATES = sys.argv[3:] or ["2026-09-03", "2026-09-14", "2026-09-27"]
df = tm.load([sys.argv[1]])
dates = pd.to_datetime(DATES)
near = df["flight_date"].isin(dates.union(dates - pd.Timedelta(days=1)).union(dates + pd.Timedelta(days=1)))
df = df[near].reset_index(drop=True)
out = {}
for H in [1.0, 6.0]:
    d = v3.add_dynamic(df.copy(), H)
    if H == 1.0:
        flights = []
        for r in d.itertuples(index=False):
            if r.origin not in TZ or r.dest not in TZ or not TZ[r.origin] or not TZ[r.dest]:
                continue
            o = ZoneInfo(TZ[r.origin])
            mid = datetime(r.flight_date.year, r.flight_date.month, r.flight_date.day, tzinfo=o)
            dep = mid + timedelta(minutes=float(r.dep_min))
            arr = dep + timedelta(minutes=float(r.elapsed))
            dd = 0.0 if pd.isna(r.dep_delay) else float(r.dep_delay)
            ad = 0.0 if pd.isna(r.arr_delay) else float(r.arr_delay)
            flights.append({
                "carrier": r.carrier, "origin": r.origin, "dest": r.dest,
                "depUtc": int(dep.timestamp() * 1000), "arrUtc": int(arr.timestamp() * 1000),
                "depLocal": dep.strftime("%Y-%m-%d %H:%M%z"), "arrLocal": arr.astimezone(ZoneInfo(TZ[r.dest])).strftime("%Y-%m-%d %H:%M%z"),
                "depDelay": dd, "arrDelay": ad, "cancelled": bool(r.cancelled >= 1), "diverted": bool(r.diverted >= 1),
            })
        out["flights"] = flights
    rng = np.random.default_rng(int(H))
    pick = d[d["flight_date"].isin(dates) & d["origin"].map(lambda a: bool(TZ.get(a))) & d["dest"].map(lambda a: bool(TZ.get(a)))]
    pick = pick.iloc[rng.choice(len(pick), 150, replace=False)]
    samples = out.setdefault("samples", [])
    for r in pick.itertuples(index=False):
        o = ZoneInfo(TZ[r.origin])
        mid = datetime(r.flight_date.year, r.flight_date.month, r.flight_date.day, tzinfo=o)
        asof = mid + timedelta(minutes=float(r.asof))
        g = lambda c: float(getattr(r, c))
        samples.append({
            "H": H, "origin": r.origin, "dest": r.dest, "carrier": r.carrier,
            "date": r.flight_date.strftime("%Y-%m-%d"), "nowUtc": int(asof.timestamp() * 1000),
            "expect": {
                "originToday": [g("o_today_n"), g("o_today_bad")], "destinationToday": [g("d_today_n"), g("d_today_bad")],
                "originLastHour": [g("o_hour_n"), g("o_hour_bad")], "destinationLastHour": [g("d_hour_n"), g("d_hour_bad")],
                "carrierAtOriginToday": [g("oc_today_n"), g("oc_today_bad")],
                "originArrivalsToday": [g("o_arr_today_n"), g("o_arr_today_bad")], "originArrivalsLastHour": [g("o_arr_hour_n"), g("o_arr_hour_bad")],
                "destinationArrivalsToday": [g("d_arr_today_n"), g("d_arr_today_bad")], "destinationArrivalsLastHour": [g("d_arr_hour_n"), g("d_arr_hour_bad")],
            },
        })
json.dump(out, open(sys.argv[2], "w"))
print(len(out["flights"]), "flights,", len(out["samples"]), "samples")
