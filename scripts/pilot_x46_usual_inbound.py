#!/usr/bin/env python3
"""X46: inbound signal WITHOUT knowing today's aircraft: the flight that usually feeds this departure.

X23 used the aircraft that actually flew (hindsight). Here the inbound flight number is the one that most often fed
this departure (same tail, same airport, same day) over the previous 14 days, needing at least 3 sightings. Today's
instance of that flight is read only with the X23 observability rule at T-150. Nothing from today's tail is used.
All departures are kept, cancellations included, because the feature never depends on today's assignment.
PREREGISTERED: helps a target only if the Brier interval versus the base is below zero in BOTH periods."""
import argparse,json,tempfile
from collections import Counter,deque
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
import pilot_x23_inbound_aircraft as x23
from pilot_e04_full_year_rich import TARGETS
from pilot_bts_scale_learning_curve import write
from download_bts import fetch,sha_file
RAW=[*x23.RAW,"Flight_Number_Reporting_Airline"]
HISTORY=14;MIN_SEEN=3
COLS=("usual_found","usual_share","usual_turn_min","usual_known_delay","usual_slack_min","usual_state")
def prepare(raw):
    r=raw.copy();r["dep"]=x23.minutes(r.CRSDepTime);r["arr"]=x23.minutes(r.CRSArrTime);r["flight"]=r.Reporting_Airline.astype(str)+r.Flight_Number_Reporting_Airline.astype("Int64").astype(str)
    return r
def links(day):
    """Actual tail connections of one date: {(outbound flight, origin, dest): inbound flight}. Used for LATER dates only."""
    d=day[day.Tail_Number.notna()&day.Cancelled.eq(0)]
    inbound={k:g for k,g in d[d.Dest.isin(x23.HUBS)&d.arr.notna()].groupby(["Tail_Number","Dest"],sort=False)};out={}
    for o in d[d.Origin.isin(x23.HUBS)&d.dep.notna()].itertuples(index=False):
        g=inbound.get((o.Tail_Number,o.Origin))
        if g is None:continue
        g=g[(g.arr<=o.dep-20)&(g.arr>=o.dep-720)]
        if len(g):out[(o.flight,o.Origin,o.Dest)]=g.loc[g.arr.idxmax()].flight
    return out
def features(day,history,cutoff=150):
    """history: list of link dicts of PREVIOUS dates only."""
    seen={}
    for past in history:
        for k,v in past.items():seen.setdefault(k,Counter())[v]+=1
    arrivals={}
    for p in day[day.Dest.isin(x23.HUBS)&day.arr.notna()&day.CRSElapsedTime.notna()].itertuples(index=False):arrivals.setdefault((p.flight,p.Dest),[]).append(p)
    rows=[]
    for o in day[day.Origin.isin(x23.HUBS)&day.dep.notna()].itertuples(index=False):
        row=[0.,np.nan,np.nan,np.nan,np.nan,np.nan];c=seen.get((o.flight,o.Origin,o.Dest))
        if c:
            name,n=sorted(c.items(),key=lambda kv:(-kv[1],kv[0]))[0]
            options=[p for p in arrivals.get((name,o.Origin),[]) if p.arr<=o.dep-20]
            if n>=MIN_SEEN and options:
                p=max(options,key=lambda p:p.arr);cut=o.dep-cutoff;sched=p.arr-p.CRSElapsedTime
                left=sched+p.DepDelay if pd.notna(p.DepDelay) else np.nan;landed=p.arr+p.ArrDelay if pd.notna(p.ArrDelay) else np.nan
                if pd.notna(landed) and landed<=cut:delay,state=p.ArrDelay,0.
                elif pd.notna(left) and left<=cut:delay,state=p.DepDelay,1.
                elif sched<=cut:delay,state=cut-sched,2.
                else:delay,state=np.nan,3.
                row=[1.,n/sum(c.values()),o.dep-p.arr,delay,o.dep-p.arr-(max(delay,0.) if pd.notna(delay) else 0.),state]
        rows.append((o.FlightDate,o.Reporting_Airline,o.Origin,o.Dest,int(o.dep),*row))
    return rows
def build(months):
    history=deque(maxlen=HISTORY);rows=[]
    for raw in months:
        r=prepare(raw)
        for _date,day in r.groupby("FlightDate",sort=True):
            rows+=features(day,list(history));history.append(links(day))
    return pd.DataFrame(rows,columns=["date","carrier","origin","dest","localMinute",*COLS])
def join(m,f):
    keys=["date","carrier","origin","dest","localMinute"];f=f.drop_duplicates(keys,keep=False)
    j=m[keys].astype({"localMinute":int,"date":str,"carrier":str,"origin":str,"dest":str}).merge(f,on=keys,how="left",validate="many_to_one");j.index=m.index
    return j[list(COLS)]
def study(m,groups,usual,target,out):
    full=pd.concat([m,usual],axis=1);c=be.Ctx(full,groups,target);log={}
    base=be.platt(c,be.timed(log,"BASE",lambda:be.fit_cat(c,c.joint,c.fit)))
    cand=be.platt(c,be.timed(log,"USUAL",lambda:be.fit_cat(c,c.joint+list(COLS),c.fit)))
    res=be.evaluate(c,{"USUAL_INBOUND":cand},base)
    report={"schema":"travnr-x46-usual-inbound-v1","target":target,"periods":res,"usualFoundShare":float(usual.usual_found.eq(1).mean()),
        "helpsBothPeriods":bool(all(res[p]["candidates"]["USUAL_INBOUND"]["brierMinusReference"]["interval95"][1]<0 for p in res)),
        "todaysTailUsed":False,"requiresOwnLiveStatusFeed":True,"customerReady":False,"promotionAllowed":False}
    write(out/f"report-{target}.json",report);print("X46_RESULT",target,report["helpsBothPeriods"],report["usualFoundShare"],flush=True)
    return report
def run(matrix,out):
    man=json.loads((matrix/"manifest.json").read_text())
    if sha_file(matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X46_REFUSED: matrix bytes")
    m=pd.read_parquet(matrix/"matrix.parquet");out.mkdir()
    def months():
        for month in range(1,13):
            with tempfile.TemporaryDirectory() as td:
                entry=fetch(2025,month,Path(td));yield pd.read_csv(Path(td)/entry["csv_file"],usecols=RAW,low_memory=False)
            print("X46_MONTH",month,flush=True)
    usual=join(m,build(months()))
    for t in TARGETS:study(m,man["groups"],usual,t,out)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("out",type=Path);x=a.parse_args();run(x.matrix,x.out)
