#!/usr/bin/env python3
"""
travnr disruption model v0.2: horizon models.

Scores a flight as it would be scored H hours before its scheduled departure,
using only what would be known at that moment:

  - everything v0.1 uses (carrier, airports, route, flight number history,
    last 14 days, hour, day, month, distance)
  - the plane's previous flight that day (same tail number): if it has already
    left, how late it left; if it should have left but hasn't, how late it is so
    far; if it was cancelled; how much turn time is scheduled at this airport and
    how much of it the delay eats; which leg of the day this is
  - "airport today so far" (optional): at the origin and destination, the share
    of flights scheduled at least 15 minutes before the as-of moment that left
    15+ minutes late or were cancelled. A stand-in for what FAA delay programs
    and weather do to an airport, measured from the flights themselves.

It compares, on a later month never trained on:
  1. the current rule-based scorer at the short horizon (inbound aircraft delay
     plus its static points; FAA and weather points are 0 because the historical
     files have no FAA or weather data)
  2. the model with the same information as the rule-based scorer
  3. the model plus "airport today so far"
  4. a gradient boosted model on 3's inputs (headroom check, not exported)

Usage:
  python3 -I train_horizon.py --data DIR --out OUTDIR --horizon-hours 2 [--test-month YYYY-MM]
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import os
from datetime import datetime, timezone

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, roc_auc_score
from sklearn.model_selection import KFold

_spec = importlib.util.spec_from_file_location(
    "travnr_train_model", os.path.join(os.path.dirname(os.path.abspath(__file__)), "train_model.py"))
tm = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(tm)

MODEL_VERSION = "travnr-horizon-logreg-v0.2"

EXTRA_ALIASES = {
    "tail": ["Tail_Number", "TAIL_NUM"],
    "crs_arr_time": ["CRSArrTime", "CRS_ARR_TIME"],
    "crs_elapsed": ["CRSElapsedTime", "CRS_ELAPSED_TIME"],
}
tm.COLUMN_ALIASES.update(EXTRA_ALIASES)

# Leak guard: the BTS tail number is the plane that actually flew, after any
# swaps. Whether a flight "has" an earlier leg, its turn time and its leg number
# all shift when the airline swaps planes around a delay or cancellation, so
# they leak the outcome (a test 24h out, where nothing live is known, scored
# far above the static model). Only what is genuinely observable at the as-of
# moment is kept: the inbound plane's delay once it is due, and turn slack only
# when that delay is known.
INBOUND_BUCKETS = ["none_known", "prev_cancelled", "left_0", "left_1_15", "left_15_30",
                   "left_30_60", "left_60_120", "left_120p", "late_0_15", "late_15_30", "late_30_60", "late_60p"]
SLACK_BUCKETS = ["unknown", "lt_0", "0_15", "15_30", "30_60", "60p"]
LEG_BUCKETS: list[str] = []


def hhmm_to_min(x: pd.Series) -> np.ndarray:
    v = pd.to_numeric(x, errors="coerce").fillna(1200).astype(int).to_numpy()
    return (v // 100) * 60 + (v % 100)


# ------------------------------------------------------------ features

def add_dynamic(df: pd.DataFrame, horizon_h: float) -> pd.DataFrame:
    # modifies df in place (memory)
    df["dep_min"] = hhmm_to_min(df["crs_dep_time"])
    df["arr_min"] = hhmm_to_min(df["crs_arr_time"])
    df["elapsed"] = pd.to_numeric(df["crs_elapsed"], errors="coerce")
    df["elapsed"] = df["elapsed"].fillna(df["elapsed"].median())
    # time-zone difference origin -> destination, from the schedule itself
    tz = (df["arr_min"] - df["dep_min"] - df["elapsed"]).to_numpy()
    tz = ((tz + 720) % 1440) - 720
    df["tzdiff"] = np.round(tz / 30) * 30
    df["asof"] = df["dep_min"] - horizon_h * 60.0

    # ---- previous leg of the same aircraft, same date
    tail = df["tail"].astype(str).str.strip().str.upper()
    valid_tail = tail.str.len().gt(1) & ~tail.isin(["NAN", "NONE", ""])
    df["tail_key"] = np.where(valid_tail, tail, None)
    order = df.sort_values(["tail_key", "flight_date", "dep_min"], na_position="last").index
    s = df.loc[order]
    same = (s["tail_key"].notna()
            & (s["tail_key"] == s["tail_key"].shift(1))
            & (s["flight_date"] == s["flight_date"].shift(1)))
    prev = pd.DataFrame({
        "p_dest": s["dest"].shift(1), "p_arr_min": s["arr_min"].shift(1), "p_elapsed": s["elapsed"].shift(1),
        "p_dep_delay": s["dep_delay"].shift(1), "p_cancelled": s["cancelled"].shift(1),
    }, index=s.index)
    leg = s.groupby(["tail_key", "flight_date"], dropna=False).cumcount() + 1
    ok = same & (prev["p_dest"] == s["origin"]) & (prev["p_arr_min"] <= s["dep_min"])
    for c in prev.columns:
        df.loc[order, c] = prev[c].where(ok).to_numpy()
    df.loc[order, "leg"] = np.where(s["tail_key"].notna(), leg, 1)
    for c in ["p_arr_min", "p_elapsed", "p_dep_delay", "p_cancelled", "leg"]:
        df[c] = pd.to_numeric(df[c], errors="coerce")
    df["has_prev"] = df["p_arr_min"].notna()

    # previous leg's departure, converted into this airport's local time
    p_sched_dep = df["p_arr_min"] - df["p_elapsed"]
    p_act_dep = p_sched_dep + df["p_dep_delay"].fillna(0)
    asof = df["asof"]
    p_canc = df["p_cancelled"].fillna(0) >= 1
    left = df["has_prev"] & ~p_canc & (p_act_dep <= asof)
    waiting = df["has_prev"] & ~p_canc & ~left & (p_sched_dep <= asof)
    known_canc = df["has_prev"] & p_canc & (p_sched_dep <= asof)
    inbound_left = np.where(left, df["p_dep_delay"].fillna(0).clip(lower=0), 0.0)
    inbound_wait = np.where(waiting, (asof - p_sched_dep).clip(lower=0), 0.0)
    df["inbound_est"] = np.maximum(inbound_left, inbound_wait)
    df["turn_buffer"] = np.where(df["has_prev"], df["dep_min"] - df["p_arr_min"], np.nan)
    df["slack"] = df["turn_buffer"] - df["inbound_est"]

    d = df["inbound_est"].to_numpy()
    conds = [
        known_canc.to_numpy(),
        left.to_numpy() & (d <= 0), left.to_numpy() & (d < 15), left.to_numpy() & (d < 30),
        left.to_numpy() & (d < 60), left.to_numpy() & (d < 120), left.to_numpy(),
        waiting.to_numpy() & (d < 15), waiting.to_numpy() & (d < 30), waiting.to_numpy() & (d < 60),
        waiting.to_numpy(),
    ]
    names = ["prev_cancelled", "left_0", "left_1_15", "left_15_30", "left_30_60", "left_60_120",
             "left_120p", "late_0_15", "late_15_30", "late_30_60", "late_60p"]
    df["inbound_bucket"] = np.select(conds, names, "none_known")
    sl = df["slack"].to_numpy()
    known_late = (left | waiting).to_numpy() & (d > 0)
    df["slack_bucket"] = np.select(
        [~known_late, sl < 0, sl < 15, sl < 30, sl < 60],
        ["unknown", "lt_0", "0_15", "15_30", "30_60"], "60p")
    lg = df["leg"].to_numpy()
    df["leg_bucket"] = np.where(lg >= 6, "6p", lg.astype(int).astype(str))

    # ---- airport today so far (origin, and destination in its own time)
    df["dep_bad"] = ((df["cancelled"] >= 1) | (df["dep_delay"].fillna(0) >= 15)).astype(int)
    for side, airport_col, offset in [("o", "origin", 0.0), ("d", "dest", df["tzdiff"].to_numpy())]:
        n, bad = airport_so_far(df, airport_col, df["asof"].to_numpy() + offset - 15)
        df[f"{side}_today_n"] = n
        df[f"{side}_today_bad"] = bad
    return df


def airport_so_far(df: pd.DataFrame, airport_col: str, query_min: np.ndarray):
    """For each row: departures from airport_col on the same date scheduled at or
    before query_min, and how many of those left 15+ late or were cancelled."""
    key = df["origin"].astype(str) + "|" + df["flight_date"].dt.strftime("%Y%m%d")
    codes, uniq = pd.factorize(key)
    lookup = {k: i for i, k in enumerate(uniq)}
    base = codes.astype(np.int64) * 4000 + (df["dep_min"].to_numpy() + 1000)
    srt = np.argsort(base, kind="stable")
    base_sorted = base[srt]
    bad_cum = np.concatenate([[0], np.cumsum(df["dep_bad"].to_numpy()[srt])])
    group_start = np.searchsorted(base_sorted, codes.astype(np.int64) * 4000, side="left")

    qkey = (df[airport_col].astype(str) + "|" + df["flight_date"].dt.strftime("%Y%m%d")).map(lookup)
    have = qkey.notna().to_numpy()
    qcode = qkey.fillna(0).astype(np.int64).to_numpy()
    qmin = np.clip(query_min, -999, 2999)
    qval = qcode * 4000 + (qmin + 1000).astype(np.int64)
    pos = np.searchsorted(base_sorted, qval, side="right")
    start = np.searchsorted(base_sorted, qcode * 4000, side="left")
    n = np.where(have, pos - start, 0)
    bad = np.where(have, bad_cum[pos] - bad_cum[start], 0)
    return n.astype(float), bad.astype(float)


def compact(df: pd.DataFrame) -> pd.DataFrame:
    """Drop working columns and store repeated strings as categories, so the
    train/test split of a full year fits in memory."""
    drop = ["tail", "tail_key", "crs_arr_time", "crs_elapsed", "p_dest", "arr_del15",
            "dep_ontime", "diverted", "arr_delay", "p_arr_delay", "p_elapsed", "slack", "elapsed",
            "crs_dep_time", "dep_delay", "p_dep_delay", "p_cancelled", "p_arr_min", "arr_min", "asof"]
    df = df.drop(columns=[c for c in drop if c in df.columns])
    for c in ["carrier", "origin", "dest", "route", "flight", "inbound_bucket", "slack_bucket"]:
        df[c] = df[c].astype("category")
    return df


# --------------------------------------------------------------- matrix

def dyn_columns(df: pd.DataFrame, prior_bad: float, airport_today: bool) -> tuple[np.ndarray, list[str], list[str]]:
    cols, cont_names, cat_names = [], [], []
    cols.append(np.log1p(df["inbound_est"].to_numpy())); cont_names.append("log_inbound_est")
    if airport_today:
        for side in ["o", "d"]:
            n = df[f"{side}_today_n"].to_numpy(); b = df[f"{side}_today_bad"].to_numpy()
            cols.append(tm.logit((b + 10 * prior_bad) / (n + 10))); cont_names.append(f"{side}_today_rate")
            cols.append(np.log1p(n)); cont_names.append(f"{side}_today_log_n")
    cat_cols = []
    for name, buckets, col in [("inbound", INBOUND_BUCKETS, "inbound_bucket"),
                               ("slack", SLACK_BUCKETS, "slack_bucket"), ("leg", LEG_BUCKETS, "leg_bucket")]:
        v = df[col].to_numpy()
        for b in buckets:
            cat_cols.append((v == b).astype(float)); cat_names.append(f"{name}_{b}")
    return np.column_stack(cols), cont_names, np.column_stack(cat_cols), cat_names


def build(df, enc, prior, prior_bad, airport_today, enc_override=None):
    X0 = tm.build_matrix(df, enc, prior, enc_override)
    Xc, cont_names, Xk, cat_names = dyn_columns(df, prior_bad, airport_today)
    cont = np.column_stack([X0[:, :tm.N_CONTINUOUS], Xc])
    cat = np.column_stack([X0[:, tm.N_CONTINUOUS:], Xk])
    names_cont = tm.FEATURE_NAMES[:tm.N_CONTINUOUS] + cont_names
    names_cat = tm.FEATURE_NAMES[tm.N_CONTINUOUS:] + cat_names
    return cont, cat, names_cont, names_cat


# ------------------------------------------------------------ heuristic

HEUR_WEIGHTS = {  # riskScorer.ts HORIZON_WEIGHTS, the signals we can reproduce
    "short": {"inbound": 1.0, "carrier": 1.0, "otp": 0.3, "tod": 1.0, "dow": 0.5, "conn": 0.5},
    "medium": {"inbound": 0.6, "carrier": 1.0, "otp": 0.6, "tod": 0.8, "dow": 0.8, "conn": 0.8},
    "long": {"inbound": 0.0, "carrier": 1.0, "otp": 1.0, "tod": 0.6, "dow": 1.0, "conn": 1.0},
}


def heuristic_horizon_name(h: float) -> str:
    return "short" if h <= 4 else "medium" if h <= 24 else "long"


def heuristic_short(df: pd.DataFrame, horizon: str = "short") -> np.ndarray:
    """riskScorer.ts at the given horizon: inbound aircraft delay plus the
    static points, at that horizon's weights. FAA and weather points are 0 here
    (no such data in the historical files)."""
    w = HEUR_WEIGHTS[horizon]
    m = df["inbound_est"].to_numpy()
    inbound = np.select([m <= 0, m <= 15, m <= 30, m <= 60], [0, 8, 16, 28], 40)
    hour = df["hour"].to_numpy()
    tod = np.select([hour < 14, hour < 18, hour < 20], [0, 1, 2], 4)
    conn = np.select([hour < 10, hour < 14, hour < 18], [0, 1, 3], 5)
    utc_dow = (df["dow"].to_numpy() + 1) % 7
    dow_pts = np.vectorize({1: 4, 5: 4, 0: 3, 4: 2, 3: 1, 2: 0, 6: 1}.get)(utc_dow)
    n = df["recent_n"].to_numpy()
    otp = np.where(n > 0, df["recent_dep_ok"].to_numpy() / np.maximum(n, 1), 0.75)
    otp_pts = np.select([n < 3, otp >= 0.85, otp >= 0.7, otp >= 0.55], [5, 2, 6, 10], 15)
    total = (np.round(inbound * w["inbound"]) + np.round(3 * w["carrier"]) + np.round(otp_pts * w["otp"])
             + np.round(tod * w["tod"]) + np.round(dow_pts * w["dow"]) + np.round(conn * w["conn"]))
    return np.clip(total, 0, 100).astype(float)


# ----------------------------------------------------------------- main

def row_input(r) -> dict:
    """The live model input (TrainedModelInput) for one prepared row, as travnr would build it."""
    return {
        "carrierIata": r["carrier"], "flightNumber": f"{r['carrier']}{int(r['flight_num'])}",
        "originIata": r["origin"], "destinationIata": r["dest"],
        "departureDate": r["flight_date"].strftime("%Y-%m-%d"), "departureHour": int(r["hour"]),
        "distanceMiles": None if pd.isna(r["distance"]) else float(r["distance"]),
        "recentFlights": int(r["recent_n"]), "recentDisrupted": int(r["recent_dis"]),
        "inbound": {
            "status": ("cancelled" if r["inbound_bucket"] == "prev_cancelled" else
                       "departed" if r["inbound_bucket"].startswith("left_") else
                       "landed" if r["inbound_bucket"].startswith("landed_") else
                       "not_departed_yet" if r["inbound_bucket"].startswith("late_") else "none_known"),
            "delayMinutes": float(r["inbound_est"]),
            "scheduledTurnMinutes": None if pd.isna(r["turn_buffer"]) else float(r["turn_buffer"]),
        },
        "originToday": {"scheduled": float(r["o_today_n"]), "disrupted": float(r["o_today_bad"])},
        "destinationToday": {"scheduled": float(r["d_today_n"]), "disrupted": float(r["d_today_bad"])},
        **({"originLastHour": {"scheduled": float(r["o_hour_n"]), "disrupted": float(r["o_hour_bad"])},
            "destinationLastHour": {"scheduled": float(r["d_hour_n"]), "disrupted": float(r["d_hour_bad"])},
            "carrierAtOriginToday": {"scheduled": float(r["oc_today_n"]), "disrupted": float(r["oc_today_bad"])}}
           if "o_hour_n" in r.index else {}),
        **({"originArrivalsToday": {"scheduled": float(r["o_arr_today_n"]), "disrupted": float(r["o_arr_today_bad"])},
            "originArrivalsLastHour": {"scheduled": float(r["o_arr_hour_n"]), "disrupted": float(r["o_arr_hour_bad"])},
            "destinationArrivalsToday": {"scheduled": float(r["d_arr_today_n"]), "disrupted": float(r["d_arr_today_bad"])},
            "destinationArrivalsLastHour": {"scheduled": float(r["d_arr_hour_n"]), "disrupted": float(r["d_arr_hour_bad"])}}
           if "o_arr_today_n" in r.index else {}),
        **({"originWeather": {"flightCategory": str(r["wxo_cat"]), "hasThunderstorm": bool(r["wxo_ts"]),
                              "hasFreezing": bool(r["wxo_fz"]), "windSpeedKt": 30.0 if r["wxo_windy"] else 0.0, "gustSpeedKt": None},
            "destinationWeather": {"flightCategory": str(r["wxd_cat"]), "hasThunderstorm": bool(r["wxd_ts"]),
                                   "hasFreezing": bool(r["wxd_fz"]), "windSpeedKt": 30.0 if r["wxd_windy"] else 0.0, "gustSpeedKt": None}}
           if "wxo_cat" in r.index else {}),
        **({f"{name}Forecast": {"flightCategory": str(r[f"wxf{k}_cat"]), "hasThunderstorm": bool(r[f"wxf{k}_ts"]),
                                "hasFreezing": bool(r[f"wxf{k}_fz"]), "windSpeedKt": 30.0 if r[f"wxf{k}_windy"] else 0.0,
                                "gustSpeedKt": None, "temporaryThunderstorm": bool(r[f"wxf{k}_tts"]),
                                "temporaryIfr": bool(r[f"wxf{k}_tifr"])}
            for name, k in [("origin", "o"), ("destination", "d")]}
           if "wxfo_cat" in r.index else {}),
        **({"aircraftEarlier": {"legsBack": int(r["chain_lag"]), "delayMinutes": float(r["chain_delay"]),
                                "cancelledEarlier": bool(r["chain_canc"])}}
           if "chain_lag" in r.index else {}),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", nargs="+", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--horizon-hours", type=float, default=2.0)
    ap.add_argument("--test-month")
    ap.add_argument("--no-gbm", action="store_true")
    ap.add_argument("--max-fit-rows", type=int, default=2_000_000,
                    help="random training rows used to fit the regression (encodings still use every row)")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    H = a.horizon_hours

    df = tm.add_recent_record(tm.load(a.data))
    df = compact(add_dynamic(df, H))
    ym = df["flight_date"].dt.strftime("%Y-%m")
    months = sorted(ym.unique())
    test_month = a.test_month or months[-1]
    te = (ym == test_month).to_numpy()
    tr_mask = ~te & (ym < test_month).to_numpy()
    train, test = df[tr_mask].reset_index(drop=True), df[te].reset_index(drop=True)
    del df
    split = f"trained on {months[0]} to {max(m for m in months if m < test_month)}; tested on {test_month}"
    prior = float(train["label"].mean())
    prior_bad = float(train["dep_bad"].mean())
    y_tr, y_te = train["label"].to_numpy(), test["label"].to_numpy()

    oof = {name: np.zeros(len(train)) for name in tm.ENCODED}
    for i_tr, i_va in KFold(5, shuffle=True, random_state=0).split(train):
        t = train.iloc[i_tr]
        for name in tm.ENCODED:
            e = tm.fit_encoding(t[name].astype(str), t["label"], prior, tm.SMOOTHING[name])
            oof[name][i_va] = train.iloc[i_va][name].astype(str).map(e).fillna(prior).to_numpy()
    enc = {name: tm.fit_encoding(train[name].astype(str), train["label"], prior, tm.SMOOTHING[name]) for name in tm.ENCODED}
    dist_med = float(train["distance"].median())

    # TRAVNR_TRACKED=FILE (from export_tracked.ts): travnr's own scored flights,
    # added to the fitting rows with weight TRAVNR_TRACKED_WEIGHT (default 5);
    # those departing in the test month are scored separately instead.
    trk = None
    if os.environ.get("TRAVNR_TRACKED"):
        _spec_t = importlib.util.spec_from_file_location("tracked", os.path.join(os.path.dirname(os.path.abspath(__file__)), "tracked.py"))
        _tracked = importlib.util.module_from_spec(_spec_t); _spec_t.loader.exec_module(_tracked)
        tx, ty, ex, ey = _tracked.load(os.environ["TRAVNR_TRACKED"], H, test_month)
        trk = {"mod": _tracked, "tr_x": tx, "tr_y": ty, "te_x": ex, "te_y": ey,
               "w": float(os.environ.get("TRAVNR_TRACKED_WEIGHT", "5"))}
        print(f"tracked flights: {len(tx)} training rows, {len(ex)} test rows", flush=True)

    def with_tracked(c, k, y, names_c, names_k):
        """Fitting rows plus tracked training rows, and their weights."""
        w = np.ones(len(y))
        if not trk or not len(trk["tr_x"]):
            return c, k, y, w
        tc, tk = trk["mod"].matrix(trk["tr_x"], names_c, names_k, enc, prior, prior_bad, 5.0, dist_med)
        return (np.vstack([c, tc.astype(c.dtype)]), np.vstack([k, tk.astype(k.dtype)]),
                np.concatenate([y, trk["tr_y"]]), np.concatenate([w, np.full(len(trk["tr_y"]), trk["w"])]))

    def tracked_test(names_c, names_k):
        return trk["mod"].matrix(trk["te_x"], names_c, names_k, enc, prior, prior_bad, 5.0, dist_med)

    # Fit on a random subset to keep memory in bounds; a regression with ~75
    # inputs gains nothing from millions more rows.
    rng = np.random.default_rng(0)
    fit_idx = np.sort(rng.choice(len(train), size=min(a.max_fit_rows, len(train)), replace=False))
    fit = train.iloc[fit_idx].reset_index(drop=True)
    fit_oof = {name: oof[name][fit_idx] for name in tm.ENCODED}
    y_fit = fit["label"].to_numpy()

    results, exported = [], None
    for variant, airport_today in [("Model, same information as the current score", False),
                                   ("Model plus airport today so far", True)]:
        c_tr, k_tr, names_c, names_k = build(fit, enc, prior, prior_bad, airport_today, fit_oof)
        y_v, w_v = y_fit, None
        if airport_today:
            c_tr, k_tr, y_v, w_v = with_tracked(c_tr, k_tr, y_fit, names_c, names_k)
        c_te, k_te, _, _ = build(test, enc, prior, prior_bad, airport_today)
        mu, sd = c_tr.mean(0), c_tr.std(0); sd[sd < 1e-9] = 1  # constant inputs (e.g. same-day counts a day out)
        X_tr = np.column_stack([(c_tr - mu) / sd, k_tr]); X_te = np.column_stack([(c_te - mu) / sd, k_te])
        del c_tr, k_tr
        clf = LogisticRegression(max_iter=3000).fit(X_tr, y_v, sample_weight=w_v)
        del X_tr
        p = clf.predict_proba(X_te)[:, 1]
        r = tm.evaluate(variant, p, y_te, p); results.append(r)
        if airport_today:
            coef = clf.coef_[0]; nc = len(names_c)
            exported = {
                "version": MODEL_VERSION, "horizonHours": H,
                "createdAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                "label": "arrival 15+ min late, cancelled, or diverted", "trainedOn": split,
                "prior": prior, "priorDepBad": prior_bad, "recentDays": tm.RECENT_DAYS, "recentSmoothing": 5.0,
                "smoothing": tm.SMOOTHING, "intercept": float(clf.intercept_[0]),
                "continuous": {n: {"mean": float(mu[i]), "std": float(sd[i]), "coef": float(coef[i])} for i, n in enumerate(names_c)},
                "categorical": {n: float(coef[nc + j]) for j, n in enumerate(names_k)},
                "distanceMedian": dist_med, "encodings": enc,
            }
            best_p, best_test_feats = p, test
            if trk and len(trk["te_x"]):
                tc, tk = tracked_test(names_c, names_k)
                trk["p_logreg"] = clf.predict_proba(np.column_stack([(tc - mu) / sd, tk]))[:, 1]

    hname = heuristic_horizon_name(H)
    heur = heuristic_short(test, hname)
    results.insert(0, tm.evaluate(f"Current rule-based score ({hname} horizon weights)", heur, y_te, None))

    n_train = int(len(train))
    gbm_export = None
    if not a.no_gbm:
        del train, oof
        c_tr, k_tr, names_c, names_k = build(fit, enc, prior, prior_bad, True, fit_oof)
        c_tr, k_tr, y_g, w_g = with_tracked(c_tr, k_tr, y_fit, names_c, names_k)
        c_te, k_te, _, _ = build(test, enc, prior, prior_bad, True)
        gp = [float(x) for x in os.environ.get("TRAVNR_GBM_PARAMS", "400:0.08:63").split(":")]
        g = HistGradientBoostingClassifier(max_iter=int(gp[0]), learning_rate=gp[1], max_leaf_nodes=int(gp[2]),
                                           random_state=0)
        Xg = np.column_stack([c_tr, k_tr]).astype(np.float32); del c_tr, k_tr
        if os.environ.get("TRAVNR_GBM_GRID"):
            # diagnostic: compare tree sizes on 10% of the fitting rows held back
            from sklearn.metrics import log_loss, roc_auc_score
            Xg_te_grid = np.column_stack([c_te, k_te]).astype(np.float32)
            hold = np.random.default_rng(1).random(len(y_g)) < 0.1
            grid = []
            for spec in os.environ["TRAVNR_GBM_GRID"].split(","):
                it, lr, lv = spec.split(":")
                gg = HistGradientBoostingClassifier(max_iter=int(it), learning_rate=float(lr), max_leaf_nodes=int(lv),
                                                    random_state=0).fit(Xg[~hold], y_g[~hold])
                pv = gg.predict_proba(Xg[hold])[:, 1]
                pt = gg.predict_proba(Xg_te_grid)[:, 1]
                ev = tm.evaluate(spec, pt, y_te, pt)
                grid.append({"spec": spec, "val_log_loss": float(log_loss(y_g[hold], pv)),
                             "val_auc": float(roc_auc_score(y_g[hold], pv)), "test": ev})
                print("grid", spec, grid[-1]["val_log_loss"], grid[-1]["val_auc"], ev["top10"]["precision"], ev["auc"], flush=True)
                del gg
            with open(os.path.join(a.out, "grid.json"), "w") as fh:
                json.dump(grid, fh, indent=1)
            del Xg_te_grid
        g.fit(Xg, y_g, sample_weight=w_g); del Xg
        if trk and len(trk["te_x"]):
            tc, tk = tracked_test(names_c, names_k)
            trk["p_gbm"] = g.predict_proba(np.column_stack([tc, tk]))[:, 1]
        Xg_te = np.column_stack([c_te, k_te])
        pg = g.predict_proba(Xg_te)[:, 1]
        results.append(tm.evaluate("Gradient boosted, same inputs", pg, y_te, pg))
        if os.environ.get("TRAVNR_EXPORT_GBM") == "1":
            trees = []
            for it in g._predictors:
                nd = it[0].nodes
                trees.append({"f": nd["feature_idx"].astype(int).tolist(), "t": [float(x) for x in nd["num_threshold"]],
                              "m": nd["missing_go_to_left"].astype(int).tolist(), "l": nd["left"].astype(int).tolist(),
                              "r": nd["right"].astype(int).tolist(), "leaf": nd["is_leaf"].astype(int).tolist(),
                              "v": [float(x) for x in nd["value"]]})
            gbm_export = {k: v for k, v in exported.items() if k not in ("intercept", "continuous", "categorical")}
            gbm_export.update({"version": MODEL_VERSION.replace("logreg", "gbm"), "type": "gbm",
                               "features": names_c + names_k,
                               "baseline": float(np.ravel(g._baseline_prediction)[0]), "trees": trees})
            gbm_p = pg

    with open(os.path.join(a.out, "model.json"), "w") as fh:
        json.dump(exported, fh, separators=(",", ":"))
    sample = best_test_feats.sample(n=min(25, len(best_test_feats)), random_state=0)
    if "wxo_cat" in best_test_feats.columns:
        # make sure every weather state the encoding handles shows up in the parity rows
        extra = []
        for col, val in [("wxo_cat", "UNKNOWN"), ("wxo_cat", "IFR"), ("wxo_cat", "LIFR"), ("wxd_cat", "LIFR"),
                         ("wxo_ts", 1), ("wxd_ts", 1), ("wxo_fz", 1), ("wxo_windy", 1), ("wxd_windy", 1),
                         ("wxfo_cat", "IFR"), ("wxfd_cat", "LIFR"), ("wxfo_cat", "UNKNOWN"), ("wxfo_ts", 1),
                         ("wxfd_tts", 1), ("wxfo_tifr", 1), ("wxfo_fz", 1),
                         ("chain_lag_bucket", "2"), ("chain_lag_bucket", "3p"), ("chain_canc", 1)]:
            if col not in best_test_feats.columns:
                continue
            hit = best_test_feats[best_test_feats[col] == val]
            if len(hit):
                extra.append(hit.sample(n=min(3, len(hit)), random_state=1))
        if extra:
            sample = pd.concat([sample] + extra)
            sample = sample[~sample.index.duplicated()]
    parity = []
    for idx, r in sample.iterrows():
        parity.append({"input": row_input(r), "probability": float(best_p[idx])})
    with open(os.path.join(a.out, "parity.json"), "w") as fh:
        json.dump(parity, fh, indent=1)
    if gbm_export is not None:
        with open(os.path.join(a.out, "gbm.json"), "w") as fh:
            json.dump(gbm_export, fh, separators=(",", ":"))
        gpar = [{"input": row["input"], "probability": float(gbm_p[idx])} for row, idx in zip(parity, sample.index)]
        with open(os.path.join(a.out, "gbm-parity.json"), "w") as fh:
            json.dump(gpar, fh, indent=1)

    cover = {
        "share_with_prev_leg": float(test["has_prev"].mean()),
        "share_inbound_known_late_15p": float((test["inbound_est"] >= 15).mean()),
    }
    metrics = {"horizonHours": H, "split": split, "trainRows": n_train, "testRows": int(len(test)),
               "testDisruptionRate": float(y_te.mean()), "coverage": cover, "results": results}
    if trk:
        metrics["tracked"] = {"trainRows": len(trk["tr_x"]), "testRows": len(trk["te_x"]), "weight": trk["w"],
                              "testDisruptionRate": float(trk["te_y"].mean()) if len(trk["te_y"]) else None}
        for fam in ("logreg", "gbm"):
            pp = trk.get(f"p_{fam}")
            if pp is not None and 0 < trk["te_y"].sum() < len(trk["te_y"]):
                metrics["tracked"][fam] = tm.evaluate(f"{fam} on travnr's tracked flights", pp, trk["te_y"], pp)
    with open(os.path.join(a.out, "metrics.json"), "w") as fh:
        json.dump(metrics, fh, indent=1)

    lines = [f"# travnr horizon model, {H:g} hours before departure ({MODEL_VERSION})", "",
             f"- Data: {split}. {n_train:,} training flights, {len(test):,} test flights; {y_te.mean():.1%} disrupted in the test month.",
             f"- {cover['share_with_prev_leg']:.0%} of test flights had an earlier flight on the same plane that day; "
             f"{cover['share_inbound_known_late_15p']:.1%} had a known 15+ minute inbound delay {H:g}h out.", "",
             "| Method | Hit rate in top 10% | Share of disruptions caught (top 10%) | Hit rate in top 20% | AUC |",
             "|---|---|---|---|---|"]
    for r in results:
        lines.append(f"| {r['name']} | {r['top10']['precision']:.1%} | {r['top10']['recall']:.1%} | {r['top20']['precision']:.1%} | {r['auc']:.3f} |")
    if os.environ.get("TRAVNR_WEATHER"):
        note = ("Weather is the latest airport weather report at or before the scoring time, from the Iowa State "
                "airport weather archive, scored the same way as the live weather check; the rule-based score gets its "
                "weather points from it. FAA points are 0 because the historical files hold no FAA data. ")
    else:
        note = "The rule-based score's FAA and weather points are 0 here because the historical files hold no FAA or weather data; "
    lines += ["", note + "\"airport today so far\" is measured from the flights themselves."]
    with open(os.path.join(a.out, "report.md"), "w") as fh:
        fh.write("\n".join(lines) + "\n")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
