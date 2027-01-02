#!/usr/bin/env python3
"""
travnr disruption model v0.3: v0.2 horizon models plus three same-day inputs.

Adds, all measured only from flights whose outcome is already observable at the
as-of moment (scheduled departure minus H hours):
  - origin last hour: departures scheduled in the 60 minutes ending 15 minutes
    before the as-of moment, and how many left 15+ late or were cancelled
    (catches a ground stop or storm building right now, which the whole-day
    rate dilutes)
  - destination last hour: the same at the destination, in its local time
  - carrier at origin today: this airline's departures from this airport so
    far today, and how many went badly (catches an airline-specific meltdown)

Usage: same as train_horizon.py. Writes model.json with version v0.3.
"""
from __future__ import annotations

import importlib.util
import os
import sys

import numpy as np
import pandas as pd

_here = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("travnr_train_horizon", os.path.join(_here, "train_horizon.py"))
th = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(th)
tm = th.tm

th.MODEL_VERSION = ("travnr-horizon-logreg-v0.6" if os.environ.get("TRAVNR_ARRIVALS") == "1" else
                    "travnr-horizon-logreg-v0.5" if os.environ.get("TRAVNR_CHAIN") == "1" else "travnr-horizon-logreg-v0.4" if os.environ.get("TRAVNR_WEATHER") else "travnr-horizon-logreg-v0.3")
WINDOW = 60.0
# TRAVNR_LANDED=1: when the inbound plane has already landed at the as-of
# moment, use its actual arrival delay (more accurate than how late it left).
LANDED = os.environ.get("TRAVNR_LANDED") == "1"
tm.COLUMN_ALIASES["arr_delay"] = ["ArrDelay", "ARR_DELAY"]
LANDED_BUCKETS = ["landed_0", "landed_1_15", "landed_15_30", "landed_30_60", "landed_60p"]
if LANDED:
    th.INBOUND_BUCKETS.extend(LANDED_BUCKETS)


def window_count(df, pop_key, query_key, lo, hi):
    """For each row: rows in the population group query_key whose scheduled
    departure (local) is in (lo, hi], and how many of them went badly."""
    codes, uniq = pd.factorize(pop_key)
    lookup = pd.Series(np.arange(len(uniq)), index=uniq)
    base = codes.astype(np.int64) * 4000 + (df["dep_min"].to_numpy() + 1000).astype(np.int64)
    srt = np.argsort(base, kind="stable")
    base_sorted = base[srt]
    bad_cum = np.concatenate([[0], np.cumsum(df["dep_bad"].to_numpy()[srt])])
    q = pd.Series(query_key).map(lookup)
    have = q.notna().to_numpy()
    qc = q.fillna(0).astype(np.int64).to_numpy()
    def pos(m):
        m = np.clip(m, -999, 2999)
        return np.searchsorted(base_sorted, qc * 4000 + (m + 1000).astype(np.int64), side="right")
    p_hi, p_lo = pos(hi), pos(lo)
    n = np.where(have, p_hi - p_lo, 0).astype(float)
    bad = np.where(have, bad_cum[p_hi] - bad_cum[p_lo], 0).astype(float)
    return n, bad


def arrival_count(df, pop_key, query_key, lo, hi):
    """For each row: flights arriving at the airport in query_key (that date)
    whose scheduled arrival (local) is in (lo, hi], and how many were
    disrupted (arrived 15+ late, cancelled or diverted). Call with hi at least
    15 minutes before now, so each of those outcomes was already known."""
    # pop_key: each flight's destination|date (the caller's d_key)
    arr_local = (df["dep_min"] + df["elapsed"] + df["tzdiff"]).to_numpy()
    codes, uniq = pd.factorize(pop_key)
    lookup = pd.Series(np.arange(len(uniq)), index=uniq)
    base = codes.astype(np.int64) * 4000 + (np.clip(arr_local, -999, 2999) + 1000).astype(np.int64)
    srt = np.argsort(base, kind="stable")
    base_sorted = base[srt]
    bad_cum = np.concatenate([[0], np.cumsum(df["label"].to_numpy()[srt])])
    q = pd.Series(query_key).map(lookup)
    have = q.notna().to_numpy()
    qc = q.fillna(0).astype(np.int64).to_numpy()
    def pos(m):
        m = np.clip(m, -999, 2999)
        return np.searchsorted(base_sorted, qc * 4000 + (m + 1000).astype(np.int64), side="right")
    p_hi, p_lo = pos(hi), pos(lo)
    n = np.where(have, p_hi - p_lo, 0).astype(float)
    bad = np.where(have, bad_cum[p_hi] - bad_cum[p_lo], 0).astype(float)
    return n.astype(np.float32), bad.astype(np.float32)


# TRAVNR_ARRIVALS=1: how flights arriving at origin and destination have done
# today so far and in the last hour (needs an arrivals feed live).
ARRIVALS = os.environ.get("TRAVNR_ARRIVALS") == "1"
ARR_SIDES = ["o_arr_today", "o_arr_hour", "d_arr_today", "d_arr_hour"]


# TRAVNR_WEATHER=DIR (from weather_fetch.py): the latest airport weather report
# (METAR) at origin and destination at the as-of moment, scored the way
# weatherSignal.ts scores the live report.
WEATHER_DIR = os.environ.get("TRAVNR_WEATHER")
WX_CATS = ["UNKNOWN", "VFR", "MVFR", "IFR", "LIFR"]
WX_FLAGS = ["ts", "fz", "windy"]
RE_TS = r"\bTS\b|TSRA|TSGR"
RE_FZ = r"\bFZ\b|FZRA|FZDZ|FZFG|\bSN\b|\bPL\b"


def load_weather(wx_dir):
    idmap = pd.read_csv(os.path.join(wx_dir, "id_map.csv")).fillna("")
    parts = []
    for bts in idmap["bts"]:
        path = os.path.join(wx_dir, f"metar_{bts}.csv")
        if not os.path.exists(path) or os.path.getsize(path) < 200:
            continue
        w = pd.read_csv(path, na_values=["M"], keep_default_na=False, low_memory=False)
        if w.empty:
            continue
        w["airport"] = bts
        parts.append(w)
    w = pd.concat(parts, ignore_index=True)
    w["t"] = pd.to_datetime(w["valid"], utc=True).astype("datetime64[ns, UTC]")
    num = lambda c: pd.to_numeric(w[c].replace("T", 0), errors="coerce")
    vis = num("vsby")
    ceil = pd.Series(np.inf, index=w.index)
    for i in range(1, 5):
        cov = w[f"skyc{i}"].astype(str).str.upper()
        base = num(f"skyl{i}")
        ceil = np.where(cov.isin(["BKN", "OVC"]) & base.notna(), np.minimum(ceil, base), ceil)
    ceil = pd.Series(ceil, index=w.index)
    v = vis.fillna(np.inf); c = ceil
    unknown = vis.isna() & np.isinf(ceil)
    cat = np.select([unknown, (v < 1) | (c < 500), (v < 3) | (c < 1000), (v < 5) | (c < 3000)],
                    ["UNKNOWN", "LIFR", "IFR", "MVFR"], "VFR")
    wx = w["wxcodes"].fillna("").astype(str).str.upper()
    out = pd.DataFrame({
        "airport": w["airport"], "t": w["t"], "cat": cat,
        "ts": wx.str.contains(RE_TS, regex=True).astype(int),
        "fz": wx.str.contains(RE_FZ, regex=True).astype(int),
        "windy": ((num("gust").fillna(0) >= 25) | (num("sknt").fillna(0) >= 30)).astype(int),
    })
    pts = np.select([out["cat"] == "LIFR", out["cat"] == "IFR", out["cat"] == "MVFR", out["cat"] == "VFR"], [25, 18, 10, 2], 0)
    out["rc"] = np.minimum(25, pts + 10 * out["ts"] + 5 * out["fz"] + 3 * out["windy"])
    tz = dict(zip(idmap["bts"], idmap["tzname"]))
    return out.sort_values("t").reset_index(drop=True), tz


def attach_weather(df, wx, tz, side, airport_col, local_min):
    """Latest report at or before the as-of moment (within 3 hours)."""
    local = df["flight_date"] + pd.to_timedelta(local_min, unit="m")
    utc = pd.Series(pd.NaT, index=df.index, dtype="datetime64[ns, UTC]")
    ap = df[airport_col].astype(str)
    for name, idx in ap.map(tz).fillna("").groupby(ap.map(tz).fillna("")).groups.items():
        if not name:
            continue
        utc.loc[idx] = (local.loc[idx].dt.tz_localize(name, ambiguous="NaT", nonexistent="shift_forward")
                        .dt.tz_convert("UTC"))
    q = pd.DataFrame({"row": np.arange(len(df)), "airport": ap.to_numpy(), "t": utc.to_numpy()}).dropna(subset=["t"])
    q["t"] = q["t"].astype("datetime64[ns, UTC]")
    q = q.sort_values("t")
    m = pd.merge_asof(q, wx, on="t", by="airport", direction="backward", tolerance=pd.Timedelta("3h"))
    m = m.set_index("row").reindex(np.arange(len(df)))
    df[f"wx{side}_cat"] = pd.Categorical(m["cat"].fillna("UNKNOWN").to_numpy(), categories=WX_CATS)
    for f in WX_FLAGS + ["rc"]:
        df[f"wx{side}_{f}"] = m[f].fillna(0).to_numpy()



# TRAVNR_TAF=1 (with TRAVNR_WEATHER=DIR holding taf_<BTS>.csv from taf_fetch.py):
# the airport forecast (TAF) issued before the as-of moment, read at the
# scheduled departure time (origin) and scheduled arrival time (destination).
# Prevailing group: category and flags scored like a weather report. Temporary
# and probability groups covering that time add two flags: thunderstorms, and
# IFR or worse.
TAF = os.environ.get("TRAVNR_TAF") == "1"
TAF_FLAGS = ["ts", "fz", "windy", "tts", "tifr"]


def _list_items(col):
    return col.fillna("[]").astype(str).str.strip("[]").str.replace("'", "", regex=False).str.split(",")


def load_taf(wx_dir):
    idmap = pd.read_csv(os.path.join(wx_dir, "id_map.csv")).fillna("")
    cols = ["valid", "fx_valid", "fx_valid_end", "visibility", "presentwx", "skyc", "skyl", "sknt", "gust",
            "product_id", "ftype"]
    parts = []
    for bts in idmap["bts"]:
        path = os.path.join(wx_dir, f"taf_{bts}.csv")
        if not os.path.exists(path) or os.path.getsize(path) <= 400:
            continue
        w = pd.read_csv(path, usecols=cols, low_memory=False)
        if w.empty:
            continue
        w["airport"] = bts
        parts.append(w)
    w = pd.concat(parts, ignore_index=True)
    out = decode_taf_rows(w)
    out = out.dropna(subset=["issue_t", "start"])
    issues = (out.groupby("issue", sort=False).agg(airport=("airport", "first"), t=("issue_t", "first"))
              .reset_index().sort_values("t"))
    is_base = out["ftype"].isin(["Observation", "Forecast"])
    base = out[is_base][["issue", "start", "cat", "ts", "fz", "windy"]].sort_values("start")
    temp = out[~is_base].dropna(subset=["end"]).copy()
    temp["tifr"] = temp["cat"].isin(["IFR", "LIFR"]).astype(int)
    temp = temp[["issue", "start", "end", "ts", "tifr"]].rename(columns={"ts": "tts"}).sort_values("start")
    return issues, base, temp


def decode_taf_rows(w):
    """One row per forecast group, scored like a weather report (also used to build the TypeScript test)."""
    t = lambda c: pd.to_datetime(w[c], utc=True, errors="coerce").astype("datetime64[ns, UTC]")
    w["issue_t"], w["start"], w["end"] = t("valid"), t("fx_valid"), t("fx_valid_end")
    vis = pd.to_numeric(w["visibility"], errors="coerce")
    covs = _list_items(w["skyc"]); bases = _list_items(w["skyl"])
    ceil = np.full(len(w), np.inf)
    for i, (cv, bs) in enumerate(zip(covs, bases)):
        for c, b in zip(cv, bs):
            c = c.strip().upper(); b = b.strip()
            if c in ("BKN", "OVC") and b:
                try:
                    ceil[i] = min(ceil[i], float(b))
                except ValueError:
                    pass
    v = vis.fillna(np.inf).to_numpy(); c = ceil
    unknown = vis.isna().to_numpy() & np.isinf(ceil)
    cat = np.select([unknown, (v < 1) | (c < 500), (v < 3) | (c < 1000), (v < 5) | (c < 3000)],
                    ["UNKNOWN", "LIFR", "IFR", "MVFR"], "VFR")
    wx = w["presentwx"].fillna("").astype(str).str.upper().str.replace(r"[\[\]',]", " ", regex=True)
    out = pd.DataFrame({
        "airport": w["airport"], "issue_t": w["issue_t"], "start": w["start"], "end": w["end"],
        "ftype": w["ftype"].astype(str), "cat": cat,
        "ts": wx.str.contains(RE_TS, regex=True).astype(int),
        "fz": wx.str.contains(RE_FZ, regex=True).astype(int),
        "windy": ((pd.to_numeric(w["gust"], errors="coerce").fillna(0) >= 25)
                  | (pd.to_numeric(w["sknt"], errors="coerce").fillna(0) >= 30)).astype(int),
    })
    out["issue"] = pd.factorize(w["airport"] + "|" + w["product_id"].astype(str))[0]
    return out


def local_to_utc(df, tz, airport_col, local_min):
    local = df["flight_date"] + pd.to_timedelta(local_min, unit="m")
    utc = pd.Series(pd.NaT, index=df.index, dtype="datetime64[ns, UTC]")
    ap = df[airport_col].astype(str)
    names = ap.map(tz).fillna("")
    for name, idx in names.groupby(names).groups.items():
        if name:
            utc.loc[idx] = (local.loc[idx].dt.tz_localize(name, ambiguous="NaT", nonexistent="shift_forward")
                            .dt.tz_convert("UTC"))
    return utc


def attach_taf(df, taf, tz, side, airport_col, asof_local, target_local):
    issues, base, temp = taf
    q = pd.DataFrame({"row": np.arange(len(df)), "airport": df[airport_col].astype(str).to_numpy(),
                      "t": local_to_utc(df, tz, airport_col, asof_local).to_numpy(),
                      "start": local_to_utc(df, tz, airport_col, target_local).to_numpy()})
    q = q.dropna(subset=["t", "start"])
    q["t"] = q["t"].astype("datetime64[ns, UTC]"); q["start"] = q["start"].astype("datetime64[ns, UTC]")
    q = pd.merge_asof(q.sort_values("t"), issues, on="t", by="airport", direction="backward",
                      tolerance=pd.Timedelta("12h"))
    q = q.dropna(subset=["issue"]); q["issue"] = q["issue"].astype(int)
    q = q.sort_values("start")
    m = pd.merge_asof(q, base, on="start", by="issue", direction="backward")
    m = pd.merge_asof(m.sort_values("start"), temp, on="start", by="issue", direction="backward")
    covered = m["end"].notna() & (m["start"] < m["end"])
    m["tts"] = np.where(covered, m["tts"].fillna(0), 0)
    m["tifr"] = np.where(covered, m["tifr"].fillna(0), 0)
    m = m.set_index("row").reindex(np.arange(len(df)))
    df[f"wxf{side}_cat"] = pd.Categorical(m["cat"].fillna("UNKNOWN").to_numpy(), categories=WX_CATS)
    for f in TAF_FLAGS:
        df[f"wxf{side}_{f}"] = m[f].fillna(0).to_numpy()


_orig_add_dynamic = th.add_dynamic


def add_landed(df):
    cols = ["tail_key", "flight_date", "dep_min", "dest", "origin", "arr_min", "arr_delay"]
    s = df[cols].sort_values(["tail_key", "flight_date", "dep_min"], na_position="last")
    order = s.index
    same = (s["tail_key"].notna() & (s["tail_key"] == s["tail_key"].shift(1))
            & (s["flight_date"] == s["flight_date"].shift(1))
            & (s["dest"].shift(1) == s["origin"]) & (s["arr_min"].shift(1) <= s["dep_min"]))
    p_arr_delay = pd.to_numeric(s["arr_delay"], errors="coerce").shift(1).where(same)
    df["p_arr_delay"] = p_arr_delay.reindex(df.index)
    del s, same, p_arr_delay
    a = pd.to_numeric(df["p_arr_delay"], errors="coerce")
    p_canc = df["p_cancelled"].fillna(0) >= 1
    landed = (df["has_prev"] & ~p_canc & a.notna() & (df["p_arr_min"] + a <= df["asof"])).to_numpy()
    d = a.clip(lower=0).fillna(0).to_numpy()
    b = np.select([d <= 0, d < 15, d < 30, d < 60], LANDED_BUCKETS[:4], LANDED_BUCKETS[4])
    df["inbound_bucket"] = np.where(landed, b, df["inbound_bucket"].to_numpy())
    df["inbound_est"] = np.where(landed, d, df["inbound_est"].to_numpy())
    sl = df["turn_buffer"].to_numpy() - d
    sb = np.select([sl < 0, sl < 15, sl < 30, sl < 60], ["lt_0", "0_15", "15_30", "30_60"], "60p")
    df["slack_bucket"] = np.where(landed & (d > 0), sb, np.where(landed, "unknown", df["slack_bucket"].to_numpy()))


# TRAVNR_CHAIN=1: the plane's earlier legs today, not just the one right before.
# Far out, the leg before has often not left yet, but an earlier one has, and
# its delay tends to carry forward through the day.
CHAIN = os.environ.get("TRAVNR_CHAIN") == "1"
CHAIN_CONTIG = os.environ.get("TRAVNR_CHAIN_CONTIG", "1") == "1"
CHAIN_STRUCT_ONLY = os.environ.get("TRAVNR_CHAIN_STRUCT_ONLY") == "1"
CHAIN_PLACEBO = os.environ.get("TRAVNR_CHAIN_PLACEBO") == "1"
# TRAVNR_CHAIN_LAGS=1 adds how many legs back the departed leg is. Off by default:
# a schedule-only placebo showed that part partly reflects the recorded plane
# sequence (swaps), not what was known at the scoring moment.
CHAIN_LAGS = os.environ.get("TRAVNR_CHAIN_LAGS") == "1"
CHAIN_MAX_BACK = 6
CHAIN_LAG_BUCKETS = ["none", "1", "2", "3p"]


def add_chain(df):
    """chain_delay: departure delay of the nearest earlier leg of the same plane
    today that had left by the as-of moment; chain_lag: how many legs back it is;
    chain_canc: an earlier leg today was cancelled and that was known by then."""
    s = df[["tail_key", "flight_date", "dep_min", "tzdiff", "asof", "dep_delay", "cancelled",
            "origin", "dest"]].sort_values(["tail_key", "flight_date", "dep_min"], na_position="last")
    grp = (s["tail_key"].ne(s["tail_key"].shift()) | s["flight_date"].ne(s["flight_date"].shift())).cumsum()
    grp = np.where(s["tail_key"].isna(), -np.arange(1, len(s) + 1), grp)
    # put every leg of a plane's day on the clock of its first departure airport
    off = s["tzdiff"].groupby(grp).cumsum() - s["tzdiff"]
    dep_ref = (s["dep_min"] - off).to_numpy()
    asof_ref = (s["asof"] - off).to_numpy()
    delay = s["dep_delay"].to_numpy(dtype=float)
    canc = (s["cancelled"].fillna(0) >= 1).to_numpy()
    g = np.asarray(grp)
    n = len(s)
    # walk back only while each earlier leg landed where the next one left from:
    # a break means the recorded plane changed (a swap), which was not known ahead
    org = s["origin"].astype(str).to_numpy(); dst = s["dest"].astype(str).to_numpy()
    link = np.zeros(n, dtype=bool); link[1:] = (g[1:] == g[:-1]) & (dst[:-1] == org[1:])
    cont = np.ones(n, dtype=bool)
    out_delay = np.zeros(n); out_lag = np.zeros(n, dtype=int); out_canc = np.zeros(n)
    for k in range(1, CHAIN_MAX_BACK + 1):
        same = np.zeros(n, dtype=bool); same[k:] = g[k:] == g[:-k]
        if CHAIN_CONTIG:
            lk = np.zeros(n, dtype=bool); lk[k - 1:] = link[:n - k + 1]
            cont = cont & lk
            same = same & cont
        d_k = np.full(n, np.nan); d_k[k:] = dep_ref[:-k]
        dl_k = np.full(n, np.nan); dl_k[k:] = delay[:-k]
        c_k = np.zeros(n, dtype=bool); c_k[k:] = canc[:-k]
        left = same & ~c_k & ~np.isnan(dl_k) & (d_k + np.nan_to_num(dl_k) <= asof_ref)
        if CHAIN_PLACEBO:  # diagnostic: "left" from the schedule alone, no real outcomes
            left = same & (d_k <= asof_ref); c_k = np.zeros(n, dtype=bool)
        take = left & (out_lag == 0)
        out_delay = np.where(take, np.clip(np.nan_to_num(dl_k), 0, None), out_delay)
        out_lag = np.where(take, k, out_lag)
        out_canc = np.where(same & c_k & (d_k <= asof_ref), 1.0, out_canc)
    if CHAIN_STRUCT_ONLY or CHAIN_PLACEBO:  # diagnostic: keep which legs had left, drop how late they were
        out_delay = np.zeros(n)
    df.loc[s.index, "chain_delay"] = out_delay
    df.loc[s.index, "chain_lag"] = out_lag
    df.loc[s.index, "chain_canc"] = out_canc
    lag = df["chain_lag"].to_numpy()
    df["chain_lag_bucket"] = np.select([lag == 0, lag == 1, lag == 2], ["none", "1", "2"], "3p")


def add_dynamic(df, horizon_h):
    df = _orig_add_dynamic(df, horizon_h)
    if LANDED:
        add_landed(df)
    if CHAIN:
        add_chain(df)
    date = df["flight_date"].dt.strftime("%Y%m%d")
    o_key = df["origin"].astype(str) + "|" + date
    d_key = df["dest"].astype(str) + "|" + date
    hi_o = df["asof"].to_numpy() - 15
    hi_d = hi_o + df["tzdiff"].to_numpy()
    df["o_hour_n"], df["o_hour_bad"] = window_count(df, o_key, o_key, hi_o - WINDOW, hi_o)
    df["d_hour_n"], df["d_hour_bad"] = window_count(df, o_key, d_key, hi_d - WINDOW, hi_d)
    if ARRIVALS:
        never = np.full(len(df), -999.0)
        df["o_arr_today_n"], df["o_arr_today_bad"] = arrival_count(df, d_key, o_key, never, hi_o)
        df["o_arr_hour_n"], df["o_arr_hour_bad"] = arrival_count(df, d_key, o_key, hi_o - WINDOW, hi_o)
        df["d_arr_today_n"], df["d_arr_today_bad"] = arrival_count(df, d_key, d_key, never, hi_d)
        df["d_arr_hour_n"], df["d_arr_hour_bad"] = arrival_count(df, d_key, d_key, hi_d - WINDOW, hi_d)
        del never
    oc_key = o_key + "|" + df["carrier"].astype(str)
    df["oc_today_n"], df["oc_today_bad"] = window_count(df, oc_key, oc_key, np.full(len(df), -999.0), hi_o)
    if WEATHER_DIR:
        wx, tz = load_weather(WEATHER_DIR)
        asof = df["asof"].to_numpy()
        attach_weather(df, wx, tz, "o", "origin", asof)
        attach_weather(df, wx, tz, "d", "dest", asof + df["tzdiff"].to_numpy())
        del wx
        if TAF:
            taf = load_taf(WEATHER_DIR)
            dep = df["dep_min"].to_numpy()
            arr = dep + df["elapsed"].to_numpy() + df["tzdiff"].to_numpy()
            attach_taf(df, taf, tz, "o", "origin", asof, dep)
            attach_taf(df, taf, tz, "d", "dest", asof + df["tzdiff"].to_numpy(), arr)
            del taf
    return df


_orig_dyn_columns = th.dyn_columns


def dyn_columns(df, prior_bad, airport_today):
    cont, cont_names, cat, cat_names = _orig_dyn_columns(df, prior_bad, airport_today)
    if airport_today:
        extra = []
        for side in ["o_hour", "d_hour", "oc_today"] + (ARR_SIDES if ARRIVALS else []):
            n = df[f"{side}_n"].to_numpy(dtype=np.float64); b = df[f"{side}_bad"].to_numpy(dtype=np.float64)
            extra.append(tm.logit((b + 10 * prior_bad) / (n + 10))); cont_names.append(f"{side}_rate")
            extra.append(np.log1p(n)); cont_names.append(f"{side}_log_n")
        cont = np.column_stack([cont] + extra)
    if airport_today and CHAIN:
        cont = np.column_stack([cont, np.log1p(df["chain_delay"].to_numpy())]); cont_names.append("log_chain_delay")
        v = df["chain_lag_bucket"].to_numpy()
        buckets = CHAIN_LAG_BUCKETS if CHAIN_LAGS else []
        more = [(v == b).astype(float) for b in buckets] + [df["chain_canc"].to_numpy().astype(float)]
        cat_names.extend([f"chain_lag_{b}" for b in buckets] + ["chain_canc"])
        cat = np.column_stack([cat] + more)
    # weather is in both variants: the current score uses it too
    if WEATHER_DIR:
        more = []
        for side in ["o", "d"]:
            v = df[f"wx{side}_cat"].to_numpy()
            for c in WX_CATS:
                more.append((v == c).astype(float)); cat_names.append(f"wx{side}_{c}")
            for f in WX_FLAGS:
                more.append(df[f"wx{side}_{f}"].to_numpy().astype(float)); cat_names.append(f"wx{side}_{f}")
        if TAF:
            for side in ["o", "d"]:
                v = df[f"wxf{side}_cat"].to_numpy()
                for c in WX_CATS:
                    more.append((v == c).astype(float)); cat_names.append(f"wxf{side}_{c}")
                for f in TAF_FLAGS:
                    more.append(df[f"wxf{side}_{f}"].to_numpy().astype(float)); cat_names.append(f"wxf{side}_{f}")
        cat = np.column_stack([cat] + more)
    return cont, cont_names, cat, cat_names


_orig_heuristic = th.heuristic_short


def heuristic_short(df, horizon="short"):
    """riskScorer.ts points, now with its weather points when weather is loaded."""
    total = _orig_heuristic(df, horizon)
    if WEATHER_DIR and "wxo_rc" in df.columns:
        w = {"short": (0.9, 0.8), "medium": (0.7, 0.6), "long": (0.4, 0.3)}[horizon]
        o = np.minimum(20, df["wxo_rc"].to_numpy())
        d = np.minimum(15, np.round(df["wxd_rc"].to_numpy() * 0.7))
        total = np.clip(total + np.round(o * w[0]) + np.round(d * w[1]), 0, 100)
    return total


th.heuristic_short = heuristic_short
th.add_dynamic = add_dynamic
th.dyn_columns = dyn_columns

if __name__ == "__main__":
    th.main()
