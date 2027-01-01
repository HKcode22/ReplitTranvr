#!/usr/bin/env python3
"""X38: can recent days fix probabilities that drift (the November cancellation spike)?

Reference as in the bank. For departure day t, shift the reference logit so that the mean prediction over days
t-15..t-2 matches the observed rate on those days (a 1-day reporting gap). Needs outcomes within about a day, from a
live status feed; BTS publication is far too slow. Ranking within a day cannot change. Also tried: 7- and 30-day
windows. PREREGISTERED: a window helps only if its Brier interval is below zero in both periods. No promotion."""
import argparse,json
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
from pilot_e04_full_year_rich import TARGETS
from pilot_bts_scale_learning_curve import write
from download_bts import sha_file
WINDOWS=(7,14,30)
def shift_for(p,y):
    """Logit shift s with mean(sigmoid(logit p + s)) == mean(y); bisection, 0 when history is unusable."""
    if len(y)<500 or not 0<y.mean()<1:return 0.
    z=np.log(p/(1-p));lo,hi=-4.,4.
    for _ in range(40):
        mid=(lo+hi)/2
        if np.mean(1/(1+np.exp(-(z+mid))))>y.mean():hi=mid
        else:lo=mid
    return (lo+hi)/2
def rolling(dates,p,y,window,gap=1):
    """dates: ISO strings; y may hold NaN. Day t uses only days in [t-gap-window, t-gap-1]."""
    day=pd.to_datetime(pd.Series(dates)).to_numpy().astype("datetime64[D]").astype(int);p=np.clip(np.asarray(p,dtype=float),1e-6,1-1e-6);y=np.asarray(y,dtype=float);out=p.copy()
    for t in np.unique(day):
        hist=(day>=t-gap-window)&(day<=t-gap-1)&~np.isnan(y);now=day==t
        s=shift_for(p[hist],y[hist]);z=np.log(p[now]/(1-p[now]))+s;out[now]=1/(1+np.exp(-z))
    return out
def run_target(m,groups,target,out):
    c=be.Ctx(m,groups,target);log={};score=be.timed(log,"REFERENCE",lambda:be.fit_cat(c,c.joint,c.fit));ref=be.platt(c,score)
    # History for the first test days comes from calibration-month predictions, so score everything from May on.
    later=c.month.ge(be.CAL[0]).to_numpy()
    mp=be.fit_monotone(be.logit_p(score(c.cal)),c.y(c.cal),c.m.loc[c.cal,"date"].to_numpy());full=be.apply_map(be.logit_p(score(later)),mp)
    sub=m.loc[later];cands={}
    for w in WINDOWS:
        adjusted=pd.Series(rolling(sub.date.to_numpy(),full,sub[target].to_numpy(dtype=float),w),index=sub.index)
        cands[f"ROLL_{w}"]={p:adjusted.loc[m.index[rows]].to_numpy() for p,rows in c.periods.items()}
    res=be.evaluate(c,cands,ref)
    report={"schema":"travnr-x38-rolling-v1","target":target,"windows":list(WINDOWS),"periods":res,
        "helpsBothPeriods":{n:bool(all(res[p]["candidates"][n]["brierMinusReference"]["interval95"][1]<0 for p in res)) for n in cands},
        "meanPrediction":{p:{"observed":float(m.loc[rows,target].mean()),"reference":float(ref[p].mean()),**{n:float(v[p].mean()) for n,v in cands.items()}} for p,rows in c.periods.items()},
        "requiresRecentOutcomes":True,"customerReady":False,"promotionAllowed":False}
    write(out/"report.json",report);print("X38_RESULT",target,json.dumps(report["helpsBothPeriods"]),flush=True)
    return report
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("target",choices=TARGETS);a.add_argument("out",type=Path);x=a.parse_args()
    man=json.loads((x.matrix/"manifest.json").read_text())
    if sha_file(x.matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X38_REFUSED: matrix bytes")
    x.out.mkdir();run_target(pd.read_parquet(x.matrix/"matrix.parquet"),man["groups"],x.target,x.out)
