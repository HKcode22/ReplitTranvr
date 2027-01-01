#!/usr/bin/env python3
"""X61: how old can flight status be before the X56 candidate loses its proven gain?

The saved X56 model is not refitted. It is scored with status 0, 15, 30, 60 and 90 minutes older and compared with
the reference model. PREREGISTERED: an age keeps the gain if the Brier interval versus the reference is below zero
in BOTH periods; the limit is the largest age for which it and every smaller age do."""
import argparse,json,tempfile
from collections import deque
from pathlib import Path
import pandas as pd
import pilot_bank_experiments as be
import pilot_candidate_scorer as scorer
import pilot_x46_usual_inbound as x46
import pilot_x56_census_candidate as x56
from pilot_e04_full_year_rich import TARGETS
from pilot_bts_scale_learning_curve import write
from download_bts import fetch,sha_file
AGES=(0,15,30,60,90)
def usual_by_age(months):
    history=deque(maxlen=x46.HISTORY);rows={a:[] for a in AGES}
    for raw in months:
        for _date,day in x46.prepare(raw).groupby("FlightDate",sort=True):
            past=list(history)
            for a in AGES:rows[a]+=x46.features(day,past,150+a)
            history.append(x46.links(day))
    return {a:pd.DataFrame(v,columns=["date","carrier","origin","dest","localMinute",*x46.COLS]) for a,v in rows.items()}
def features_by_age(m,census,usual):
    return {a:pd.concat([x56.census_features(census,m,210+a),x46.join(m,usual[a])],axis=1) for a in AGES}
def study(m,groups,by_age,model,target,out):
    c=be.Ctx(pd.concat([m,by_age[0]],axis=1),groups,target);variants={};ref={}
    for p,rows in c.periods.items():
        off=c.m.loc[rows].copy();off[model.m["liveStatusColumns"]]=float("nan");ref[p]=model.score(off).probability.to_numpy()
    for a in AGES:
        variants[f"AGE_{a}"]={}
        for p,rows in c.periods.items():
            sub=c.m.loc[rows].copy();sub[by_age[a].columns]=by_age[a].loc[rows];variants[f"AGE_{a}"][p]=model.score(sub).probability.to_numpy()
    res=be.evaluate(c,variants,ref)
    keeps={a:bool(all(res[p]["candidates"][f"AGE_{a}"]["brierMinusReference"]["interval95"][1]<0 for p in res)) for a in AGES}
    limit=None
    for a in AGES:
        if not keeps[a]:break
        limit=a
    report={"schema":"travnr-x61-status-age-v1","target":target,"periods":res,"keepsGain":keeps,"limitMinutes":limit,"refitted":False,"customerReady":False,"promotionAllowed":False}
    write(out/f"report-{target}.json",report);print("X61_RESULT",target,keeps,limit,flush=True)
    return report
def run(matrix,models,out):
    man=json.loads((matrix/"manifest.json").read_text())
    if sha_file(matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X61_REFUSED: matrix bytes")
    m=pd.read_parquet(matrix/"matrix.parquet");out.mkdir();parts=[]
    def months():
        for month in range(1,13):
            with tempfile.TemporaryDirectory() as td:
                entry=fetch(2025,month,Path(td));raw=pd.read_csv(Path(td)/entry["csv_file"],usecols=x46.RAW,low_memory=False)
            parts.append(x56.census_rows(raw));yield raw
            print("X61_MONTH",month,flush=True)
    usual=usual_by_age(months());by_age=features_by_age(m,pd.concat(parts,ignore_index=True),usual)
    for t in TARGETS:study(m,man["groups"],by_age,scorer.Candidate(models/t),t,out)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("models",type=Path);a.add_argument("out",type=Path);x=a.parse_args();run(x.matrix,x.models,x.out)
