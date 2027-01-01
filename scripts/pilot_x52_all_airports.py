#!/usr/bin/env python3
"""X52 (all airports), X51 (more history), X62 (30 minutes), X64 (late arrival). BTS information only.

Sample: 1 in 20 scheduled (flight number, origin, destination) keys, kept for every date. Live-status inputs are
computed from ALL flights: same-day 60-minute-disruption shares at the origin (overall and same carrier) and the
usual inbound flight, each using only facts dated before T-150. No FAA or weather inputs here.
PREREGISTERED per target: live inputs help if the Brier interval of LIVE minus SCHEDULE (fit Jan-Apr 2025) is below
zero in BOTH periods; more history helps if LIVE_2024 minus LIVE is too."""
import argparse,tempfile,time,zlib
from collections import Counter,deque
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
import pilot_x23_inbound_aircraft as x23
from pilot_e04_full_year_rich import FIELDS
from pilot_bts_scale_learning_curve import write
from download_bts import fetch
RAW=["FlightDate","Reporting_Airline","Flight_Number_Reporting_Airline","Tail_Number","Origin","Dest","OriginState","DestState",
     "CRSDepTime","CRSArrTime","CRSElapsedTime","DepDelay","ArrDelay","Cancelled","Diverted","Distance"]
TARGETS=("material_60","material_30","cancellation","arrival_45")
INBOUND=("usual_found","usual_share","usual_turn_min","usual_known_delay","usual_slack_min","usual_state")
TODAY=("today_origin_share","today_origin_n","today_carrier_origin_share","today_carrier_origin_n")
SEALED=("2024-04",)   # protected outcome month: never downloaded, read or fitted (data standard sections 8 and 14)
LEAD=210;WINDOW=720;CUTOFF=150;HISTORY=14;MIN_SEEN=3;MODULUS=20
def prepare(raw):
    r=raw.copy();r["dep"]=x23.minutes(r.CRSDepTime);r["arr"]=x23.minutes(r.CRSArrTime)
    r["flight"]=r.Reporting_Airline.astype(str)+r.Flight_Number_Reporting_Airline.astype("Int64").astype(str);return r
def sampled(day,modulus):
    key=day.flight+"|"+day.Origin+"|"+day.Dest
    return np.fromiter((zlib.crc32(k.encode())%modulus==0 for k in key),bool,len(key))
def bad_flags(day):
    c=day.Cancelled.eq(1);d=day.DepDelay
    return np.where(c,1.,np.where(d.notna(),(d>=60).astype(float),np.nan))
def same_day(day,out_rows):
    known=day.assign(bad=bad_flags(day)).dropna(subset=["bad","dep"]);result={}
    for name,keys in (("origin",["Origin"]),("carrier_origin",["Reporting_Airline","Origin"])):
        table={k:(g.dep.to_numpy()[o],np.concatenate([[0.],np.cumsum(g.bad.to_numpy()[o])])) for k,g in known.groupby(keys,sort=False) for o in [np.argsort(g.dep.to_numpy(),kind="stable")]}
        share=np.full(len(out_rows),np.nan);count=np.zeros(len(out_rows))
        for i,row in enumerate(out_rows[[*keys,"dep"]].itertuples(index=False,name=None)):
            entry=table.get(row[:-1])
            if entry is None:continue
            dep,cum=entry;lo=np.searchsorted(dep,row[-1]-LEAD-WINDOW,"left");hi=np.searchsorted(dep,row[-1]-LEAD,"right")
            if hi>lo:count[i]=hi-lo;share[i]=(cum[hi]-cum[lo])/(hi-lo)
        result[f"today_{name}_share"]=share;result[f"today_{name}_n"]=count
    return pd.DataFrame(result,index=out_rows.index)
def links(day,out_rows):
    """Actual tail connection of one date for the sampled flights. Used only for LATER dates."""
    o=out_rows[out_rows.Tail_Number.notna()&out_rows.Cancelled.eq(0)&out_rows.dep.notna()]
    i=day[day.Tail_Number.notna()&day.Cancelled.eq(0)&day.arr.notna()]
    if not len(o) or not len(i):return {}
    o=o.assign(at=(o.dep-20).astype(int),airport=o.Origin,key=o.flight+"|"+o.Origin+"|"+o.Dest).sort_values("at",kind="stable")
    i=pd.DataFrame({"Tail_Number":i.Tail_Number,"airport":i.Dest,"at":i.arr.astype(int),"inbound":i.flight}).sort_values("at",kind="stable")
    j=pd.merge_asof(o[["Tail_Number","airport","at","key"]],i,on="at",by=["Tail_Number","airport"],direction="backward",tolerance=700)
    return dict(zip(j.key[j.inbound.notna()],j.inbound[j.inbound.notna()]))
def inbound(day,out_rows,history):
    seen={}
    for past in history:
        for k,v in past.items():seen.setdefault(k,Counter())[v]+=1
    usual={}
    for key,c in seen.items():
        name,n=sorted(c.items(),key=lambda kv:(-kv[1],kv[0]))[0]
        if n>=MIN_SEEN:usual[key]=(name,n/sum(c.values()))
    names={v[0] for v in usual.values()};arrivals={}
    for p in day[day.flight.isin(names)&day.arr.notna()&day.CRSElapsedTime.notna()].itertuples(index=False):arrivals.setdefault((p.flight,p.Dest),[]).append(p)
    rows=[]
    for o in out_rows.itertuples(index=False):
        row=[0.,np.nan,np.nan,np.nan,np.nan,np.nan];hit=usual.get(f"{o.flight}|{o.Origin}|{o.Dest}")
        if hit and not np.isnan(o.dep):
            options=[p for p in arrivals.get((hit[0],o.Origin),[]) if p.arr<=o.dep-20]
            if options:
                p=max(options,key=lambda p:p.arr);cut=o.dep-CUTOFF;sched=p.arr-p.CRSElapsedTime
                left=sched+p.DepDelay if pd.notna(p.DepDelay) else np.nan;landed=p.arr+p.ArrDelay if pd.notna(p.ArrDelay) else np.nan
                if pd.notna(landed) and landed<=cut:delay,state=p.ArrDelay,0.
                elif pd.notna(left) and left<=cut:delay,state=p.DepDelay,1.
                elif sched<=cut:delay,state=cut-sched,2.
                else:delay,state=np.nan,3.
                row=[1.,hit[1],o.dep-p.arr,delay,o.dep-p.arr-(max(delay,0.) if pd.notna(delay) else 0.),state]
        rows.append(row)
    return pd.DataFrame(rows,columns=list(INBOUND),index=out_rows.index)
def labelled(out_rows):
    r=out_rows;c=r.Cancelled.astype(float);late=lambda col,t:np.where(c.eq(1),1.,np.where(r[col].notna(),(r[col]>=t).astype(float),np.nan))
    arrival=late("ArrDelay",45);arrival=np.where(r.Diverted.eq(1),1.,arrival)
    hour=(r.dep//60).astype(int);day=pd.to_datetime(r.FlightDate)
    return pd.DataFrame({"date":r.FlightDate.astype(str),"identity":r.FlightDate.astype(str)+"|"+r.flight+"|"+r.Origin+"|"+r.Dest+"|"+r.dep.astype(int).astype(str),
        "carrier":r.Reporting_Airline,"origin":r.Origin,"dest":r.Dest,"route":r.Origin+"-"+r.Dest,"month":r.FlightDate.str[5:7],"dow":day.dt.dayofweek.astype(str),
        "hour":hour.astype(str),"hourbin":(hour//4).astype(str),"distancebin":(r.Distance//250).astype(int).astype(str),
        "hawaii":r.OriginState.eq("HI")|r.DestState.eq("HI"),"material_60":late("DepDelay",60),"material_30":late("DepDelay",30),"cancellation":c,"arrival_45":arrival},index=r.index)
def build(months,modulus=MODULUS):
    history=deque(maxlen=HISTORY);parts=[]
    for raw in months:
        r=prepare(raw)
        for _date,day in r.groupby("FlightDate",sort=True):
            out_rows=day[sampled(day,modulus)&day.dep.notna().to_numpy()&day.Distance.notna().to_numpy()]
            if len(out_rows):
                parts.append(pd.concat([labelled(out_rows),same_day(day,out_rows),inbound(day,out_rows,list(history))],axis=1))
            history.append(links(day,out_rows))
    m=pd.concat(parts,ignore_index=True)
    return m.drop_duplicates("identity",keep=False).reset_index(drop=True)
def slices(c,m,preds,ref,hubs):
    out={}
    for p,rows in c.periods.items():
        sub=m.loc[rows];good=sub[c.target].notna().to_numpy();y=sub[c.target].to_numpy()[good].astype(float)
        a=ref[p][good];b=preds[p][good];out[p]={}
        big=set(m.loc[c.fit,"origin"].value_counts().index[:30])
        for name,mask in (("sixHubOrigin",sub.origin.isin(hubs)),("otherOrigin",~sub.origin.isin(hubs)),("smallOrigin",~sub.origin.isin(big)),("hawaii",sub.hawaii)):
            k=mask.to_numpy()[good]
            if k.sum():out[p][name]={"flights":int(k.sum()),"events":int(y[k].sum()),"brierSchedule":float(np.mean((a[k]-y[k])**2)),"brierLive":float(np.mean((b[k]-y[k])**2))}
    return out
def study(m,target,out):
    groups={"STATIC":list(FIELDS),"FAA":[],"WEATHER":[]};c=be.Ctx(m,groups,target);log={}
    more=c.fit|(m.date.str[:4].eq("2024").to_numpy()&m[target].notna().to_numpy())
    live=list(FIELDS)+list(TODAY)+list(INBOUND);fits={"SCHEDULE":(list(FIELDS),c.fit),"LIVE":(live,c.fit),"SCHEDULE_2024":(list(FIELDS),more),"LIVE_2024":(live,more)}
    p={n:be.platt(c,be.timed(log,n,lambda:be.fit_cat(c,cols,rows))) for n,(cols,rows) in fits.items()}
    vs_schedule=be.evaluate(c,{n:p[n] for n in ("LIVE","SCHEDULE_2024","LIVE_2024")},p["SCHEDULE"]);vs_live=be.evaluate(c,{"LIVE_2024":p["LIVE_2024"]},p["LIVE"])
    below=lambda res,n:bool(all(res[q]["candidates"][n]["brierMinusReference"]["interval95"][1]<0 for q in res))
    report={"schema":"travnr-x52-v1","target":target,"versusSchedule":vs_schedule,"versusLive":vs_live,"liveHelps":below(vs_schedule,"LIVE"),"moreHistoryHelps":below(vs_live,"LIVE_2024"),
        "slices":slices(c,m,p["LIVE"],p["SCHEDULE"],x23.HUBS),"fitRows":{n:int(rows.sum()) for n,(_c,rows) in fits.items()},"fitSeconds":log,"sampleModulus":MODULUS,"customerReady":False,"promotionAllowed":False}
    write(out/f"report-{target}.json",report);print("X52_RESULT",target,report["liveHelps"],report["moreHistoryHelps"],flush=True)
    return report
def months(years=(2024,2025)):
    for year in years:
        for month in range(1,13):
            if f"{year}-{month:02d}" in SEALED:continue
            for attempt in range(1,5):
                try:
                    with tempfile.TemporaryDirectory() as td:
                        entry=fetch(year,month,Path(td));raw=pd.read_csv(Path(td)/entry["csv_file"],usecols=RAW,low_memory=False)
                    break
                except (RuntimeError,OSError):
                    if attempt==4:raise
                    time.sleep(60*attempt)
            print("X52_MONTH",year,month,len(raw),flush=True);yield raw
def run(out):
    out.mkdir();m=build(months());print("X52_ROWS",len(m),m.groupby(m.date.str[:4]).size().to_dict(),flush=True)
    for t in TARGETS:study(m,t,out)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("out",type=Path);run(a.parse_args().out)
