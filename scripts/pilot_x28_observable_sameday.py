#!/usr/bin/env python3
"""X28: X26/X27 repeated with ONLY information that is observable at the cutoff.

X26 flaw: today_*_cancellation_share used each earlier flight's FINAL cancellation status; a flight that was merely
delayed at the cutoff can be cancelled afterwards. The material_60 share (cancelled OR departure delay >= 60) has no
such problem for flights >=60 minutes past schedule: departed late, cancelled and still-waiting are all already 1.
X28 keeps material_60 shares and counts only, and repeats the 210/330/450 minute settings.
Fixed before running: a setting keeps the gain if its Brier interval versus the reference is below zero in both
test periods (per target). This supersedes X26/X27 wherever they differ."""
import argparse,json
from pathlib import Path
import pandas as pd
import pilot_bank_experiments as be
import pilot_x26_sameday_conditions as x26
from pilot_e04_full_year_rich import TARGETS
from pilot_bts_scale_learning_curve import write
from download_bts import sha_file
LEADS=(210,330,450)
def observable_features(m,minutes,lead=x26.LEAD):
    f=x26.sameday_features(m,minutes,lead=lead)
    return f.drop(columns=[c for c in f.columns if c.endswith("_cancellation_share")])
def run_target(m,groups,target,out,leads=LEADS):
    minutes=x26.departure_minutes(m);log={};cands={}
    c0=be.Ctx(m,groups,target);ref=be.platt(c0,be.timed(log,"REFERENCE",lambda:be.fit_cat(c0,c0.joint,c0.fit)))
    for lead in leads:
        today=observable_features(m,minutes,lead);c=be.Ctx(pd.concat([m,today],axis=1),groups,target);wide=c.joint+list(today.columns)
        a=be.platt(c,be.timed(log,f"CAT_{lead}",lambda:be.fit_cat(c,wide,c.fit)));b=be.platt(c,be.timed(log,f"LGB_{lead}",lambda:be.fit_lgb(c,wide,c.fit)))
        cands[f"CAT_OBSERVABLE_{lead}"]=a;cands[f"MEAN_OBSERVABLE_{lead}"]={p:(a[p]+b[p])/2 for p in c.periods}
    res=be.evaluate(c0,cands,ref)
    report={"schema":"travnr-x28-observable-sameday-v1","target":target,"leadsMinutes":list(leads),"periods":res,
        "keepsGain":{n:bool(all(res[p]["candidates"][n]["brierMinusReference"]["interval95"][1]<0 for p in res)) for n in cands},
        "finalCancellationStatusUsed":False,"requiresOwnLiveStatusFeed":True,"customerReady":False,"promotionAllowed":False}
    write(out/"report.json",report);print("X28_RESULT",target,json.dumps(report["keepsGain"]),flush=True)
    return report
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("target",choices=TARGETS);a.add_argument("out",type=Path);x=a.parse_args()
    man=json.loads((x.matrix/"manifest.json").read_text())
    if sha_file(x.matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X28_REFUSED: matrix bytes")
    x.out.mkdir();run_target(pd.read_parquet(x.matrix/"matrix.parquet"),man["groups"],x.target,x.out)
