#!/usr/bin/env python3
"""D1/D2 + X14: pre-training data audit, leakage sanity checks, and weather/FAA feature ablation on 2025 six-hub data.

Roles: fit Jan-Apr, calibrate May-Jun, test Jul-Aug, later test Sep-Dec (all 2025, sampled six-hub schedules).
Weather = archived IEM METAR at the E04 T-150min proxy cutoff; FAA = retained-notice proxy. Neither has verified
receiver timestamps. PREREGISTERED (CatBoost primary): "weather adds value" is supported only if the paired day-block
95% interval of Brier(JOINT) - Brier(FAA) is wholly below zero in BOTH test periods for BOTH targets.
Exposed research only; no promotion."""
import argparse,json,time
from pathlib import Path
import numpy as np,pandas as pd
from lightgbm import LGBMClassifier,Booster
from catboost import CatBoostClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import OneHotEncoder
from sklearn.metrics import roc_auc_score
from pilot_e04_full_year_rich import (source_month,station_month,vectors,original_faa_index,verify,HUBS,FAA,NET_FAA,DEST,COLUMNS,PEER_WX,FIELDS,TARGETS,audit_target_nesting,evaluate_all_scheduled_review_budget)
from pilot_bts_scale_learning_curve import PARAMS,write
from pilot_e06_forward_catboost_faa import CAT_PARAMS
from compare_family_catboost import binary_labels,metrics,paired_day_ci
from download_bts import sha_file
from pilot_x6_daily_ranking import fit_monotone,apply_map,require
from pilot_x11_capture_uncertainty import day_index,daily_caught,block_interval
MONTHS=tuple(f"2025-{m:02d}" for m in range(1,13))
FIT,CAL,TEST,LATER=MONTHS[:4],MONTHS[4:6],MONTHS[6:8],MONTHS[8:]
FAA_COLS=tuple(FAA)+tuple(NET_FAA);WX_COLS=tuple(COLUMNS)+tuple(PEER_WX)+tuple(DEST)
SETS=("STATIC","FAA","WEATHER","JOINT")
MASKS=("NOMINAL","FAA_DOWN","WEATHER_DOWN","BOTH_DOWN")
def logit_p(p):
    q=np.clip(np.asarray(p,dtype=float),1e-9,1-1e-9);return np.log(q/(1-q))
def feature_sets(d,f,w):
    s=d[list(FIELDS)]
    return {"STATIC":s.copy(),"FAA":pd.concat([s,f],axis=1),"WEATHER":pd.concat([s,w],axis=1),"JOINT":pd.concat([s,f,w],axis=1)}
def apply_mask(x,name):
    require(name in MASKS,"mask");x=x.copy()
    gone=[c for c in x.columns if (c in FAA_COLS and name in("FAA_DOWN","BOTH_DOWN")) or (c in WX_COLS and name in("WEATHER_DOWN","BOTH_DOWN"))]
    if gone:x.loc[:,gone]=np.nan
    return x
def psi(a,b,bins=10):
    a=np.asarray(a,dtype=float);b=np.asarray(b,dtype=float);fa=a[np.isfinite(a)];fb=b[np.isfinite(b)]
    if not len(fa) or not len(fb):return None
    edges=np.unique(np.quantile(fa,np.linspace(0,1,bins+1)[1:-1]))
    share=lambda v,n:np.maximum(np.r_[np.bincount(np.searchsorted(edges,v[np.isfinite(v)],side="right"),minlength=len(edges)+1),(~np.isfinite(v)).sum()]/n,1e-6)
    p,q=share(a,len(a)),share(b,len(b));return float(np.sum((q-p)*np.log(q/p)))
def data_audit(d,f,w):
    """Label-free except the per-month label counts. Reports, never silently repairs."""
    m=d.date.str[:7];fit=m.isin(FIT).to_numpy()
    numeric=pd.concat([f,w],axis=1)
    out={"rows":len(d),"duplicateIdentities":int(d.identity.duplicated().sum()),
      "months":{k:{"rows":int((m==k).sum()),**{t:{"unknown":int(d.loc[m==k,t].isna().sum()),"events":int((d.loc[m==k,t]==1).sum())} for t in TARGETS},
                   "originFaaAnyKnown":float(f.loc[m==k,list(FAA)].notna().any(axis=1).mean()),
                   "originWeatherAnyKnown":float(w.loc[m==k,list(COLUMNS)].notna().any(axis=1).mean()),
                   "destWeatherAnyKnown":float(w.loc[m==k,list(DEST)].notna().any(axis=1).mean())} for k in sorted(m.unique())},
      "hubRows":{k:int(v) for k,v in d.origin.value_counts().items()},
      "unseenCategoryShareOutsideFit":{k:float((~d.loc[~fit,k].isin(set(d.loc[fit,k]))).mean()) for k in FIELDS},
      "missingShare":{c:float(numeric[c].isna().mean()) for c in numeric.columns},
      "constantColumns":[c for c in numeric.columns if numeric[c].nunique(dropna=True)<=1],
      "infiniteValues":int(np.isinf(numeric.to_numpy(dtype=float)).sum())}
    drift={c:psi(numeric.loc[fit,c],numeric.loc[m.isin(LATER).to_numpy(),c]) for c in numeric.columns}
    out["driftFitVsLaterPsiAbove0.25"]={k:v for k,v in drift.items() if v is not None and v>.25}
    wx_range={"wx_vsby":(0,100),"wx_sknt":(0,200),"wx_gust":(0,250),"wx_tmpf":(-80,135),"wx_age_minutes":(0,1440)}
    out["outOfPhysicalRange"]={c:int(((w[c]<lo)|(w[c]>hi)).sum()) for c,(lo,hi) in wx_range.items() if c in w.columns}
    return out
def cat_ready(x):
    q=x.copy()
    for k in FIELDS:q[k]=q[k].astype(str)
    return q
def lgb_ready(x,cats):
    q=x.copy()
    for k in FIELDS:q[k]=pd.Categorical(q[k],categories=cats[k])
    return q
def leakage_checks(d,x,target,cats,seed=20261231):
    """Shuffled-label model must be ~random on the test period; single features must not be near-perfect."""
    m=d.date.str[:7];known=d[target].notna().to_numpy();fit=m.isin(FIT).to_numpy()&known;te=m.isin(TEST).to_numpy()&known
    y=binary_labels(d.loc[fit,target].to_numpy());yt=binary_labels(d.loc[te,target].to_numpy())
    model=LGBMClassifier(**PARAMS);model.fit(lgb_ready(x.loc[fit],cats),np.random.default_rng(seed).permutation(y),categorical_feature=list(FIELDS))
    auc=float(roc_auc_score(yt,model.predict_proba(lgb_ready(x.loc[te],cats))[:,1]))
    single={}
    for c in x.columns:
        if c in FIELDS:continue
        v=x.loc[te,c].to_numpy(dtype=float);ok=np.isfinite(v)
        if ok.sum()>100 and 0<yt[ok].sum()<ok.sum():
            a=float(roc_auc_score(yt[ok],v[ok]));single[c]=max(a,1-a)
    top=sorted(single.items(),key=lambda kv:-kv[1])[:5]
    return {"shuffledLabelTestAuc":auc,"shuffledLabelPass":bool(.42<=auc<=.58),"strongestSingleFeatures":dict(top),"nearPerfectFeatures":[k for k,v in single.items() if v>.95]}
def baselines(d,target,fit,rows):
    y=d.loc[fit,target].to_numpy(dtype=float);base=float(y.mean())
    key=lambda v:v.origin.astype(str)+"|"+v.hour.astype(str)
    g=pd.Series(y,index=key(d.loc[fit]).to_numpy()).groupby(level=0).agg(["sum","count"])
    rate=(g["sum"]+50*base)/(g["count"]+50)
    enc=OneHotEncoder(handle_unknown="ignore");a=enc.fit_transform(d.loc[fit,list(FIELDS)].astype(str))
    lr=LogisticRegression(C=.5,max_iter=400);lr.fit(a,y.astype(int))
    return {"PREVALENCE":np.full(int(rows.sum()),base),"ROUTE_HOUR_RATE":key(d.loc[rows]).map(rate).fillna(base).to_numpy(),
            "LOGISTIC_STATIC":lr.predict_proba(enc.transform(d.loc[rows,list(FIELDS)].astype(str)))[:,1]}
def train_target(d,f,w,target,out):
    out.mkdir();m=d.date.str[:7];known=d[target].notna().to_numpy()
    fit=m.isin(FIT).to_numpy()&known;ca=m.isin(CAL).to_numpy()&known;periods={"TEST":m.isin(TEST).to_numpy(),"LATER":m.isin(LATER).to_numpy()}
    y=binary_labels(d.loc[fit,target].to_numpy());yc=binary_labels(d.loc[ca,target].to_numpy())
    require(all(min(int(v.sum()),len(v)-int(v.sum()))>=100 for v in (y,yc)),"class support")
    cats={k:sorted(d.loc[fit,k].unique().tolist()) for k in FIELDS};sets=feature_sets(d,f,w);receipts=[]
    preds={p:{} for p in periods}
    for name,x in sets.items():
        for algo in ("CATBOOST","LIGHTGBM"):
            cat=algo=="CATBOOST";started=time.perf_counter()
            if cat:
                model=CatBoostClassifier(**CAT_PARAMS);model.fit(cat_ready(x.loc[fit]),y,cat_features=list(FIELDS));path=out/f"{algo}_{name}.cbm"
                model.save_model(str(path));native=CatBoostClassifier();native.load_model(str(path))
                score=lambda q,n=native:n.predict_proba(cat_ready(q),thread_count=2)[:,1]
            else:
                model=LGBMClassifier(**PARAMS);model.fit(lgb_ready(x.loc[fit],cats),y,categorical_feature=list(FIELDS));path=out/f"{algo}_{name}.txt"
                model.booster_.save_model(str(path));native=Booster(model_file=str(path))
                score=lambda q,n=native:n.predict(lgb_ready(q,cats))
            seconds=time.perf_counter()-started
            masks=MASKS if name=="JOINT" else ("NOMINAL",)
            for mk in masks:
                q=apply_mask(x,mk);cp=fit_monotone(logit_p(score(q.loc[ca])),yc,d.loc[ca,"date"].to_numpy())
                for p,rows in periods.items():preds[p][f"{algo}_{name}"+("" if mk=="NOMINAL" else "_"+mk)]=apply_map(logit_p(score(q.loc[rows])),cp)
            receipts.append({"candidate":f"{algo}_{name}","features":list(x.columns),"fitRows":len(y),"fitEvents":int(y.sum()),"fitSeconds":seconds,"sha256":sha_file(path),"artifact":path.name,"lastFitDate":d.loc[fit,"date"].max()})
            print("ACTUAL_X14_NATIVE_FIT",target,algo,name,len(y),round(seconds,1),flush=True)
    result={}
    for p,rows in periods.items():
        sub=d.loc[rows];good=sub[target].notna().to_numpy();ye=binary_labels(sub.loc[good,target].to_numpy())
        cand=dict(preds[p],**baselines(d,target,fit,rows))
        labels=[None if pd.isna(v) else int(v) for v in sub[target]];dates=sub.date.to_numpy(dtype=str);ids=sub.identity.to_numpy(dtype=str);days=day_index(dates)
        caught={k:daily_caught(v,days,ids,labels,.1) for k,v in cand.items()}
        pairs={}
        for algo in ("CATBOOST","LIGHTGBM"):
            for new,ref in (("FAA","STATIC"),("WEATHER","STATIC"),("JOINT","FAA")):
                a,b=f"{algo}_{new}",f"{algo}_{ref}"
                pairs[f"{a}-minus-{b}"]={"brier":paired_day_ci(dates[good],ye,cand[b][good],cand[a][good]),"capture10":block_interval(caught[a]-caught[b])}
        result[p]={"scheduledRows":int(rows.sum()),"knownRows":int(good.sum()),"events":int(ye.sum()),
            "metrics":{k:metrics(ye,v[good]) for k,v in cand.items()},"paired":pairs,"capacity":evaluate_all_scheduled_review_budget(dates,ids,labels,cand)}
    return {"target":target,"fits":receipts,"periods":result,"leakage":leakage_checks(d,sets["JOINT"],target,cats)}
def verdict(targets):
    """Preregistered: CatBoost JOINT-minus-FAA Brier interval wholly below zero in both periods for both targets."""
    cells={f"{t}:{p}":bool(targets[t]["periods"][p]["paired"]["CATBOOST_JOINT-minus-CATBOOST_FAA"]["brier"]["interval95"][1]<0) for t in TARGETS for p in ("TEST","LATER")}
    return {"cells":cells,"weatherAddsValueSupported":all(cells.values())}
def load(out):
    source=verify();index,_=original_faa_index(pd.read_parquet(source["events"]["path"]),pd.read_parquet(source["plans"]["path"]))
    ds=[];fs=[];ws=[];receipts={"bts":[],"metar":[]};status={}
    for month in MONTHS:
        d,rec=source_month(month);receipts["bts"].append(rec);weather={}
        for airport in HUBS:
            weather[airport],r=station_month(month,airport);receipts["metar"].append(r)
        f,w,status[month]=vectors(d[["date","origin","dest","localMinute"]],index,weather,month)
        ds.append(d);fs.append(f);ws.append(w);write(out/"source-receipts.json",{**receipts,"statusByMonth":status})
        print("X14_SOURCE_MONTH",month,len(d),json.dumps(status[month]),flush=True)
    d=pd.concat(ds,ignore_index=True);audit_target_nesting(d)
    return d,pd.concat(fs,ignore_index=True),pd.concat(ws,ignore_index=True)
def run(out):
    out.mkdir();d,f,w=load(out)
    audit=data_audit(d,f,w);write(out/"data-audit.json",audit)
    print("X14_DATA_AUDIT",json.dumps({k:audit[k] for k in ("rows","duplicateIdentities","constantColumns","infiniteValues","outOfPhysicalRange","unseenCategoryShareOutsideFit")}),flush=True)
    require(audit["duplicateIdentities"]==0 and audit["infiniteValues"]==0,"data integrity before fit")
    targets={t:train_target(d,f,w,t,out/t) for t in TARGETS}
    report={"schema":"travnr-x14-weather-ablation-v1","status":"EXPOSED_HISTORICAL_FEATURE_ABLATION","fitMonths":list(FIT),"calibrationMonths":list(CAL),"testMonths":list(TEST),"laterMonths":list(LATER),
        "actualNativeFits":sum(len(v["fits"]) for v in targets.values()),"targets":targets,"verdict":verdict(targets),"leakagePass":all(v["leakage"]["shuffledLabelPass"] and not v["leakage"]["nearPerfectFeatures"] for v in targets.values()),
        "proxyCutoffMinutesBeforeDeparture":150,"sourcePopulationIsSampled":True,"historicalReceiverTimeQualified":False,"customerReady":False,"promotionAllowed":False}
    write(out/"report.json",report)
    print("X14_VERDICT",json.dumps(report["verdict"]),"leakagePass",report["leakagePass"],flush=True)
    for t,v in targets.items():
        for p,q in v["periods"].items():
            print("X14_BRIER",t,p,json.dumps({k:round(m["brier"],6) for k,m in q["metrics"].items()}),flush=True)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("out",type=Path);run(a.parse_args().out)
