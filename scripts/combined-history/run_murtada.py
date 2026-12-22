#!/usr/bin/env python3
"""Runs Murtada's train_horizon_v3.py unchanged and saves each test flight's
predicted probability (one file per model variant) before any outcome join.

Usage: python3 -I run_murtada.py MURTADA_DIR OUT -- <train_horizon_v3 args>
Env vars pass through (TRAVNR_WEATHER, TRAVNR_TAF, TRAVNR_CHAIN, TRAVNR_ARRIVALS ...).
"""
import hashlib, importlib.util, os, sys
import numpy as np, pandas as pd

mdir, out = sys.argv[1], sys.argv[2]
args = sys.argv[sys.argv.index("--") + 1:]
os.makedirs(out, exist_ok=True)
spec = importlib.util.spec_from_file_location("v3", os.path.join(mdir, "train_horizon_v3.py"))
v3 = importlib.util.module_from_spec(spec); spec.loader.exec_module(v3)
th = v3.th; tm = th.tm
_eval = tm.evaluate
KEYS = ["flight_date", "carrier", "flight", "origin", "dest", "dep_min"]

def evaluate(name, score, y, prob):
    f = sys._getframe(1)
    test = f.f_locals.get("test") if "test" in f.f_locals else f.f_locals.get("best_test_feats")
    if test is not None and len(test) == len(score):
        k = pd.DataFrame({c: test[c].astype(str).to_numpy() if c != "dep_min" else test[c].to_numpy() for c in KEYS})
        k["p"] = np.asarray(score, dtype=float)
        slug = "".join(ch if ch.isalnum() else "_" for ch in name)[:60]
        path = os.path.join(out, f"pred_{slug}.parquet")
        k.to_parquet(path, index=False)
        h = hashlib.sha256(open(path, "rb").read()).hexdigest()
        with open(os.path.join(out, "frozen_hashes.txt"), "a") as fh:
            fh.write(f"{h}  {os.path.basename(path)}  {name}\n")
    return _eval(name, score, y, prob)

tm.evaluate = evaluate
sys.argv = ["train_horizon_v3.py"] + args
th.main()
