#!/usr/bin/env python3
"""Shared 2025 six-hub matrix for the experiment bank: X14 cohort (schedule, FAA, METAR) plus
NET (schedule-only traffic counts) and HIST7/HIST75 (past-only disruption rates with an availability lag).

HIST for a flight on date D uses outcomes of service dates <= D - lag only. lag=7 assumes the operator records
outcomes from its own status feed; lag=75 assumes only published BTS files (released months later). Counts come
from the SAMPLED cohort, not a census."""
import argparse,json
from pathlib import Path
import numpy as np,pandas as pd
from pilot_e04_full_year_rich import FIELDS,TARGETS
from download_bts import sha_file
from pilot_bts_scale_learning_curve import write
HIST_KEYS={"route":("route",),"carrier":("carrier",),"origin":("origin",),"carrier_origin":("carrier","origin")}
LAGS=(7,75);ALPHA=50.
def network_features_schedule(d):
    """Label-free: uses only schedule columns of the same service date."""
    g=lambda keys:d.groupby(list(keys),sort=False)["identity"].transform("size").astype(float)
    out=pd.DataFrame(index=d.index)
    out["net_origin_hour_departures"]=g(("date","origin","hour"))
    out["net_origin_day_departures"]=g(("date","origin"))
    out["net_dest_day_arrivals"]=g(("date","dest"))
    out["net_route_day_flights"]=g(("date","route"))
    out["net_carrier_origin_day_share"]=g(("date","origin","carrier"))/out["net_origin_day_departures"]
    return out
def history_features(d,lag):
    if lag<1:raise ValueError("BANK_REFUSED: history must lag the service date")
    day=pd.to_datetime(d.date);out=pd.DataFrame(index=d.index);cut=(day-pd.Timedelta(days=lag)).astype("datetime64[ns]")
    for target in TARGETS:
        known=d[target].notna()
        base=pd.DataFrame({"day":day[known].astype("datetime64[ns]"),"y":d.loc[known,target].astype(float)})
        allday=base.groupby("day").y.agg(["sum","count"]).sort_index().cumsum()
        glob=pd.merge_asof(pd.DataFrame({"cut":cut,"i":np.arange(len(d))}).sort_values("cut"),allday.reset_index(),left_on="cut",right_on="day").set_index("i").sort_index()
        prior=(glob["sum"]/glob["count"]).to_numpy()
        for name,keys in HIST_KEYS.items():
            k=d[list(keys)].astype(str).agg("|".join,axis=1)
            t=base.assign(k=k[known]).groupby(["k","day"]).y.agg(["sum","count"]).groupby(level=0).cumsum().reset_index().sort_values("day")
            q=pd.DataFrame({"k":k.to_numpy(),"cut":cut.to_numpy(),"i":np.arange(len(d))}).sort_values("cut")
            j=pd.merge_asof(q,t,left_on="cut",right_on="day",by="k").set_index("i").sort_index()
            n=j["count"].fillna(0).to_numpy();s=j["sum"].fillna(0).to_numpy()
            out[f"hist{lag}_{name}_{target}_rate"]=(s+ALPHA*prior)/(n+ALPHA)   # NaN until any prior day exists
            if target==TARGETS[0]:out[f"hist{lag}_{name}_n"]=n
    return out
def assemble(d,f,w):
    extra=[network_features_schedule(d)]+[history_features(d,l) for l in LAGS]
    m=pd.concat([d[["date","identity",*FIELDS,*TARGETS,"localMinute"]],f,w,*extra],axis=1)
    if not m.columns.is_unique or len(m)!=len(d):raise ValueError("BANK_REFUSED: matrix alignment")
    groups={"STATIC":list(FIELDS),"FAA":list(f.columns),"WEATHER":list(w.columns),"NET":list(extra[0].columns),"HIST7":list(extra[1].columns),"HIST75":list(extra[2].columns)}
    return m,groups
def run(out):
    import pilot_x14_weather_ablation_audit as x14
    out.mkdir();d,f,w=x14.load(out)
    audit=x14.data_audit(d,f,w);write(out/"data-audit.json",audit)
    if audit["duplicateIdentities"] or audit["infiniteValues"]:raise ValueError("BANK_REFUSED: data integrity")
    m,groups=assemble(d,f,w);m.to_parquet(out/"matrix.parquet",index=False)
    write(out/"manifest.json",{"rows":len(m),"groups":groups,"sha256":sha_file(out/"matrix.parquet"),"historyLagDays":list(LAGS),"sampledCohort":True})
    print("BANK_MATRIX",len(m),m.shape[1],flush=True)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("out",type=Path);run(a.parse_args().out)
