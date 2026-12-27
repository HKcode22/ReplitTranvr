#!/usr/bin/env python3
"""Builds the as-of feature table for every flight at one horizon, using Murtada's own
feature code (train_horizon_v3.py, unchanged) plus extra live-knowable inputs for the
combined model. Outcome columns are kept only as labels (y_*), never as inputs.

Usage: python3 -I build_features.py MURTADA_DIR HOURS OUT.parquet DATA_DIR...
Env: as train_horizon_v3 (TRAVNR_WEATHER, TRAVNR_TAF, TRAVNR_LANDED, TRAVNR_CHAIN, TRAVNR_ARRIVALS).
"""
import importlib.util, os, sys
import numpy as np, pandas as pd

mdir, H, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
data = sys.argv[4:]
spec = importlib.util.spec_from_file_location("v3", os.path.join(mdir, "train_horizon_v3.py"))
v3 = importlib.util.module_from_spec(spec); spec.loader.exec_module(v3)
th = v3.th; tm = th.tm

df = tm.add_recent_record(tm.load(data))
df = th.add_dynamic(df, H)   # v3's patched add_dynamic (weather, TAF, chain, arrivals per env)

# ---- labels (never inputs)
c = df["cancelled"].fillna(0) >= 1
df["y_cancel"] = c.astype(np.int8)
df["y_material"] = (c | (df["dep_delay"].fillna(0) >= 60)).astype(np.int8)
df["y_dep15"] = df["dep_bad"].astype(np.int8)

# ---- extra live-knowable inputs (combined model candidates)
date = df["flight_date"].dt.strftime("%Y%m%d")
o_key = df["origin"].astype(str) + "|" + date
d_key = df["dest"].astype(str) + "|" + date
asof = df["asof"].to_numpy(); hi_o = asof - 15; hi_d = hi_o + df["tzdiff"].to_numpy()
# schedule pressure: departures scheduled at the origin within +-30 min of this one (timetable, known ahead)
dep = df["dep_min"].to_numpy().astype(float)
n_bank, _ = v3.window_count(df, o_key, o_key, dep - 30, dep + 30)
df["x_origin_bank"] = np.log1p(n_bank)
arr_local = (df["dep_min"] + df["elapsed"] + df["tzdiff"]).to_numpy()
n_arrbank, _ = v3.arrival_count(df, d_key, d_key, arr_local - 30, arr_local + 30)
df["x_dest_arr_bank"] = np.log1p(n_arrbank)
n_day, _ = v3.window_count(df, o_key, o_key, np.full(len(df), -999.0), np.full(len(df), 2999.0))
df["x_origin_daily_deps"] = np.log1p(n_day)
# cancellations so far today at origin and for this carrier at origin (as of T-15)
saved = df["dep_bad"].copy()
df["dep_bad"] = df["y_cancel"].astype(int)
n, b = v3.window_count(df, o_key, o_key, np.full(len(df), -999.0), hi_o)
df["x_o_canc_today"] = (b + 0.2) / (n + 10)
oc_key = o_key + "|" + df["carrier"].astype(str)
n, b = v3.window_count(df, oc_key, oc_key, np.full(len(df), -999.0), hi_o)
df["x_oc_canc_today"] = (b + 0.2) / (n + 10)
n, b = v3.window_count(df, o_key, d_key, np.full(len(df), -999.0), hi_d)
df["x_d_canc_today"] = (b + 0.2) / (n + 10)
df["dep_bad"] = saved
# carrier network-wide so far today (all its departures scheduled before T-15, any airport, on origin clock)
# kept off by default: needs a national feed live. Stored for research only.
cd_key = df["carrier"].astype(str) + "|" + date
n, b = v3.window_count(df, cd_key, cd_key, np.full(len(df), -999.0), hi_o)
df["r_carrier_net_today"] = (b + 2) / (n + 10)

# ---- v2: where the inbound plane is now. For the plane's previous leg, how its departure airport is doing
# (departures 15+ late or cancelled) so far today and in the last hour, on that airport's clock, as of T-15.
# Live: one more airport board (the inbound's origin), which the live scorer already knows from the plane lookup.
s = df[["tail_key", "flight_date", "dep_min", "origin", "dest", "tzdiff"]].sort_values(["tail_key", "flight_date", "dep_min"], na_position="last")
same = (s["tail_key"].notna() & (s["tail_key"] == s["tail_key"].shift(1)) & (s["flight_date"] == s["flight_date"].shift(1))
        & (s["dest"].shift(1) == s["origin"]))
p_origin = s["origin"].shift(1).where(same); p_tz = s["tzdiff"].shift(1).where(same)
df["u_origin"] = p_origin.reindex(df.index); df["u_tz"] = p_tz.reindex(df.index)
has_u = df["u_origin"].notna().to_numpy()
u_key = np.where(has_u, df["u_origin"].astype(str) + "|" + date, "none|0")
hi_u = hi_o - np.nan_to_num(df["u_tz"].to_numpy(dtype=float))
n, b = v3.window_count(df, o_key, pd.Series(u_key, index=df.index), np.full(len(df), -999.0), hi_u)
df["x_up_today_n"], df["x_up_today_bad"] = np.where(has_u, n, 0), np.where(has_u, b, 0)
n, b = v3.window_count(df, o_key, pd.Series(u_key, index=df.index), hi_u - 60, hi_u)
df["x_up_hour_n"], df["x_up_hour_bad"] = np.where(has_u, n, 0), np.where(has_u, b, 0)
df = df.drop(columns=["u_origin", "u_tz"])

keep_drop = ["tail", "tail_key", "crs_arr_time", "crs_elapsed", "p_dest", "arr_del15", "dep_ontime", "diverted",
             "arr_delay", "p_arr_delay", "p_elapsed", "slack", "dep_delay", "p_dep_delay", "p_cancelled", "p_arr_min", "arr_min"]
df = df.drop(columns=[x for x in keep_drop if x in df.columns])
for col in df.columns:
    if df[col].dtype == object:
        df[col] = df[col].astype("category")
    elif df[col].dtype == np.float64:
        df[col] = df[col].astype(np.float32)
df.to_parquet(out, index=False)
print("wrote", out, df.shape, list(df.columns))
