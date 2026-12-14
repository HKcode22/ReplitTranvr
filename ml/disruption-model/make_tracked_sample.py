"""Test helper: builds tracked-flight rows (the export_tracked.ts format) from
past BTS flights, as if travnr had scored them live H hours out. Used to test
the tracked-flight path of the trainer and retrain.py before real exports
exist. With --check MODEL it also confirms that tracked.py turns each input
into exactly the probability the trainer's own columns give.

    TRAVNR_ARRIVALS=1 TRAVNR_CHAIN=1 TRAVNR_TAF=1 TRAVNR_LANDED=1 TRAVNR_WEATHER=WX_DIR \
      python3 -I ml/disruption-model/make_tracked_sample.py --data BTS/2026_7.zip BTS/2026_8.zip BTS/2026_9.zip \
        --months 2026-08 2026-09 --per-month 2000 --horizon-hours 2 --out tracked.jsonl [--check models/gbm-2h.json]
"""
import argparse, importlib.util, json, os, sys
import numpy as np

M = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, M)
spec = importlib.util.spec_from_file_location("tier_check", os.path.join(M, "tier_check.py"))
tc = importlib.util.module_from_spec(spec); spec.loader.exec_module(tc)
th, tm = tc.th, tc.tm
import tracked  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", nargs="+", required=True)
    ap.add_argument("--months", nargs="+", required=True)
    ap.add_argument("--per-month", type=int, default=2000)
    ap.add_argument("--horizon-hours", type=float, required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--check")
    a = ap.parse_args()
    df = tm.add_recent_record(tm.load(a.data))
    df = th.compact(th.add_dynamic(df, a.horizon_hours))
    ym = df["flight_date"].dt.strftime("%Y-%m")
    parts = [df[(ym == m).to_numpy()].sample(n=a.per_month, random_state=7) for m in a.months]
    import pandas as pd
    s = pd.concat(parts).reset_index(drop=True)
    inputs = [th.row_input(r) for _, r in s.iterrows()]
    with open(a.out, "w") as fh:
        for f, y in zip(inputs, s["label"].to_numpy()):
            fh.write(json.dumps({"input": f, "hoursUntilDeparture": a.horizon_hours, "scoredAt": None, "label": int(y)}) + "\n")
    print(f"wrote {len(inputs)} rows, {s['label'].mean():.1%} disrupted")
    if a.check:
        model = json.load(open(a.check))
        c, k, nc, nk = th.build(s, model["encodings"], model["prior"], model["priorDepBad"], True)
        p_trainer = tc.predict_trees(model, np.column_stack([c, k]).astype(np.float64))
        p_tracked = tracked.predict(model, inputs)
        d = np.abs(p_trainer - p_tracked)
        print(f"check: largest difference {d.max():.2e}; {(d > 1e-9).sum()} of {len(d)} rows differ")


if __name__ == "__main__":
    main()
