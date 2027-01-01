#!/usr/bin/env python3
"""X36 + X39: where same-day status helps, and what each alert budget costs an advisor.

Reference vs the X28 candidate (CatBoost+LightGBM mean with observable same-day shares, 210 minutes).
X39: per 100 flights at daily review budgets of 2/5/10/20%: flags, disruptions caught, false alarms, missed.
X36: Brier change and 10% captures by origin, carrier, month, hour and low visibility. Descriptive, no adoption."""
import argparse,json
from math import ceil
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
import pilot_x26_sameday_conditions as x26
import pilot_x28_observable_sameday as x28
from pilot_x11_capture_uncertainty import day_index,daily_caught
from pilot_e04_full_year_rich import TARGETS
from pilot_bts_scale_learning_curve import write
from download_bts import sha_file
BUDGETS=(.02,.05,.1,.2)
def alert_table(y,days,ids,labels,p):
    known=np.array([v is not None for v in labels]);n=int(known.sum());events=int(np.nansum(y[known]));out={}
    for b in BUDGETS:
        caught=int(daily_caught(p,days,ids,labels,b).sum())
        # Review slots are filled over the whole schedule, as in every earlier capture figure.
        flags=sum(ceil(len(ix)*b) for ix in days)
        out[str(b)]={"flagsPer100":100*flags/len(labels),"caughtPer100":100*caught/n,"falseAlarmsPer100":100*max(flags-caught,0)/n,"missedPer100":100*(events-caught)/n,"shareCaught":caught/events,"shareOfFlagsReal":caught/flags if flags else 0.}
    return out
def breakdown(sub,y,days,ids,labels,ref,cand):
    k0=daily_caught(ref,days,ids,labels,.1);k1=daily_caught(cand,days,ids,labels,.1)
    keys={"origin":sub.origin.astype(str),"carrier":sub.carrier.astype(str),"month":sub.date.str[:7],"hour":sub.hour.astype(str),"lowVisibility":(sub.wx_vsby<3).astype(str).where(sub.wx_vsby.notna(),"unknown")}
    good=~np.isnan(y);out={}
    for name,key in keys.items():
        key=np.asarray(key,dtype=str);out[name]={}
        for v in sorted(set(key.tolist())):
            m=(key==v)&good;e=int(y[m].sum())
            if e<50:continue
            out[name][v]={"rows":int(m.sum()),"events":e,"brierChange":float(np.mean((cand[m]-y[m])**2)-np.mean((ref[m]-y[m])**2))}
    return out,{"reference":int(k0.sum()),"candidate":int(k1.sum())}
def run_target(m,groups,target,out):
    today=x28.observable_features(m,x26.departure_minutes(m));full=pd.concat([m,today],axis=1)
    c=be.Ctx(full,groups,target);log={};wide=c.joint+list(today.columns)
    ref=be.platt(c,be.timed(log,"REFERENCE",lambda:be.fit_cat(c,c.joint,c.fit)))
    a=be.platt(c,be.timed(log,"CAT",lambda:be.fit_cat(c,wide,c.fit)));b=be.platt(c,be.timed(log,"LGB",lambda:be.fit_lgb(c,wide,c.fit)))
    report={"schema":"travnr-x36-x39-v1","target":target,"periods":{},"customerReady":False,"promotionAllowed":False}
    for p,rows in c.periods.items():
        sub=full.loc[rows];y=sub[target].to_numpy(dtype=float);labels=[None if np.isnan(v) else int(v) for v in y]
        days=day_index(sub.date.to_numpy(dtype=str));ids=sub.identity.to_numpy(dtype=str);cand=(a[p]+b[p])/2
        slices,total=breakdown(sub,y,days,ids,labels,ref[p],cand)
        report["periods"][p]={"alerts":{"reference":alert_table(y,days,ids,labels,ref[p]),"candidate":alert_table(y,days,ids,labels,cand)},"slices":slices,"caught10":total}
    write(out/"report.json",report);print("X39_RESULT",target,json.dumps({p:v["alerts"]["candidate"]["0.1"] for p,v in report["periods"].items()}),flush=True)
    return report
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("target",choices=TARGETS);a.add_argument("out",type=Path);x=a.parse_args()
    man=json.loads((x.matrix/"manifest.json").read_text())
    if sha_file(x.matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X36_REFUSED: matrix bytes")
    x.out.mkdir();run_target(pd.read_parquet(x.matrix/"matrix.parquet"),man["groups"],x.target,x.out)
