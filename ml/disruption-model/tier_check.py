"""How the trained model's tiers would have looked on a past month, next to
the current rule-based score's tiers.

Replays one month (plus the month before it, for the 14-day record) through
the trainer's own inputs, scores every flight with an exported tree model
(gbm-*.json, the same file the server loads) and the rule-based score
(riskScorer.ts points as the trainer reproduces them), and prints, per tier,
the share of flights and how many of them were disrupted.

    TRAVNR_ARRIVALS=1 TRAVNR_CHAIN=1 TRAVNR_TAF=1 TRAVNR_LANDED=1 TRAVNR_WEATHER=WX_DIR \
      python3 -I ml/disruption-model/tier_check.py --data BTS_DIR/2026_8.zip BTS_DIR/2026_9.zip \
        --month 2026-09 --model server/lib/disruption/trainedModel/models/gbm-2h.json --horizon-hours 2
    (a day out: the 24h model, without TRAVNR_ARRIVALS and TRAVNR_CHAIN)
"""
import argparse, importlib.util, json, os, sys
import numpy as np

M = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("v3", os.path.join(M, "train_horizon_v3.py"))
v3 = importlib.util.module_from_spec(spec); sys.path.insert(0, M); spec.loader.exec_module(v3)
th, tm = v3.th, v3.tm

# riskScorer.ts tier thresholds by horizon (amber, red)
RULE_TIERS = {"short": (25, 60), "medium": (22, 50), "long": (18, 40)}


def predict_trees(model, X):
    z = np.full(len(X), float(model.get("baseline", 0.0)))
    rows = np.arange(len(X))
    for t in model["trees"]:
        f, thr, miss = np.array(t["f"]), np.array(t["t"]), np.array(t["m"], bool)
        left, right, leaf, val = np.array(t["l"]), np.array(t["r"]), np.array(t["leaf"], bool), np.array(t["v"])
        idx = np.zeros(len(X), int)
        active = ~leaf[idx]
        while active.any():
            r, i = rows[active], idx[active]
            v = X[r, f[i]]
            go_left = np.where(np.isnan(v), miss[i], v <= thr[i])
            idx[active] = np.where(go_left, left[i], right[i])
            active = ~leaf[idx]
        z += val[idx]
    return 1 / (1 + np.exp(-z))


def tier_table(label, score, y, amber, red):
    out = []
    for name, m in [("red", score >= red), ("amber", (score >= amber) & (score < red)), ("green", score < amber)]:
        out.append(f"{name} {m.mean():.1%} of flights, {y[m].mean() if m.any() else float('nan'):.1%} disrupted")
    print(f"  {label}: " + "; ".join(out))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", nargs="+", required=True)
    ap.add_argument("--month", required=True)
    ap.add_argument("--model", required=True)
    ap.add_argument("--horizon-hours", type=float, required=True)
    ap.add_argument("--amber", type=float, default=0.40)
    ap.add_argument("--red", type=float, default=0.60)
    a = ap.parse_args()
    model = json.load(open(a.model))
    H = a.horizon_hours

    df = tm.add_recent_record(tm.load(a.data))
    df = th.compact(th.add_dynamic(df, H))
    df = df[(df["flight_date"].dt.strftime("%Y-%m") == a.month).to_numpy()].reset_index(drop=True)
    y = df["label"].to_numpy()
    c, k, names_c, names_k = th.build(df, model["encodings"], model["prior"], model["priorDepBad"], True)
    names = names_c + names_k
    assert names == model["features"], "inputs differ from the model's; check the TRAVNR_* switches"
    X = np.column_stack([c, k]).astype(np.float64)
    p = predict_trees(model, X)

    hname = th.heuristic_horizon_name(H)
    rule = th.heuristic_short(df, hname)
    ra, rr = RULE_TIERS[hname]
    print(f"{a.month}, {H:g} hours out, {len(df):,} flights, {y.mean():.1%} disrupted; model {model['version']}")
    tier_table(f"current score (amber {ra}+, red {rr}+)", rule, y, ra, rr)
    tier_table(f"model (amber {a.amber:.0%}+, red {a.red:.0%}+)", p, y, a.amber, a.red)
    # model thresholds that flag the same shares of flights as the current tiers
    share_red, share_amber_up = (rule >= rr).mean(), (rule >= ra).mean()
    qa = float(np.quantile(p, 1 - share_amber_up)) if share_amber_up > 0 else 1.0
    qr = float(np.quantile(p, 1 - share_red)) if share_red > 0 else 1.0
    tier_table(f"model, same shares as now (amber {qa:.0%}+, red {qr:.0%}+)", p, y, qa, qr)
    for lo, hi in [(0, .1), (.1, .2), (.2, .3), (.3, .4), (.4, .5), (.5, .6), (.6, .7), (.7, .8), (.8, 1.01)]:
        m = (p >= lo) & (p < hi)
        if m.any():
            print(f"  probability {lo:.0%}-{min(hi, 1):.0%}: {m.mean():.1%} of flights, {y[m].mean():.1%} disrupted")


if __name__ == "__main__":
    main()
