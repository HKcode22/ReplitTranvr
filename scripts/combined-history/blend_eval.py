import sys, itertools, numpy as np, pandas as pd
sys.path.insert(0, "scripts"); import evaluate as ev
K = ["flight_date", "carrier", "flight", "origin", "dest", "dep_min"]
for per, m in [("w", "2026-01"), ("s", "2025-07"), ("sep", "2026-09")]:
    P = {}
    for v in ["murtada", "hol", "nohol"]:
        try: P[v] = pd.read_parquet(f"out/dev/r9_{per}24_{v}/pred_dot_{m}.parquet")
        except Exception: pass
    if len(P) < 3: print(per, "missing", list(P)); continue
    base = P["murtada"][K + ["y"]].copy()
    for v, d in P.items(): base = base.merge(d[K + ["p"]].rename(columns={"p": v}), on=K, how="inner")
    y = base.y.to_numpy(); days = base.flight_date.astype(str).to_numpy()
    for combo in [("murtada",), ("hol",), ("nohol",), ("murtada", "nohol"), ("hol", "nohol"), ("murtada", "hol", "nohol")]:
        p = base[list(combo)].mean(axis=1).to_numpy(); r = ev.metrics(p, y, days)
        print(per, "+".join(combo).ljust(22), "top10 %.4f auc %.4f bs %.4f" % (r["top10_precision"], r["auc"], r["brier_skill"]))
