#!/usr/bin/env python3
"""X95: one scorecard per saved model (standard S1-S5): ranking, accuracy, calibration, subgroup errors, denominators
and a record of exactly which model, data and code produced it. Descriptive only: it selects and promotes nothing."""
import argparse,json,os,tempfile
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
import pilot_candidate_scorer as scorer
import pilot_x46_usual_inbound as x46
import pilot_x56_census_candidate as x56
import pilot_x89_rolling_retrain as x89
from pilot_bts_scale_learning_curve import write
from download_bts import fetch,sha_file
MODELS=Path(__file__).resolve().parent.parent/"models/candidates"
SIX_HUB=(("pilot-x56-material60","material_60"),("pilot-x81-runnable-material60","material_60"),("pilot-x81-runnable-cancellation","cancellation"))
GAP=.25;MIN_EVENTS=30
def gaps(groups):
    """Groups with enough events whose mean prediction is off from what happened by more than a quarter."""
    return [{"key":k,"group":g,**v} for k,values in groups.items() for g,v in values.items()
            if not v["tooFewEvents"] and abs(v["predicted"]-v["observed"])>GAP*v["observed"]]
def card(c,model,probabilities):
    """c: a Ctx for the model's target. probabilities: {period: array over that period's scheduled rows}."""
    out={"record":{"modelFingerprint":model.fingerprint,"modelFiles":model.m["files"],"target":c.target,"codeCommit":os.environ.get("GITHUB_SHA"),"run":os.environ.get("GITHUB_RUN_ID")},"periods":{}}
    for period,rows in c.periods.items():
        sub=c.m.loc[rows];good=sub[c.target].notna().to_numpy();p=np.asarray(probabilities[period],dtype=float);y=c.y(rows&c.m[c.target].notna().to_numpy())
        labels=[None if pd.isna(v) else int(v) for v in sub[c.target]];days=be.day_index(sub.date.to_numpy(dtype=str))
        caught=be.daily_caught(p,days,sub.identity.to_numpy(dtype=str),labels,.1);groups=x89.audit(c.m,rows,c.target,p,minimum=MIN_EVENTS)
        out["periods"][period]={"scheduledRows":int(rows.sum()),"knownOutcomeRows":int(good.sum()),"unknownOutcomeRows":int((~good).sum()),"events":int(y.sum()),
            **be.metrics(y,p[good]),**x89.slope(y,p[good]),"caughtAt10PercentReview":int(caught.sum()),"groups":groups,"groupsOffByMoreThanAQuarter":gaps(groups)}
    return out
def headline(name,target,result):
    for period,v in result["periods"].items():
        print("X95_CARD",name,target,period,json.dumps({k:x for k,x in v.items() if k!="groups" and k!="groupsOffByMoreThanAQuarter"}),"gaps",len(v["groupsOffByMoreThanAQuarter"]),flush=True)
def load(matrix):
    """The audited bank matrix with today and usual-inbound status inputs, plus the download ledger."""
    man=json.loads((matrix/"manifest.json").read_text())
    if sha_file(matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X95_REFUSED: matrix bytes")
    m=pd.read_parquet(matrix/"matrix.parquet");ledger=[];census=[]
    def months():
        for month in range(1,13):
            with tempfile.TemporaryDirectory() as td:
                entry=fetch(2025,month,Path(td));raw=pd.read_csv(Path(td)/entry["csv_file"],usecols=x46.RAW,low_memory=False)
            ledger.append({**entry,"rows":len(raw)});census.append(x56.census_rows(raw));yield raw
    usual=x46.join(m,x46.build(months()));today=x56.census_features(pd.concat(census,ignore_index=True),m)
    return man,pd.concat([m,today,usual],axis=1),ledger
def run(matrix,out):
    man,full,ledger=load(matrix);out.mkdir();cards={}
    for name,target in SIX_HUB:
        model=scorer.Candidate(MODELS/name);c=be.Ctx(full,man["groups"],target)
        cards[name]=card(c,model,{p:model.score(full.loc[r]).probability.to_numpy() for p,r in c.periods.items()});headline(name,target,cards[name])
    write(out/"report.json",{"schema":"travnr-x95-v1","matrixSha256":man["sha256"],"sources":ledger,"gapRule":{"relative":GAP,"minimumEvents":MIN_EVENTS},"cards":cards,"customerReady":False,"promotionAllowed":False})
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("out",type=Path);x=a.parse_args();run(x.matrix,x.out)
