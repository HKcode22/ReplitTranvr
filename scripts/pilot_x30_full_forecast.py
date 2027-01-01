#!/usr/bin/env python3
"""X30: X22 repeated with a reader that keeps the whole forecast, at all six hubs.

X22 dropped every final forecast block (no explicit end), so a 24-hour-ahead forecast was rarely seen. Here the end
of validity is cycle start + 30 h (24 h at STL), cycle = latest 00/06/12/18 UTC at or before issue + 1 h, so an
amendment keeps its cycle's end. The run requires the source itself to show periods beyond 24 h at the 30 h sites.
Temporary/probability groups are kept as separate inputs, together with rain/snow/thunder/freezing flags.
PREREGISTERED (same as X22; material_60, horizons 390 and 1470 primary): forecasts add value at a horizon only if the
Brier interval of OBS_TAF minus OBS is wholly below zero in BOTH test periods. Issue time is a proxy for receipt."""
import argparse,ast,csv,io,math,time
from bisect import bisect_right
from datetime import date,datetime,timedelta,timezone
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request,urlopen
import numpy as np,pandas as pd
import pilot_x14_weather_ablation_audit as x14
import pilot_x17_notice_horizon as x17
import pilot_x22_forecast_weather as x22
from pilot_e04_full_year_rich import source_month,station_month,original_faa_index,verify,HUBS,TARGETS,audit_target_nesting
from iem_taf_asof_candidates import FIELDS,issue_time,number
from probe_iem_taf_archive import BASE
from pilot_six_hub_methistory import source_local_to_utc
from pilot_bts_scale_learning_curve import write
from pilot_x6_daily_ranking import require
HOURS={"ATL":30,"DEN":30,"DFW":30,"LAX":30,"ORD":30,"STL":24}
NAMES=("wind","gust","visibility","ceiling","precip","snow_ice","thunder","overlay","overlay_visibility","overlay_ceiling","overlay_snow_ice","overlay_thunder","issue_age_h","available")
COLS=tuple(f"{side}_full_taf_{n}" for side in ("origin","dest") for n in NAMES)
def validity_end(issued,hours):
    t=issued+timedelta(hours=1)
    return t.replace(hour=t.hour//6*6,minute=0,second=0,microsecond=0)+timedelta(hours=hours)
def conditions(row):
    """(wind,gust,visibility,ceiling,precip,snow_ice,thunder) of one segment; unreported numbers stay NaN."""
    sky=ast.literal_eval(row["skyc"] or "[]");height=ast.literal_eval(row["skyl"] or "[]");wx=" ".join(ast.literal_eval(row["presentwx"] or "[]"))
    layers=[h for c,h in zip(sky,height) if c in ("BKN","OVC","VV") and h is not None]
    ceiling=min(layers) if layers else (30000 if sky else None)
    v=[number(row["sknt"],0,200),number(row["gust"],0,250),number(row["visibility"],0,100),ceiling]
    flags=[any(k in wx for k in ("RA","DZ","SN","PL")),any(k in wx for k in ("SN","FZ","PL","IC")),"TS" in wx]
    return [math.nan if x is None else float(x) for x in v]+[float(f) for f in flags]
def parse(raw,airport):
    reader=csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))
    require(tuple(reader.fieldnames or ())==FIELDS,"TAF schema changed")
    products={};bad=set();rows=0
    for r in reader:
        rows+=1;issued=issue_time(r["valid"]);start=issue_time(r["fx_valid"]);end=issue_time(r["fx_valid_end"]) if r["fx_valid_end"] else None
        require(r["station"]=="K"+airport and issued is not None,"unlocatable TAF row")
        key=(issued,r["product_id"])
        try:
            require(start is not None,"segment start")
            products.setdefault(key,[]).append((start,end,r["ftype"] in ("Observation","Forecast") and r["is_tempo"]=="False",conditions(r)))
        except (ValueError,SyntaxError,TypeError):bad.add(key)
    latest={}
    for key in sorted(products):
        if key not in bad:latest[key[0]]=products[key]
    span=max(((e or s)-k[0]).total_seconds()/3600 for k,seg in products.items() for s,e,_,_ in seg) if products else 0
    return latest,{"rows":rows,"products":len(latest),"refusedProducts":len(bad),"maxSpanHours":span}
def features(products,clocks,airport,departure,cutoff_minutes):
    blank=[math.nan]*13+[0.]
    if departure is None or not clocks:return blank
    cutoff=departure-timedelta(minutes=cutoff_minutes);i=bisect_right(clocks,cutoff)-1
    if i<0:return blank
    issued=clocks[i];age=(cutoff-issued).total_seconds()/3600
    if age>30 or departure>=validity_end(issued,HOURS[airport]):return blank
    base=sorted((s,c) for s,e,is_base,c in products[issued] if is_base and s<=departure)
    if not base:return blank
    over=[c for s,e,is_base,c in products[issued] if not is_base and e is not None and s<=departure<e]
    def worst(j,f):
        v=[c[j] for c in over if not math.isnan(c[j])];return f(v) if v else math.nan
    return base[-1][1]+[float(bool(over)),worst(2,min),worst(3,min),worst(5,max),worst(6,max),age,1.]
def forecast_frame(s,sources,cutoff_minutes):
    @lru_cache(maxsize=262144)
    def at(airport,day,minute,origin):
        if airport not in sources:return tuple([math.nan]*13+[0.])
        departure=source_local_to_utc(day,f"{minute//60:02d}{minute%60:02d}",origin)
        return tuple(features(*sources[airport],airport,departure,cutoff_minutes))
    return pd.DataFrame([at(r.origin,r.date,int(r.localMinute),r.origin)+at(r.dest,r.date,int(r.localMinute),r.origin) for r in s.itertuples(index=False)],columns=list(COLS))
def acquire(airport,out):
    products={};receipts=[]
    for month in x14.MONTHS:
        first=date.fromisoformat(month+"-01");start=first-timedelta(days=3)
        end=date(first.year+(first.month==12),1 if first.month==12 else first.month+1,1)+timedelta(days=2)
        url=BASE+"?"+urlencode({"station":airport,"sts":start.isoformat()+"T00:00Z","ets":end.isoformat()+"T00:00Z","fmt":"csv","tz":"UTC"})
        for attempt in range(1,5):
            try:
                with urlopen(Request(url,headers={"User-Agent":"Travnr bounded historical TAF research"}),timeout=60) as response:raw=response.read(4_000_001)
                break
            except OSError:
                if attempt==4:raise
                time.sleep(5*attempt)
        require(len(raw)<=4_000_000,"TAF response bound")
        got,r=parse(raw,airport);products.update(got);receipts.append({"airport":airport,"month":month,**r})
        require(r["products"]>0,"empty TAF month")
    require(HOURS[airport]==24 or max(r["maxSpanHours"] for r in receipts)>24,"source does not show a 30-hour site")
    write(out/f"taf-{airport}.json",{"records":receipts})
    return products,sorted(products)
def run(out):
    out.mkdir();source=verify();index,_=original_faa_index(pd.read_parquet(source["events"]["path"]),pd.read_parquet(source["plans"]["path"]))
    sources={a:acquire(a,out) for a in HUBS};ds=[];obs={h:([],[]) for h in x22.HORIZON}
    for month in x14.MONTHS:
        d,_rec=source_month(month);weather={a:station_month(month,a)[0] for a in HUBS}
        for h,shift in x17.HORIZONS.items():
            f,w=x17.shifted_vectors(d[["date","origin","dest","localMinute"]],index,weather,shift);obs[h][0].append(f);obs[h][1].append(w)
        ds.append(d);print("X30_SOURCE_MONTH",month,len(d),flush=True)
    d=pd.concat(ds,ignore_index=True);audit_target_nesting(d);require(not d.identity.duplicated().any(),"duplicate identity")
    observed={h:(pd.concat(a,ignore_index=True),pd.concat(b,ignore_index=True)) for h,(a,b) in obs.items()}
    forecast={h:forecast_frame(d[["date","origin","dest","localMinute"]],sources,m+30) for h,m in x22.HORIZON.items()}
    coverage={h:{"origin":float(f.origin_full_taf_available.mean()),"dest":float(f.dest_full_taf_available.mean())} for h,f in forecast.items()}
    print("X30_COVERAGE",coverage,flush=True)
    require(all(v["origin"]>=.5 for v in coverage.values()),"origin forecast coverage floor before any fit")
    targets={t:x22.study(d,observed,forecast,t,out/t) for t in TARGETS}
    report={"schema":"travnr-x30-full-forecast-v1","status":"EXPOSED_HISTORICAL_FORECAST_RESEARCH","rows":len(d),"coverage":coverage,"targets":targets,
        "verdict":x22.verdict(targets["material_60"]),"forecastIssueTimeNotReceiptTime":True,"customerReady":False,"promotionAllowed":False}
    write(out/"report.json",report)
    for t,v in targets.items():
        for p,q in v["periods"].items():print("X30",t,p,q["capture10"],{k:round(m["brier"],6) for k,m in q["metrics"].items()},flush=True)
    print("X30_VERDICT",report["verdict"],flush=True)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("out",type=Path);run(a.parse_args().out)
