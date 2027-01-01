#!/usr/bin/env python3
"""X65: chance of missing a connection, from how late this kind of arrival has been.

A miss here means the first flight is cancelled, diverted, or arrives later than (layover - minimum connect time).
The outbound flight also running late is ignored, so the figure is cautious. The table is built Jan-Jun 2025 from
all US flights; tested Jul-Aug and Sep-Dec. PREREGISTERED: the table helps if its Brier interval versus one overall
rate per layover is below zero in BOTH periods."""
import argparse,json,tempfile,time
from pathlib import Path
import numpy as np,pandas as pd
from compare_family_catboost import paired_day_ci
from pilot_bts_scale_learning_curve import write
from download_bts import fetch
RAW=["FlightDate","Reporting_Airline","Origin","Dest","CRSArrTime","ArrDelay","Cancelled","Diverted"]
LEVELS=(("carrier","origin","dest","band"),("carrier","dest","band"),("dest","band"),())
LAYOVERS=(45,60,90,120);MIN_CONNECT=30;MIN_N=50;EDGES=(0,15,30,45,60,90,120,180)
def prepare(raw):
    r=raw.rename(columns={"FlightDate":"date","Reporting_Airline":"carrier","Origin":"origin","Dest":"dest"}).copy()
    arr=pd.to_numeric(r.CRSArrTime,errors="coerce");r=r[arr.notna()].copy();r["band"]=(arr[arr.notna()].astype(int)//100//4).astype(int)
    lost=r.Cancelled.eq(1)|r.Diverted.eq(1);r["lateness"]=np.where(lost,np.inf,r.ArrDelay)
    return r[lost|r.ArrDelay.notna()][["date","carrier","origin","dest","band","lateness"]]
def build_table(history):
    """For each level: group -> (count, count later than each threshold)."""
    h=history.copy()
    for t in EDGES:h[f"over{t}"]=(h.lateness>t).astype(int)
    cols=[f"over{t}" for t in EDGES];tables=[]
    for keys in LEVELS:
        if keys:g=h.groupby(list(keys),sort=False);tables.append(g[cols].sum().assign(n=g.size()))
        else:tables.append(pd.DataFrame([{**h[cols].sum().to_dict(),"n":len(h)}]))
    return tables
def save_table(table,path):
    """Only groups with enough flights are kept; risk() backs off past the rest anyway."""
    levels=[]
    for keys,t in zip(LEVELS,table):
        kept=t[t.n>=MIN_N] if keys else t
        levels.append([[*(i if isinstance(i,tuple) else (i,)),*map(int,row)] if keys else [*map(int,row)] for i,row in zip(kept.index,kept.to_numpy())])
    Path(path).write_text(json.dumps({"schema":"travnr-connection-table-v1","columns":[f"over{t}" for t in EDGES]+["n"],"levels":levels},separators=(",",":")))
def load_table(path):
    data=json.loads(Path(path).read_text());cols=data["columns"];tables=[]
    for keys,rows in zip(LEVELS,data["levels"]):
        if keys:
            k=len(keys);index=pd.Index([r[0] for r in rows],name=keys[0]) if k==1 else pd.MultiIndex.from_tuples([tuple(r[:k]) for r in rows],names=keys)
            tables.append(pd.DataFrame([r[k:] for r in rows],columns=cols,index=index))
        else:tables.append(pd.DataFrame(rows,columns=cols))
    return tables
def risk(table,carrier,origin,dest,band,layover):
    """Returns probability, sample size and level; refuses layovers under the minimum connect time."""
    allowed=layover-MIN_CONNECT
    if allowed<0:return {"status":"NO_SCORE","reason":"layover is shorter than the minimum connect time"}
    edge=max(t for t in EDGES if t<=allowed);key={"carrier":carrier,"origin":origin,"dest":dest,"band":band}
    for level,(keys,t) in enumerate(zip(LEVELS,table)):
        if keys:
            index=tuple(key[k] for k in keys)
            if index not in t.index:continue
            row=t.loc[index]
        else:row=t.iloc[0]
        if row.n>=MIN_N or not keys:
            return {"status":"ESTIMATE","probability":float(row[f"over{edge}"]/row.n),"flights":int(row.n),"level":level,"delayThresholdMinutes":edge}
def evaluate(table,test):
    base=table[-1].iloc[0];out={}
    for layover in LAYOVERS:
        allowed=layover-MIN_CONNECT;edge=max(t for t in EDGES if t<=allowed);p=np.full(len(test),np.nan);todo=np.ones(len(test),bool)
        for keys,t in zip(LEVELS,table):
            if keys:
                joined=test[list(keys)].join(t,on=list(keys));use=todo&(joined.n.to_numpy()>=MIN_N)
                p[use]=(joined[f"over{edge}"]/joined.n).to_numpy()[use];todo&=~use
            else:p[todo]=base[f"over{edge}"]/base.n
        y=(test.lateness.to_numpy()>allowed).astype(float);flat=np.full(len(y),base[f"over{edge}"]/base.n)
        order=pd.qcut(p,10,duplicates="drop")
        out[str(layover)]={"arrivals":len(y),"missRate":float(y.mean()),"brierFlat":float(np.mean((flat-y)**2)),"brierTable":float(np.mean((p-y)**2)),
            "tableMinusFlat":paired_day_ci(test.date.to_numpy(dtype=str),y.astype(int),flat,p),
            "reliability":[{"said":float(g.p.mean()),"happened":float(g.y.mean()),"arrivals":int(len(g))} for _k,g in pd.DataFrame({"p":p,"y":y}).groupby(order,observed=True)]}
    return out
def months():
    for month in range(1,13):
        for attempt in range(1,5):
            try:
                with tempfile.TemporaryDirectory() as td:
                    entry=fetch(2025,month,Path(td));raw=pd.read_csv(Path(td)/entry["csv_file"],usecols=RAW,low_memory=False)
                break
            except (RuntimeError,OSError):
                if attempt==4:raise
                time.sleep(60*attempt)
        print("X65_MONTH",month,len(raw),flush=True);yield month,prepare(raw)
def run(out):
    out.mkdir();parts=dict(months());table=build_table(pd.concat([parts[m] for m in range(1,7)],ignore_index=True))
    periods={name:evaluate(table,pd.concat([parts[m] for m in ms],ignore_index=True)) for name,ms in (("TEST",(7,8)),("LATER",(9,10,11,12)))}
    helps={l:bool(all(periods[p][l]["tableMinusFlat"]["interval95"][1]<0 for p in periods)) for l in map(str,LAYOVERS)}
    save_table(table,out/"table.json")
    write(out/"report.json",{"schema":"travnr-x65-connection-v1","minConnectMinutes":MIN_CONNECT,"periods":periods,"helpsBothPeriods":helps,"customerReady":False})
    print("X65_RESULT",helps,flush=True)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("out",type=Path);run(a.parse_args().out)
