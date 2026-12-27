#!/usr/bin/env python3
"""Combined model trainer / dev evaluator.

  python3 -I train_combined.py FEAT.parquet --train 2025-10:2026-07 --calib 2026-08 --eval 2026-09 \
      --features combined --learner lgbm --out DIR [--heads dot,cancel,material] [--save-preds]

Never reads the eval month's outcomes for anything but the final metrics.
Target encodings are fit on training rows only (out-of-fold inside training).
"""
import argparse, json, os, sys, importlib.util, time
import numpy as np, pandas as pd
from sklearn.model_selection import KFold
from sklearn.isotonic import IsotonicRegression
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from live_feature_profile import PROFILE, effective_drops, check_roles, check_feature_inventory
# The preserved round2 script was originally run in an external workspace.
# In this repository the shared evaluator lives in combined-history.
if importlib.util.find_spec('evaluate') is None:
    sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'combined-history'))
import evaluate as ev

ENC = {"carrier": 50.0, "origin": 50.0, "dest": 50.0, "route": 30.0, "flight": 20.0}
LABELS = {"dot": "label", "cancel": "y_cancel", "material": "y_material", "dep15": "y_dep15"}
WXCAT = {"UNKNOWN": -1, "VFR": 0, "MVFR": 1, "IFR": 2, "LIFR": 3}
INB = ["none_known", "prev_cancelled", "left_0", "left_1_15", "left_15_30", "left_30_60", "left_60_120", "left_120p",
       "late_0_15", "late_15_30", "late_30_60", "late_60p", "landed_0", "landed_1_15", "landed_15_30", "landed_30_60", "landed_60p"]
SLK = ["unknown", "lt_0", "0_15", "15_30", "30_60", "60p"]

def months(spec):
    a, b = spec.split(":") if ":" in spec else (spec, spec)
    return [str(p) for p in pd.period_range(a, b, freq="M")]

def logit(p): p = np.clip(p, 1e-4, 1 - 1e-4); return np.log(p / (1 - p))

def rate(df, n, b, prior):
    return logit((df[b].to_numpy(np.float64) + 10 * prior) / (df[n].to_numpy(np.float64) + 10))

def matrix(df, enc_vals, prior, prior_bad, fset, plane=True):
    X = {}
    for k in ENC: X[f"enc_{k}"] = logit(enc_vals[k])
    X["recent_rate"] = logit((df.recent_dis.to_numpy() + 5 * prior) / (df.recent_n.to_numpy() + 5))
    X["recent_log_n"] = np.log1p(df.recent_n.to_numpy())
    X["log_distance"] = df.log_distance.to_numpy(); X["hour"] = df.hour.to_numpy(); X["dow"] = df.dow.to_numpy()
    if os.environ.get("NO_MONTH") != "1": X["month"] = df.month.to_numpy()
    if plane:
        X["log_inbound_est"] = np.log1p(df.inbound_est.to_numpy())
        X["inbound_bucket"] = pd.Categorical(df.inbound_bucket.astype(str), categories=INB).codes
        X["slack_bucket"] = pd.Categorical(df.slack_bucket.astype(str), categories=SLK).codes
        if "chain_delay" in df: X["log_chain_delay"] = np.log1p(df.chain_delay.to_numpy()); X["chain_canc"] = df.chain_canc.to_numpy()
    for s in ["o_today", "d_today", "o_hour", "d_hour", "oc_today", "o_arr_today", "o_arr_hour", "d_arr_today", "d_arr_hour"]:
        if f"{s}_n" in df:
            X[f"{s}_rate"] = rate(df, f"{s}_n", f"{s}_bad", prior_bad if s in ("o_today", "d_today", "o_hour", "d_hour", "oc_today") else prior)
            X[f"{s}_log_n"] = np.log1p(df[f"{s}_n"].to_numpy())
    for side in ["o", "d"]:
        if f"wx{side}_cat" in df:
            X[f"wx{side}_cat"] = df[f"wx{side}_cat"].astype(str).map(WXCAT).fillna(-1).to_numpy()
            for f in ["ts", "fz", "windy"]: X[f"wx{side}_{f}"] = df[f"wx{side}_{f}"].to_numpy()
        if f"wxf{side}_cat" in df:
            X[f"wxf{side}_cat"] = df[f"wxf{side}_cat"].astype(str).map(WXCAT).fillna(-1).to_numpy()
            for f in ["ts", "fz", "windy", "tts", "tifr"]: X[f"wxf{side}_{f}"] = df[f"wxf{side}_{f}"].to_numpy()
    if fset in ("combined", "research"):
        for c in ["x_origin_bank", "x_dest_arr_bank", "x_origin_daily_deps", "x_o_canc_today", "x_oc_canc_today", "x_d_canc_today"]:
            if c in df: X[c] = df[c].to_numpy()
        X["dep_min"] = df.dep_min.to_numpy()
        if plane and "x_up_today_n" in df:
            X["x_up_today_rate"] = rate(df, "x_up_today_n", "x_up_today_bad", prior_bad); X["x_up_today_log_n"] = np.log1p(df.x_up_today_n.to_numpy())
            X["x_up_hour_rate"] = rate(df, "x_up_hour_n", "x_up_hour_bad", prior_bad); X["x_up_hour_log_n"] = np.log1p(df.x_up_hour_n.to_numpy())
        for c in ["h_origin_hour_deps", "h_carrier_origin_hour_deps", "h_route_day_deps", "h_days_to_holiday"]:
            if c in df: X[c] = df[c].to_numpy()
    if fset in ("combined", "research"):
        for c in df.columns:
            if c.startswith("z_"): X[c] = df[c].to_numpy()
    if fset == "research" and "r_carrier_net_today" in df:
        X["r_carrier_net_today"] = df.r_carrier_net_today.to_numpy()
    for k in [x for x in os.environ.get("DROP_FEATS", "").split(",") if x]:
        X.pop(k, None)
    return pd.DataFrame({k: np.asarray(v, dtype=np.float32) for k, v in X.items()})

def add_schedule_features(df):
    """Hamza's schedule-pressure and holiday inputs (pilot scripts/schedule_pressure.py, schedule_holiday_features.py):
    counts from the published timetable and the public holiday calendar only, so known before departure."""
    from pandas.tseries.holiday import USFederalHolidayCalendar
    d = df.flight_date
    for name, keys in [("h_origin_hour_deps", ["flight_date", "origin", "hour"]),
                       ("h_carrier_origin_hour_deps", ["flight_date", "origin", "carrier", "hour"]),
                       ("h_route_day_deps", ["flight_date", "route"])]:
        df[name] = np.log1p(df.groupby(keys, observed=True)["hour"].transform("size").to_numpy()).astype(np.float32)
    hol = USFederalHolidayCalendar().holidays(start="2023-01-01", end="2028-12-31")
    extra = [pd.Timestamp(y, 12, 24) for y in range(2023, 2029)] + [pd.Timestamp(y, 12, 31) for y in range(2023, 2029)]
    hd = np.array(sorted(set(hol.tolist() + extra)), dtype="datetime64[ns]")
    dv = d.to_numpy().astype("datetime64[ns]")
    pos = np.searchsorted(hd, dv)
    nxt = (hd[np.clip(pos, 0, len(hd) - 1)] - dv) / np.timedelta64(1, "D")
    prv = (dv - hd[np.clip(pos - 1, 0, len(hd) - 1)]) / np.timedelta64(1, "D")
    dist = np.minimum(np.abs(nxt), np.abs(prv))
    if os.environ.get("HOLIDAY_MODE") == "window":
        # coarse flag: within 2 days of a federal holiday, Christmas Eve or New Year's Eve (cannot pin a calendar date)
        df["h_days_to_holiday"] = (dist <= 2).astype(np.float32)
    else:
        df["h_days_to_holiday"] = dist.clip(0, 30).astype(np.float32)

def encodings(train, y, prior):
    oof = {k: np.full(len(train), prior) for k in ENC}
    for itr, iva in KFold(5, shuffle=True, random_state=0).split(train):
        for k, sm in ENC.items():
            g = pd.DataFrame({"k": train[k].astype(str).to_numpy()[itr], "y": y[itr]}).groupby("k")["y"].agg(["sum", "count"])
            r = (g["sum"] + sm * prior) / (g["count"] + sm)
            oof[k][iva] = pd.Series(train[k].astype(str).to_numpy()[iva]).map(r).fillna(prior).to_numpy()
    full = {}
    for k, sm in ENC.items():
        g = pd.DataFrame({"k": train[k].astype(str).to_numpy(), "y": y}).groupby("k")["y"].agg(["sum", "count"])
        full[k] = (g["sum"] + sm * prior) / (g["count"] + sm)
    return oof, full

def apply_enc(df, full, prior):
    return {k: df[k].astype(str).map(full[k]).astype(float).fillna(prior).to_numpy() for k in ENC}

def fit_learner(learner, X, y, params):
    if learner == "hgb":
        from sklearn.ensemble import HistGradientBoostingClassifier
        return HistGradientBoostingClassifier(max_iter=400, learning_rate=0.08, max_leaf_nodes=63, random_state=0).fit(X, y)
    import lightgbm as lgb
    p = dict(objective="binary", learning_rate=0.05, num_leaves=127, min_data_in_leaf=200, feature_fraction=0.8,
             bagging_fraction=0.8, bagging_freq=1, lambda_l2=1.0, verbose=-1, num_threads=4, seed=0)
    p.update(params.get("lgb", {}))
    return lgb.train(p, lgb.Dataset(X, y), num_boost_round=params.get("rounds", 800))

def predict(m, X):
    return m.predict_proba(X)[:, 1] if hasattr(m, "predict_proba") else m.predict(X)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("feat"); ap.add_argument("--train", required=True); ap.add_argument("--calib"); ap.add_argument("--eval", required=True)
    ap.add_argument("--features", default="combined"); ap.add_argument("--learner", default="lgbm"); ap.add_argument("--out", required=True)
    ap.add_argument("--heads", default="dot,cancel,material"); ap.add_argument("--params", default="{}"); ap.add_argument("--no-plane", action="store_true")
    ap.add_argument("--max-fit-rows", type=int, default=4_000_000); ap.add_argument("--save-preds", action="store_true")
    ap.add_argument("--blind", action="store_true", help="sealed month: save and hash predictions only, never read outcomes here")
    ap.add_argument("--source-profile", choices=["legacy", PROFILE], default="legacy",
                    help="Opt-in research: omit live-unavailable and quarantined features, never promote automatically")
    a = ap.parse_args()
    if a.source_profile != "legacy":
        check_roles(months(a.train), months(a.calib) if a.calib else [], months(a.eval))
        if os.path.exists(a.out): raise ValueError("Source-limited profile requires a new output directory")
        os.environ["DROP_FEATS"] = ",".join(effective_drops(a.source_profile, os.environ.get("DROP_FEATS", "")))
    os.makedirs(a.out, exist_ok=True); params = json.loads(a.params); t0 = time.time()
    need = set(months(a.train) + months(a.eval) + (months(a.calib) if a.calib else []))
    parts = []
    lo = pd.Timestamp(min(need) + "-01"); hi = pd.Timestamp(max(need) + "-01") + pd.offsets.MonthBegin(1)
    rng_f = [("flight_date", ">=", lo), ("flight_date", "<", hi)]   # read only the needed months from disk
    for f in a.feat.split(","):
        x = pd.read_parquet(f, filters=rng_f); x = x[x.flight_date.dt.strftime("%Y-%m").isin(need).to_numpy()].reset_index(drop=True)
        x = x.drop(columns=[c for c in ["crs_dep_time", "cancelled", "distance", "elapsed", "tzdiff", "asof", "leg", "has_prev", "turn_buffer",
                                         "leg_bucket", "chain_lag", "chain_lag_bucket", "wxo_rc", "wxd_rc", "r_carrier_net_today"] if c in x.columns and a.features != "research"])
        if len(x): parts.append(x)
    if len(parts) > 1:
        for c in set().union(*[set(x.columns) for x in parts]):
            for x in parts:
                if c not in x: x[c] = np.nan
        cats = [c for c in parts[0].columns if str(parts[0][c].dtype) == "category"]
        for x in parts:
            for c in cats: x[c] = x[c].astype(str)
        df = pd.concat(parts, ignore_index=True); del parts
        for c in cats: df[c] = df[c].astype("category")
        df = df.drop_duplicates(subset=["flight_date", "carrier", "flight", "origin", "dest", "dep_min"], keep="last").reset_index(drop=True)
    else:
        df = parts[0]; del parts
    KEY = ["flight_date", "carrier", "flight_num", "origin", "dest", "dep_min"]
    for f in [x for x in os.environ.get("EXTRA", "").split(",") if x]:
        import pyarrow.parquet as _pq
        allc = _pq.ParquetFile(f).schema_arrow.names
        z = pd.read_parquet(f, filters=rng_f, columns=KEY); zm = z.flight_date.dt.strftime("%Y-%m").isin(need).to_numpy(); z = z[zm]
        sel = [x for x in os.environ.get("ZSEL", "").split(",") if x]
        zd = [x for x in os.environ.get("ZDROP", "").split(",") if x]
        zc = [c for c in allc if c.startswith("z_") and (not sel or any(c.startswith(p) for p in sel)) and not any(c.startswith(p) for p in zd)]
        def hkey(x):
            k = pd.DataFrame({"a": x["flight_date"].values.astype("datetime64[ns]").astype(np.int64), "b": x["carrier"].astype(str).values,
                              "c": x["flight_num"].astype(np.int64).values, "d": x["origin"].astype(str).values,
                              "e": x["dest"].astype(str).values, "f": x["dep_min"].astype(np.int64).values})
            return pd.util.hash_pandas_object(k, index=False).to_numpy()
        pos = pd.Index(hkey(z)).get_indexer(hkey(df)); hit = pos >= 0; pp = np.where(hit, pos, 0)
        for c in zc:   # one column at a time, as float32, to keep peak memory down (same values as before)
            col = pd.read_parquet(f, filters=rng_f, columns=[c])[c].to_numpy(np.float32)[zm]
            v = col[pp]; v[~hit] = np.nan; df[c] = v; del col
        print("extra", f, len(zc), "cols, matched %.4f" % hit.mean(), flush=True); del z
    if os.environ.get("LOWMEM", "1") == "1":   # float64 -> float32 (matrix() casts to float32 anyway); halves the frame
        for c in df.columns:
            if df[c].dtype == np.float64: df[c] = df[c].astype(np.float32)
        for c in df.columns:   # repeated strings -> category codes (values unchanged)
            if df[c].dtype == object: df[c] = df[c].astype("category")
        import gc; gc.collect()
    ym = df.flight_date.dt.strftime("%Y-%m")
    if os.environ.get("LOWMEM", "1") == "1": ym = ym.astype("category")
    add_schedule_features(df)
    tr_m, ev_m = months(a.train), months(a.eval); ca_m = months(a.calib) if a.calib else []
    assert not (set(ev_m) & set(tr_m + ca_m)), "eval overlaps training"
    res = {"args": vars(a), "heads": {}}
    for head in a.heads.split(","):
        lab = LABELS[head]
        tri = np.flatnonzero(ym.isin(tr_m).to_numpy())   # row positions only: no full copy of the training months
        tr = df[list(ENC)].iloc[tri].reset_index(drop=True)
        ytr = df[lab].to_numpy()[tri].astype(int); prior = ytr.mean(); prior_bad = df["dep_bad"].to_numpy()[tri].mean()
        oof, full = encodings(tr, ytr, prior); del tr
        rng = np.random.default_rng(0)
        idx = np.sort(rng.choice(len(tri), size=min(a.max_fit_rows, len(tri)), replace=False))
        Xtr = matrix(df.iloc[tri[idx]], {k: v[idx] for k, v in oof.items()}, prior, prior_bad, a.features, not a.no_plane)
        check_feature_inventory(list(Xtr.columns), a.source_profile)
        model = fit_learner(a.learner, Xtr, ytr[idx], params); del Xtr
        cal = None
        if ca_m:
            ca = df[ym.isin(ca_m).to_numpy()]
            pc = predict(model, matrix(ca, apply_enc(ca, full, prior), prior, prior_bad, a.features, not a.no_plane))
            cal = IsotonicRegression(out_of_bounds="clip", y_min=1e-4, y_max=1 - 1e-4).fit(pc, ca[lab].to_numpy())
        out = {}
        for m in ev_m:
            te = df[(ym == m).to_numpy()]
            p_raw = predict(model, matrix(te, apply_enc(te, full, prior), prior, prior_bad, a.features, not a.no_plane))
            p = cal.predict(p_raw) if cal is not None else p_raw
            if a.save_preds or a.blind:
                k = te[["flight_date", "carrier", "flight", "origin", "dest", "dep_min"]].copy(); k["p"] = p; k["p_raw"] = p_raw
                if not a.blind: k["y"] = te[lab].to_numpy().astype(np.int8)
                for c in ["carrier", "flight", "origin", "dest"]: k[c] = k[c].astype(str)
                pth = os.path.join(a.out, f"pred_{head}_{m}.parquet"); k.to_parquet(pth, index=False)
                import hashlib
                with open(os.path.join(a.out, "frozen_hashes.txt"), "a") as fh:
                    fh.write(hashlib.sha256(open(pth, "rb").read()).hexdigest() + "  " + os.path.basename(pth) + "\n")
            if a.blind:
                print(head, m, "predictions saved and hashed (blind)", flush=True); continue
            y = te[lab].to_numpy().astype(int); days = te.flight_date.dt.strftime("%Y-%m-%d").to_numpy()
            out[m] = {"calibrated": ev.metrics(p, y, days, prior), "raw": ev.metrics(p_raw, y, days, prior)}
            print(head, m, "top10 %.4f recall %.4f auc %.4f brier_skill %.4f (raw %.4f)" % (
                out[m]["calibrated"]["top10_precision"], out[m]["calibrated"]["top10_recall"], out[m]["calibrated"]["auc"],
                out[m]["calibrated"]["brier_skill"], out[m]["raw"]["brier_skill"]), flush=True)
        if hasattr(model, "save_model") or hasattr(model, "_predictors"):
            if hasattr(model, "save_model"):
                model.save_model(os.path.join(a.out, f"model_{head}.txt")); feat_names = list(model.feature_name())
            else:  # sklearn HistGradientBoosting, exported in the same plain-array form as Murtada's gbm-*.json
                trees = []
                for it in model._predictors:
                    nd = it[0].nodes
                    trees.append({"f": nd["feature_idx"].astype(int).tolist(), "t": [float(x) for x in nd["num_threshold"]],
                                  "m": nd["missing_go_to_left"].astype(int).tolist(), "l": nd["left"].astype(int).tolist(),
                                  "r": nd["right"].astype(int).tolist(), "leaf": nd["is_leaf"].astype(int).tolist(),
                                  "v": [float(x) for x in nd["value"]]})
                feat_names = list(model.feature_names_in_)
                json.dump({"type": "sklearn-hgb", "baseline": float(np.ravel(model._baseline_prediction)[0]), "trees": trees},
                          open(os.path.join(a.out, f"model_{head}.hgb.json"), "w"), separators=(",", ":"))
            json.dump({"prior": prior, "prior_bad": prior_bad, "encodings": {k: v.to_dict() for k, v in full.items()},
                       "features": feat_names, "label": lab, "train_months": tr_m, "calib_months": ca_m,
                       "drop_feats": os.environ.get("DROP_FEATS", ""), "holiday_mode": os.environ.get("HOLIDAY_MODE", ""),
                       **({"source_profile": a.source_profile, "source_profile_research_only": True, "promotionAllowed": False} if a.source_profile != "legacy" else {}),
                       "isotonic": ({"x": [float(v) for v in cal.X_thresholds_], "y": [float(v) for v in cal.y_thresholds_]} if cal is not None else None)},
                      open(os.path.join(a.out, f"meta_{head}.json"), "w"))
        if hasattr(model, "feature_importance"):
            names = model.feature_name(); imp = model.feature_importance("gain")
            out["importance"] = dict(sorted(zip(names, map(float, imp)), key=lambda x: -x[1])[:40])
        res["heads"][head] = out
    res["seconds"] = time.time() - t0
    json.dump(res, open(os.path.join(a.out, "result.json"), "w"), indent=1)

if __name__ == "__main__":
    main()
