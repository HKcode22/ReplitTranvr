#!/usr/bin/env python3
"""X33-X35: is the cohort telling the truth about the full BTS files?

X33 recompute both labels from raw BTS for every joined cohort flight and count disagreements and diversions.
X34 compare cohort rates with the FULL six-hub census by month, hub and carrier (does the capped sample distort?).
X35 how much of all US domestic flying, and of Hawaii and St. Louis flying, the six-hub model covers.
Descriptive data audit; nothing is fitted. Mexico is not in the BTS domestic on-time file at all."""
import argparse,json,tempfile
from pathlib import Path
import numpy as np,pandas as pd
from pilot_bts_scale_learning_curve import write
from download_bts import fetch,sha_file
from pilot_x23_inbound_aircraft import minutes,HUBS
RAW=["FlightDate","Reporting_Airline","Origin","Dest","CRSDepTime","Cancelled","Diverted","DepDelay","DestState"]
KEYS=["date","carrier","origin","dest","localMinute"]
def labels(r):
    c=pd.to_numeric(r.Cancelled,errors="coerce");d=pd.to_numeric(r.DepDelay,errors="coerce")
    m=pd.Series(np.where(c.eq(1),1.,np.where(c.eq(0)&d.notna(),(d>=60).astype(float),np.nan)),index=r.index)
    return c.astype(float),m
def same(a,b):return (a.eq(b))|(a.isna()&b.isna())
def month_audit(m,raw):
    r=raw.copy();r["cancellation"],r["material_60"]=labels(r)
    r=r.rename(columns={"FlightDate":"date","Reporting_Airline":"carrier","Origin":"origin","Dest":"dest"});r["localMinute"]=minutes(r.CRSDepTime)
    r=r.dropna(subset=["localMinute"]).astype({"localMinute":int,"date":str})
    hub=r[r.origin.isin(HUBS)];unique=hub.drop_duplicates(KEYS,keep=False)
    j=m.astype({"localMinute":int}).merge(unique[KEYS+["cancellation","material_60","Diverted"]],on=KEYS,how="left",suffixes=("","_raw"),indicator=True,validate="many_to_one")
    found=j._merge.eq("both")
    out={"cohortRows":len(m),"joined":int(found.sum()),"ambiguousRawKeys":int(hub.duplicated(KEYS,keep=False).sum()),
        "cancellationMismatch":int((~same(j.cancellation,j.cancellation_raw)&found).sum()),"material60Mismatch":int((~same(j.material_60,j.material_60_raw)&found).sum()),
        "divertedInCohort":int((pd.to_numeric(j.Diverted,errors="coerce").eq(1)&found).sum()),
        "domesticFlights":len(r),"sixHubDepartureShare":len(hub)/len(r),
        "hawaiiFlights":int(r.DestState.eq("HI").sum()),"hawaiiFromHubs":int(hub.DestState.eq("HI").sum()),
        "stlDepartures":int(r.origin.eq("STL").sum()),"stlDestinations":sorted(r.loc[r.origin.eq("STL"),"dest"].unique().tolist())}
    census={}
    for name,key in (("all",None),("hub","origin"),("carrier","carrier")):
        groups=[("all",hub)] if key is None else hub.groupby(key)
        census[name]={str(k):{"n":len(g),"cancel":float(g.cancellation.sum()),"cancelKnown":int(g.cancellation.notna().sum()),"m60":float(g.material_60.sum()),"m60Known":int(g.material_60.notna().sum())} for k,g in groups}
    return out,census
def compare(m,censuses):
    """Year totals: cohort rate vs census rate for all, each hub and each carrier."""
    total={}
    for c in censuses:
        for fam,vals in c.items():
            for k,v in vals.items():
                t=total.setdefault((fam,k),dict.fromkeys(v,0.))
                for a,b in v.items():t[a]+=b
    out={}
    for (fam,k),t in total.items():
        sub=m if fam=="all" else m[m["origin" if fam=="hub" else "carrier"].astype(str).eq(k)]
        for target,ck,kk in (("cancellation","cancel","cancelKnown"),("material_60","m60","m60Known")):
            n=int(sub[target].notna().sum())
            if not n or not t[kk]:continue
            p=t[ck]/t[kk];q=float(sub[target].sum()/n);se=(p*(1-p)/n*max(0.,1-n/t[kk]))**.5
            out[f"{fam}:{k}:{target}"]={"census":p,"cohort":q,"cohortRows":n,"sampleShare":n/t[kk],"z":(q-p)/se if se>0 else None}
    return out
def run(matrix,out):
    man=json.loads((matrix/"manifest.json").read_text())
    if sha_file(matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X33_REFUSED: matrix bytes")
    m=pd.read_parquet(matrix/"matrix.parquet",columns=["date","identity","carrier","origin","dest","localMinute","cancellation","material_60"]).astype({"date":str,"carrier":str,"origin":str,"dest":str})
    out.mkdir();months=[];censuses=[];sources=[]
    for month in range(1,13):
        with tempfile.TemporaryDirectory() as td:
            entry=fetch(2025,month,Path(td));raw=pd.read_csv(Path(td)/entry["csv_file"],usecols=RAW,low_memory=False)
        a,c=month_audit(m[m.date.str[:7].eq(f"2025-{month:02d}")],raw);months.append({"month":month,**a});censuses.append(c);sources.append(entry)
        print("X33_MONTH",month,{k:v for k,v in a.items() if k!="stlDestinations"},flush=True)
    rates=compare(m,censuses)
    report={"schema":"travnr-x33-data-truth-v1","months":months,"rates":rates,"largestZ":sorted(((k,v["z"]) for k,v in rates.items() if v["z"] is not None),key=lambda kv:-abs(kv[1]))[:12],"sources":sources}
    write(out/"report.json",report);print("X34_LARGEST_Z",report["largestZ"],flush=True)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("out",type=Path);x=a.parse_args();run(x.matrix,x.out)
