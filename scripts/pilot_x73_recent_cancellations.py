#!/usr/bin/env python3
"""X73: do the previous days' cancellations help, above all for cancellation (which nothing has passed yet)?

Recent shares count every six-hub departure: all of D-2 and D-3, and D-1 only for flights scheduled before 18:00,
so each was over well before any day-D flight's T-150 cutoff. Base: X56 inputs. PREREGISTERED per target: they help
if the Brier interval of BASE+RECENT minus BASE is below zero in BOTH periods."""
import argparse,json,tempfile
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
import pilot_x46_usual_inbound as x46
import pilot_x47_candidate_model as x47
import pilot_x56_census_candidate as x56
from pilot_e04_full_year_rich import TARGETS
from pilot_bts_scale_learning_curve import write
from download_bts import fetch,sha_file
SCOPES={"origin":["origin"],"dest_departures":["dest"],"carrier":["carrier"],"carrier_origin":["carrier","origin"]}
def recent_features(census,m):
    """Shares over [D-3, D-1 18:00]. Unknown (NaN) when nothing was scheduled in that span."""
    c=census.dropna(subset=["cancellation"]).copy();c["day"]=pd.to_datetime(c.date);out={}
    target_day=pd.to_datetime(m.date.astype(str))
    for name,keys in SCOPES.items():
        source=["origin"] if name=="dest_departures" else keys
        full=c.groupby([*source,"day"]).cancellation.agg(["sum","count"])
        early=c[c.localMinute<18*60].groupby([*source,"day"]).cancellation.agg(["sum","count"])
        total=np.zeros(len(m));count=np.zeros(len(m))
        for lag in (1,2,3):
            table=early if lag==1 else full
            lookup=pd.MultiIndex.from_arrays([m[k].astype(str) for k in keys]+[target_day-pd.Timedelta(days=lag)],names=table.index.names)
            hit=table.reindex(lookup);total+=hit["sum"].fillna(0).to_numpy();count+=hit["count"].fillna(0).to_numpy()
        out[f"recent_{name}_cancel_share"]=np.where(count>0,total/np.maximum(count,1),np.nan);out[f"recent_{name}_n"]=count
    return pd.DataFrame(out,index=m.index)
def study(full,groups,base_cols,extra,target,out):
    c=be.Ctx(full,groups,target);log={}
    base=be.platt(c,be.timed(log,"BASE",lambda:be.fit_cat(c,base_cols,c.fit)))
    more=be.platt(c,be.timed(log,"RECENT",lambda:be.fit_cat(c,base_cols+extra,c.fit)))
    res=be.evaluate(c,{"BASE_RECENT":more},base)
    report={"schema":"travnr-x73-v1","target":target,"periods":res,"helpsBothPeriods":bool(all(res[p]["candidates"]["BASE_RECENT"]["brierMinusReference"]["interval95"][1]<0 for p in res)),
        "customerReady":False,"promotionAllowed":False}
    write(out/f"report-{target}.json",report);print("X73_RESULT",target,report["helpsBothPeriods"],flush=True)
    return report
def run(matrix,out):
    man=json.loads((matrix/"manifest.json").read_text())
    if sha_file(matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X73_REFUSED: matrix bytes")
    m=pd.read_parquet(matrix/"matrix.parquet");out.mkdir();parts=[]
    def months():
        for month in range(1,13):
            with tempfile.TemporaryDirectory() as td:
                entry=fetch(2025,month,Path(td));raw=pd.read_csv(Path(td)/entry["csv_file"],usecols=x46.RAW,low_memory=False)
            parts.append(x56.census_rows(raw));yield raw
            print("X73_MONTH",month,flush=True)
    now,_late=x47.build_two(months());census=pd.concat(parts,ignore_index=True)
    today=x56.census_features(census,m);usual=x46.join(m,now);recent=recent_features(census,m)
    full=pd.concat([m,today,usual,recent],axis=1)
    base_cols=man["groups"]["STATIC"]+man["groups"]["FAA"]+man["groups"]["WEATHER"]+list(today.columns)+list(x46.COLS)
    for t in TARGETS:study(full,man["groups"],base_cols,list(recent.columns),t,out)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("out",type=Path);x=a.parse_args();run(x.matrix,x.out)
