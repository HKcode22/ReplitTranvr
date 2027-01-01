#!/usr/bin/env python3
"""X17 earlier-notice horizons and X16 training-size/recency, on the X14 cohort and roles.

Horizons: information cutoff 150 (current), 390 and 1470 minutes before scheduled departure, obtained by shifting
the E04 clock; FAA and METAR rules are otherwise identical. Observed weather only: no forecasts (TAF) are used,
so this measures how much OBSERVED information decays, not the best achievable early forecast.
X16 (150-minute cutoff, CatBoost): full Jan-Apr fit vs Mar-Apr only vs nested 50% and 25% identity samples.
Descriptive research with paired intervals; no selection, no promotion."""
import argparse,hashlib,json,time
from collections import Counter
from datetime import timedelta
from functools import lru_cache
from pathlib import Path
import numpy as np,pandas as pd
from catboost import CatBoostClassifier
import pilot_x14_weather_ablation_audit as x14
from pilot_e04_full_year_rich import (source_month,station_month,original_faa_index,verify,HUBS,FAA,NET_FAA,DEST,COLUMNS,PEER_WX,TARGETS,origin_faa,network_features,
    weather_features,select_observation,summarize,source_local_to_utc,audit_target_nesting,evaluate_all_scheduled_review_budget)
from pilot_bts_scale_learning_curve import write
from compare_family_catboost import binary_labels,metrics,paired_day_ci
from download_bts import sha_file
from pilot_x6_daily_ranking import fit_monotone,apply_map,require
from pilot_x11_capture_uncertainty import day_index,daily_caught,block_interval
HORIZONS={"T150":0,"T390":240,"T1470":1320}   # extra minutes beyond the E04 150-minute cutoff
def shifted_vectors(s,index,weather,shift):
    """E04 vectors() with the information clock moved earlier by `shift` minutes. Shift 0 reproduces E04."""
    require(shift>=0,"never look later than the baseline cutoff")
    back=timedelta(minutes=shift)
    @lru_cache(maxsize=65536)
    def at(day,airport,minute):
        clock=source_local_to_utc(day,f'{minute//60:02d}{minute%60:02d}',airport)
        clock=clock-back if clock else None
        a,_=origin_faa(index,airport,clock);b,_=network_features(index,airport,clock)
        ow,_=weather_features(weather[airport],clock,120)
        obs=[select_observation(weather[p],clock,120)[0] for p in HUBS if p!=airport] if clock else [None]*5
        peer=summarize(obs) if clock else [float("nan")]*len(PEER_WX)
        return clock,a+b,ow+peer
    @lru_cache(maxsize=65536)
    def dest_at(dest,clock):
        if dest not in weather or clock is None:return [float("nan")]*len(DEST)
        return weather_features(weather[dest],clock,120)[0]
    fa=[];wx=[]
    for r in s.itertuples(index=False):
        clock,a,w=at(r.date,r.origin,int(r.localMinute));fa.append(a);wx.append(w+dest_at(r.dest,clock))
    return pd.DataFrame(fa,columns=(*FAA,*NET_FAA)),pd.DataFrame(wx,columns=(*COLUMNS,*PEER_WX,*DEST))
def subsample(identity,share):
    """Nested, label-independent identity sample: the 25% set is contained in the 50% set."""
    require(0<share<=1,"share")
    return np.array([int(hashlib.sha256(("travnr-x16|"+v).encode()).hexdigest()[:8],16)/16**8<share for v in identity])
def fit_score(d,x,target,rows_fit,periods,out,name):
    known=d[target].notna().to_numpy();fit=rows_fit&known;ca=d.date.str[:7].isin(x14.CAL).to_numpy()&known
    y=binary_labels(d.loc[fit,target].to_numpy());yc=binary_labels(d.loc[ca,target].to_numpy())
    require(min(int(y.sum()),len(y)-int(y.sum()))>=100,"class support")
    t=time.perf_counter();m=CatBoostClassifier(**x14.CAT_PARAMS);m.fit(x14.cat_ready(x.loc[fit]),y,cat_features=list(x14.FIELDS));sec=time.perf_counter()-t
    path=out/(name+".cbm");m.save_model(str(path));n=CatBoostClassifier();n.load_model(str(path))
    score=lambda rows:x14.logit_p(n.predict_proba(x14.cat_ready(x.loc[rows]),thread_count=2)[:,1])
    cp=fit_monotone(score(ca),yc,d.loc[ca,"date"].to_numpy())
    print("ACTUAL_X17_NATIVE_FIT",target,name,len(y),round(sec,1),flush=True)
    return {p:apply_map(score(rows),cp) for p,rows in periods.items()},{"candidate":name,"fitRows":len(y),"fitEvents":int(y.sum()),"fitSeconds":sec,"artifact":path.name,"sha256":sha_file(path),"lastFitDate":d.loc[fit,"date"].max()}
def evaluate(d,target,preds,pairs,periods):
    out={}
    for p,rows in periods.items():
        sub=d.loc[rows];good=sub[target].notna().to_numpy();ye=binary_labels(sub.loc[good,target].to_numpy())
        cand={k:v[p] for k,v in preds.items()};labels=[None if pd.isna(v) else int(v) for v in sub[target]]
        dates=sub.date.to_numpy(dtype=str);ids=sub.identity.to_numpy(dtype=str);days=day_index(dates);caught={k:daily_caught(v,days,ids,labels,.1) for k,v in cand.items()}
        out[p]={"events":int(ye.sum()),"knownRows":int(good.sum()),"scheduledRows":int(rows.sum()),"metrics":{k:metrics(ye,v[good]) for k,v in cand.items()},
            "capture10":{k:int(v.sum()) for k,v in caught.items()},
            "paired":{f"{a}-minus-{b}":{"brier":paired_day_ci(dates[good],ye,cand[b][good],cand[a][good]),"capture10":block_interval(caught[a]-caught[b])} for a,b in pairs}}
    return out
def study(d,features,target,out):
    """features: horizon name -> (faa, weather) frames aligned to d."""
    out.mkdir();m=d.date.str[:7];fit=m.isin(x14.FIT).to_numpy();periods={"TEST":m.isin(x14.TEST).to_numpy(),"LATER":m.isin(x14.LATER).to_numpy()}
    receipts=[];preds={}
    for h,(f,w) in features.items():
        x=x14.feature_sets(d,f,w)["JOINT"];preds[h],r=fit_score(d,x,target,fit,periods,out,"JOINT_"+h);receipts.append(r)
    preds["STATIC"],r=fit_score(d,x14.feature_sets(d,*features["T150"])["STATIC"],target,fit,periods,out,"STATIC");receipts.append(r)
    horizon=evaluate(d,target,preds,[("T390","T150"),("T1470","T150"),("T150","STATIC"),("T390","STATIC"),("T1470","STATIC")],periods)
    x=x14.feature_sets(d,*features["T150"])["JOINT"];size={"FULL_JAN_APR":preds["T150"]}
    for name,rows in (("RECENT_MAR_APR",m.isin(("2025-03","2025-04")).to_numpy()),("HALF",fit&subsample(d.identity,.5)),("QUARTER",fit&subsample(d.identity,.25))):
        size[name],r=fit_score(d,x,target,rows,periods,out,name);receipts.append(r)
    sizes=evaluate(d,target,size,[("RECENT_MAR_APR","FULL_JAN_APR"),("HALF","FULL_JAN_APR"),("QUARTER","FULL_JAN_APR")],periods)
    return {"target":target,"fits":receipts,"horizon":horizon,"trainingSize":sizes}
def run(out):
    out.mkdir();source=verify();index,_=original_faa_index(pd.read_parquet(source["events"]["path"]),pd.read_parquet(source["plans"]["path"]))
    ds=[];parts={h:([],[]) for h in HORIZONS}
    for month in x14.MONTHS:
        d,_rec=source_month(month);weather={a:station_month(month,a)[0] for a in HUBS}
        for h,shift in HORIZONS.items():
            f,w=shifted_vectors(d[["date","origin","dest","localMinute"]],index,weather,shift);parts[h][0].append(f);parts[h][1].append(w)
        ds.append(d);print("X17_SOURCE_MONTH",month,len(d),flush=True)
    d=pd.concat(ds,ignore_index=True);audit_target_nesting(d);require(not d.identity.duplicated().any(),"duplicate identity")
    features={h:(pd.concat(a,ignore_index=True),pd.concat(b,ignore_index=True)) for h,(a,b) in parts.items()}
    coverage={h:{"originFaaKnown":float(f[list(FAA)].notna().any(axis=1).mean()),"originWeatherKnown":float(w[list(COLUMNS)].notna().any(axis=1).mean())} for h,(f,w) in features.items()}
    targets={t:study(d,features,t,out/t) for t in TARGETS}
    report={"schema":"travnr-x17-horizon-v1","status":"EXPOSED_HISTORICAL_HORIZON_AND_SIZE_RESEARCH","cutoffMinutes":{h:150+s for h,s in HORIZONS.items()},"coverage":coverage,"targets":targets,
        "actualNativeFits":sum(len(v["fits"]) for v in targets.values()),"forecastWeatherUsed":False,"historicalReceiverTimeQualified":False,"customerReady":False,"promotionAllowed":False}
    write(out/"report.json",report)
    for t,v in targets.items():
        for p,q in v["horizon"].items():print("X17_HORIZON",t,p,q["capture10"],{k:round(m["brier"],6) for k,m in q["metrics"].items()},flush=True)
        for p,q in v["trainingSize"].items():print("X16_SIZE",t,p,q["capture10"],{k:round(m["brier"],6) for k,m in q["metrics"].items()},flush=True)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("out",type=Path);run(a.parse_args().out)
