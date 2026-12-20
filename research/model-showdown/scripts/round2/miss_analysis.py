#!/usr/bin/env python3
"""Where does the combined model miss? Practice months only. Delay causes are used for explanation, never as inputs.
Usage: python3 -I miss_analysis.py PRED.parquet FEAT.parquet BTS.csv MONTH OUT.json"""
import json, sys
import numpy as np, pandas as pd, pyarrow.dataset as ds
pred, feat, bts, month, out = sys.argv[1:6]
K = ["flight_date", "carrier", "flight", "origin", "dest", "dep_min"]
p = pd.read_parquet(pred)
for c in ["carrier", "flight", "origin", "dest"]: p[c] = p[c].astype(str)
cols = K + ["inbound_bucket", "inbound_est", "hour", "wxo_cat", "wxo_ts", "wxfo_ts", "wxfo_tts", "wxfd_tts", "x_origin_daily_deps", "o_hour_n", "o_hour_bad", "has_prev", "slack_bucket", "turn_buffer"]
d = ds.dataset(feat); have = [c for c in cols if c in d.schema.names]
lo, hi = pd.Timestamp(month + "-01"), pd.Timestamp(month + "-01") + pd.offsets.MonthBegin(1)
f = d.to_table(columns=have, filter=(ds.field("flight_date") >= lo) & (ds.field("flight_date") < hi)).to_pandas()
for c in ["carrier", "flight", "origin", "dest", "inbound_bucket", "slack_bucket", "wxo_cat"]:
    if c in f: f[c] = f[c].astype(str)
p["flight_date"] = pd.to_datetime(p.flight_date)
m = p.merge(f, on=K, how="left")
use = ["FlightDate", "Reporting_Airline", "Flight_Number_Reporting_Airline", "Origin", "Dest", "CRSDepTime", "DepDelay", "ArrDelay", "Cancelled", "Diverted",
       "CancellationCode", "CarrierDelay", "WeatherDelay", "NASDelay", "SecurityDelay", "LateAircraftDelay"]
b = pd.read_csv(bts, usecols=use, low_memory=False)
b["flight_date"] = pd.to_datetime(b.FlightDate); b["carrier"] = b.Reporting_Airline.str.upper()
b["flight"] = b.carrier + b.Flight_Number_Reporting_Airline.astype(int).astype(str); b["origin"] = b.Origin; b["dest"] = b.Dest
t = b.CRSDepTime.astype(int); b["dep_min"] = (t // 100) * 60 + t % 100
m = m.merge(b.drop_duplicates(K, keep=False)[K + use[6:]], on=K, how="left")
n = len(m); k = int(round(n * 0.1)); thr = np.sort(m.p.to_numpy())[::-1][k - 1]
m["flag"] = m.p >= thr; y = m.y == 1
causes = ["CarrierDelay", "WeatherDelay", "NASDelay", "SecurityDelay", "LateAircraftDelay"]
cm = m[causes].fillna(0)
m["cause"] = np.where(m.Cancelled.fillna(0) >= 1, "cancelled:" + m.CancellationCode.fillna("?").astype(str),
             np.where(m.Diverted.fillna(0) >= 1, "diverted", np.where(cm.sum(axis=1) > 0, cm.idxmax(axis=1), "none_recorded")))
ad = m.ArrDelay.fillna(0)
m["size"] = np.select([m.Cancelled.fillna(0) >= 1, m.Diverted.fillna(0) >= 1, ad < 30, ad < 60, ad < 120], ["cancelled", "diverted", "15-29", "30-59", "60-119"], "120+")
ap = np.expm1(m.x_origin_daily_deps.fillna(0)) if "x_origin_daily_deps" in m else 0
m["airport_size"] = np.select([ap >= 600, ap >= 150, ap >= 40], ["hub 600+/day", "large 150-599", "mid 40-149"], "small <40")
m["hour_band"] = pd.cut(m.hour, [-1, 8, 12, 16, 20, 24], labels=["0-8", "9-12", "13-16", "17-20", "21-23"]).astype(str)
m["inbound_known_late"] = np.where(m.inbound_est.fillna(0) >= 15, "plane already 15+ late", np.where(m.has_prev.fillna(False).astype(bool), "plane on time so far", "first flight / no earlier leg"))
res = {"month": month, "flights": n, "disrupted": int(y.sum()), "flagged": int(m.flag.sum()), "precision_top10": float(m.y[m.flag].mean()),
       "recall_top10": float(m.flag[y].mean()), "groups": {}}
for g in ["cause", "size", "airport_size", "hour_band", "inbound_known_late", "inbound_bucket", "carrier", "wxo_cat"]:
    if g not in m: continue
    dis = m[y].groupby(g).agg(disrupted=("y", "size"), caught=("flag", "mean"))
    dis["share_of_misses"] = m[y & ~m.flag].groupby(g).size().reindex(dis.index).fillna(0) / max((y & ~m.flag).sum(), 1)
    fl = m[m.flag].groupby(g).agg(flagged=("y", "size"), precision=("y", "mean"))
    tab = dis.join(fl, how="outer").fillna(0).sort_values("disrupted", ascending=False)
    res["groups"][g] = {str(i): {c: (float(v) if not isinstance(v, str) else v) for c, v in r.items()} for i, r in tab.head(20).iterrows()}
# false alarms: flagged but fine; what did they look like
fa = m[m.flag & ~y]
res["false_alarms"] = {"count": int(len(fa)), "by_inbound": fa.inbound_known_late.value_counts(normalize=True).round(3).to_dict(),
                       "arrived_late_but_under_15": float(((fa.ArrDelay.fillna(0) > 0) & (fa.ArrDelay.fillna(0) < 15)).mean()),
                       "departed_late_but_made_it_up": float(((fa.DepDelay.fillna(0) >= 15) & (fa.ArrDelay.fillna(0) < 15)).mean())}
json.dump(res, open(out, "w"), indent=1)
print(json.dumps({k: res[k] for k in ["month", "flights", "disrupted", "precision_top10", "recall_top10"]}))
for g in ["cause", "size", "inbound_known_late", "airport_size", "hour_band"]:
    print("\n==", g); print(pd.DataFrame(res["groups"][g]).T[["disrupted", "caught", "share_of_misses", "flagged", "precision"]].round(3).to_string())
print("\n== false alarms", json.dumps(res["false_alarms"]))
