#!/usr/bin/env python3
"""Dec 30: NOAA GFS-LAMP station forecasts as issued -> per-flight inputs at T = scheduled departure - H.
Source: IEM archive (cgi-bin/request/mos.py, model=LAV, runs 00/06/12/18 UTC), files $LAMP_DIR/lav_<IATA>.csv.
Live twin: server/live/lamp.mjs (parity 10,851 cases, 0 mismatches).
A run counts only from runtime + 60 min (published ~25 min after runtime). Inputs for origin at the
scheduled departure hour and destination at the scheduled arrival hour: ceiling cat, visibility cat, wind,
gust, lightning prob, convection prob, 1 h precip prob, freezing/snow prob, plus max lightning/convection
within +-2 h. NaN when the airport has no file, no run is out by then, or the hour is past the run's range.
Keys match zx_ui2_*: flight_date, carrier, flight_num, origin, dest, dep_min (local CRS minutes).
Usage: python3 -I build_lamp_features.py <month csv> <H> <out.parquet>"""
import csv, sys, glob, os, re, bisect, types, datetime as dt
from zoneinfo import ZoneInfo
import numpy as np, pandas as pd
# Airport time zones: AIRPORT_TZ_FILE (as scripts/build_usual_inbound_features.py); LAMP files: LAMP_DIR
# (IEM bulk CSV per station: cgi-bin/request/mos.py?station=K<IATA>&model=LAV&sts=...&ets=...&format=csv).
TZ_FILE = os.environ.get("AIRPORT_TZ_FILE")
if not TZ_FILE: sys.exit("set AIRPORT_TZ_FILE to an airport time-zone table")
TZ = {}
for line in open(TZ_FILE):
    m = re.match(r'\s+([A-Z0-9]{3}): "([^"]+)"', line)
    if m: TZ[m.group(1)] = ZoneInfo(m.group(2))
def utc_min(date, hhmm, ap):
    if hhmm in ("", None) or ap not in TZ: return None
    v = int(float(hhmm))
    if v == 2400: v = 0; date = date + dt.timedelta(days=1)
    t = dt.datetime(date.year, date.month, date.day, v // 100, v % 100, tzinfo=TZ[ap])
    return t.astimezone(dt.timezone.utc).timestamp() / 60.0
b = types.SimpleNamespace(utc_min=utc_min)
NAN = float("nan"); NAMES = ["cig", "vis", "wsp", "gst", "lp1", "cp1", "p01", "poz", "pos", "lp1max", "cp1max"]
def f(x):
    try: return float(x)
    except Exception: return NAN
LAMP = {}
for p in glob.glob("" + os.environ.get("LAMP_DIR", "lamp") + "/lav_*.csv"):
    runs = {}
    for r in csv.DictReader(open(p)):
        rm = int(dt.datetime.fromisoformat(r["runtime"]).replace(tzinfo=dt.timezone.utc).timestamp() // 60)
        fm = int(dt.datetime.fromisoformat(r["ftime"]).replace(tzinfo=dt.timezone.utc).timestamp() // 60)
        runs.setdefault(rm, {})[fm] = [f(r[k]) for k in ("cig", "vis", "wsp", "gst", "lp1", "cp1", "p01", "poz", "pos")]
    LAMP[os.path.basename(p)[4:-4]] = (sorted(runs), runs)
def feats(apt, target, T):
    if apt not in LAMP or target is None: return [NAN] * 11
    ks, runs = LAMP[apt]; k = bisect.bisect_right(ks, T - 60) - 1
    if k < 0: return [NAN] * 11
    run = runs[ks[k]]; h = int(round(target / 60.0)) * 60
    if h not in run: return [NAN] * 11
    win = [run[x] for x in (h - 120, h - 60, h, h + 60, h + 120) if x in run]
    return run[h] + [max(w[4] for w in win), max(w[5] for w in win)]
src, H, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
cols = {k: [] for k in ("flight_date", "carrier", "flight_num", "origin", "dest", "dep_min")}
Z = {f"z_{s}_lamp_{n}": [] for s in "od" for n in NAMES}
with open(src, newline="") as fh:
    for r in csv.DictReader(fh):
        d = dt.date.fromisoformat(r["FlightDate"]); o, de = r["Origin"], r["Dest"]
        sdep = b.utc_min(d, r["CRSDepTime"], o)
        if sdep is None: continue
        sarr = b.utc_min(d, r["CRSArrTime"], de)
        if sarr is not None:
            while sarr < sdep: sarr += 1440
        crs = int(float(r["CRSDepTime"])) if r["CRSDepTime"] else 0
        T = sdep - H * 60
        cols["flight_date"].append(d); cols["carrier"].append(r["Reporting_Airline"]); cols["flight_num"].append(int(r["Flight_Number_Reporting_Airline"]))
        cols["origin"].append(o); cols["dest"].append(de); cols["dep_min"].append((crs // 100) * 60 + crs % 100)
        for s, v in (("o", feats(o, sdep, T)), ("d", feats(de, sarr, T))):
            for n, x in zip(NAMES, v): Z[f"z_{s}_lamp_{n}"].append(x)
df = pd.DataFrame(cols); df["flight_date"] = pd.to_datetime(df.flight_date)
for k, v in Z.items(): df[k] = np.array(v, np.float32)
df.to_parquet(out, index=False)
print(out, len(df), "origin covered", float(df.z_o_lamp_cig.notna().mean()), "lp1", float(df.z_o_lamp_lp1.notna().mean()))
