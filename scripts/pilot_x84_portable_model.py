#!/usr/bin/env python3
"""X84: save the all-airport model of X52 (schedule + flight status only) as a loadable candidate.

Fit 2024 plus January-April 2025 (X51 showed the extra year helps), calibrate May-June 2025, test later months.
Mean of CatBoost and LightGBM. Reference: schedule only. PREREGISTERED per target: research candidate if the Brier
interval versus the reference is below zero in BOTH periods."""
import argparse
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
import pilot_candidate_scorer as scorer
import pilot_x52_all_airports as x52
from pilot_e04_full_year_rich import FIELDS
from pilot_bts_scale_learning_curve import write
from download_bts import sha_file
TARGETS=("material_60","material_30","cancellation","arrival_45")
def build_candidate(m,target,out):
    from catboost import CatBoostClassifier
    from lightgbm import LGBMClassifier
    out.mkdir(parents=True);c=be.Ctx(m,{"STATIC":list(FIELDS),"FAA":[],"WEATHER":[]},target)
    rows=c.fit|(m.date.str[:4].eq("2024").to_numpy()&m[target].notna().to_numpy());y=c.y(rows)
    status=list(x52.TODAY)+["usual_known_delay","usual_slack_min","usual_state"];cols=list(FIELDS)+list(x52.TODAY)+list(x52.INBOUND)
    cats={k:sorted(m.loc[rows,k].astype(str).unique()) for k in FIELDS};models={}
    for name,columns in (("reference",list(FIELDS)),("candidate",cols)):
        model=CatBoostClassifier(**be.CAT_PARAMS);model.fit(be.frame(m.loc[rows],columns),y,cat_features=list(FIELDS));model.save_model(str(out/(name+".cbm")));models[name]=model
    lgb=LGBMClassifier(**be.PARAMS);lgb.fit(be.frame(m.loc[rows],cols,cats),y,categorical_feature=list(FIELDS));lgb.booster_.save_model(str(out/"candidate.lgb.txt"))
    score={"reference":lambda r:models["reference"].predict_proba(be.frame(m.loc[r],list(FIELDS)))[:,1],"cat":lambda r:models["candidate"].predict_proba(be.frame(m.loc[r],cols))[:,1],
        "lgb":lambda r:lgb.predict_proba(be.frame(m.loc[r],cols,cats))[:,1]}
    maps={k:be.fit_monotone(scorer.logit(f(c.cal)),c.y(c.cal),m.loc[c.cal,"date"].to_numpy()) for k,f in score.items()}
    write(out/"model.json",{"schema":"travnr-x47-candidate-v1","featureSet":"PORTABLE","target":target,"categoricalFields":list(FIELDS),"referenceColumns":list(FIELDS),"candidateColumns":cols,
        "liveStatusColumns":status,"categories":cats,"maps":maps,"files":{n:sha_file(out/n) for n in ("reference.cbm","candidate.cbm","candidate.lgb.txt")},"researchCandidateOnly":True,"customerReady":False})
    loaded=scorer.Candidate(out);ref={};new={}
    for p,r in c.periods.items():
        sub=m.loc[r];off=sub.copy();off[status]=np.nan;ref[p]=loaded.score(off).probability.to_numpy();new[p]=loaded.score(sub).probability.to_numpy()
    res=be.evaluate(c,{"PORTABLE":new},ref)
    passed=bool(all(res[p]["candidates"]["PORTABLE"]["brierMinusReference"]["interval95"][1]<0 for p in res))
    report={"schema":"travnr-x84-v1","target":target,"periods":res,"researchCandidate":passed,"fitRows":int(rows.sum()),"customerReady":False,"promotionAllowed":False}
    write(out/"report.json",report);print("X84_RESULT",target,passed,flush=True)
    return report
def run(out):
    out.mkdir();m=x52.build(x52.months());print("X84_ROWS",len(m),flush=True)
    for t in TARGETS:build_candidate(m,t,out/t)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("out",type=Path);run(a.parse_args().out)
