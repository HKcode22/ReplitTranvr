#!/usr/bin/env python3
"""X11/X12: capture-difference uncertainty for the X9 routed ranker, seed-averaged ranker and binary/rank blend.

Reuses X9 fits/chronology unchanged (Jan-Mar fit, April routing, May-Jun calibration, Jul-Aug diagnostic) by
observing the predictions X9 hands to its capacity evaluator. Saves aggregate per-day counts only.
Preregistered: PRIMARY interval = 2000 replicates of a circular 7-day block bootstrap over service days
(seed 20261231). The origin-unavailable routed-ranker lift is "supported" only if the 95% interval of the
10% capture difference (ROUTED_MEAN minus BINARY) excludes zero for BOTH targets. Exposed research only."""
import argparse
from pathlib import Path
import numpy as np
import pilot_x9_routed_ranker as x9
from pilot_e05_full_year_faa_robustness import TARGETS,write
from pilot_x6_daily_ranking import require
RATES=(.05,.1,.2);REPLICATES=2000;BLOCK=7;SEED=20261231
def day_index(dates):
    d=np.asarray(dates,dtype=str);return [np.flatnonzero(d==day) for day in sorted(set(d.tolist()))]
def percentile_rank(p,days,ids):
    """Within-day rank in (0,1], higher = riskier; deterministic tie order by flight identity (same as capacity evaluator)."""
    p=np.asarray(p,dtype=float);out=np.empty(len(p))
    for ix in days:
        order=np.lexsort((ids[ix],-p[ix]));r=np.empty(len(ix));r[order]=np.arange(len(ix),0,-1);out[ix]=r/len(ix)
    return out
def daily_caught(p,days,ids,labels,rate):
    from math import ceil
    hit=np.array([v==1 for v in labels]);return np.array([int(hit[ix[np.lexsort((ids[ix],-p[ix]))[:ceil(len(ix)*rate)]]].sum()) for ix in days])
def block_interval(diff,replicates=REPLICATES,block=BLOCK,seed=SEED):
    d=np.asarray(diff,dtype=float);n=len(d);require(n>=block>0 and np.isfinite(d).all(),"enough service days")
    rng=np.random.default_rng(seed);k=int(np.ceil(n/block));starts=rng.integers(0,n,size=(replicates,k))
    idx=(starts[:,:,None]+np.arange(block)[None,None,:]).reshape(replicates,-1)[:,:n]%n
    sums=d[idx].sum(axis=1)
    return {"difference":int(d.sum()),"interval95":[float(np.percentile(sums,2.5)),float(np.percentile(sums,97.5))],"days":n,"blockDays":block,"replicates":replicates,"notProspective":True,"noPromotion":True}
def analyze(dates,ids,labels,preds,route):
    ids=np.asarray(ids,dtype=str);days=day_index(dates)
    rank_mean=(percentile_rank(preds["CAT_RANK_S1"],days,ids)+percentile_rank(preds["CAT_RANK_S2"],days,ids))/2
    cand={"BINARY":np.asarray(preds["CAT_BINARY"],dtype=float),"RANK_MEAN":rank_mean}
    cand["BLEND"]=(percentile_rank(cand["BINARY"],days,ids)+percentile_rank(rank_mean,days,ids))/2
    cand["ROUTED_MEAN"]=rank_mean if route=="RANK" else cand["BINARY"]
    out={}
    for rate in RATES:
        daily={k:daily_caught(v,days,ids,labels,rate) for k,v in cand.items()}
        out[str(rate)]={"caught":{k:int(v.sum()) for k,v in daily.items()},
            "minusBinary":{k:block_interval(daily[k]-daily["BINARY"]) for k in ("RANK_MEAN","BLEND","ROUTED_MEAN")},
            "daily":{k:v.tolist() for k,v in daily.items()}}
    return out
def observed_train(d,x,target,out):
    seen=[];real=x9.evaluate_all_scheduled_review_budget
    def spy(dates,ids,labels,cand,**kw):
        if "ROUTED_S1" in cand:seen.append((np.asarray(dates),np.asarray(ids),list(labels),dict(cand)))
        return real(dates,ids,labels,cand,**kw)
    x9.evaluate_all_scheduled_review_budget=spy
    try:r=x9.train(d,x,target,out)
    finally:x9.evaluate_all_scheduled_review_budget=real
    require(len(seen)==len(x9.SCENARIOS),"one observation per source regime")
    result={}
    for state,(dates,ids,labels,cand) in zip(x9.SCENARIOS,seen):
        q=r["routing"][state];route="RANK" if q["routeS1"]=="RANK" and q["routeS2"]=="RANK" else "BINARY"
        a=analyze(dates,ids,labels,cand,route)
        for f in ("0.05","0.1","0.2"):  # cross-check against the independent capacity evaluator's totals
            require(a[f]["caught"]["BINARY"]==r["scenarios"][state]["allScheduledCapacity"]["capacities"][f]["models"]["CAT_BINARY"]["caughtKnownEvents"],"per-day counts reconcile")
        result[state]={"route":route,"capacity":a}
    return r,result
def run(original,target,out):
    d,x=x9.load_all(original,target,out)
    r,result=observed_train(d,x,target,out)
    report={"schema":"travnr-x11-capture-uncertainty-v1","status":"EXPOSED_HISTORICAL_CAPTURE_UNCERTAINTY","target":target,"baseFitMonths":list(x9.FIT_MONTHS),"selectionMonth":x9.SELECT_MONTH,"evaluationMonths":["2025-07","2025-08"],"primaryInterval":{"kind":"circular-block","blockDays":BLOCK,"replicates":REPLICATES,"seed":SEED},"actualNativeFits":len(r["fits"]),"routing":r["routing"],"scenarios":result,"aggregateDailyCountsOnly":True,"originalSourceClocksVerified":False,"protectedMonthsOpened":False,"customerReady":False,"promotionAllowed":False}
    write(out/"report.json",report)
    for s,v in result.items():
        c=v["capacity"]["0.1"];print("X11_CAPTURE",target,s,v["route"],c["caught"],{k:m["interval95"] for k,m in c["minusBinary"].items()},flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("target",choices=TARGETS);p.add_argument("out",type=Path);a=p.parse_args();run(a.archive,a.target,a.out)
