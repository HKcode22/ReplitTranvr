"""travnr's own tracked flights as training rows.

Each row of the export (export_tracked.ts) is one score travnr made live:
the exact model input it used (the same object trainedRiskModel.ts reads),
the hours left before departure, and whether the flight then arrived 15+
minutes late, was cancelled or diverted (the training label). This module
turns those inputs into the trainer's feature columns, the same way
predictDisruptionProbability does in TypeScript (check_tracked_features.py
replays every shipped model's parity rows through it to prove that).

Used by train_horizon.py when TRAVNR_TRACKED=FILE is set, and by
compare_models.py / retrain.py.
"""
from __future__ import annotations

import json
import math
from datetime import date

import numpy as np

HORIZONS = [0.5, 1.0, 2.0, 6.0, 24.0]


def _logit(p: float) -> float:
    q = min(1 - 1e-4, max(1e-4, p))
    return math.log(q / (1 - q))


def flight_key(carrier: str, flight_number: str) -> str:
    """Same as normalizeFlightKey in trainedRiskModel.ts."""
    import re
    carrier = (carrier or "").strip().upper()
    compact = re.sub(r"\s+", "", flight_number or "").upper()
    digits = compact[len(carrier):] if compact.startswith(carrier) else re.sub(r"^[A-Z0-9]{2}(?=\d)", "", compact)
    d = re.sub(r"\D", "", digits)
    return f"{carrier}{int(d) if d else 0}"


def inbound_buckets(inbound):
    if not inbound or inbound.get("status") == "none_known":
        return "none_known", "unknown", 0.0
    if inbound["status"] == "cancelled":
        return "prev_cancelled", "unknown", 0.0
    d = max(0.0, float(inbound.get("delayMinutes") or 0))
    st = inbound["status"]
    if st == "landed":
        b = "landed_0" if d <= 0 else "landed_1_15" if d < 15 else "landed_15_30" if d < 30 else "landed_30_60" if d < 60 else "landed_60p"
    elif st == "departed":
        b = ("left_0" if d <= 0 else "left_1_15" if d < 15 else "left_15_30" if d < 30 else "left_30_60" if d < 60
             else "left_60_120" if d < 120 else "left_120p")
    else:
        b = "late_0_15" if d < 15 else "late_15_30" if d < 30 else "late_30_60" if d < 60 else "late_60p"
    slack = "unknown"
    turn = inbound.get("scheduledTurnMinutes")
    if d > 0 and isinstance(turn, (int, float)) and math.isfinite(turn):
        s = turn - d
        slack = "lt_0" if s < 0 else "0_15" if s < 15 else "15_30" if s < 30 else "30_60" if s < 60 else "60p"
    return b, slack, d


def _weather_cats(side, w):
    w = w or {}
    out = [f"wx{side}_{w.get('flightCategory') or 'UNKNOWN'}"]
    if w.get("hasThunderstorm"):
        out.append(f"wx{side}_ts")
    if w.get("hasFreezing"):
        out.append(f"wx{side}_fz")
    if (w.get("gustSpeedKt") or 0) >= 25 or (w.get("windSpeedKt") or 0) >= 30:
        out.append(f"wx{side}_windy")
    return out


def _forecast_cats(side, f):
    out = _weather_cats(f"f{side}", f)
    f = f or {}
    if f.get("temporaryThunderstorm"):
        out.append(f"wxf{side}_tts")
    if f.get("temporaryIfr"):
        out.append(f"wxf{side}_tifr")
    return out


def _chain_cats(a):
    back = max(0, int(math.floor((a or {}).get("legsBack") or 0)))
    out = [f"chain_lag_{'none' if back == 0 else '1' if back == 1 else '2' if back == 2 else '3p'}"]
    if (a or {}).get("cancelledEarlier"):
        out.append("chain_canc")
    return out


def features(f: dict, enc: dict, prior: float, prior_bad: float | None, k_recent: float, distance_median: float):
    """(continuous values by name, set of active category names) for one input."""
    carrier = (f.get("carrierIata") or "").strip().upper()
    origin = (f.get("originIata") or "").strip().upper()
    dest = (f.get("destinationIata") or "").strip().upper()
    e = lambda table, key: _logit(enc[table].get(key, prior))
    n = max(0, f.get("recentFlights") or 0)
    dis = min(n, max(0, f.get("recentDisrupted") or 0))
    dist = f.get("distanceMiles")
    dist = dist if isinstance(dist, (int, float)) and math.isfinite(dist) else distance_median
    ib, slack, delay = inbound_buckets(f.get("inbound"))
    pb = prior if prior_bad is None else prior_bad

    def rate(t):
        t = t or {}
        return _logit(((t.get("disrupted") or 0) + 10 * pb) / ((t.get("scheduled") or 0) + 10))

    def logn(t):
        return math.log1p((t or {}).get("scheduled") or 0)

    a = f.get("aircraftEarlier") or {}
    raw = {
        "enc_carrier": e("carrier", carrier), "enc_origin": e("origin", origin), "enc_dest": e("dest", dest),
        "enc_route": e("route", f"{origin}-{dest}"), "enc_flight": e("flight", flight_key(carrier, f.get("flightNumber"))),
        "recent_rate": _logit((dis + k_recent * prior) / (n + k_recent)), "recent_log_n": math.log1p(n),
        "log_distance": math.log1p(dist), "log_inbound_est": math.log1p(delay),
        "log_chain_delay": math.log1p(max(0, a.get("delayMinutes") or 0)) if (a.get("legsBack") or 0) > 0 else 0.0,
    }
    for name, key in [("o_today", "originToday"), ("d_today", "destinationToday"), ("o_hour", "originLastHour"),
                      ("d_hour", "destinationLastHour"), ("oc_today", "carrierAtOriginToday"),
                      ("o_arr_today", "originArrivalsToday"), ("o_arr_hour", "originArrivalsLastHour"),
                      ("d_arr_today", "destinationArrivalsToday"), ("d_arr_hour", "destinationArrivalsLastHour")]:
        raw[f"{name}_rate"], raw[f"{name}_log_n"] = rate(f.get(key)), logn(f.get(key))
    hour = min(23, max(0, int(math.floor(f["departureHour"]))))
    dd = date.fromisoformat(f["departureDate"])
    active = {f"hour_{hour}", f"dow_{dd.weekday()}", f"month_{dd.month}", f"inbound_{ib}", f"slack_{slack}",
              *_weather_cats("o", f.get("originWeather")), *_weather_cats("d", f.get("destinationWeather")),
              *_forecast_cats("o", f.get("originForecast")), *_forecast_cats("d", f.get("destinationForecast")),
              *_chain_cats(f.get("aircraftEarlier"))}
    return raw, active


def matrix(inputs, names_c, names_k, enc, prior, prior_bad, k_recent, distance_median):
    """Rows in the trainer's column order: continuous block, then one 0/1 column per category."""
    c = np.zeros((len(inputs), len(names_c)))
    k = np.zeros((len(inputs), len(names_k)))
    kidx = {n: j for j, n in enumerate(names_k)}
    for i, f in enumerate(inputs):
        raw, active = features(f, enc, prior, prior_bad, k_recent, distance_median)
        c[i] = [raw.get(n, 0.0) for n in names_c]
        for n in active:
            if n in kidx:
                k[i, kidx[n]] = 1.0
    return c, k


def model_columns(model):
    """(continuous names, category names) in the order the model was trained with."""
    if model.get("type") == "gbm":
        probe, _ = features({"departureDate": "2026-01-01", "departureHour": 0}, model["encodings"], model["prior"],
                            model.get("priorDepBad"), model["recentSmoothing"], model["distanceMedian"])
        names = model["features"]
        return [n for n in names if n in probe], [n for n in names if n not in probe]
    return list(model["continuous"]), list(model["categorical"])


def predict(model, inputs):
    """Probability for each input, the same as predictDisruptionProbability."""
    from tier_check import predict_trees  # noqa: imported lazily (it loads the trainer)
    names_c, names_k = model_columns(model)
    c, k = matrix(inputs, names_c, names_k, model["encodings"], model["prior"], model.get("priorDepBad"),
                  model["recentSmoothing"], model["distanceMedian"])
    if model.get("type") == "gbm":
        X = np.zeros((len(inputs), len(model["features"])))
        pos = {n: i for i, n in enumerate(model["features"])}
        for j, n in enumerate(names_c):
            X[:, pos[n]] = c[:, j]
        for j, n in enumerate(names_k):
            X[:, pos[n]] = k[:, j]
        return predict_trees(model, X)
    z = np.full(len(inputs), float(model["intercept"]))
    for j, n in enumerate(names_c):
        s = model["continuous"][n]
        z += s["coef"] * ((c[:, j] - s["mean"]) / s["std"])
    for j, n in enumerate(names_k):
        z += k[:, j] * model["categorical"][n]
    return 1 / (1 + np.exp(-z))


def band(horizon_hours: float):
    """Hours-left range whose scores use the model for this horizon (pickModel's rule)."""
    i = HORIZONS.index(float(horizon_hours))
    lo = HORIZONS[i - 1] if i else -math.inf
    hi = math.inf if i == len(HORIZONS) - 1 else HORIZONS[i]
    return lo, hi


# Scores made more than this many hours before the horizon (only the 24-hour
# model's range has them, such as the score an agency's new flight gets) are
# too far from what the model was trained on.
MAX_HOURS_OVER = 24


def load(path: str, horizon_hours: float, test_month: str):
    """Tracked rows for this horizon: (train inputs, train labels, test inputs, test labels).
    Rows departing in the test month are kept for testing; later ones are left out."""
    lo, hi = band(horizon_hours)
    best = {}  # one row per flight: the score made closest to this model's horizon, as in training
    with open(path) as fh:
        for line in fh:
            if not line.strip():
                continue
            r = json.loads(line)
            f = r.get("input")
            if r.get("label") not in (0, 1) or not f:
                continue
            h = r.get("hoursUntilDeparture")
            if h is None:
                continue
            h = float(h)
            if not (lo < h <= hi) or h > horizon_hours + MAX_HOURS_OVER:
                continue
            key = (flight_key(f.get("carrierIata"), f.get("flightNumber")), f["departureDate"], f.get("originIata"))
            # closest to the horizon from below; a score made earlier only when there is none
            rank = (h <= horizon_hours, -abs(h - horizon_hours))
            if key not in best or rank > best[key][0]:
                best[key] = (rank, f, int(r["label"]))
    tr_x, tr_y, te_x, te_y = [], [], [], []
    for _, f, y in best.values():
        ym = f["departureDate"][:7]
        if ym < test_month:
            tr_x.append(f); tr_y.append(y)
        elif ym == test_month:
            te_x.append(f); te_y.append(y)
    return tr_x, np.array(tr_y, dtype=int), te_x, np.array(te_y, dtype=int)
