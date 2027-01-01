#!/usr/bin/env python3
"""X97: do recent cancellation rates help? Adds, for each flight, the share of cancelled departures on the previous
day and previous three days for its airline, airport, airline at that airport, route and all six hubs.

Only dates BEFORE the flight date are used. Same rows, model settings and May-June map with and without these inputs.
PREREGISTERED per target: they help only if the paired day-block Brier interval is below zero in BOTH periods.
Assumes a live feed would know yesterday's cancellations; BTS publishes them much later."""
import argparse,json,tempfile
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
import pilot_x46_usual_inbound as x46
import pilot_x56_census_candidate as x56
import pilot_x89_rolling_retrain as x89
import pilot_live_features as live
from pilot_e04_full_year_rich import TARGETS
from pilot_bts_scale_learning_curve import write
from download_bts import fetch,sha_file
KEYS={"carrier":("carrier",),"origin":("origin",),"carrier_origin":("carrier","origin"),"route":("origin","dest"),"hubs":()}
WINDOWS=(1,3)
def history(flights,rows):
    """flights: date, carrier, origin, dest, cancelled (every scheduled hub departure). rows: date, carrier, origin, dest."""
    days=pd.date_range(min(flights.date.min(),rows.date.min()),max(flights.date.max(),rows.date.max())).strftime("%Y-%m-%d");out=pd.DataFrame(index=rows.index)
    for name,key in KEYS.items():
        key=list(key) or ["everything"];f=flights.assign(everything="all");r=rows.assign(everything="all")
        daily=f.groupby(["date",*key]).cancelled.agg(["sum","size"])
        wide={k:daily[k].unstack(key).reindex(days).fillna(0) for k in ("sum","size")}
        for w in WINDOWS:
            total={k:v.shift(1).rolling(w,min_periods=1).sum() for k,v in wide.items()}
            rate=(total["sum"]/total["size"].where(total["size"]>0)).stack(list(range(len(key))),future_stack=True)
            at=pd.MultiIndex.from_frame(r[["date",*key]])
            out[f"cancelled_{name}_{w}d"]=rate.reindex(at).to_numpy(dtype=float)
    return out
def run(matrix,out):
    man=json.loads((matrix/"manifest.json").read_text())
    if sha_file(matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X97_REFUSED: matrix bytes")
    m=pd.read_parquet(matrix/"matrix.parquet");out.mkdir();census=[];flights=[]
    def months():
        for month in range(1,13):
            with tempfile.TemporaryDirectory() as td:
                entry=fetch(2025,month,Path(td));raw=pd.read_csv(Path(td)/entry["csv_file"],usecols=x46.RAW,low_memory=False)
            q=raw[raw.Origin.isin(live.HUBS)]
            flights.append(pd.DataFrame({"date":q.FlightDate,"carrier":q.Reporting_Airline,"origin":q.Origin,"dest":q.Dest,"cancelled":(q.Cancelled==1).astype(float)}))
            census.append(x56.census_rows(raw));print("X97_MONTH",month,flush=True);yield raw
    usual=x46.join(m,x46.build(months()));today=x56.census_features(pd.concat(census,ignore_index=True),m)
    recent=history(pd.concat(flights,ignore_index=True),m[["date","carrier","origin","dest"]])
    full=pd.concat([m,today,usual,recent],axis=1)
    for target in TARGETS:
        c=be.Ctx(full,man["groups"],target);base=c.joint+[*today.columns,*x46.COLS];log={}
        without=x89.mapped(be.timed(log,"WITHOUT",lambda:be.fit_cat(c,base,c.fit)),c,c.cal);with_=x89.mapped(be.timed(log,"WITH",lambda:be.fit_cat(c,base+list(recent.columns),c.fit)),c,c.cal)
        res=be.evaluate(c,{"RECENT":{p:with_(r) for p,r in c.periods.items()}},{p:without(r) for p,r in c.periods.items()})
        helps=bool(all(res[p]["candidates"]["RECENT"]["brierMinusReference"]["interval95"][1]<0 for p in res))
        write(out/f"report-{target}.json",{"schema":"travnr-x97-v1","target":target,"periods":res,"helps":helps,"addedInputs":list(recent.columns),
            "presentShare":{k:float(recent[k].notna().mean()) for k in recent},"fitSeconds":log,"assumesYesterdayKnown":True,"customerReady":False,"promotionAllowed":False})
        print("X97_RESULT",target,helps,{p:(v["reference"]["caught10"],v["candidates"]["RECENT"]["caught10"],v["candidates"]["RECENT"]["brierMinusReference"]["interval95"]) for p,v in res.items()},flush=True)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("out",type=Path);x=a.parse_args();run(x.matrix,x.out)
