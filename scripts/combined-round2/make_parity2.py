#!/usr/bin/env python3
"""Parity fixture: real rows from a month, the live-style input object for each, and the Python model's probability.
Usage: python3 -I make_parity.py FEAT.parquet MONTH MODEL_DIR HEAD N OUT.json [DROP_FEATS]"""
import json, os, sys
import numpy as np, pandas as pd, pyarrow.parquet as pq
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
feat, month, mdir, head, n, out = sys.argv[1:7]
if len(sys.argv) > 7: os.environ["DROP_FEATS"] = sys.argv[7]
import train_combined as tc
meta = json.load(open(os.path.join(mdir, f"meta_{head}.json")))
t = pq.read_table(feat)
df = t.to_pandas(); df = df[df.flight_date.dt.strftime("%Y-%m") == month].reset_index(drop=True)
tc.add_schedule_features(df)
for fz in [x for x in os.environ.get("EXTRA", "").split(",") if x]:
    z = pd.read_parquet(fz); z = z[z.flight_date.dt.strftime("%Y-%m") == month]
    zc = [c for c in z.columns if c.startswith("z_") and c in meta["features"]]
    def hkey(x):
        k = pd.DataFrame({"a": x["flight_date"].values.astype("datetime64[ns]").astype(np.int64), "b": x["carrier"].astype(str).values,
                          "c": x["flight_num"].astype(np.int64).values, "d": x["origin"].astype(str).values,
                          "e": x["dest"].astype(str).values, "f": x["dep_min"].astype(np.int64).values})
        return pd.util.hash_pandas_object(k, index=False).to_numpy()
    pos = pd.Index(hkey(z)).get_indexer(hkey(df)); hit = pos >= 0; pp = np.where(hit, pos, 0)
    for c in zc:
        v = z[c].to_numpy(np.float32)[pp]; v[~hit] = np.nan; df[c] = v
s = df.sample(n=int(n), random_state=7).reset_index(drop=True)
del df
enc = {k: s[k].astype(str).map(pd.Series(v)).astype(float).fillna(meta["prior"]).to_numpy() for k, v in meta["encodings"].items()}
X = tc.matrix(s, enc, meta["prior"], meta["prior_bad"], "combined" if "x_origin_bank" in meta["features"] else "murtada", "log_inbound_est" in meta["features"])
X = X[meta["features"]]
# expected value: the raw (pre-calibration) probability the Python model wrote to its frozen October prediction file
pr = pd.read_parquet(os.path.join(mdir, f"pred_{head}_{month}.parquet"))
for c in ["carrier", "flight", "origin", "dest"]: pr[c] = pr[c].astype(str)
pr["flight_date"] = pd.to_datetime(pr.flight_date)
key = ["flight_date", "carrier", "flight", "origin", "dest", "dep_min"]
ss = s[key].copy()
for c in ["carrier", "flight", "origin", "dest"]: ss[c] = ss[c].astype(str)
p = ss.merge(pr.drop_duplicates(key, keep=False), on=key, how="left")["p_raw"].to_numpy()
f = lambda v: None if pd.isna(v) else float(v)
rows = []
for i, r in s.iterrows():
    counts = {k: {"n": f(r[f"{k}_n"]), "bad": f(r[f"{k}_bad"])} for k in
              ["o_today", "d_today", "o_hour", "d_hour", "oc_today", "o_arr_today", "o_arr_hour", "d_arr_today", "d_arr_hour", "x_up_today", "x_up_hour"] if f"{k}_n" in s}
    wx = {}
    for side in ["wxo", "wxd", "wxfo", "wxfd"]:
        if f"{side}_cat" in s:
            wx[side] = {"cat": str(r[f"{side}_cat"])} | {fl: int(r[f"{side}_{fl}"]) for fl in ["ts", "fz", "windy", "tts", "tifr"] if f"{side}_{fl}" in s}
    extra = {k: f(r[k]) for k in ["x_origin_bank", "x_dest_arr_bank", "x_origin_daily_deps", "x_o_canc_today", "x_oc_canc_today", "x_d_canc_today",
                                  "h_origin_hour_deps", "h_carrier_origin_hour_deps", "h_route_day_deps", "h_days_to_holiday"] if k in s}
    extra |= {k: f(r[k]) for k in s.columns if k.startswith("z_")}
    rows.append({"input": {"carrier": str(r.carrier), "origin": str(r.origin), "dest": str(r.dest), "flight": str(r.flight),
        "date": r.flight_date.strftime("%Y-%m-%d"), "depMin": int(r.dep_min), "distanceMiles": f(r.distance),
        "recent": {"n": f(r.recent_n), "disrupted": f(r.recent_dis)}, "inboundBucket": str(r.inbound_bucket),
        "inboundDelayMin": f(r.inbound_est), "slackBucket": str(r.slack_bucket),
        "chainDelayMin": f(r.chain_delay) if "chain_delay" in s else 0, "chainCancelled": bool(r.chain_canc) if "chain_canc" in s else False,
        "counts": counts, "weather": wx, "extra": extra},
        "x": [f(v) for v in X.iloc[i].to_numpy()], "p": f(p[i])})
json.dump({"features": meta["features"], "rows": rows}, open(out, "w"))
print("wrote", out, len(rows))
