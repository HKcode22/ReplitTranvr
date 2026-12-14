"""Fixture for check_plane.ts: sample flights from one BTS month with the
trainer's own plane-chain inputs (add_chain), plus every flight their planes
flew that day and the days around it, with real outcomes.

    python3 -I ml/disruption-model/plane_fixture.py BTS_DIR/2026_9.zip plane-fixture.json 2026-09-03 2026-09-14 2026-09-27
"""
import importlib.util, json, os, re, sys
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
import numpy as np, pandas as pd

os.environ["TRAVNR_CHAIN"] = "1"
os.environ["TRAVNR_LANDED"] = "1"
M = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("v3", os.path.join(M, "train_horizon_v3.py"))
v3 = importlib.util.module_from_spec(spec); sys.path.insert(0, M); spec.loader.exec_module(v3)
tm = v3.tm

ts = open(os.path.join(M, "..", "..", "server", "lib", "disruption", "trainedModel", "airportTimeZones.ts")).read()
TZ = {c: z for z, cs in re.findall(r'"([^"]*)": "([A-Z ]+)"', ts) for c in cs.split()}

DATES = pd.to_datetime(sys.argv[3:] or ["2026-09-03", "2026-09-14", "2026-09-27"])
df = tm.load([sys.argv[1]])
df = df[df["flight_date"].isin(DATES.union(DATES - pd.Timedelta(days=1)).union(DATES + pd.Timedelta(days=1)))].reset_index(drop=True)
ok_tz = lambda a: bool(TZ.get(a))

def utc(r, minutes, airport=None):
    mid = datetime(r.flight_date.year, r.flight_date.month, r.flight_date.day, tzinfo=ZoneInfo(TZ[airport or r.origin]))
    return mid + timedelta(minutes=float(minutes))

def inbound_status(b):
    return ("cancelled" if b == "prev_cancelled" else "departed" if b.startswith("left_") else
            "landed" if b.startswith("landed_") else "not_departed_yet" if b.startswith("late_") else "none_known")

out = {"samples": []}
for H in [1.0, 6.0]:
    d = v3.add_dynamic(df.copy(), H)
    d = d[d["tail_key"].notna()]
    pick = d[d["flight_date"].isin(DATES) & d["origin"].map(ok_tz) & d["dest"].map(ok_tz)]
    # half the samples where the trainer found an earlier flight, half anywhere
    rng = np.random.default_rng(int(H))
    a = pick[pick["chain_lag"] > 0]; b = pick
    pick = pd.concat([a.iloc[rng.choice(len(a), 150, replace=False)], b.iloc[rng.choice(len(b), 100, replace=False)]])
    for r in pick.itertuples(index=False):
        legs = []
        for q in d[d["tail_key"] == r.tail_key].itertuples(index=False):
            if not ok_tz(q.origin) or not ok_tz(q.dest):
                continue
            dep = utc(q, q.dep_min)
            arr = utc(q, q.arr_min, q.dest)
            if arr < dep:
                arr += timedelta(days=1)
            legs.append({"arrUtc": int(arr.timestamp() * 1000),
                         "arrDelay": None if pd.isna(q.arr_delay) else float(q.arr_delay),"number": f"{q.carrier}{q.flight_num}", "origin": q.origin, "dest": q.dest,
                         "depUtc": int(dep.timestamp() * 1000), "depLocal": dep.strftime("%Y-%m-%d %H:%M%z"),
                         "depDelay": None if pd.isna(q.dep_delay) else float(q.dep_delay),
                         "cancelled": bool(q.cancelled >= 1)})
        out["samples"].append({
            "H": H, "tail": r.tail_key, "number": f"{r.carrier}{r.flight_num}", "origin": r.origin,
            "date": r.flight_date.strftime("%Y-%m-%d"), "nowUtc": int(utc(r, r.asof).timestamp() * 1000),
            "expect": {"legsBack": int(r.chain_lag), "delayMinutes": float(r.chain_delay), "cancelledEarlier": bool(r.chain_canc)},
            "expectInbound": {"status": inbound_status(r.inbound_bucket), "delayMinutes": float(r.inbound_est),
                              "scheduledTurnMinutes": None if pd.isna(r.turn_buffer) else float(r.turn_buffer),
                              "bucket": r.inbound_bucket, "slack": r.slack_bucket},
            "legs": legs,
        })
json.dump(out, open(sys.argv[2], "w"))
print(len(out["samples"]), "samples")
