#!/usr/bin/env python3
"""X98: which live sources does the serious-delay / cancellation model actually need?

The X71 input set (2.5 hours ahead) is refitted with one source family removed at a time. CatBoost half of the X71
design, same rows, same May-June percentage map. PREREGISTERED: a source is NEEDED if removing it makes the paired
day-block Brier interval (without minus with) entirely ABOVE zero in at least one of the two periods. Otherwise this
test found no measurable loss, which is not proof the source is useless. Historical data, no receipt times."""
import argparse,tempfile
from pathlib import Path
import pandas as pd
import pilot_bank_experiments as be
import pilot_candidate_scorer as scorer
import pilot_x14_weather_ablation_audit as x14
import pilot_x17_notice_horizon as x17
import pilot_x30_full_forecast as x30
import pilot_x46_usual_inbound as x46
import pilot_x56_census_candidate as x56
import pilot_x59_early_warning as x59
import pilot_x89_rolling_retrain as x89
from pilot_e04_full_year_rich import source_month,station_month,original_faa_index,verify,HUBS,FIELDS,TARGETS
from pilot_bts_scale_learning_curve import write
from download_bts import fetch
MODEL=Path(__file__).resolve().parent.parent/"models/candidates/pilot-x71-forecast-material60"
FAMILIES={"FAA_NOTICES":lambda c:c.startswith(("retained_","net_faa_")),
    "OBSERVED_WEATHER":lambda c:c.startswith(("wx_","trend_","peer_wx_","dest_wx_","dest_trend_")),
    "FORECAST":lambda c:"_full_taf_" in c,
    "TODAY_STATUS":lambda c:c.startswith("today_"),
    "USUAL_INBOUND":lambda c:c.startswith("usual_")}
def variants(columns):
    """{name: columns kept}. Every family must match something, and no column may belong to two families."""
    for c in columns:
        if sum(f(c) for f in FAMILIES.values())!=(0 if c in FIELDS else 1):raise ValueError("X98_REFUSED: column family "+c)
    out={"NO_"+n:[c for c in columns if not f(c)] for n,f in FAMILIES.items()}
    out["NO_FAA_NOR_OBSERVED_WEATHER"]=[c for c in columns if not (FAMILIES["FAA_NOTICES"](c) or FAMILIES["OBSERVED_WEATHER"](c))]
    if any(len(v)==len(columns) for v in out.values()):raise ValueError("X98_REFUSED: empty family")
    return out
def build(out):
    """The X71 data build, as in X94."""
    source=verify();index,_=original_faa_index(pd.read_parquet(source["events"]["path"]),pd.read_parquet(source["plans"]["path"]))
    sources={a:x30.acquire(a,out) for a in HUBS};ds=[];obs=([],[]);census=[]
    def months():
        for number,month in enumerate(x14.MONTHS,1):
            d,_=source_month(month);weather={a:station_month(month,a)[0] for a in HUBS}
            f,w=x17.shifted_vectors(d[["date","origin","dest","localMinute"]],index,weather,x17.HORIZONS["T150"]);obs[0].append(f);obs[1].append(w);ds.append(d)
            with tempfile.TemporaryDirectory() as td:
                entry=fetch(2025,number,Path(td));raw=pd.read_csv(Path(td)/entry["csv_file"],usecols=x46.RAW,low_memory=False)
            census.append(x56.census_rows(raw));print("X98_SOURCE_MONTH",month,flush=True);yield raw
    usual=x59.usual_tables(months())
    d=pd.concat(ds,ignore_index=True);observed=(pd.concat(obs[0],ignore_index=True),pd.concat(obs[1],ignore_index=True))
    forecast=x30.forecast_frame(d[["date","origin","dest","localMinute"]],sources,x59.CUTOFFS["T150"]).reset_index(drop=True)
    now=x59.live_frames(d,pd.concat(census,ignore_index=True),usual)["T150"].reset_index(drop=True)
    joint=x14.feature_sets(d,*observed)["JOINT"].reset_index(drop=True);base=d[["date","identity",*FIELDS,*TARGETS,"localMinute"]].reset_index(drop=True)
    extra=[c for c in joint.columns if c not in base.columns]
    return pd.concat([base,joint[extra],forecast,now],axis=1),extra
def run(out):
    out.mkdir();m,extra=build(out);columns=scorer.Candidate(MODEL).m["candidateColumns"];sets=variants(columns)
    for target in TARGETS:
        c=be.Ctx(m,{"STATIC":list(FIELDS),"FAA":extra,"WEATHER":[]},target);log={}
        def fit(name,cols):
            p=x89.mapped(be.timed(log,name,lambda:be.fit_cat(c,cols,c.fit)),c,c.cal);return {k:p(r) for k,r in c.periods.items()}
        res=be.evaluate(c,{n:fit(n,cols) for n,cols in sets.items()},fit("ALL",columns))
        needed={n:bool(any(res[p]["candidates"][n]["brierMinusReference"]["interval95"][0]>0 for p in res)) for n in sets}
        write(out/f"report-{target}.json",{"schema":"travnr-x98-v1","target":target,"periods":res,"needed":needed,"inputCounts":{"ALL":len(columns),**{n:len(v) for n,v in sets.items()}},"fitSeconds":log,"customerReady":False,"promotionAllowed":False})
        for n in sets:print("X98_RESULT",target,n,"NEEDED" if needed[n] else "no-measurable-loss",{p:(v["reference"]["caught10"],v["candidates"][n]["caught10"]) for p,v in res.items()},flush=True)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("out",type=Path);run(a.parse_args().out)
