#!/usr/bin/env python3
"""X59 (also answers X37): how good can a warning be 2.5 and 6.5 hours ahead with forecasts AND live inputs together?

At each horizon: OBS (schedule, FAA, observed weather), +TAF (forecast), +LIVE (same-day shares from every six-hub
departure and the usual inbound flight), +TAF+LIVE. Each uses only information dated at or before its cutoff
(150 or 390 minutes before departure). PREREGISTERED per horizon and target: TAF+LIVE helps if its Brier interval
versus OBS is below zero in BOTH periods; forecasts still add something if TAF+LIVE versus LIVE does too."""
import argparse,tempfile
from collections import deque
from pathlib import Path
import pandas as pd
import pilot_x14_weather_ablation_audit as x14
import pilot_x17_notice_horizon as x17
import pilot_x26_sameday_conditions as x26
import pilot_x30_full_forecast as x30
import pilot_x46_usual_inbound as x46
import pilot_x56_census_candidate as x56
from pilot_e04_full_year_rich import source_month,station_month,original_faa_index,verify,HUBS,TARGETS,audit_target_nesting
from pilot_bts_scale_learning_curve import write
from pilot_x6_daily_ranking import require
from download_bts import fetch
CUTOFFS={"T150":150,"T390":390}
def usual_tables(months):
    history=deque(maxlen=x46.HISTORY);rows={h:[] for h in CUTOFFS}
    for raw in months:
        for _date,day in x46.prepare(raw).groupby("FlightDate",sort=True):
            past=list(history)
            for h,cut in CUTOFFS.items():rows[h]+=x46.features(day,past,cut)
            history.append(x46.links(day))
    return {h:pd.DataFrame(v,columns=["date","carrier","origin","dest","localMinute",*x46.COLS]) for h,v in rows.items()}
def live_frames(d,census,usual):
    # A contributor must be 60 minutes past schedule at the cutoff, so lead = cutoff + 60.
    return {h:pd.concat([x56.census_features(census,d,cut+60),x46.join(d,usual[h])],axis=1).reset_index(drop=True) for h,cut in CUTOFFS.items()}
def study(d,observed,forecast,live,target,out):
    out.mkdir();mo=d.date.str[:7];fit=mo.isin(x14.FIT).to_numpy();periods={"TEST":mo.isin(x14.TEST).to_numpy(),"LATER":mo.isin(x14.LATER).to_numpy()}
    preds={};receipts=[];pairs=[]
    for h in CUTOFFS:
        obs=x14.feature_sets(d,*observed[h])["JOINT"].reset_index(drop=True)
        for name,parts in ((f"OBS_{h}",[obs]),(f"TAF_{h}",[obs,forecast[h]]),(f"LIVE_{h}",[obs,live[h]]),(f"TAF_LIVE_{h}",[obs,forecast[h],live[h]])):
            preds[name],r=x17.fit_score(d,pd.concat([p.reset_index(drop=True).set_axis(d.index) for p in parts],axis=1),target,fit,periods,out,name);receipts.append(r)
        pairs+=[(f"{a}_{h}",f"OBS_{h}") for a in ("TAF","LIVE","TAF_LIVE")]+[(f"TAF_LIVE_{h}",f"LIVE_{h}")]
    res=x17.evaluate(d,target,preds,pairs,periods)
    def below(pair):return bool(all(res[p]["paired"][pair]["brier"]["interval95"][1]<0 for p in periods))
    verdict={h:{"tafLiveHelps":below(f"TAF_LIVE_{h}-minus-OBS_{h}"),"forecastAddsToLive":below(f"TAF_LIVE_{h}-minus-LIVE_{h}")} for h in CUTOFFS}
    return {"target":target,"fits":receipts,"periods":res,"verdict":verdict}
def run(out):
    out.mkdir();source=verify();index,_=original_faa_index(pd.read_parquet(source["events"]["path"]),pd.read_parquet(source["plans"]["path"]))
    sources={a:x30.acquire(a,out) for a in HUBS};ds=[];obs={h:([],[]) for h in CUTOFFS};census=[]
    def months():
        for number,month in enumerate(x14.MONTHS,1):
            d,_rec=source_month(month);weather={a:station_month(month,a)[0] for a in HUBS}
            for h in CUTOFFS:
                f,w=x17.shifted_vectors(d[["date","origin","dest","localMinute"]],index,weather,x17.HORIZONS[h]);obs[h][0].append(f);obs[h][1].append(w)
            ds.append(d)
            with tempfile.TemporaryDirectory() as td:
                entry=fetch(2025,number,Path(td));raw=pd.read_csv(Path(td)/entry["csv_file"],usecols=x46.RAW,low_memory=False)
            census.append(x56.census_rows(raw));print("X59_SOURCE_MONTH",month,len(d),flush=True);yield raw
    usual=usual_tables(months())
    d=pd.concat(ds,ignore_index=True);audit_target_nesting(d);require(not d.identity.duplicated().any(),"duplicate identity")
    observed={h:(pd.concat(a,ignore_index=True),pd.concat(b,ignore_index=True)) for h,(a,b) in obs.items()}
    forecast={h:x30.forecast_frame(d[["date","origin","dest","localMinute"]],sources,cut) for h,cut in CUTOFFS.items()}
    live=live_frames(d,pd.concat(census,ignore_index=True),usual)
    report={"schema":"travnr-x59-early-warning-v1","status":"EXPOSED_HISTORICAL_RESEARCH","rows":len(d),"targets":{t:study(d,observed,forecast,live,t,out/t) for t in TARGETS},
        "requiresOwnLiveStatusFeed":True,"forecastIssueTimeNotReceiptTime":True,"customerReady":False,"promotionAllowed":False}
    write(out/"report.json",report)
    for t,v in report["targets"].items():
        for p,q in v["periods"].items():print("X59",t,p,q["capture10"],flush=True)
        print("X59_VERDICT",t,v["verdict"],flush=True)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("out",type=Path);run(a.parse_args().out)
