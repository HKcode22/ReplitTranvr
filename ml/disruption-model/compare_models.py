"""Scores one month of flights with several exported models (tree or logistic)
and prints how well each did, as JSON. Used by retrain.py to decide whether a
newly trained model should replace the shipped one; both are judged on the same
flights, none of which either model was trained on.

Set the same TRAVNR_* switches the models were trained with (as tier_check.py):

    TRAVNR_ARRIVALS=1 TRAVNR_CHAIN=1 TRAVNR_TAF=1 TRAVNR_LANDED=1 TRAVNR_WEATHER=WX_DIR \
      python3 -I ml/disruption-model/compare_models.py --data BTS_DIR/2026_8.zip BTS_DIR/2026_9.zip \
        --month 2026-09 --horizon-hours 2 --models current=models/gbm-2h.json new=OUT/gbm.json

--data needs the test month and the month before it (for the 14-day record).
A model whose inputs differ from what the trainer builds now is reported as
"not comparable" instead of scored.
"""
import argparse, importlib.util, json, os, sys
import numpy as np
from sklearn.metrics import roc_auc_score

M = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("tier_check", os.path.join(M, "tier_check.py"))
tc = importlib.util.module_from_spec(spec); sys.path.insert(0, M); spec.loader.exec_module(tc)
th, tm = tc.th, tc.tm


def predict_logreg(model, c, k, names_c, names_k):
    z = np.full(len(c), float(model["intercept"]))
    for i, n in enumerate(names_c):
        p = model["continuous"][n]
        z += (c[:, i] - p["mean"]) / p["std"] * p["coef"]
    for j, n in enumerate(names_k):
        z += k[:, j] * model["categorical"][n]
    return 1 / (1 + np.exp(-z))


def score(model, df):
    c, k, names_c, names_k = th.build(df, model["encodings"], model["prior"], model["priorDepBad"], True)
    if model.get("type") == "gbm":
        if names_c + names_k != model["features"]:
            return None
        return tc.predict_trees(model, np.column_stack([c, k]).astype(np.float64))
    if set(names_c) != set(model["continuous"]) or set(names_k) != set(model["categorical"]):
        return None
    return predict_logreg(model, c.astype(np.float64), k.astype(np.float64), names_c, names_k)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", nargs="+", required=True)
    ap.add_argument("--month", required=True)
    ap.add_argument("--horizon-hours", type=float, required=True)
    ap.add_argument("--models", nargs="+", required=True, help="name=path pairs")
    ap.add_argument("--tracked", help="export_tracked.ts file: also score travnr's tracked flights of that month")
    a = ap.parse_args()
    df = tm.add_recent_record(tm.load(a.data))
    df = th.compact(th.add_dynamic(df, a.horizon_hours))
    df = df[(df["flight_date"].dt.strftime("%Y-%m") == a.month).to_numpy()].reset_index(drop=True)
    y = df["label"].to_numpy()
    out = {"month": a.month, "horizonHours": a.horizon_hours, "flights": int(len(df)),
           "disruptionRate": float(y.mean()), "models": {}}
    tr = None
    if a.tracked:
        import tracked
        _, _, tx, ty = tracked.load(a.tracked, a.horizon_hours, a.month)
        tr = {"tracked": tracked, "x": tx, "y": ty}
        out["tracked"] = {"flights": len(tx), "disruptionRate": float(ty.mean()) if len(ty) else None, "models": {}}
    for pair in a.models:
        name, path = pair.split("=", 1)
        model = json.load(open(path))
        if tr and len(tr["x"]) and 0 < tr["y"].sum() < len(tr["y"]):
            tp = tr["tracked"].predict(model, tr["x"])
            out["tracked"]["models"][name] = {"auc": float(roc_auc_score(tr["y"], tp)),
                                             "top10Precision": float(tm.top_share_metrics(tp, tr["y"], 0.10)["precision"])}
        p = score(model, df)
        if p is None:
            out["models"][name] = {"version": model.get("version"), "comparable": False}
            continue
        top = tm.top_share_metrics(p, y, 0.10)
        out["models"][name] = {"version": model.get("version"), "comparable": True,
                               "auc": float(roc_auc_score(y, p)), "top10Precision": float(top["precision"]),
                               "meanProbability": float(p.mean())}
    print(json.dumps(out))


if __name__ == "__main__":
    main()
