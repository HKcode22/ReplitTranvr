#!/usr/bin/env python3
"""X89: monthly retraining for changing conditions, plus a subgroup error audit (audit item A6, standard S2-S3).

Same inputs as X56 (schedule, FAA, weather, same-day statuses, usual inbound). FROZEN: fit January-April, map
May-June, used July-December. ROLLING: for each test month, fit January up to two months before it and map on the month
before it. Outcomes of the previous month are assumed published in time; BTS itself publishes later, so a live system
needs its own outcome feed. PREREGISTERED per target: rolling helps only if the Brier interval versus frozen is below
zero in BOTH periods."""
import argparse,json,tempfile
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
import pilot_x46_usual_inbound as x46
import pilot_x47_candidate_model as x47
import pilot_x56_census_candidate as x56
from pilot_e04_full_year_rich import FIELDS,TARGETS
from pilot_bts_scale_learning_curve import write
from download_bts import fetch,sha_file
MONTHS=tuple(f"2025-{i:02d}" for i in range(1,13))
def plan(month):
    """(fit months, map month) for one test month."""
    i=MONTHS.index(month);return MONTHS[:i-1],MONTHS[i-1]
def mapped(score,c,cal):
    """Platt map fitted on `cal`. (The X6 map refuses any month but May-June, so rolling maps need their own.)"""
    from sklearn.linear_model import LogisticRegression
    x=be.logit_p(score(cal)).reshape(-1,1);lr=LogisticRegression(C=1e6,max_iter=1000).fit(x,c.y(cal))
    return lambda rows:lr.predict_proba(be.logit_p(score(rows)).reshape(-1,1))[:,1]
def audit(m,rows,target,p,keys=("date","carrier","origin"),minimum=30):
    """Per group: flights, events, mean predicted and observed rate. Groups with under `minimum` events are flagged."""
    q=m.loc[rows,["date","carrier","origin",target]].assign(p=p);q=q[q[target].notna()];q["month"]=q.date.str[:7];out={}
    for key in ("month","carrier","origin"):
        g=q.groupby(key).agg(flights=(target,"size"),events=(target,"sum"),predicted=("p","mean"),observed=(target,"mean"))
        out[key]={str(k):{"flights":int(r.flights),"events":int(r.events),"predicted":float(r.predicted),"observed":float(r.observed),"tooFewEvents":bool(r.events<minimum)} for k,r in g.iterrows()}
    return out
def slope(y,p):
    from sklearn.linear_model import LogisticRegression
    x=be.logit_p(p).reshape(-1,1);lr=LogisticRegression(C=1e6,max_iter=1000).fit(x,y);return {"slope":float(lr.coef_[0][0]),"intercept":float(lr.intercept_[0])}
def study(full,groups,extra,target,out):
    c=be.Ctx(full,groups,target);log={};cols=c.joint+list(extra);known=full[target].notna().to_numpy();month=c.month.to_numpy()
    static=mapped(be.timed(log,"FROZEN",lambda:be.fit_cat(c,cols,c.fit)),c,c.cal);frozen={p:static(r) for p,r in c.periods.items()}
    rolled=np.full(len(full),np.nan)
    for test in (*be.TEST,*be.LATER):
        fit_months,map_month=plan(test);fit=np.isin(month,fit_months)&known;cal=(month==map_month)&known;rows=month==test
        score=be.timed(log,"ROLL_"+test,lambda:be.fit_cat(c,cols,fit))
        rolled[rows]=mapped(score,c,cal)(rows)
    rolling={p:rolled[r] for p,r in c.periods.items()};res=be.evaluate(c,{"ROLLING":rolling},frozen)
    extras={}
    for p,r in c.periods.items():
        good=known[r];y=c.y(r&known)
        extras[p]={"frozen":{**slope(y,frozen[p][good]),"groups":audit(full,r,target,frozen[p])},"rolling":{**slope(y,rolling[p][good]),"groups":audit(full,r,target,rolling[p])}}
    report={"schema":"travnr-x89-v1","target":target,"periods":res,"calibrationAndSubgroups":extras,"fitSeconds":log,
        "rollingHelps":bool(all(res[p]["candidates"]["ROLLING"]["brierMinusReference"]["interval95"][1]<0 for p in res)),"assumesPreviousMonthOutcomes":True,"customerReady":False,"promotionAllowed":False}
    write(out/f"report-{target}.json",report);print("X89_RESULT",target,report["rollingHelps"],flush=True)
    return report
def run(matrix,out):
    man=json.loads((matrix/"manifest.json").read_text())
    if sha_file(matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X89_REFUSED: matrix bytes")
    m=pd.read_parquet(matrix/"matrix.parquet");out.mkdir();parts=[]
    def months():
        for month in range(1,13):
            with tempfile.TemporaryDirectory() as td:
                entry=fetch(2025,month,Path(td));raw=pd.read_csv(Path(td)/entry["csv_file"],usecols=x46.RAW,low_memory=False)
            parts.append(x56.census_rows(raw));yield raw
            print("X89_MONTH",month,flush=True)
    now,_=x47.build_two(months());usual=x46.join(m,now);today=x56.census_features(pd.concat(parts,ignore_index=True),m)
    full=pd.concat([m,today,usual],axis=1)
    for t in TARGETS:study(full,man["groups"],[*today.columns,*x46.COLS],t,out)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("out",type=Path);x=a.parse_args();run(x.matrix,x.out)
