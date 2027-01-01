#!/usr/bin/env python3
"""X47-X49: one combined candidate, its ablations, feed failures, and a saved loadable model.

Reference: CatBoost on schedule + FAA + observed weather. Candidate: mean of CatBoost and LightGBM that also see
observable same-day shares (X28) and the usual-inbound inputs (X46, no hindsight).
Also scored: each input alone; rotation-from-history only (no live status); the candidate with status 2 hours older;
and with no live status at all. PREREGISTERED: the candidate is a research candidate for a target only if its Brier
interval versus the reference is below zero in BOTH periods. Nothing is promoted to customers."""
import argparse,json,tempfile,time
from collections import deque
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
import pilot_x26_sameday_conditions as x26
import pilot_x28_observable_sameday as x28
import pilot_x46_usual_inbound as x46
import pilot_candidate_scorer as scorer
from pilot_e04_full_year_rich import FIELDS,TARGETS
from pilot_bts_scale_learning_curve import write
from download_bts import fetch,sha_file
STATUS=("usual_known_delay","usual_slack_min","usual_state")
ROTATION=("usual_found","usual_share","usual_turn_min")
def build_two(months):
    """Usual-inbound features at the 150 minute cutoff and with status two hours older (270 minutes)."""
    history=deque(maxlen=x46.HISTORY);now=[];late=[]
    for raw in months:
        for _date,day in x46.prepare(raw).groupby("FlightDate",sort=True):
            past=list(history);now+=x46.features(day,past,150);late+=x46.features(day,past,270);history.append(x46.links(day))
    cols=["date","carrier","origin","dest","localMinute",*x46.COLS]
    return pd.DataFrame(now,columns=cols),pd.DataFrame(late,columns=cols)
def fit_models(c,ref_cols,cols,out):
    cats={k:sorted(c.m.loc[c.fit,k].astype(str).unique()) for k in FIELDS}
    from catboost import CatBoostClassifier
    from lightgbm import LGBMClassifier
    models={}
    for name,columns in (("reference",ref_cols),("candidate",cols)):
        m=CatBoostClassifier(**be.CAT_PARAMS);m.fit(be.frame(c.m.loc[c.fit],columns),c.y(c.fit),cat_features=list(FIELDS));m.save_model(str(out/(name+".cbm")));models[name]=m
    lgb=LGBMClassifier(**be.PARAMS);lgb.fit(be.frame(c.m.loc[c.fit],cols,cats),c.y(c.fit),categorical_feature=list(FIELDS));lgb.booster_.save_model(str(out/"candidate.lgb.txt"))
    maps={}
    for key,score in (("reference",lambda r:models["reference"].predict_proba(be.frame(c.m.loc[r],ref_cols),thread_count=2)[:,1]),
                      ("cat",lambda r:models["candidate"].predict_proba(be.frame(c.m.loc[r],cols),thread_count=2)[:,1]),
                      ("lgb",lambda r:lgb.predict_proba(be.frame(c.m.loc[r],cols,cats))[:,1])):
        maps[key]=be.fit_monotone(scorer.logit(score(c.cal)),c.y(c.cal),c.m.loc[c.cal,"date"].to_numpy())
    return cats,maps
def run_target(m,groups,today,usual,usual_late,late_today,target,out):
    out.mkdir();full=pd.concat([m,today,usual],axis=1);c=be.Ctx(full,groups,target);log={}
    same=list(today.columns);live=same+list(STATUS);cols=c.joint+same+list(x46.COLS)
    cats,maps=fit_models(c,c.joint,cols,out)
    manifest={"schema":"travnr-x47-candidate-v1","target":target,"categoricalFields":list(FIELDS),"referenceColumns":c.joint,"candidateColumns":cols,"liveStatusColumns":live,"categories":cats,"maps":maps,
        "files":{n:sha_file(out/n) for n in ("reference.cbm","candidate.cbm","candidate.lgb.txt")},"fitMonths":list(be.FIT),"calibrationMonths":list(be.CAL),"researchCandidateOnly":True,"customerReady":False}
    write(out/"model.json",manifest);model=scorer.Candidate(out)
    ref={};cand={};variants={}
    for p,rows in c.periods.items():
        sub=full.loc[rows]
        off=sub.copy();off[live]=np.nan
        # The reference is what the scorer returns when no live status exists.
        ref[p]=model.score(off).probability.to_numpy();cand[p]=model.score(sub).probability.to_numpy()
    def alone(name,extra):
        variants[name]=be.platt(c,be.timed(log,name,lambda:be.fit_cat(c,c.joint+extra,c.fit)))
    alone("SAMEDAY_ONLY",same);alone("USUAL_ONLY",list(x46.COLS));alone("ROTATION_NO_LIVE_STATUS",list(ROTATION))
    variants["CANDIDATE"]=cand;stale={}
    for p,rows in c.periods.items():
        sub=full.loc[rows].copy()
        for frame_ in (late_today.loc[rows],usual_late.loc[rows]):sub[frame_.columns]=frame_
        stale[p]=model.score(sub).probability.to_numpy()
    variants["CANDIDATE_STATUS_2H_OLDER"]=stale
    res=be.evaluate(c,variants,ref)
    sample=full.loc[c.periods["LATER"]].iloc[:1000];t=time.perf_counter();once=model.score(sample);seconds=time.perf_counter()-t
    again=scorer.Candidate(out).score(sample);parity=float(np.max(np.abs(once.probability-again.probability)))
    below=lambda n:bool(all(res[p]["candidates"][n]["brierMinusReference"]["interval95"][1]<0 for p in res))
    report={"schema":"travnr-x47-report-v1","target":target,"periods":res,"beatsReferenceBothPeriods":{n:below(n) for n in variants},
        "reloadMaxDifference":parity,"secondsPer1000Flights":seconds,"researchCandidate":below("CANDIDATE"),"fitSeconds":log,"customerReady":False,"promotionAllowed":False}
    write(out/"report.json",report);print("X47_RESULT",target,report["beatsReferenceBothPeriods"],parity,seconds,flush=True)
    return report
def run(matrix,out):
    man=json.loads((matrix/"manifest.json").read_text())
    if sha_file(matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X47_REFUSED: matrix bytes")
    m=pd.read_parquet(matrix/"matrix.parquet");out.mkdir()
    def months():
        for month in range(1,13):
            with tempfile.TemporaryDirectory() as td:
                entry=fetch(2025,month,Path(td));yield pd.read_csv(Path(td)/entry["csv_file"],usecols=x46.RAW,low_memory=False)
            print("X47_MONTH",month,flush=True)
    now,late=build_two(months());usual=x46.join(m,now);usual_late=x46.join(m,late);minutes=x26.departure_minutes(m)
    today=x28.observable_features(m,minutes);late_today=x28.observable_features(m,minutes,330)
    for t in TARGETS:run_target(m,man["groups"],today,usual,usual_late,late_today,t,out/t)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("out",type=Path);x=a.parse_args();run(x.matrix,x.out)
