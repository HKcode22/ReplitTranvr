#!/usr/bin/env python3
"""Research-only separated cancellation and operated gate-departure severity.

All predictors are the same allowed schedule tokens; no live/horizon claims.
This is conditional on the shared composite-eligible sampled cohort.
No holdout row or outcomes are accepted. Missing is never zero.
"""
import argparse
import json
from pathlib import Path
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor
from sklearn.preprocessing import OrdinalEncoder
from sklearn.metrics import mean_absolute_error, mean_pinball_loss
from compare_models import KEYS, features, metric
from review_budget import evaluate_review_budget

LEVELS = (15, 30, 60, 120)
QUANTILES = (.1, .5, .9)

def eligible_target(row):
    """Return explicit separate outcomes, not a substitute for physical timestamps."""
    c = row.get("cancelled")
    if type(c) is not int or c not in (0,1):
        return None, None
    d = row.get("operatedDelayMinutes")
    if c != 0 or type(d) not in (int,float) or not np.isfinite(d):
        return c, None
    return c, float(d)

def ordered_exceedance(raw):
    # Enforce nested event probabilities P(>=15) >= P(>=30) >= ...
    # A conservative monotone projection, not an asserted calibration improvement.
    return np.minimum.accumulate(np.asarray(raw), axis=1)

def ordered_quantiles(raw):
    return np.sort(np.asarray(raw), axis=1)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("cohort_dir",type=Path)
    a=p.parse_args();root=a.cohort_dir
    m=json.loads((root/"cohort.json").read_text())
    if m.get("holdoutExported") is not False:raise ValueError("No holdout permitted")
    train=[];eval_rows=[];cal_count=0
    for line in (root/"development.jsonl").open():
        r=json.loads(line); features(r)
        if r["split"]=="train" and "2024-01-01"<=r["date"]<="2025-12-31":train.append(r)
        elif r["split"]=="validation" and "2026-04-01"<=r["date"]<="2026-06-30":eval_rows.append(r)
        elif r["split"]=="validation" and "2026-01-01"<=r["date"]<="2026-03-31":cal_count+=1
        else:raise ValueError("Unexpected partition/date")
    if len(train)!=m["trainRows"] or len(eval_rows)+cal_count!=m["validationRows"]:
        raise ValueError("Cohort count mismatch")
    def matrix(rows):return [[features(r)[k] for k in KEYS] for r in rows]
    enc=OrdinalEncoder(handle_unknown="use_encoded_value",unknown_value=-1,max_categories=254)
    xt=enc.fit_transform(matrix(train));xe=enc.transform(matrix(eval_rows))
    tr=[eligible_target(r) for r in train];ev=[eligible_target(r) for r in eval_rows]
    def get_target(pairs,index):
        selected=np.array([p[index] is not None for p in pairs],dtype=bool)
        return selected,np.asarray([p[index] for p in pairs if p[index] is not None])
    ct,cy=get_target(tr,0);ce,ec=get_target(ev,0)
    dt,dy=get_target(tr,1);de,ed=get_target(ev,1)
    if min(len(cy),len(ec),len(dy),len(ed))<100:raise ValueError("Insufficient qualified target rows")
    def classifier():return HistGradientBoostingClassifier(categorical_features=[True]*len(KEYS),
        max_iter=80,max_leaf_nodes=31,l2_regularization=1,early_stopping=False,random_state=20261218)
    def binary_metrics(y_train,y_eval,x_train,x_eval):
        if len(np.unique(y_train))!=2 or len(np.unique(y_eval))!=2:
            raise ValueError("Target needs both classes")
        model=classifier().fit(x_train,y_train)
        pred=model.predict_proba(x_eval)[:,1]
        return pred,metric(y_eval,np.full(len(y_eval),y_train.mean())),model
    cp,cb,cancel_model=binary_metrics(cy,ec,xt[ct],xe[ce])
    cancellation={"train_eligible":int(ct.sum()),"eval_eligible":int(ce.sum()),
      "train_excluded":len(train)-int(ct.sum()),"eval_excluded":len(eval_rows)-int(ce.sum()),
      "eval_positive":int(ec.sum()),"model":metric(ec,cp),"constant":cb}
    raw=[];baselines=[];delay_models=[]
    for level in LEVELS:
        pred,baseline,delay_model=binary_metrics((dy>=level).astype(int),(ed>=level).astype(int),xt[dt],xe[de])
        raw.append(pred);baselines.append(baseline);delay_models.append(delay_model)
    raw=np.column_stack(raw);nested=ordered_exceedance(raw)
    severity={}
    for i,level in enumerate(LEVELS):
        y=(ed>=level).astype(int)
        severity[str(level)]={"event_count":int(y.sum()),"constant":baselines[i],"raw":metric(y,raw[:,i]),"nested":metric(y,nested[:,i])}
    quantile_predictions=[]
    for q in QUANTILES:
        reg=HistGradientBoostingRegressor(loss="quantile",quantile=q,categorical_features=[True]*len(KEYS),
            max_iter=80,max_leaf_nodes=31,l2_regularization=1,early_stopping=False,random_state=20261218)
        reg.fit(xt[dt],dy);quantile_predictions.append(reg.predict(xe[de]))
    original=np.column_stack(quantile_predictions);ordered=ordered_quantiles(original)
    empirical=np.quantile(dy,QUANTILES)
    quantiles={}
    for i,q in enumerate(QUANTILES):
        quantiles[str(q)]={"constant_pinball":float(mean_pinball_loss(ed,np.full(len(ed),empirical[i]),alpha=q)),
            "raw_pinball":float(mean_pinball_loss(ed,original[:,i],alpha=q)),
            "ordered_pinball":float(mean_pinball_loss(ed,ordered[:,i],alpha=q))}
    # Compare equal daily review budgets on exactly the same observed material events.
    # Cancelled OR known operated >=60 min. Conditional models predict all selected rows;
    # observed operated/cancelled labels choose evaluation eligibility only, not inputs.
    mask=np.array([c==1 or (c==0 and d is not None) for c,d in ev],dtype=bool)
    eligible=[r for r,keep in zip(eval_rows,mask) if keep]
    obs=np.array([int(c==1 or (d is not None and d>=60)) for (c,d),keep in zip(ev,mask) if keep])
    cancel_p=cancel_model.predict_proba(xe[mask])[:,1]
    cond=ordered_exceedance(np.column_stack([m.predict_proba(xe[mask])[:,1] for m in delay_models]))
    material=cancel_p+(1-cancel_p)*cond[:,2]
    budget=evaluate_review_budget([r["date"] for r in eligible],obs,
       {"composite_js":[r["jsBaseline"] for r in eligible],"separate_material":material,"cancellation_only":cancel_p})
    budget["formula"]="P(cancel)+[1-P(cancel)]*P(reported delay >=60 | operated); research approximation, not calibrated jointly"
    budget["excluded_unknown_target"]=len(eval_rows)-len(eligible)
    (root/"review-budget.json").write_text(json.dumps(budget,indent=2)+"\n")
    print("\n# Equal-budget material-disruption ranking (development only)")
    print("| Daily budget | Ranking | Reviews | Captured material events | Missed |")
    print("|---|---|---:|---:|---:|")
    for rate,b in budget["rates"].items():
        for name,v in b["rankers"].items():
            print(f"| {float(rate)*100:.0f}% | {name} | {b['reviews']} | {v['captured']} | {v['missed']} |")
    out={"status":"HISTORICAL_DEVELOPMENT_ONLY","evaluation_dates":"2026-04-01..2026-06-30",
         "holdout_evaluated":False,"calibration_used":False,"source_cohort":m.get("targetCohort"),
         "cancel":cancellation,"operated_delay":{"train_eligible":int(dt.sum()),"eval_eligible":int(de.sum()),
           "train_excluded":len(train)-int(dt.sum()),"eval_excluded":len(eval_rows)-int(de.sum()),
           "conditional_exceedance":severity,"raw_nonmonotone_rate":float(np.mean(np.any(np.diff(raw,axis=1)>0,axis=1))),
           "quantiles":quantiles,"median_mae":float(mean_absolute_error(ed,ordered[:,1])),
           "constant_median_mae":float(mean_absolute_error(ed,np.full(len(ed),empirical[1]))),
           "nominal_80_interval_coverage":float(np.mean((ed>=ordered[:,0])&(ed<=ordered[:,2]))),
           "mean_interval_width_minutes":float(np.mean(ordered[:,2]-ordered[:,0])),
           "raw_quantile_crossing_rate":float(np.mean(np.any(np.diff(original,axis=1)<0,axis=1)))},
         "limitations":["Composite-eligible sampled cohort, not full cancellation population","BTS reported departure minutes, not independently proved physical gate-out","No as-of observations or independent prospective assessment","Thresholds and quantiles not validated for live decisions","Separate conditional probabilities are not a single unified disruption distribution"]}
    (root/"separate-targets.json").write_text(json.dumps(out,indent=2)+"\n")
    print("# Separate cancellation and delay targets")
    print("Development only; no customer deployment or calibration claim.")
    print(f"\nCancellation evaluation rows: {int(ce.sum())}; operated delay evaluation rows: {int(de.sum())}.")
    print("\n| Target | Brier | Baseline Brier | AUC |")
    print("|---|---:|---:|---:|")
    print(f"| Cancellation | {cancellation['model']['brier']:.5f} | {cb['brier']:.5f} | {cancellation['model']['auc']:.5f} |")
    for key,v in severity.items():
        print(f"| Operated delay >= {key} min | {v['nested']['brier']:.5f} | {v['constant']['brier']:.5f} | {v['nested']['auc']:.5f} |")
    print(f"\nConditional median MAE: {out['operated_delay']['median_mae']:.2f} minutes; empirical constant median MAE: {out['operated_delay']['constant_median_mae']:.2f} minutes.")
    print(f"Nominal 80% interval actual coverage: {out['operated_delay']['nominal_80_interval_coverage']:.3f} (not a guarantee).")

if __name__=="__main__":
    main()
