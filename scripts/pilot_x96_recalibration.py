#!/usr/bin/env python3
"""X96: keep each saved model and refit only its percentage map on recent months.

SAVED is the model as stored (mapped on May-June). LAST_MONTH maps on the month before the test month, LAST_TWO on the
two months before it. A map never sees the month it scores. PREREGISTERED per model: a variant helps only if the paired
day-block Brier interval versus SAVED is below zero in BOTH periods. Assumes last month's outcomes are already known;
BTS publishes later than that, so a live system needs its own outcome feed."""
import argparse
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
import pilot_candidate_scorer as scorer
import pilot_x89_rolling_retrain as x89
import pilot_x95_candidate_audit as x95
from pilot_bts_scale_learning_curve import write
VARIANTS={"LAST_MONTH":1,"LAST_TWO":2}
def map_months(test,back):
    i=x89.MONTHS.index(test);return x89.MONTHS[i-back:i]
def recalibrate(c,p):
    """p: saved-model probability for every row. Returns {variant: {period: probabilities}}."""
    month=c.month.to_numpy();known=c.m[c.target].notna().to_numpy();out={}
    for name,back in VARIANTS.items():
        q=np.full(len(p),np.nan)
        for test in (*be.TEST,*be.LATER):
            cal=np.isin(month,map_months(test,back))&known;rows=month==test
            q[rows]=x89.mapped(lambda r:p[r],c,cal)(rows)
        out[name]={period:q[r] for period,r in c.periods.items()}
    return out
def run(matrix,out):
    man,full,_=x95.load(matrix);out.mkdir()
    for name,target in x95.SIX_HUB:
        model=scorer.Candidate(x95.MODELS/name);c=be.Ctx(full,man["groups"],target);p=model.score(full).probability.to_numpy()
        saved={period:p[r] for period,r in c.periods.items()};variants=recalibrate(c,p);res=be.evaluate(c,variants,saved)
        helps={v:bool(all(res[period]["candidates"][v]["brierMinusReference"]["interval95"][1]<0 for period in res)) for v in VARIANTS}
        slopes={period:{v:x89.slope(c.y(r&full[target].notna().to_numpy()),q[period][full.loc[r,target].notna().to_numpy()]) for v,q in {"SAVED":saved,**variants}.items()} for period,r in c.periods.items()}
        write(out/f"report-{name}.json",{"schema":"travnr-x96-v1","model":name,"target":target,"periods":res,"calibration":slopes,"helps":helps,"assumesPreviousMonthOutcomes":True,"customerReady":False,"promotionAllowed":False})
        print("X96_RESULT",name,helps,flush=True)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("out",type=Path);x=a.parse_args();run(x.matrix,x.out)
