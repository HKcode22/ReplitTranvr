#!/usr/bin/env python3
"""X22: do archived airport weather FORECASTS (TAF) restore early warning? Three TAF-supported hubs (ORD, ATL, STL).

For each information cutoff (150, 390, 1470 minutes before departure) compare CatBoost on
  OBS      schedule + FAA + observed METAR at the cutoff (X17 features)
  OBS_TAF  OBS + forecast valid at departure from the latest issue before the cutoff (origin and supported destination)
against SCHEDULE only. Fit Jan-Apr, calibrate May-Jun, test Jul-Aug and Sep-Dec.
PREREGISTERED (primary, material_60): forecasts add early-warning value at a horizon only if the paired day-block 95%
Brier interval of OBS_TAF minus OBS is wholly below zero in BOTH periods. Horizons 390 and 1470 are primary.
Issue time is a proxy for receipt time. Exposed research only; no promotion."""
import argparse,math,time
from functools import lru_cache
from pathlib import Path
import numpy as np,pandas as pd
import pilot_x14_weather_ablation_audit as x14
import pilot_x17_notice_horizon as x17
from pilot_e04_full_year_rich import source_month,station_month,original_faa_index,verify,HUBS,TARGETS,audit_target_nesting
from pilot_e04_full_year_taf import acquire
from pilot_origin_taf_models import AIRPORTS
from iem_taf_asof_candidates import select
from pilot_six_hub_methistory import source_local_to_utc
from pilot_bts_scale_learning_curve import write
from pilot_x6_daily_ranking import require
HORIZON={"T150":120,"T390":360,"T1470":1440}   # select() adds the 30-minute buffer: cutoffs 150/390/1470
VALUES=("windKnots","windGustKnots","visibilityMilesLowerBound","ceilingFeetProxy","rawSixPlusVisibility")
NAMES=("wind","gust","visibility","ceiling","six_plus_vis","issue_age_h","available","overlay")
TAF_COLS=tuple(f"{side}_taf_{n}" for side in ("origin","dest") for n in NAMES)
def segment_features(source,airport,departure,horizon,selector=select):
    """Forecast valid at departure from the newest issue not after departure-(horizon+30). Unknown stays NaN.
    'overlay' records that a temporary/probability condition covered departure (itself a bad-weather signal)."""
    blank=[math.nan]*6+[0.,math.nan]
    if source is None or departure is None:return blank
    groups,index=source
    r=selector(groups,"K"+airport,departure,horizon,buffer_minutes=30,issued_index=index);status=r["status"]
    if "OVERLAY" in status:return [math.nan]*6+[0.,1.]
    if status!="HISTORICAL_ISSUE_TIME_AND_SEGMENT_PROXY_ONLY":return blank
    v=r["featureValues"];issued=pd.Timestamp(r["selectedIssuanceUtc"])
    age=(pd.Timestamp(departure)-pd.Timedelta(minutes=horizon+30)-issued).total_seconds()/3600
    require(age>=0,"forecast issued after the information cutoff")
    if age>30:return blank
    return [math.nan if v[k] is None else float(v[k]) for k in VALUES]+[age,1.,0.]
def forecast_frame(s,sources,horizon):
    @lru_cache(maxsize=131072)
    def at(airport,day,minute,origin):
        if airport not in AIRPORTS:return tuple([math.nan]*6+[0.,math.nan])
        departure=source_local_to_utc(day,f"{minute//60:02d}{minute%60:02d}",origin)
        return tuple(segment_features(sources.get((day[:7],airport)),airport,departure,horizon))
    rows=[]
    for r in s.itertuples(index=False):
        m=int(r.localMinute)
        # The destination forecast is evaluated at scheduled DEPARTURE time (arrival time is not in this cohort).
        rows.append(at(r.origin,r.date,m,r.origin)+at(r.dest,r.date,m,r.origin))
    return pd.DataFrame(rows,columns=list(TAF_COLS))
def study(d,observed,forecast,target,out):
    """observed[h]=(faa,weather); forecast[h]=frame; all aligned to d."""
    out.mkdir();mo=d.date.str[:7];fit=mo.isin(x14.FIT).to_numpy();periods={"TEST":mo.isin(x14.TEST).to_numpy(),"LATER":mo.isin(x14.LATER).to_numpy()}
    preds={};receipts=[];pairs=[]
    preds["SCHEDULE"],r=x17.fit_score(d,x14.feature_sets(d,*observed["T150"])["STATIC"],target,fit,periods,out,"SCHEDULE");receipts.append(r)
    for h in HORIZON:
        obs=x14.feature_sets(d,*observed[h])["JOINT"]
        for name,x in ((f"OBS_{h}",obs),(f"OBS_TAF_{h}",pd.concat([obs,forecast[h]],axis=1))):
            preds[name],r=x17.fit_score(d,x,target,fit,periods,out,name);receipts.append(r);pairs.append((name,"SCHEDULE"))
        pairs.append((f"OBS_TAF_{h}",f"OBS_{h}"))
    return {"target":target,"fits":receipts,"periods":x17.evaluate(d,target,preds,pairs,periods)}
def verdict(result):
    cells={h:all(result["periods"][p]["paired"][f"OBS_TAF_{h}-minus-OBS_{h}"]["brier"]["interval95"][1]<0 for p in ("TEST","LATER")) for h in HORIZON}
    return {"forecastAddsValueByHorizon":cells,"primaryHorizons":["T390","T1470"]}
def run(out):
    out.mkdir();source=verify();index,_=original_faa_index(pd.read_parquet(source["events"]["path"]),pd.read_parquet(source["plans"]["path"]))
    ds=[];obs={h:([],[]) for h in HORIZON};taf_receipts=[];sources={}
    for month in x14.MONTHS:
        d,_rec=source_month(month);d=d.loc[d.origin.isin(AIRPORTS)].reset_index(drop=True)
        weather={a:station_month(month,a)[0] for a in HUBS}
        for a in AIRPORTS:
            sources[month,a],r=acquire(month,a);taf_receipts.append(r);write(out/"taf-receipts.json",{"records":taf_receipts})
        for h,shift in x17.HORIZONS.items():
            f,w=x17.shifted_vectors(d[["date","origin","dest","localMinute"]],index,weather,shift);obs[h][0].append(f);obs[h][1].append(w)
        ds.append(d);print("X22_SOURCE_MONTH",month,len(d),flush=True)
    d=pd.concat(ds,ignore_index=True);audit_target_nesting(d);require(not d.identity.duplicated().any(),"duplicate identity")
    observed={h:(pd.concat(a,ignore_index=True),pd.concat(b,ignore_index=True)) for h,(a,b) in obs.items()}
    forecast={h:forecast_frame(d[["date","origin","dest","localMinute"]],sources,m) for h,m in HORIZON.items()}
    coverage={h:{"originForecastAvailable":float(f.origin_taf_available.mean()),"originOverlay":float((f.origin_taf_overlay==1).mean()),"destForecastAvailable":float(f.dest_taf_available.mean())} for h,f in forecast.items()}
    print("X22_COVERAGE",coverage,flush=True)
    require(all(v["originForecastAvailable"]>=.05 for v in coverage.values()),"forecast coverage floor before any fit")
    targets={t:study(d,observed,forecast,t,out/t) for t in TARGETS}
    report={"schema":"travnr-x22-forecast-v1","status":"EXPOSED_HISTORICAL_FORECAST_RESEARCH","airports":list(AIRPORTS),"rows":len(d),"cutoffMinutes":{h:m+30 for h,m in HORIZON.items()},"coverage":coverage,
        "targets":targets,"verdict":verdict(targets["material_60"]),"actualNativeFits":sum(len(v["fits"]) for v in targets.values()),"forecastIssueTimeNotReceiptTime":True,"customerReady":False,"promotionAllowed":False}
    write(out/"report.json",report)
    for t,v in targets.items():
        for p,q in v["periods"].items():print("X22",t,p,q["capture10"],{k:round(m["brier"],6) for k,m in q["metrics"].items()},flush=True)
    print("X22_VERDICT",report["verdict"],flush=True)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("out",type=Path);run(a.parse_args().out)
