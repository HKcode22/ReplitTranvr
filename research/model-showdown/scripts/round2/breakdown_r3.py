#!/usr/bin/env python3
"""Round-3 miss breakdown: which mixes of airline, weather, airport load and time of day v3 (t50, 2 h) gets wrong.
Practice month only. BTS cause codes explain misses; they are never model inputs."""
import sys, io, zipfile, json, numpy as np, pandas as pd
pred, month, out = sys.argv[1:4]
K = ["flight_date", "carrier", "flight", "origin", "dest", "dep_min"]
p = pd.read_parquet(pred)
for c in ["carrier", "flight", "origin", "dest"]: p[c] = p[c].astype(str)
p["flight_date"] = pd.to_datetime(p.flight_date)
y0, m0 = month.split("-")
z = zipfile.ZipFile(f"data/bts/bts_{y0}_{m0}.zip"); name = [n for n in z.namelist() if n.endswith(".csv")][0]
use = ["FlightDate", "Reporting_Airline", "Flight_Number_Reporting_Airline", "Origin", "Dest", "CRSDepTime", "Cancelled", "Diverted",
       "CancellationCode", "CarrierDelay", "WeatherDelay", "NASDelay", "SecurityDelay", "LateAircraftDelay"]
b = pd.read_csv(z.open(name), usecols=use, low_memory=False)
b["flight_date"] = pd.to_datetime(b.FlightDate); b["carrier"] = b.Reporting_Airline.str.upper()
b["flight"] = b.carrier + b.Flight_Number_Reporting_Airline.astype(int).astype(str); b["origin"] = b.Origin; b["dest"] = b.Dest
t = b.CRSDepTime.astype(int); b["dep_min"] = (t // 100) * 60 + t % 100
m = p.merge(b.drop_duplicates(K, keep=False)[K + use[6:]], on=K, how="left")
def side(f, cols):
    x = pd.read_parquet(f, columns=["flight_date", "carrier", "flight_num", "origin", "dest", "dep_min"] + cols,
                        filters=[("flight_date", ">=", pd.Timestamp(month + "-01")), ("flight_date", "<", pd.Timestamp(month + "-01") + pd.offsets.MonthBegin(1))])
    x["flight"] = x.carrier.astype(str) + x.flight_num.astype(str)
    for c in ["carrier", "origin", "dest"]: x[c] = x[c].astype(str)
    return x.drop(columns="flight_num").drop_duplicates(K, keep=False)
m = m.merge(side("feat/zx_hist_2h.parquet", ["z_org_hour_vs_typ", "z_org_day_vs_typ"]), on=K, how="left")
m = m.merge(side("feat/zx_live_2h.parquet", ["z_o_gs", "z_o_gdp", "z_d_gs", "z_d_gdp", "z_o_spc", "z_d_spc", "z_o_nws_winter", "z_d_nws_winter"]), on=K, how="left")
w = pd.read_parquet("feat/wx2_2h.parquet", columns=K[:1] + ["carrier", "flight", "origin", "dest", "dep_min", "wxo_cat", "wxfo_ts", "wxfd_ts", "wxfo_tts", "wxfo_tifr"],
                    filters=[("flight_date", ">=", pd.Timestamp(month + "-01")), ("flight_date", "<", pd.Timestamp(month + "-01") + pd.offsets.MonthBegin(1))])
for c in ["carrier", "flight", "origin", "dest", "wxo_cat"]: w[c] = w[c].astype(str)
m = m.merge(w.drop_duplicates(K, keep=False), on=K, how="left")
n = len(m); k = int(round(n * 0.1)); thr = np.sort(m.p.to_numpy())[::-1][k - 1]
m["flag"] = m.p >= thr; bad = m.y == 1
cm = m[["CarrierDelay", "WeatherDelay", "NASDelay", "SecurityDelay", "LateAircraftDelay"]].fillna(0)
m["cause"] = np.where(m.Cancelled.fillna(0) >= 1, "cancel_" + m.CancellationCode.fillna("?").astype(str),
             np.where(m.Diverted.fillna(0) >= 1, "diverted", np.where(cm.sum(axis=1) > 0, cm.idxmax(axis=1).str.replace("Delay", ""), "none")))
m["hour_band"] = pd.cut(m.dep_min // 60, [-1, 8, 12, 16, 20, 24], labels=["00-08", "09-12", "13-16", "17-20", "21-24"]).astype(str)
m["load"] = pd.cut(m.z_org_hour_vs_typ, [-9, -0.1, 0.1, 9], labels=["lighter", "usual", "busier"]).astype(str)
wx = np.where((m.z_o_gs.fillna(0) > 0) | (m.z_o_gdp.fillna(0) > 0) | (m.z_d_gs.fillna(0) > 0) | (m.z_d_gdp.fillna(0) > 0), "faa_program",
     np.where((m.wxfo_ts.fillna(0) > 0) | (m.wxfd_ts.fillna(0) > 0) | (m.z_o_spc.fillna(0) >= 2) | (m.z_d_spc.fillna(0) >= 2), "storms_forecast",
     np.where((m.z_o_nws_winter.fillna(0) > 0) | (m.z_d_nws_winter.fillna(0) > 0), "winter", "quiet")))
m["weather"] = wx
res = {"flights": n, "bad": int(bad.sum()), "recall_all": float(m.flag[bad].mean())}
def tab(g):
    r = m.groupby(g, observed=True).apply(lambda s: pd.Series({"flights": len(s), "bad_rate": (s.y == 1).mean(), "bad": int((s.y == 1).sum()),
        "caught": int((s.flag & (s.y == 1)).sum()), "recall": (s.flag[s.y == 1]).mean() if (s.y == 1).any() else np.nan,
        "flag_precision": (s.y[s.flag] == 1).mean() if s.flag.any() else np.nan}))
    r["share_of_misses"] = (r.bad - r.caught) / (bad.sum() - (m.flag & bad).sum()); return r.sort_values("bad", ascending=False)
outm = io.StringIO()
for g in [["cause"], ["carrier"], ["weather"], ["hour_band"], ["load"], ["weather", "load"], ["weather", "hour_band"], ["carrier", "cause"]]:
    t = tab(g); t = t[t.bad >= 200]
    outm.write(f"\n## By {' x '.join(g)}\n\n" + t.round(3).head(25).to_markdown() + "\n")
open(out, "w").write(f"# v3 2 h miss breakdown, {month} (practice month)\n\nFlights {n}, bad {int(bad.sum())}, caught {res['recall_all']:.1%} of bad flights in the top 10%.\n" + outm.getvalue())
print(open(out).read()[:6000])
