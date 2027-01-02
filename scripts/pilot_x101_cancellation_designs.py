#!/usr/bin/env python3
"""X101: can a different DESIGN improve cancellation, using only inputs already known before departure?

BASE       CatBoost on every X71 input (2.5 hours ahead).
SMALL      the same inputs, a much smaller and more regularised model (there are few cancellations to learn from).
TWO_STEP   chance of serious delay times the chance that a serious delay is a cancellation.
PLANNED    only booking, FAA notice and forecast inputs (what is known furthest ahead).

PREREGISTERED: a design beats BASE only if its paired day-block Brier interval lies below zero in BOTH periods.
Three designs are tried, so one lucky pass needs confirming on new months. Historical data."""
import argparse
from pathlib import Path
import numpy as np
import pilot_bank_experiments as be
import pilot_candidate_scorer as scorer
import pilot_x94_forecast_replay as x94
import pilot_x100_serving_variants as x100
from pilot_e04_full_year_rich import FIELDS
from pilot_bts_scale_learning_curve import write
SMALL={"depth":4,"l2_leaf_reg":30,"iterations":150,"learning_rate":.03}
def run(out):
    from catboost import CatBoostClassifier
    out.mkdir();tables,_,_=x100.build(out,("T150",));m=tables["T150"]
    old=scorer.Candidate(x94.MODELS/"pilot-x71-forecast-material60");cols=old.m["candidateColumns"]
    planned=list(FIELDS)+x100.families(cols,"FAA_NOTICES")+x100.families(cols,"FORECAST")
    groups={"STATIC":list(FIELDS),"FAA":[c for c in old.m["referenceColumns"] if c not in FIELDS],"WEATHER":[]}
    c=be.Ctx(m,groups,"cancellation");m60=be.Ctx(m,groups,"material_60")
    def fit(context,columns,rows,extra=None):
        model=CatBoostClassifier(**{**be.CAT_PARAMS,**(extra or {})})
        model.fit(be.frame(context.m.loc[rows],columns),context.y(rows),cat_features=list(FIELDS))
        return lambda r:model.predict_proba(be.frame(context.m.loc[r],columns),thread_count=2)[:,1]
    def calibrated(score):
        table=be.fit_monotone(scorer.logit(score(c.cal)),c.y(c.cal),m.loc[c.cal,"date"].to_numpy())
        return {p:be.apply_map(scorer.logit(score(rows)),table) for p,rows in c.periods.items()}
    serious=fit(m60,cols,c.fit);which=fit(c,cols,c.fit&(m["material_60"].to_numpy()==1))
    scores={"BASE":fit(c,cols,c.fit),"SMALL":fit(c,cols,c.fit,SMALL),"TWO_STEP":lambda r:serious(r)*which(r),"PLANNED":fit(c,planned,c.fit)}
    preds={n:calibrated(s) for n,s in scores.items()};base=preds.pop("BASE")
    res=be.evaluate(c,preds,base);verdict={}
    for name in preds:
        verdict[name]=bool(all(res[p]["candidates"][name]["brierMinusReference"]["interval95"][1]<0 for p in res))
        for p,v in res.items():print("X101_RESULT",name,p,v["reference"]["caught10"],v["candidates"][name]["caught10"],v["candidates"][name]["brierMinusReference"]["interval95"],flush=True)
        print("X101_VERDICT",name,verdict[name],flush=True)
    write(out/"report.json",{"schema":"travnr-x101-v1","periods":res,"beatsBase":verdict,"customerReady":False,"promotionAllowed":False})
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("out",type=Path);run(a.parse_args().out)
