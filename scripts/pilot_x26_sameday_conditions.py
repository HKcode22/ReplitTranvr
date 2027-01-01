#!/usr/bin/env python3
"""X26: do disruptions among EARLIER flights of the day improve the T-150 prediction?

For a flight with scheduled departure s, another flight j may contribute only if s_j <= s - 210 minutes, i.e. at the
150-minute cutoff it is at least 60 minutes past its scheduled time, so "cancelled or >=60 minutes late" is already
observable on a live status feed. Window: 12 hours. Scopes: same origin, same carrier at origin, same carrier at all
six hubs, departures from the destination hub. Counts come from the SAMPLED cohort and assume an own status feed;
BTS publication alone could not supply them live.
PREREGISTERED: a candidate beats the reference only if its paired day-block Brier interval (candidate - reference) is
wholly below zero in BOTH test periods for BOTH targets. Exposed research only; no promotion."""
import argparse,json
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
from pilot_e04_full_year_rich import TARGETS
from pilot_six_hub_methistory import source_local_to_utc
from pilot_bts_scale_learning_curve import write
from download_bts import sha_file
LEAD=210;WINDOW=720;ALPHA=10.
SCOPES={"origin":("origin",),"carrier_origin":("carrier","origin"),"carrier":("carrier",),"dest_departures":("dest",)}
def departure_minutes(m):
    """UTC minutes since 2025-01-01 of scheduled departure; NaN for ambiguous or nonexistent local times."""
    cache={};out=np.full(len(m),np.nan);base=pd.Timestamp("2025-01-01",tz="UTC")
    for i,(d,o,lm) in enumerate(zip(m.date,m.origin,m.localMinute.astype(int))):
        k=(d,o,lm)
        if k not in cache:
            t=source_local_to_utc(d,f"{lm//60:02d}{lm%60:02d}",o);cache[k]=np.nan if t is None else (pd.Timestamp(t)-base).total_seconds()/60
        out[i]=cache[k]
    return out
def sameday_features(m,minutes,lead=LEAD,window=WINDOW):
    if lead<LEAD:raise ValueError("X26_REFUSED: a contributor must be at least 60 minutes past schedule at the cutoff")
    out={}
    for scope,keys in SCOPES.items():
        own=m[list(keys)].astype(str).agg("|".join,axis=1).to_numpy()
        # Destination scope looks up departures FROM this flight's destination airport.
        pool_key=(m.origin.astype(str) if scope=="dest_departures" else pd.Series(own)).to_numpy()
        for t in TARGETS:
            rate=np.full(len(m),np.nan);count=np.zeros(len(m))
            y=m[t].to_numpy(dtype=float);usable=np.isfinite(minutes)&np.isfinite(y)
            pool=pd.DataFrame({"k":pool_key[usable],"s":minutes[usable],"y":y[usable]}).sort_values("s",kind="stable")
            groups={k:(g.s.to_numpy(),np.r_[0.,np.cumsum(g.y.to_numpy())]) for k,g in pool.groupby("k",sort=False)}
            for k,idx in pd.Series(np.arange(len(m))).groupby(own,sort=False):
                if k not in groups:continue
                s,c=groups[k];i=idx.to_numpy();i=i[np.isfinite(minutes[i])]
                hi=np.searchsorted(s,minutes[i]-lead,side="right");lo=np.searchsorted(s,minutes[i]-lead-window,side="left")
                n=hi-lo;count[i]=n;some=n>0;rate[i[some]]=(c[hi[some]]-c[lo[some]])/n[some]
            out[f"today_{scope}_{t}_share"]=rate
            if t==TARGETS[0]:out[f"today_{scope}_n"]=count
    return pd.DataFrame(out,index=m.index)
def run_target(m,groups,target,out):
    today=sameday_features(m,departure_minutes(m));m=pd.concat([m,today],axis=1)
    c=be.Ctx(m,groups,target);log={};wide=c.joint+list(today.columns);cands={}
    ref=be.platt(c,be.timed(log,"REFERENCE",lambda:be.fit_cat(c,c.joint,c.fit)))
    cands["CAT_TODAY"]=be.platt(c,be.timed(log,"CAT_TODAY",lambda:be.fit_cat(c,wide,c.fit)))
    cands["LGB_TODAY"]=be.platt(c,be.timed(log,"LGB_TODAY",lambda:be.fit_lgb(c,wide,c.fit)))
    lgb=be.platt(c,be.timed(log,"LGB",lambda:be.fit_lgb(c,c.joint,c.fit)))
    cands["MEAN_CAT_LGBM"]={p:(ref[p]+lgb[p])/2 for p in c.periods}
    cands["MEAN_TODAY"]={p:(cands["CAT_TODAY"][p]+cands["LGB_TODAY"][p])/2 for p in c.periods}
    res=be.evaluate(c,cands,ref)
    hours={p:{"reference":be.slices(c,ref[p],p)["hour"],"catToday":be.slices(c,cands["CAT_TODAY"][p],p)["hour"]} for p in c.periods}
    report={"schema":"travnr-x26-sameday-v1","target":target,"leadMinutes":LEAD,"windowMinutes":WINDOW,"periods":res,
        "beatsReferenceBothPeriods":{n:bool(all(res[p]["candidates"][n]["brierMinusReference"]["interval95"][1]<0 for p in res)) for n in cands},
        "hourSlices":hours,"coverage":{k:float(today[k].notna().mean()) for k in today.columns if k.endswith("_share")},"fitSeconds":log,
        "requiresOwnLiveStatusFeed":True,"customerReady":False,"promotionAllowed":False}
    write(out/"report.json",report);print("X26_RESULT",target,json.dumps(report["beatsReferenceBothPeriods"]),flush=True)
    return report
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("target",choices=TARGETS);a.add_argument("out",type=Path);x=a.parse_args()
    man=json.loads((x.matrix/"manifest.json").read_text())
    if sha_file(x.matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X26_REFUSED: matrix bytes")
    x.out.mkdir();run_target(pd.read_parquet(x.matrix/"matrix.parquet"),man["groups"],x.target,x.out)
