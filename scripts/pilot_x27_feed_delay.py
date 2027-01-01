#!/usr/bin/env python3
"""X27: how much of the X26 gain survives a slower or older status feed?

Same matrix, roles and reference as X26; contributors must be scheduled at least LEAD minutes before the flight's
departure: 210 (X26), 330 (status 2 hours late) and 450 (status 4 hours late, or a ~6 hour-ahead warning).
Candidate is the CatBoost+LightGBM mean with the same-day shares (X26 best). Fixed before running: a delay setting
"keeps the gain" if its Brier interval versus the reference is below zero in both test periods (per target).
Descriptive sensitivity on an exposed cohort; no promotion."""
import argparse,json
from pathlib import Path
import pandas as pd
import pilot_bank_experiments as be
import pilot_x26_sameday_conditions as x26
from pilot_e04_full_year_rich import TARGETS
from pilot_bts_scale_learning_curve import write
from download_bts import sha_file
LEADS=(210,330,450)
def run_target(m,groups,target,out,leads=LEADS):
    minutes=x26.departure_minutes(m);log={};cands={};ref=None;cov={}
    c0=be.Ctx(m,groups,target);ref=be.platt(c0,be.timed(log,"REFERENCE",lambda:be.fit_cat(c0,c0.joint,c0.fit)))
    for lead in leads:
        today=x26.sameday_features(m,minutes,lead=lead);c=be.Ctx(pd.concat([m,today],axis=1),groups,target);wide=c.joint+list(today.columns)
        a=be.platt(c,be.timed(log,f"CAT_{lead}",lambda:be.fit_cat(c,wide,c.fit)));b=be.platt(c,be.timed(log,f"LGB_{lead}",lambda:be.fit_lgb(c,wide,c.fit)))
        cands[f"MEAN_TODAY_{lead}"]={p:(a[p]+b[p])/2 for p in c.periods};cov[str(lead)]=float(today["today_origin_"+TARGETS[1]+"_share"].notna().mean())
    res=be.evaluate(c0,cands,ref)
    report={"schema":"travnr-x27-feed-delay-v1","target":target,"leadsMinutes":list(leads),"coverageOriginShare":cov,"periods":res,
        "keepsGain":{n:bool(all(res[p]["candidates"][n]["brierMinusReference"]["interval95"][1]<0 for p in res)) for n in cands},
        "requiresOwnLiveStatusFeed":True,"customerReady":False,"promotionAllowed":False}
    write(out/"report.json",report);print("X27_RESULT",target,json.dumps(report["keepsGain"]),flush=True)
    return report
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("target",choices=TARGETS);a.add_argument("out",type=Path);x=a.parse_args()
    man=json.loads((x.matrix/"manifest.json").read_text())
    if sha_file(x.matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X27_REFUSED: matrix bytes")
    x.out.mkdir();run_target(pd.read_parquet(x.matrix/"matrix.parquet"),man["groups"],x.target,x.out)
