#!/usr/bin/env python3
"""X31: one daily review budget spread over three looks (24 h, 6 h, 150 min) versus one look at 150 min.

Same models and inputs as X17 (observed data only, no forecasts). Per departure date, the budget is ceil(share x
flights). The ladder takes its first slots from the 24 h ranking, then the 6 h ranking, and fills the rest at
150 minutes; a flight is never counted twice. "Early" means flagged at 24 h or 6 h, ahead of the roughly 2-hour
window TravelPlex watches today. Fixed before running: splits (0.03, 0.03, 0.04) and (0.01, 0.02, 0.07) of a 10%
budget. Descriptive; it does not measure what their current tools would have caught."""
import argparse
from math import ceil
from pathlib import Path
import numpy as np,pandas as pd
import pilot_x14_weather_ablation_audit as x14
import pilot_x17_notice_horizon as x17
from pilot_e04_full_year_rich import source_month,station_month,original_faa_index,verify,HUBS,TARGETS,audit_target_nesting
from pilot_x11_capture_uncertainty import day_index,block_interval
from pilot_bts_scale_learning_curve import write
from pilot_x6_daily_ranking import require
SPLITS={"LADDER_3_3_4":(.03,.03,.04),"LADDER_1_2_7":(.01,.02,.07),"ONLY_T150":(0.,0.,.1),"ONLY_T390":(0.,.1,0.),"ONLY_T1470":(.1,0.,0.)}
ORDER=("T1470","T390","T150")
def ladder(scores,days,ids,labels,split):
    """Per-day (caught, caught early) under one budget of ceil(sum(split) x flights)."""
    hit=np.array([v==1 for v in labels]);caught=[];early=[]
    for ix in days:
        n=len(ix);total=ceil(round(sum(split)*n,9));chosen=np.zeros(n,dtype=bool);first=np.zeros(n,dtype=bool);used=0;last=max(i for i,s in enumerate(split) if s>0)
        for i,h in enumerate(ORDER):
            take=total-used if i==last else min(ceil(round(split[i]*n,9)),total-used)
            if split[i]<=0 or take<=0:continue
            order=np.lexsort((ids[ix],-scores[h][ix]));pick=order[~chosen[order]][:take]
            chosen[pick]=True;used+=len(pick)
            if h!="T150":first[pick]=True
        caught.append(int(hit[ix[chosen]].sum()));early.append(int(hit[ix[first]].sum()))
    return np.array(caught),np.array(early)
def study(d,features,target,out):
    out.mkdir();m=d.date.str[:7];fit=m.isin(x14.FIT).to_numpy();periods={"TEST":m.isin(x14.TEST).to_numpy(),"LATER":m.isin(x14.LATER).to_numpy()}
    preds={};fits=[]
    for h,(f,w) in features.items():
        preds[h],r=x17.fit_score(d,x14.feature_sets(d,f,w)["JOINT"],target,fit,periods,out,"JOINT_"+h);fits.append(r)
    res={}
    for p,rows in periods.items():
        sub=d.loc[rows];labels=[None if pd.isna(v) else int(v) for v in sub[target]];days=day_index(sub.date.to_numpy(dtype=str));ids=sub.identity.to_numpy(dtype=str)
        got={n:ladder({h:preds[h][p] for h in ORDER},days,ids,labels,s) for n,s in SPLITS.items()}
        events=int(sum(v==1 for v in labels))
        res[p]={"events":events,"policies":{n:{"caught":int(c.sum()),"caughtEarly":int(e.sum()),"caughtMinusOnlyT150":block_interval(c-got["ONLY_T150"][0])} for n,(c,e) in got.items()}}
    return {"target":target,"fits":fits,"periods":res}
def run(out):
    out.mkdir();source=verify();index,_=original_faa_index(pd.read_parquet(source["events"]["path"]),pd.read_parquet(source["plans"]["path"]))
    ds=[];parts={h:([],[]) for h in x17.HORIZONS}
    for month in x14.MONTHS:
        d,_rec=source_month(month);weather={a:station_month(month,a)[0] for a in HUBS}
        for h,shift in x17.HORIZONS.items():
            f,w=x17.shifted_vectors(d[["date","origin","dest","localMinute"]],index,weather,shift);parts[h][0].append(f);parts[h][1].append(w)
        ds.append(d);print("X31_SOURCE_MONTH",month,len(d),flush=True)
    d=pd.concat(ds,ignore_index=True);audit_target_nesting(d);require(not d.identity.duplicated().any(),"duplicate identity")
    features={h:(pd.concat(a,ignore_index=True),pd.concat(b,ignore_index=True)) for h,(a,b) in parts.items()}
    targets={t:study(d,features,t,out/t) for t in TARGETS}
    write(out/"report.json",{"schema":"travnr-x31-ladder-v1","splits":SPLITS,"targets":targets,"customerReady":False,"promotionAllowed":False})
    for t,v in targets.items():
        for p,q in v["periods"].items():print("X31",t,p,q["events"],{n:(x["caught"],x["caughtEarly"]) for n,x in q["policies"].items()},flush=True)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("out",type=Path);run(a.parse_args().out)
