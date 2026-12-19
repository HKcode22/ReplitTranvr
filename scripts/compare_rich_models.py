#!/usr/bin/env python3
"""Prediction-first feature ladder. No test labels, actual tail, cause fields or future weather."""
import argparse,json,hashlib
from pathlib import Path
import numpy as np
import pandas as pd
from catboost import CatBoostClassifier
from lightgbm import LGBMClassifier
from compare_models import KEYS,features,metric
from review_budget import evaluate_review_budget

RICH=("scheduled_departure_minute","scheduled_arrival_minute","scheduled_elapsed_minutes","distance_miles","reporting_airline_id","origin_airport_id","destination_airport_id","origin_market_id","destination_market_id","origin_state","destination_state","reporting_service_number")
NUM=set(RICH[:4])
CATS=set(KEYS)|set(RICH[4:])|{"carrier_service","carrier_route","origin_departure_hour","dest_arrival_hour"}
def row_features(r):
    f=features(r)
    q=r.get("rich")
    if not isinstance(q,dict) or set(q)!=set(RICH):raise ValueError("Missing or unexpected rich feature contract")
    out={**f,**q}
    for k in NUM:
        v=q[k]
        if v is not None and (type(v) not in (int,float) or not np.isfinite(v)):raise ValueError("Invalid numerical feature")
    out["carrier_service"]=f["carrier"]+":"+str(q["reporting_service_number"] or "MISSING")
    out["carrier_route"]=f["carrier"]+":"+f["route"]
    out["origin_departure_hour"]=f["origin"]+":"+f["hour"]
    out["dest_arrival_hour"]=f["dest"]+":"+str(int(q["scheduled_arrival_minute"]//60) if q["scheduled_arrival_minute"] is not None else "MISSING")
    return out

def fit_history(ref,labels,material):
    # Frozen reference from 2024 only. May 2025 onward is the evaluation/fit
    # population. 120-day assumed publication lag, not proved source receipt.
    groups=[("route",),("carrier",),("origin",),("dest",),("carrier","route"),("origin","hour"),("carrier_service",)]
    result={}
    for g in groups:
        keys=list(g); name="_".join(keys)
        z=ref[keys].copy();z["label"]=labels;z["material"]=material
        result[name]=(keys,z.groupby(keys,dropna=False,observed=True).agg(n=("label","size"),pos=("label","sum"),severe=("material","sum")).reset_index())
    return result,float(np.mean(labels)),float(np.mean(material))

def add_history(frame,history):
    maps,prior,mp=history
    out=frame.copy()
    for name,(keys,table) in maps.items():
        joined=frame[keys].merge(table,on=keys,how="left",sort=False,validate="many_to_one")
        n=joined["n"].fillna(0).to_numpy()
        out["history_"+name+"_count"]=np.log1p(n)
        out["history_"+name+"_risk"]=(joined["pos"].fillna(0).to_numpy()+50*prior)/(n+50)
        out["history_"+name+"_material"]=(joined["severe"].fillna(0).to_numpy()+50*mp)/(n+50)
    return out

def prepare(frame,cols):
    out=frame[cols].copy()
    cats=[k for k in cols if k in CATS]
    for k in cats:out[k]=out[k].fillna("MISSING").astype(str)
    for k in set(cols)-set(cats):out[k]=pd.to_numeric(out[k],errors="raise").astype(float)
    return out,cats

def main():
    p=argparse.ArgumentParser();p.add_argument("cohort_dir",type=Path);a=p.parse_args();root=a.cohort_dir
    manifest=json.loads((root/"cohort.json").read_text())
    if manifest.get("holdoutExported") is not False:raise ValueError("Holdout forbidden")
    fs=[];dates=[];labels=[];material=[]
    for line in (root/"development.jsonl").open():
        r=json.loads(line);d=r["date"]
        if not ((r["split"]=="train" and "2024-01-01"<=d<="2025-12-31") or (r["split"]=="validation" and "2026-01-01"<=d<="2026-06-30")):raise ValueError("Unexpected date/split")
        fs.append(row_features(r));dates.append(d);labels.append(r["label"])
        c,v=r.get("cancelled"),r.get("operatedDelayMinutes")
        material.append(1 if c==1 else int(v>=60) if c==0 and v is not None and np.isfinite(v) else -1)
    if len(fs)!=manifest["trainRows"]+manifest["validationRows"]:raise ValueError("Cohort count mismatch")
    frame=pd.DataFrame(fs);del fs
    dates=np.asarray(dates);y=np.asarray(labels,dtype=np.int8);m=np.asarray(material,dtype=np.int8)
    if not np.isin(y,[0,1]).all():raise ValueError("Invalid composite target")
    tr=dates<="2025-12-31";cal=(dates>="2026-01-01")&(dates<="2026-03-31");ev=dates>="2026-04-01"
    rich_cols=list(frame.columns);base=list(KEYS)
    missing={k:{"train":int(frame.loc[tr,k].isna().sum()),"comparison":int(frame.loc[ev,k].isna().sum())} for k in RICH}
    results={};predictions={}
    def fit_score(name,algo,cols,mask,target=y,eval_mask=ev,frame_override=None):
        f=frame if frame_override is None else frame_override
        train,cats=prepare(f.loc[mask],cols);test,_=prepare(f.loc[eval_mask],cols)
        if algo=="cat":
            clf=CatBoostClassifier(iterations=350,depth=7,learning_rate=.08,loss_function="Logloss",thread_count=2,random_seed=20261218,verbose=False,allow_writing_files=False)
            clf.fit(train,target[mask],cat_features=cats)
        else:
            # Category vocabulary established strictly on the fit population.
            for k in cats:
                train[k]=train[k].astype("category");test[k]=pd.Categorical(test[k],categories=train[k].cat.categories)
            clf=LGBMClassifier(n_estimators=350,num_leaves=31,learning_rate=.05,min_child_samples=100,n_jobs=2,random_state=20261218,verbosity=-1)
            clf.fit(train,target[mask],categorical_feature=cats)
        pred=clf.predict_proba(test)[:,1]
        results[name]={"fit_rows":int(mask.sum()),"features":cols,"metrics":metric(target[eval_mask],pred)}
        return pred
    for algo in ["cat","lightgbm"]:
        fit_score(algo+"_base",algo,base,tr)
        fit_score(algo+"_rich",algo,rich_cols,tr)
    # A direct material-event classifier, not a composite 15-minute proxy.
    mt=tr&(m>=0);me=ev&(m>=0)
    for algo in ["cat","lightgbm"]:
        predictions[algo+"_material_rich"]=fit_score(algo+"_material_rich",algo,rich_cols,mt,m,me)
    # Isolate historical-feature lift from different fit dates.
    ref=(dates<="2024-12-31")&(m>=0)
    later=(dates>="2025-05-01")&tr
    h=fit_history(frame.loc[ref],y[ref],m[ref])
    extended=add_history(frame,h)
    fit_score("cat_matched_no_history","cat",rich_cols,later)
    fit_score("cat_matched_frozen_2024_history","cat",list(extended.columns),later,frame_override=extended)
    report={"status":"RETROSPECTIVE_DEVELOPMENT_ONLY","source_code":manifest.get("codeSha"),"train":int(tr.sum()),"calibration_reserved":int(cal.sum()),"comparison":int(ev.sum()),"holdout_evaluated":False,"rich_missing":missing,"reference_rows":int(ref.sum()),"history_lag_assumption_days":120,"history_fit_start":"2025-05-01","results":results,"material_review_budget":evaluate_review_budget(dates[me],m[me],predictions),"limitations":["Final BTS published schedule is retrospective, not known-as-of","Frozen history uses sampled 2024 rows, assumed 120-day lag; no proof of actual publication dates","No tuning on holdout; Jan-Mar reserved, uncalibrated challengers","No weather or verified tail feature"]}
    (root/"rich-model-report.json").write_text(json.dumps(report,indent=2)+"\n")
    print("# Rich feature model comparison")
    for name,v in results.items():print(name,v["fit_rows"],v["metrics"])
if __name__=="__main__":main()
