#!/usr/bin/env python3
"""Joins frozen predictions to real outcomes AFTER their hashes are recorded, and computes the predeclared metrics.
Usage: python3 -I evaluate.py OUTCOME_CSV OUT_JSON name=path[:col] ...
Prediction files: parquet from run_murtada.py, or CSV from score_hamza.mjs.
"""
import json, sys
import numpy as np, pandas as pd
from sklearn.metrics import roc_auc_score, average_precision_score

def load_outcomes(path):
    use = ["FlightDate","Reporting_Airline","Flight_Number_Reporting_Airline","Origin","Dest","CRSDepTime","DepDelay","ArrDel15","Cancelled","Diverted"]
    d = pd.read_csv(path, usecols=use, low_memory=False)
    d["key"] = (d.FlightDate + "|" + d.Reporting_Airline.str.upper() + "|" + d.Flight_Number_Reporting_Airline.astype(int).astype(str)
                + "|" + d.Origin + "|" + d.Dest + "|" + d.CRSDepTime.astype(int).astype(str).str.zfill(4))
    c = d.Cancelled.fillna(0) >= 1; dv = d.Diverted.fillna(0) >= 1
    d["y_dot"] = ((d.ArrDel15.fillna(0) >= 1) | c | dv).astype(int)
    d["y_cancel"] = c.astype(int)
    d["y_material"] = (c | (d.DepDelay.fillna(0) >= 60)).astype(int)
    d["y_dep15"] = (c | (d.DepDelay.fillna(0) >= 15)).astype(int)
    d = d.drop_duplicates("key", keep=False)
    return d[["key","FlightDate","y_dot","y_cancel","y_material","y_dep15"]]

def load_pred(path):
    if path.endswith(".parquet"):
        p = pd.read_parquet(path)
        fd = pd.to_datetime(p.flight_date).dt.strftime("%Y-%m-%d")
        num = p.flight.str.replace(r"^[A-Z0-9]{2}", "", regex=True)
        num = p.apply(lambda r: r.flight[len(r.carrier):], axis=1)
        hh = (p.dep_min // 60).astype(int); mm = (p.dep_min % 60).astype(int)
        key = fd + "|" + p.carrier + "|" + num.astype(int).astype(str) + "|" + p.origin + "|" + p.dest + "|" + (hh*100+mm).astype(str).str.zfill(4)
        return pd.DataFrame({"key": key, "p": p.p.to_numpy()})
    p = pd.read_csv(path, dtype=str)
    key = p.flight_date + "|" + p.carrier + "|" + p.flight_num.astype(int).astype(str) + "|" + p.origin + "|" + p.dest + "|" + p.crs_dep.str.zfill(4)
    return pd.DataFrame({"key": key, "p": p.p.astype(float).to_numpy()})

def metrics(p, y, days, prior=None, rng=np.random.default_rng(0)):
    n = len(y); k = int(round(n * 0.10)); order = np.argsort(-p, kind="stable"); top = np.zeros(n, bool); top[order[:k]] = True
    prior = y.mean() if prior is None else prior
    brier = float(np.mean((p - y) ** 2)); bconst = float(np.mean((prior - y) ** 2))
    bins = np.clip((p * 10).astype(int), 0, 9)
    ece = float(sum(abs(p[bins == b].mean() - y[bins == b].mean()) * (bins == b).mean() for b in range(10) if (bins == b).any()))
    slices = {}
    for t in (0.6, 0.8, 0.9, 0.95):
        m = p >= t
        slices[str(t)] = {"share_of_flights": float(m.mean()), "precision": float(y[m].mean()) if m.any() else None,
                          "share_of_disruptions_caught": float(y[m].sum() / max(y.sum(), 1))}
    return {"n": int(n), "rate": float(y.mean()), "top10_precision": float(y[top].mean()), "top10_recall": float(y[top].sum() / max(y.sum(), 1)),
            "auc": float(roc_auc_score(y, p)), "avg_precision": float(average_precision_score(y, p)),
            "brier": brier, "brier_const": bconst, "brier_skill": float(1 - brier / bconst), "ece": ece,
            "accuracy_at_0_5": float(((p >= 0.5) == y).mean()), "accuracy_do_nothing": float(max(y.mean(), 1 - y.mean())),
            "high_confidence": slices}

def top10_by_day_boot(p, y, days, reps=400, seed=0):
    """95% interval of top-10% precision, resampling whole days."""
    ud = np.unique(days); idx = {d: np.where(days == d)[0] for d in ud}; rng = np.random.default_rng(seed); out = []
    for _ in range(reps):
        s = np.concatenate([idx[d] for d in rng.choice(ud, len(ud))]); pp, yy = p[s], y[s]
        k = int(round(len(s) * 0.1)); o = np.argsort(-pp, kind="stable")[:k]; out.append(yy[o].mean())
    return [float(np.percentile(out, 2.5)), float(np.percentile(out, 97.5))]

def paired_diff_boot(pa, pb, y, days, reps=400, seed=1):
    """95% interval of top-10% precision(A) - precision(B) on the same flights, resampling whole days."""
    ud = np.unique(days); idx = {d: np.where(days == d)[0] for d in ud}; rng = np.random.default_rng(seed); out = []
    for _ in range(reps):
        s = np.concatenate([idx[d] for d in rng.choice(ud, len(ud))]); yy = y[s]; k = int(round(len(s) * 0.1))
        a = yy[np.argsort(-pa[s], kind="stable")[:k]].mean(); b = yy[np.argsort(-pb[s], kind="stable")[:k]].mean(); out.append(a - b)
    return [float(np.percentile(out, 2.5)), float(np.percentile(out, 97.5))]

if __name__ == "__main__":
    oc, outp = sys.argv[1], sys.argv[2]
    O = load_outcomes(oc)
    preds = {}
    for a in sys.argv[3:]:
        name, path = a.split("=", 1); preds[name] = load_pred(path).drop_duplicates("key", keep=False)
    common = set(O.key)
    for v in preds.values(): common &= set(v.key)
    O = O[O.key.isin(common)].sort_values("key").reset_index(drop=True)
    res = {"common_flights": len(O), "models": {}}
    days = O.FlightDate.to_numpy()
    for name, v in preds.items():
        p = v.set_index("key").loc[O.key, "p"].to_numpy()
        res["models"][name] = {lab: metrics(p, O[lab].to_numpy(), days) for lab in ["y_dot", "y_cancel", "y_material", "y_dep15"]}
        res["models"][name]["y_dot"]["top10_precision_ci95_day_bootstrap"] = top10_by_day_boot(p, O.y_dot.to_numpy(), days)
    names = list(preds); P = {n: preds[n].set_index("key").loc[O.key, "p"].to_numpy() for n in names}
    res["paired_top10_diff_ci95"] = {f"{a}-{b}": paired_diff_boot(P[a], P[b], O.y_dot.to_numpy(), days) for i, a in enumerate(names) for b in names[i+1:]}
    json.dump(res, open(outp, "w"), indent=1)
    print(res["common_flights"], res["paired_top10_diff_ci95"])
    for name, r in res["models"].items():
        m = r["y_dot"]; print(f"{name:30s} top10 {m['top10_precision']:.3f} {m['top10_precision_ci95_day_bootstrap']} recall {m['top10_recall']:.3f} auc {m['auc']:.3f} brier_skill {m['brier_skill']:.3f}")
