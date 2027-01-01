#!/usr/bin/env python3
"""X23: how much could knowing the inbound aircraft be worth at the T-150 cutoff? (the signal the pilot deck names)

Operated flights only (BTS often blanks the tail on cancelled flights, which would leak the label), so the target is
departure delay >= 60 minutes. The tail is the aircraft that actually flew, not the one planned at T-150: every
result is an UPPER BOUND, not a deployable accuracy. All times are expressed in the connecting hub's local clock.
At the cutoff only this is used: inbound arrived (its arrival delay), airborne (its departure delay), overdue and not
departed (minutes overdue), or not yet due. Inbound cancellation flags are never read.
PREREGISTERED: inbound adds value only if the Brier interval (with - without) is wholly below zero in BOTH test
periods, versus the base inputs and, separately, versus base plus same-day shares."""
import argparse,json,tempfile
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
import pilot_x26_sameday_conditions as x26
import pilot_x28_observable_sameday as x28
from pilot_bts_scale_learning_curve import write
from download_bts import fetch,sha_file
RAW=["FlightDate","Reporting_Airline","Tail_Number","Origin","Dest","CRSDepTime","CRSArrTime","CRSElapsedTime","DepDelay","ArrDelay","Cancelled"]
HUBS=("STL","ORD","ATL","DEN","DFW","LAX")
COLS=("inbound_found","inbound_turn_min","inbound_known_delay","inbound_slack_min","inbound_state")
def minutes(v):
    v=pd.to_numeric(v,errors="coerce");return (v//100)*60+v%100
def inbound_features(raw,cutoff=150):
    """One row per hub departure with a tail. Key columns plus COLS; NaN when unknown."""
    r=raw.copy();r["dep"]=minutes(r.CRSDepTime);r["arr"]=minutes(r.CRSArrTime)
    r=r[r.Tail_Number.notna() & r.Tail_Number.astype(str).str.len().gt(2)]
    inbound={k:g for k,g in r[r.Dest.isin(HUBS)&r.arr.notna()&r.CRSElapsedTime.notna()].groupby(["Tail_Number","Dest","FlightDate"],sort=False)}
    out=[]
    for o in r[r.Origin.isin(HUBS)&r.dep.notna()&r.Cancelled.eq(0)].itertuples(index=False):
        row=[0.,np.nan,np.nan,np.nan,np.nan];g=inbound.get((o.Tail_Number,o.Origin,o.FlightDate))
        if g is not None:
            g=g[(g.arr<=o.dep-20)&(g.arr>=o.dep-720)]
            if len(g):
                p=g.loc[g.arr.idxmax()];c=o.dep-cutoff;sched_dep=p.arr-p.CRSElapsedTime
                left=sched_dep+p.DepDelay if pd.notna(p.DepDelay) else np.nan;landed=p.arr+p.ArrDelay if pd.notna(p.ArrDelay) else np.nan
                if pd.notna(landed) and landed<=c:delay,state=p.ArrDelay,0.
                elif pd.notna(left) and left<=c:delay,state=p.DepDelay,1.
                elif sched_dep<=c:delay,state=c-sched_dep,2.
                else:delay,state=np.nan,3.
                row=[1.,o.dep-p.arr,delay,o.dep-p.arr-(max(delay,0.) if pd.notna(delay) else 0.),state]
        out.append((o.FlightDate,o.Reporting_Airline,o.Origin,o.Dest,int(o.dep),*row))
    return pd.DataFrame(out,columns=["date","carrier","origin","dest","localMinute",*COLS])
def join(m,f):
    keys=["date","carrier","origin","dest","localMinute"]
    f=f.drop_duplicates(keys,keep=False)   # ambiguous schedule keys stay unknown
    left=m[keys].astype({"localMinute":int,"date":str,"carrier":str,"origin":str,"dest":str})
    j=left.merge(f,on=keys,how="left",validate="many_to_one");j.index=m.index
    return j[list(COLS)]
def study(m,groups,inbound,out):
    today=x28.observable_features(m,x26.departure_minutes(m))
    full=pd.concat([m,today,inbound],axis=1);op=full[full.cancellation.eq(0)&full.material_60.notna()].reset_index(drop=True)
    c=be.Ctx(op,groups,"material_60");log={}
    def fit(name,cols):return be.platt(c,be.timed(log,name,lambda:be.fit_cat(c,cols,c.fit)))
    base=fit("BASE",c.joint);same=fit("SAMEDAY",c.joint+list(today.columns))
    inb=fit("INBOUND",c.joint+list(COLS));both=fit("SAMEDAY_INBOUND",c.joint+list(today.columns)+list(COLS))
    versus_base=be.evaluate(c,{"INBOUND":inb,"SAMEDAY":same,"SAMEDAY_INBOUND":both},base);versus_same=be.evaluate(c,{"SAMEDAY_INBOUND":both},same)
    below=lambda res,n:bool(all(res[p]["candidates"][n]["brierMinusReference"]["interval95"][1]<0 for p in res))
    report={"schema":"travnr-x23-inbound-v1","target":"departure_delay_60_operated_flights","rows":len(op),"versusBase":versus_base,"versusSameDay":versus_same,
        "inboundFoundShare":float(op.inbound_found.eq(1).mean()),"addsValueOverBase":below(versus_base,"INBOUND"),"addsValueOverSameDay":below(versus_same,"SAMEDAY_INBOUND"),
        "upperBoundHindsightTail":True,"cancellationsExcluded":True,"customerReady":False,"promotionAllowed":False}
    write(out/"report.json",report);print("X23_RESULT",report["addsValueOverBase"],report["addsValueOverSameDay"],report["inboundFoundShare"],flush=True)
    return report
def run(matrix,out):
    man=json.loads((matrix/"manifest.json").read_text())
    if sha_file(matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X23_REFUSED: matrix bytes")
    m=pd.read_parquet(matrix/"matrix.parquet");out.mkdir();frames=[];sources=[]
    for month in range(1,13):
        with tempfile.TemporaryDirectory() as td:
            entry=fetch(2025,month,Path(td))
            raw=pd.read_csv(Path(td)/entry["csv_file"],usecols=RAW,low_memory=False)
        frames.append(inbound_features(raw));sources.append(entry);print("X23_MONTH",month,len(frames[-1]),flush=True)
    write(out/"sources.json",{"records":sources})
    inbound=join(m,pd.concat(frames,ignore_index=True))
    rate=float(inbound.inbound_found.notna()[m.cancellation.eq(0)].mean());print("X23_JOIN",rate,flush=True)
    if rate<.95:raise ValueError("X23_REFUSED: join coverage "+str(rate))
    study(m,man["groups"],inbound,out)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("out",type=Path);x=a.parse_args();run(x.matrix,x.out)
