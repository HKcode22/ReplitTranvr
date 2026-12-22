#!/usr/bin/env python3
"""
travnr basic trained disruption model (v0.1).

Trains a logistic regression on US DOT / BTS "Reporting Carrier On-Time
Performance" monthly files and compares it with the advance-booking part of the
current rule-based scorer (server/lib/disruption/riskScorer.ts, long horizon).

Label ("disrupted"): arrival 15+ minutes late, cancelled, or diverted
(the DOT definition of "not on time").

Features (all knowable a day or more before departure):
  - carrier, origin, destination, route, flight number: smoothed historical
    disruption rates (target encoding, learned from training months only)
  - flight number's own record over the previous 14 days (same signal the
    current scorer pulls from AeroDataBox), plus how many flights that covers
  - scheduled departure hour, day of week, month (one-hot)
  - log distance

Usage:
  python3 -I train_model.py --data DIR_OR_FILES... --out OUTDIR [--test-month YYYY-MM]

Input: the monthly CSVs (or the .zip files straight from BTS). Both the
"PREZIP" column names (Reporting_Airline, CRSDepTime, ArrDel15, ...) and the
TranStats download names (OP_UNIQUE_CARRIER, CRS_DEP_TIME, ARR_DEL15, ...) work.

Output in OUTDIR:
  model.json     everything trainedRiskModel.ts needs to score a flight
  report.md      plain comparison of the model against the current heuristic
  metrics.json   the same numbers, machine readable
  parity.json    a few scored rows so the TypeScript port can be checked
"""
from __future__ import annotations

import argparse
import glob
import json
import math
import os
import sys
import zipfile
from datetime import datetime, timezone

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, log_loss, roc_auc_score
from sklearn.model_selection import KFold

MODEL_VERSION = "travnr-basic-logreg-v0.1"
SMOOTHING = {"carrier": 50.0, "origin": 100.0, "dest": 100.0, "route": 30.0, "flight": 10.0}
ENCODED = list(SMOOTHING.keys())
RECENT_DAYS = 14

COLUMN_ALIASES = {
    "flight_date": ["FlightDate", "FL_DATE"],
    # Marketing carrier first: travelers and agencies see the marketing flight
    # number (an American Eagle flight shows as AA, not the regional operator).
    "carrier": ["IATA_Code_Marketing_Airline", "MKT_UNIQUE_CARRIER", "MKT_CARRIER", "IATA_CODE_Reporting_Airline", "Reporting_Airline", "OP_UNIQUE_CARRIER", "OP_CARRIER"],
    "flight_num": ["Flight_Number_Marketing_Airline", "MKT_CARRIER_FL_NUM", "Flight_Number_Reporting_Airline", "OP_CARRIER_FL_NUM"],
    "origin": ["Origin", "ORIGIN"],
    "dest": ["Dest", "DEST"],
    "crs_dep_time": ["CRSDepTime", "CRS_DEP_TIME"],
    "dep_delay": ["DepDelay", "DEP_DELAY"],
    "arr_del15": ["ArrDel15", "ARR_DEL15"],
    "cancelled": ["Cancelled", "CANCELLED"],
    "diverted": ["Diverted", "DIVERTED"],
    "distance": ["Distance", "DISTANCE"],
}


# ---------------------------------------------------------------- loading

def _wanted(header) -> list[str]:
    """Only the columns we use (the BTS files have ~110), first match per field."""
    cols = []
    for aliases in COLUMN_ALIASES.values():
        col = next((a for a in aliases if a in header), None)
        if col is not None:
            cols.append(col)
    return cols


def _read_one(path: str) -> pd.DataFrame:
    if path.lower().endswith(".zip"):
        with zipfile.ZipFile(path) as zf:
            csvs = [n for n in zf.namelist() if n.lower().endswith(".csv")]
            if not csvs:
                raise SystemExit(f"{path}: no CSV inside")
            with zf.open(csvs[0]) as fh:
                header = pd.read_csv(fh, nrows=0).columns
            with zf.open(csvs[0]) as fh:
                raw = pd.read_csv(fh, usecols=_wanted(header), low_memory=False)
    else:
        header = pd.read_csv(path, nrows=0).columns
        raw = pd.read_csv(path, usecols=_wanted(header), low_memory=False)
    out = {}
    for name, aliases in COLUMN_ALIASES.items():
        col = next((a for a in aliases if a in raw.columns), None)
        if col is None:
            raise SystemExit(f"{path}: missing column for {name} (looked for {aliases})")
        out[name] = raw[col]
    return pd.DataFrame(out)


def load(paths: list[str]) -> pd.DataFrame:
    files: list[str] = []
    for p in paths:
        if os.path.isdir(p):
            files += sorted(glob.glob(os.path.join(p, "*.csv")) + glob.glob(os.path.join(p, "*.zip")))
        else:
            files.append(p)
    if not files:
        raise SystemExit("no input files found")
    df = pd.concat([_read_one(f) for f in files], ignore_index=True)

    df["flight_date"] = pd.to_datetime(df["flight_date"]).dt.normalize()
    df["carrier"] = df["carrier"].astype(str).str.strip().str.upper()
    df["origin"] = df["origin"].astype(str).str.strip().str.upper()
    df["dest"] = df["dest"].astype(str).str.strip().str.upper()
    df["flight_num"] = pd.to_numeric(df["flight_num"], errors="coerce").fillna(0).astype(int)
    df["crs_dep_time"] = pd.to_numeric(df["crs_dep_time"], errors="coerce").fillna(1200).astype(int)
    for c in ["dep_delay", "arr_del15", "cancelled", "diverted", "distance"]:
        df[c] = pd.to_numeric(df[c], errors="coerce")
    df["cancelled"] = df["cancelled"].fillna(0)
    df["diverted"] = df["diverted"].fillna(0)

    df["label"] = ((df["arr_del15"].fillna(0) >= 1) | (df["cancelled"] >= 1) | (df["diverted"] >= 1)).astype(int)
    # The current scorer's own OTP definition (historicalOtp.ts): departed
    # under 15 minutes late and not cancelled.
    df["dep_ontime"] = ((df["cancelled"] < 1) & (df["dep_delay"].fillna(0) < 15)).astype(int)

    df["hour"] = (df["crs_dep_time"] // 100).clip(0, 23)
    df["dow"] = df["flight_date"].dt.dayofweek  # 0=Mon .. 6=Sun
    df["month"] = df["flight_date"].dt.month
    df["route"] = df["origin"] + "-" + df["dest"]
    df["flight"] = df["carrier"] + df["flight_num"].astype(str)
    df["log_distance"] = np.log1p(df["distance"].fillna(df["distance"].median()))
    return df.sort_values(["flight_date", "crs_dep_time"]).reset_index(drop=True)


# ------------------------------------------------- recent 14-day flight record

def add_recent_record(df: pd.DataFrame) -> pd.DataFrame:
    """For each row, the same flight number's departure record over the RECENT_DAYS days
    before its date (the day itself excluded), as AeroDataBox history would
    give the live scorer."""
    daily = (
        df.groupby(["flight", "flight_date"])
        .agg(n=("label", "size"), dep_ok=("dep_ontime", "sum"))
        .reset_index()
        .sort_values(["flight", "flight_date"])
    )
    parts = []
    for _, g in daily.groupby("flight", sort=False):
        g = g.set_index("flight_date")
        roll = g[["n", "dep_ok"]].rolling(f"{RECENT_DAYS}D", closed="left").sum().fillna(0)
        roll["flight"] = g["flight"].iloc[0]
        parts.append(roll.reset_index())
    rec = pd.concat(parts, ignore_index=True)
    rec.columns = ["flight_date", "recent_n", "recent_dep_ok", "flight"]
    df = df.merge(rec, on=["flight", "flight_date"], how="left")
    for c in ["recent_n", "recent_dep_ok"]:
        df[c] = df[c].fillna(0)
    # "Recent disrupted" uses the live scorer's own definition (departed 15+
    # min late or cancelled), because that is what AeroDataBox history gives
    # at run time: recentDisrupted = sampleSize * (1 - onTimeRate).
    df["recent_dis"] = df["recent_n"] - df["recent_dep_ok"]
    return df


# ------------------------------------------------------------ encodings

def fit_encoding(keys: pd.Series, y: pd.Series, prior: float, k: float) -> dict[str, float]:
    s = pd.DataFrame({"k": keys, "y": y}).groupby("k")["y"].agg(["sum", "count"])
    rate = (s["sum"] + k * prior) / (s["count"] + k)
    return {str(i): float(v) for i, v in rate.items()}


def logit(p: np.ndarray | float) -> np.ndarray | float:
    p = np.clip(p, 1e-4, 1 - 1e-4)
    return np.log(p / (1 - p))


def recent_rate(recent_dis, recent_n, prior: float, k: float = 5.0):
    return (recent_dis + k * prior) / (recent_n + k)


def build_matrix(df: pd.DataFrame, enc: dict, prior: float, enc_override: dict | None = None) -> np.ndarray:
    cols = []
    for name in ENCODED:
        if enc_override is not None and name in enc_override:
            rates = enc_override[name]
        else:
            rates = df[name].astype(str).map(enc[name]).fillna(prior).to_numpy()
        cols.append(logit(rates))
    cols.append(logit(recent_rate(df["recent_dis"].to_numpy(), df["recent_n"].to_numpy(), prior)))
    cols.append(np.log1p(df["recent_n"].to_numpy()))
    cols.append(df["log_distance"].to_numpy())
    for h in range(24):
        cols.append((df["hour"].to_numpy() == h).astype(float))
    for d in range(7):
        cols.append((df["dow"].to_numpy() == d).astype(float))
    for m in range(1, 13):
        cols.append((df["month"].to_numpy() == m).astype(float))
    return np.column_stack(cols)


FEATURE_NAMES = (
    [f"enc_{n}" for n in ENCODED]
    + ["recent_rate", "recent_log_n", "log_distance"]
    + [f"hour_{h}" for h in range(24)]
    + [f"dow_{d}" for d in range(7)]
    + [f"month_{m}" for m in range(1, 13)]
)
N_CONTINUOUS = len(ENCODED) + 3


# ------------------------------------------------- current heuristic (static)

def heuristic_long_horizon(df: pd.DataFrame) -> np.ndarray:
    """riskScorer.ts at the 'long' horizon (more than 24h out), where live
    signals are not yet available: inbound delay, ground stops and weather are
    0, carrier health is the unknown default (3), and historical OTP comes from
    the flight's last 14 days. Mirrors the TypeScript point tables exactly."""
    hour = df["hour"].to_numpy()
    tod = np.select([hour < 14, hour < 18, hour < 20], [0, 1, 2], 4)
    conn = np.select([hour < 10, hour < 14, hour < 18], [0, 1, 3], 5)
    # dayOfWeekRaw uses getUTCDay (0=Sun); pandas dow is 0=Mon.
    utc_dow = (df["dow"].to_numpy() + 1) % 7
    dow_pts = np.vectorize({1: 4, 5: 4, 0: 3, 4: 2, 3: 1, 2: 0, 6: 1}.get)(utc_dow)
    n = df["recent_n"].to_numpy()
    otp = np.where(n > 0, df["recent_dep_ok"].to_numpy() / np.maximum(n, 1), 0.75)
    otp_pts = np.select([n < 3, otp >= 0.85, otp >= 0.7, otp >= 0.55], [5, 2, 6, 10], 15)
    w = {"carrier": 1.0, "otp": 1.0, "tod": 0.6, "dow": 1.0, "conn": 1.0}
    total = (
        np.round(3 * w["carrier"])
        + np.round(otp_pts * w["otp"])
        + np.round(tod * w["tod"])
        + np.round(dow_pts * w["dow"])
        + np.round(conn * w["conn"])
    )
    return np.clip(total, 0, 100).astype(float)


# ------------------------------------------------------------- metrics

def top_share_metrics(score: np.ndarray, y: np.ndarray, share: float) -> dict:
    n = len(score)
    k = max(1, int(round(n * share)))
    # random tie-break so a coarse score isn't flattered or punished by order
    rng = np.random.default_rng(0)
    order = np.lexsort((rng.random(n), -score))
    flagged = order[:k]
    hits = int(y[flagged].sum())
    return {
        "flagged": k,
        "precision": hits / k,
        "recall": hits / max(1, int(y.sum())),
    }


def evaluate(name: str, score: np.ndarray, y: np.ndarray, prob: np.ndarray | None) -> dict:
    out = {"name": name, "auc": float(roc_auc_score(y, score))}
    if prob is not None:
        out["brier"] = float(brier_score_loss(y, prob))
        out["log_loss"] = float(log_loss(y, np.clip(prob, 1e-6, 1 - 1e-6)))
    out["top10"] = top_share_metrics(score, y, 0.10)
    out["top20"] = top_share_metrics(score, y, 0.20)
    return out


# ----------------------------------------------------------------- main

def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", nargs="+", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--test-month", help="YYYY-MM held out for testing (default: last month in the data)")
    ap.add_argument("--note", default="", help="free text written into the report header")
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)

    df = add_recent_record(load(args.data))
    ym = df["flight_date"].dt.strftime("%Y-%m")
    months = sorted(ym.unique())
    if len(months) >= 2:
        test_month = args.test_month or months[-1]
        test_mask = ym == test_month
        split_desc = f"trained on {', '.join(m for m in months if m != test_month)}; tested on {test_month}"
    else:
        cut = df["flight_date"].quantile(0.75)
        test_mask = df["flight_date"] > cut
        split_desc = f"one month only: trained on days up to {cut.date()}, tested on later days"
    train, test = df[~test_mask].reset_index(drop=True), df[test_mask].reset_index(drop=True)
    if len(train) == 0 or len(test) == 0:
        raise SystemExit("train or test split is empty")

    prior = float(train["label"].mean())

    # Out-of-fold encodings for the training rows so the regression doesn't
    # learn from encodings that already saw each row's own label.
    oof = {name: np.zeros(len(train)) for name in ENCODED}
    for tr_idx, va_idx in KFold(5, shuffle=True, random_state=0).split(train):
        tr = train.iloc[tr_idx]
        for name in ENCODED:
            e = fit_encoding(tr[name].astype(str), tr["label"], prior, SMOOTHING[name])
            oof[name][va_idx] = train.iloc[va_idx][name].astype(str).map(e).fillna(prior).to_numpy()
    enc = {name: fit_encoding(train[name].astype(str), train["label"], prior, SMOOTHING[name]) for name in ENCODED}

    X_tr = build_matrix(train, enc, prior, enc_override=oof)
    X_te = build_matrix(test, enc, prior)
    mu = X_tr[:, :N_CONTINUOUS].mean(axis=0)
    sd = X_tr[:, :N_CONTINUOUS].std(axis=0)
    sd[sd == 0] = 1.0
    X_tr[:, :N_CONTINUOUS] = (X_tr[:, :N_CONTINUOUS] - mu) / sd
    X_te[:, :N_CONTINUOUS] = (X_te[:, :N_CONTINUOUS] - mu) / sd

    clf = LogisticRegression(max_iter=2000)
    clf.fit(X_tr, train["label"].to_numpy())
    p_te = clf.predict_proba(X_te)[:, 1]
    y_te = test["label"].to_numpy()

    heur = heuristic_long_horizon(test)
    base_rate_prob = np.full(len(test), prior)

    results = [
        evaluate("Trained model (logistic regression)", p_te, y_te, p_te),
        evaluate("Current rule-based score (long horizon)", heur, y_te, None),
        evaluate("Coin flip at the average rate", base_rate_prob + np.random.default_rng(1).random(len(test)) * 1e-9, y_te, base_rate_prob),
    ]

    # ---------------------------------------------------------------- export
    coef = clf.coef_[0]
    model = {
        "version": MODEL_VERSION,
        "createdAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "label": "arrival 15+ min late, cancelled, or diverted",
        "trainedOn": split_desc,
        "trainRows": int(len(train)),
        "prior": prior,
        "recentDays": RECENT_DAYS,
        "recentSmoothing": 5.0,
        "smoothing": SMOOTHING,
        "intercept": float(clf.intercept_[0]),
        "continuous": {
            name: {"mean": float(mu[i]), "std": float(sd[i]), "coef": float(coef[i])}
            for i, name in enumerate(FEATURE_NAMES[:N_CONTINUOUS])
        },
        "hourCoef": [float(c) for c in coef[N_CONTINUOUS:N_CONTINUOUS + 24]],
        "dowCoef": [float(c) for c in coef[N_CONTINUOUS + 24:N_CONTINUOUS + 31]],  # 0=Mon
        "monthCoef": [float(c) for c in coef[N_CONTINUOUS + 31:N_CONTINUOUS + 43]],  # Jan..Dec
        "distanceMedian": float(train["distance"].median()),
        "encodings": enc,
    }
    with open(os.path.join(args.out, "model.json"), "w") as fh:
        json.dump(model, fh, separators=(",", ":"))

    sample = test.sample(n=min(25, len(test)), random_state=0)
    parity = []
    for idx, r in sample.iterrows():
        parity.append({
            "input": {
                "carrierIata": r["carrier"], "flightNumber": f"{r['carrier']}{int(r['flight_num'])}",
                "originIata": r["origin"], "destinationIata": r["dest"],
                "departureDate": r["flight_date"].strftime("%Y-%m-%d"),
                "departureHour": int(r["hour"]),
                "distanceMiles": None if pd.isna(r["distance"]) else float(r["distance"]),
                "recentFlights": int(r["recent_n"]), "recentDisrupted": int(r["recent_dis"]),
            },
            "probability": float(p_te[idx]),
        })
    with open(os.path.join(args.out, "parity.json"), "w") as fh:
        json.dump(parity, fh, indent=1)

    metrics = {
        "split": split_desc, "trainRows": int(len(train)), "testRows": int(len(test)),
        "testDisruptionRate": float(y_te.mean()), "results": results,
        "heuristicMaxScoreOnTest": float(heur.max()),
        "heuristicShareAtOrAboveAmber18": float((heur >= 18).mean()),
    }
    with open(os.path.join(args.out, "metrics.json"), "w") as fh:
        json.dump(metrics, fh, indent=1)

    # ---------------------------------------------------------------- report
    m, h = results[0], results[1]
    lines = [
        f"# travnr basic model: test report ({MODEL_VERSION})",
        "",
        args.note or "",
        "",
        f"- Data: {split_desc}. {len(train):,} training flights, {len(test):,} test flights.",
        f"- Disrupted (arrival 15+ min late, cancelled or diverted) in the test month: {y_te.mean():.1%}.",
        "",
        "## Of the riskiest 10% of flights each method flags, how many were really disrupted",
        "",
        "| Method | Hit rate in top 10% | Share of all disruptions caught | Ranking quality (AUC) |",
        "|---|---|---|---|",
    ]
    for r in results:
        lines.append(f"| {r['name']} | {r['top10']['precision']:.1%} | {r['top10']['recall']:.1%} | {r['auc']:.3f} |")
    lines += [
        "",
        "AUC: 0.5 is a coin flip, 1.0 is perfect.",
        "",
        f"- The rule-based score never went above {heur.max():.0f} on these flights a day or more out; "
        f"{(heur >= 18).mean():.1%} of flights reached its amber line (18) and none can reach red (40) without live signals.",
        f"- Model probability quality: Brier {m.get('brier', float('nan')):.4f} vs {results[2]['brier']:.4f} for always guessing the average rate (lower is better).",
        "",
        "## What this comparison covers",
        "",
        "Both methods are judged only on what is known a day or more before departure. "
        "Live signals (inbound aircraft delay, FAA ground stops, weather) are not in the historical files, "
        "so they are left out of both sides here and keep working on top of either one.",
    ]
    with open(os.path.join(args.out, "report.md"), "w") as fh:
        fh.write("\n".join(lines) + "\n")

    print("\n".join(lines))


if __name__ == "__main__":
    main()
