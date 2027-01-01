#!/usr/bin/env python3
"""X63 (alert table, reliability, slices) and X50 (seeds and settings) for the full-count candidate.

X63 scores the saved X56 models, unrefitted. X50 refits the CatBoost half with other seeds and settings; a setting is
chosen ONLY by May-June Brier, then read once on the test periods. Nothing is promoted."""
import argparse,json,tempfile
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
import pilot_candidate_scorer as scorer
import pilot_x46_usual_inbound as x46
import pilot_x47_candidate_model as x47
import pilot_x56_census_candidate as x56
from pilot_x11_capture_uncertainty import day_index,daily_caught
from pilot_e04_full_year_rich import TARGETS
from pilot_bts_scale_learning_curve import write
from download_bts import fetch,sha_file
BUDGETS=(.02,.05,.1,.2)
SETTINGS={"seed1":{"random_seed":1},"seed2":{"random_seed":2},"seed3":{"random_seed":3},"depth4":{"depth":4},"depth8":{"depth":8},
          "slow_long":{"learning_rate":.02,"iterations":1200},"l2_10":{"l2_leaf_reg":10}}
def alert_table(p,y,days,ids,labels):
    out={};n=len(y);events=int(y.sum())
    for b in BUDGETS:
        caught=int(daily_caught(p,days,ids,labels,b).sum());flags=int(sum(int(np.ceil(len(ix)*b)) for ix in days))
        out[str(b)]={"flagsPer100":100*flags/n,"caughtPer100":100*caught/n,"falseAlarmsPer100":100*(flags-caught)/n,"missedPer100":100*(events-caught)/n,"shareCaught":caught/events,"shareOfFlagsReal":caught/flags}
    return out
def reliability(p,y,bins=(0,.02,.05,.1,.15,.2,.3,.4,.6,1.000001)):
    return [{"from":a,"to":min(b,1.),"flights":int(m.sum()),"said":float(p[m].mean()),"happened":float(y[m].mean())}
            for a,b in zip(bins[:-1],bins[1:]) for m in [(p>=a)&(p<b)] if m.sum()]
def slice_table(sub,p,y):
    out={}
    for col in ("carrier","origin","hour","month"):
        out[col]={str(k):{"flights":int(len(ix)),"events":int(y[ix].sum()),"said":float(p[ix].mean()),"happened":float(y[ix].mean())} for k,ix in sub.reset_index(drop=True).groupby(col).indices.items()}
    return out
def review(full,model,target):
    out={}
    for p,months in (("TEST",be.TEST),("LATER",be.LATER)):
        sub=full[full.date.str[:7].isin(months)&full[target].notna()];q=model.score(sub).probability.to_numpy();y=sub[target].to_numpy().astype(float)
        days=day_index(sub.date.to_numpy(dtype=str));labels=[int(v) for v in y]
        out[p]={"alerts":alert_table(q,y,days,sub.identity.to_numpy(dtype=str),labels),"reliability":reliability(q,y),"slices":slice_table(sub,q,y)}
    return out
def tuning(c,cols):
    preds={};cal={}
    for name,over in {"saved":{},**SETTINGS}.items():
        score=be.fit_cat(c,cols,c.fit,**over);mp=be.fit_monotone(be.logit_p(score(c.cal)),c.y(c.cal),c.m.loc[c.cal,"date"].to_numpy())
        cal[name]=float(np.mean((be.apply_map(be.logit_p(score(c.cal)),mp)-c.y(c.cal))**2))
        preds[name]={p:be.apply_map(be.logit_p(score(r)),mp) for p,r in c.periods.items()};print("X50_FIT",name,cal[name],flush=True)
    chosen=min(cal,key=cal.get);res=be.evaluate(c,{n:v for n,v in preds.items() if n!="saved"},preds["saved"])
    return {"calibrationBrier":cal,"chosenByCalibration":chosen,"periods":res,
            "chosenBeatsSavedBothPeriods":bool(chosen!="saved" and all(res[p]["candidates"][chosen]["brierMinusReference"]["interval95"][1]<0 for p in res))}
def run(matrix,models,out):
    man=json.loads((matrix/"manifest.json").read_text())
    if sha_file(matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X63_REFUSED: matrix bytes")
    m=pd.read_parquet(matrix/"matrix.parquet");out.mkdir();parts=[]
    def months():
        for month in range(1,13):
            with tempfile.TemporaryDirectory() as td:
                entry=fetch(2025,month,Path(td));raw=pd.read_csv(Path(td)/entry["csv_file"],usecols=x46.RAW,low_memory=False)
            parts.append(x56.census_rows(raw));yield raw
            print("X63_MONTH",month,flush=True)
    now,_late=x47.build_two(months());usual=x46.join(m,now);today=x56.census_features(pd.concat(parts,ignore_index=True),m)
    full=pd.concat([m,today,usual],axis=1)
    for t in TARGETS:
        model=scorer.Candidate(models/t);write(out/f"review-{t}.json",{"schema":"travnr-x63-review-v1","target":t,"periods":review(full,model,t),"customerReady":False})
        c=be.Ctx(full,man["groups"],t);write(out/f"tuning-{t}.json",{"schema":"travnr-x50-tuning-v1","target":t,**tuning(c,model.m["candidateColumns"]),"customerReady":False,"promotionAllowed":False})
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("models",type=Path);a.add_argument("out",type=Path);x=a.parse_args();run(x.matrix,x.models,x.out)
