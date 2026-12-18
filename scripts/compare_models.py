#!/usr/bin/env python3
"""Development-only comparison on identical sampled rows, no live predictions.

Fit on 2024-25. Calibration Jan-Mar 2026. Comparison Apr-Jun 2026.
A previously viewed validation period is development evidence, not final test.
"""
import argparse
import json
from pathlib import Path

import numpy as np
import sklearn
from sklearn.feature_extraction import DictVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, brier_score_loss, log_loss, roc_auc_score
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.preprocessing import OrdinalEncoder
from export_candidate import export_candidate

KEYS = ("carrier", "origin", "dest", "route", "month", "dow", "hour", "hourbin", "distancebin")


def features(row):
    fields = dict(t.split(":", 1) for t in row["tokens"])
    if set(fields) != set(KEYS):
        raise ValueError("Unexpected feature fields, possible leakage")
    return fields


def sparse_features(f):
    # Predeclared schedule-only interactions. No outcomes or later source data.
    return {**f, "carrier_route": f["carrier"] + ":" + f["route"],
            "origin_hour": f["origin"] + ":" + f["hourbin"],
            "carrier_month": f["carrier"] + ":" + f["month"]}


def metric(y, p):
    p = np.clip(np.asarray(p, dtype=float), 1e-8, 1 - 1e-8)
    out = {"rows": int(len(y)), "brier": float(brier_score_loss(y,p)),
           "log_loss": float(log_loss(y,p,labels=[0,1])),
           "auc": float(roc_auc_score(y,p)), "ap": float(average_precision_score(y,p))}
    flags = p >= .35
    tp = int(np.sum(flags & (y == 1))); fp = int(np.sum(flags & (y == 0)))
    fn = int(np.sum(~flags & (y == 1)))
    out["threshold_035"] = {"tp":tp,"fp":fp,"fn":fn,
                           "precision":tp/(tp+fp) if tp+fp else None,
                           "recall":tp/(tp+fn) if tp+fn else None}
    return out


def calibrate(p_cal, y_cal, p_test):
    def logit(p):
        p = np.clip(np.asarray(p),1e-6,1-1e-6)
        return np.log(p/(1-p)).reshape(-1,1)
    calibrator = LogisticRegression(C=1.0, max_iter=200).fit(logit(p_cal),y_cal)
    return calibrator.predict_proba(logit(p_test))[:,1]


def main():
    arg=argparse.ArgumentParser(description=__doc__)
    arg.add_argument("cohort_dir",type=Path)
    a=arg.parse_args(); path=a.cohort_dir
    cohort=json.loads((path/"cohort.json").read_text())
    if cohort.get("holdoutExported") is not False:
        raise ValueError("Holdout must not be exported")
    train=[]; cal=[]; evaluation=[]
    with (path/"development.jsonl").open() as f:
        for line in f:
            r=json.loads(line)
            features(r)
            if r["label"] not in (0,1):
                raise ValueError("Unknown label")
            if r["split"]=="train" and "2024-01-01"<=r["date"]<="2025-12-31":
                train.append(r)
            elif r["split"]=="validation" and "2026-01-01"<=r["date"]<="2026-03-31":
                cal.append(r)
            elif r["split"]=="validation" and "2026-04-01"<=r["date"]<="2026-06-30":
                evaluation.append(r)
            else:
                raise ValueError("Unexpected partition/date, refusing to read holdout")
    if len(train)!=cohort["trainRows"] or len(cal)+len(evaluation)!=cohort["validationRows"]:
        raise ValueError("Cohort counts mismatch")
    def labels(rows): return np.asarray([r["label"] for r in rows],dtype=np.int8)
    yt,yc,ye=labels(train),labels(cal),labels(evaluation)
    for y in [yt,yc,ye]:
        if len(y)<100 or len(np.unique(y))!=2: raise ValueError("Insufficient classes")
    ft,fc,fe=map(lambda rs:[features(r) for r in rs],(train,cal,evaluation))
    results={}
    prevalence=float(yt.mean())
    results["constant_train_prevalence"]=metric(ye,np.full(len(ye),prevalence))
    pc=np.asarray([r["jsBaseline"] for r in cal])
    pe=np.asarray([r["jsBaseline"] for r in evaluation])
    results["js_hashed_logistic"]=metric(ye,pe)
    results["js_calibrated"]=metric(ye,calibrate(pc,yc,pe))
    # Simple empirical route risk, smoothed toward training prevalence.
    counts={}
    for f,y in zip(ft,yt):
        n,k=counts.get(f["route"],(0,0));counts[f["route"]]=(n+1,k+int(y))
    p=np.array([(counts.get(f["route"],(0,0))[1]+50*prevalence)/(counts.get(f["route"],(0,0))[0]+50) for f in fe])
    results["smoothed_route_rate"]=metric(ye,p)
    # Compare nested training sample sizes on exactly the SAME Apr-Jun evaluation.
    # Deterministic random order, no validation/test rows sampled into fit.
    order=np.random.default_rng(20261217).permutation(len(train))
    vec=DictVectorizer(sparse=True)
    # Vocabulary fitted on training only. For learning curve, fit separately per size.
    for n in sorted(set([min(150000,len(train)),min(300000,len(train)),len(train)])):
        idx=order[:n]
        x=vec.fit_transform([sparse_features(ft[i]) for i in idx])
        clf=LogisticRegression(C=1.0,solver="lbfgs",max_iter=300).fit(x,yt[idx])
        p_cal=clf.predict_proba(vec.transform([sparse_features(f) for f in fc]))[:,1]
        p_eval=clf.predict_proba(vec.transform([sparse_features(f) for f in fe]))[:,1]
        results[f"sklearn_sparse_logistic_{n}"]=metric(ye,p_eval)
        results[f"sklearn_sparse_logistic_calibrated_{n}"]=metric(ye,calibrate(p_cal,yc,p_eval))
        if n==len(train):export_candidate(path,vec,clf,ft,cohort.get('codeSha'))
    # Tree challenger: train-only encoding, native categorical handling; unseen=-1.
    def cat_matrix(fs): return [[f[k] for k in KEYS] for f in fs]
    enc=OrdinalEncoder(handle_unknown="use_encoded_value",unknown_value=-1,max_categories=254)
    xt=enc.fit_transform(cat_matrix(ft))
    xc=enc.transform(cat_matrix(fc));xe=enc.transform(cat_matrix(fe))
    tree=HistGradientBoostingClassifier(categorical_features=[True]*len(KEYS),
        max_iter=100,max_leaf_nodes=31,l2_regularization=1,early_stopping=False,random_state=20261217)
    tree.fit(xt,yt)
    pc=tree.predict_proba(xc)[:,1];pe=tree.predict_proba(xe)[:,1]
    results["sklearn_hist_gradient_boosting"]=metric(ye,pe)
    results["sklearn_hist_gradient_boosting_calibrated"]=metric(ye,calibrate(pc,yc,pe))
    out={"status":"DEVELOPMENT_ONLY_NO_MODEL_PROMOTION","sklearn_version":sklearn.__version__,
         "train_rows":len(train),"calibration_rows":len(cal),"evaluation_rows":len(evaluation),
         "calibration_dates":"2026-01-01..2026-03-31","evaluation_dates":"2026-04-01..2026-06-30",
         "holdout_evaluated":False,"same_cohort_comparison":results}
    (path/"challenger-report.json").write_text(json.dumps(out,indent=2)+"\n")
    print("# Same-cohort challenger results\n")
    print("Development only. No final test or live release.\n")
    print("| Model | Brier | Log loss | AUC | AP | False alerts @.35 | Misses @.35 |")
    print("|---|---:|---:|---:|---:|---:|---:|")
    for k,v in results.items():
        t=v["threshold_035"]
        print(f"| {k} | {v['brier']:.5f} | {v['log_loss']:.5f} | {v['auc']:.5f} | {v['ap']:.5f} | {t['fp']} | {t['fn']} |")


if __name__=="__main__":
    main()
