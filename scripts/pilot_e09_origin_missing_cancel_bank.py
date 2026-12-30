#!/usr/bin/env python3
"""Matched cancellation ranking under missing origin FAA; no model selection."""
import argparse,hashlib,json,time,zipfile
from pathlib import Path
import numpy as np,pandas as pd
from lightgbm import LGBMClassifier,Booster
from catboost import CatBoostClassifier
from pilot_e05_full_year_faa_robustness import (source_month,source_vectors,verify,original_faa_index,mask,
    FIELDS,FAA,NET_FAA,PARAMS,binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget,write,sha_file)
from pilot_e06_forward_catboost_faa import (MONTHS,FOLDS,CAT_PARAMS,chronological_folds,support,original_match)
from audit_pilot_e05_2025_forward_archive import inspect_archive,SCHEMA
from audit_pilot_e06_forward_catboost_archive import root,verify_weights
from pilot_e04_full_year_rich import audit_target_nesting
from schedule_bank_features import train_only_schedule_bank
from compare_family_catboost import probability_vector
TARGET="cancellation"
STATES=("ORIGIN_UNAVAILABLE","ALL_FAA_UNAVAILABLE")
NEW=("LGBM_PEER_BANK","CATBOOST_PEER","CATBOOST_PEER_BANK")
BASE="ORIGINAL_LGBM_DROPOUT"
def require(ok,msg):
    if not ok:raise ValueError("E09_CANCEL_BANK_REFUSED: "+msg)

def bank_features(d,fit,val):
    a=np.asarray(fit);b=np.asarray(val)
    require(a.dtype==b.dtype==np.dtype(bool) and a.shape==b.shape==(len(d),)
      and a.any() and b.any() and not (a&b).any() and d.index.is_unique
      and d.loc[a,"date"].max()<d.loc[b,"date"].min(),"ordered disjoint schedule roles")
    # Strip outcomes and all FAA fields before deriving count and minute features.
    cols=["date",*FIELDS]
    target=d.loc[a|b,cols].copy()
    out=train_only_schedule_bank(d.loc[a,cols],target)
    minute=d.loc[a|b,"localMinute"].to_numpy(dtype=float)
    require(np.isfinite(minute).all() and ((minute>=0)&(minute<1440)&(minute==np.floor(minute))).all(),"scheduled minute")
    out["bank_minute_sin"]=np.sin(2*np.pi*minute/1440)
    out["bank_minute_cos"]=np.cos(2*np.pi*minute/1440)
    require(out.index.equals(target.index) and len(out.columns)==18 and np.isfinite(out.to_numpy()).all(),"18 schedule-only features")
    return out

def encode(v,cat,cats):
    q=v.copy()
    for k in FIELDS:
        require(q[k].notna().all(),"schedule identity")
        q[k]=q[k].astype(str) if cat else pd.Categorical(q[k],categories=cats[k])
    return q

def replay(old,actual):
    require(actual["rows"]==old["rows"] and actual["positives"]==old["positives"]
      and all(abs(actual[k]-old[k])<1e-9 for k in ("brier","rocAuc","averagePrecision","ece")),"original metric replay")

def fold_run(d,x,fit,val,i,out,lz,cz,lp,cp,lroot,croot):
    out.mkdir();known=d[TARGET].notna().to_numpy();tr=fit&known;good=known[val];y=binary_labels(d.loc[tr,TARGET].to_numpy());yv=binary_labels(d.loc[val&known,TARGET].to_numpy())
    require(all(min(int(v.sum()),len(v)-int(v.sum()))>=100 for v in (y,yv)),"target support")
    key="fold"+str(i);lold=lroot["targetsByFold"][key][TARGET];cold=croot["targetsByFold"][key][TARGET]
    dates=d.loc[val,"date"].to_numpy();ids=d.loc[val,"identity"].to_numpy()
    labels=[None if pd.isna(v) else int(v) for v in d.loc[val,TARGET]]
    require(len(y)==lold["trainKnownRows"] and len(yv)==lold["validationKnownRows"] and len(labels)==lold["validationScheduledRows"],"matched population")
    bank=bank_features(d,fit,val);columns=list(FIELDS)+list(NET_FAA)
    # Never train a specialist on origin FAA, even if that source is present.
    peer=x.loc[fit|val,columns];rich=pd.concat([peer,bank],axis=1)
    require(peer.index.equals(bank.index) and rich.columns.is_unique and not set(FAA)&set(rich.columns),"origin exclusion")
    cats={k:sorted(d.loc[tr,k].unique().tolist()) for k in FIELDS}
    pred={s:{} for s in STATES}
    for name,mode,is_cat in ((BASE,"DROPOUT_FULL",False),("ORIGINAL_LGBM_PEER","PEER_SPECIALIST",False),("ORIGINAL_CATBOOST_DROPOUT","DROPOUT_FULL",True)):
        report=cold if is_cat else lold;rec=next(v for v in report["fits"] if v["candidate"]==mode)
        raw=(cz if is_cat else lz).read((cp if is_cat else lp)+f"{key}/{TARGET}/{mode}"+(".cbm" if is_cat else ".txt"))
        require(hashlib.sha256(raw).hexdigest()==rec["modelSha256"],"original native SHA")
        if is_cat:
            temp=out/"original-replay.cbm";temp.write_bytes(raw);model=CatBoostClassifier();model.load_model(str(temp));temp.unlink()
        else:model=Booster(model_str=raw.decode("utf8"))
        for s in STATES:
            q=encode(mask(x,s).loc[val,rec["features"]],is_cat,rec.get("trainCategories",{}))
            p=probability_vector(model.predict_proba(q,thread_count=2)[:,1] if is_cat else model.predict(q,num_threads=2))
            oldname={"ORIGINAL_LGBM_DROPOUT":"STANDARD_DROPOUT","ORIGINAL_LGBM_PEER":"FIXED_SOURCE_COMPATIBLE","ORIGINAL_CATBOOST_DROPOUT":"CATBOOST_DROPOUT"}[name]
            # The original compatible all-missing route is STATIC, not PEER.
            if name!="ORIGINAL_LGBM_PEER" or s=="ORIGIN_UNAVAILABLE":
                prior=cold["byScenario"][s] if is_cat else lold["byScenario"][s]
                replay(prior["metrics"][oldname],metrics(yv,p[good]))
                cap=evaluate_all_scheduled_review_budget(dates,ids,labels,{name:p})
                for k,v in cap["capacities"].items():
                    require(v["models"][name]==prior["capacity"]["capacities"][k]["models"][oldname],"original reviewer replay")
            pred[s][name]=p
    receipts=[]
    for name in NEW:
        cat=name.startswith("CATBOOST");full=rich if name.endswith("BANK") else peer
        q=encode(full,cat,cats);mdl=CatBoostClassifier(**CAT_PARAMS) if cat else LGBMClassifier(**PARAMS)
        start=time.perf_counter()
        if cat:mdl.fit(q.loc[d.index[tr]],y,cat_features=list(FIELDS))
        else:mdl.fit(q.loc[d.index[tr]],y,categorical_feature=list(FIELDS))
        sec=time.perf_counter()-start;path=out/(name+(".cbm" if cat else ".txt"))
        if cat:
            mdl.save_model(str(path));native=CatBoostClassifier();native.load_model(str(path))
        else:
            mdl.booster_.save_model(str(path));native=Booster(model_file=str(path))
        for s in STATES:
            ev=full.loc[d.index[val]].copy()
            if s=="ALL_FAA_UNAVAILABLE":ev.loc[:,list(NET_FAA)]=np.nan
            ev=encode(ev,cat,cats);p=mdl.predict_proba(ev)[:,1]
            q=native.predict_proba(ev,thread_count=2)[:,1] if cat else native.predict(ev,num_threads=2)
            require(np.allclose(p,q,rtol=0,atol=1e-10),"native replay")
            pred[s][name]=probability_vector(q)
        receipts.append({"candidate":name,"artifact":path.name,"modelSha256":sha_file(path),"fitRows":len(y),
          "fitEvents":int(y.sum()),"fitSeconds":sec,"lastFitDate":d.loc[tr,"date"].max(),"firstValidationDate":d.loc[val,"date"].min(),
          "features":list(full.columns),"nativeReloadParity":True,"bankFitScheduleRows":int(fit.sum()),
          "bankUsesValidationSchedulesOrLabels":False,"originFaaUsed":False})
        write(out/"partial-fits.json",receipts);print("ACTUAL_E09_CANCEL_BANK_FIT",i,name,len(y),sec,flush=True)
    result={}
    for s,v in pred.items():
        result[s]={"metrics":{k:metrics(yv,p[good]) for k,p in v.items()},
          "pairedMinusDropout":{k:paired_day_ci(dates[good],yv,v[BASE][good],p[good]) for k,p in v.items() if k!=BASE},
          "capacity":evaluate_all_scheduled_review_budget(dates,ids,labels,v)}
    report={"fold":i,"nativeFits":receipts,"validationScheduledRows":len(labels),"validationKnownRows":len(yv),"validationEvents":int(yv.sum()),"scenarios":result}
    write(out/"report.json",report);return report

def run(lgb,cat,out):
    require(inspect_archive(lgb)["actualNativeFits"]==20 and verify_weights(cat,lgb)["actualNativeFits"]==8,"original native archive admission")
    out.mkdir();src=verify();idx,_=original_faa_index(pd.read_parquet(src["events"]["path"]),pd.read_parquet(src["plans"]["path"]))
    with zipfile.ZipFile(lgb) as lz,zipfile.ZipFile(cat) as cz:
        lp,lroot=root(lz,SCHEMA);cp,croot=root(cz,"travnr-e06-2025-forward-catboost-v1")
        old=json.loads(lz.read(lp+"bts-receipts.json"))["records"];ds=[];fs=[];receipts=[];states={}
        for month in MONTHS:
            d,r=source_month(month);v,states[month]=source_vectors(d[["date","origin","localMinute"]],idx,month)
            ds.append(d);fs.append(v);receipts.append(r);write(out/"bts-receipts.json",receipts)
        d=pd.concat(ds,ignore_index=True);audit_target_nesting(d);x=pd.concat([d[list(FIELDS)],pd.concat(fs,ignore_index=True)],axis=1)
        folds=chronological_folds(d);eligibility=support(d,x,folds);original_match(d,receipts,states,eligibility,lroot,old)
        require(eligibility["passed"],"original fold support")
        result={str(i):fold_run(d,x,fit,val,i,out/("fold"+str(i)),lz,cz,lp,cp,lroot,croot) for i,(fit,val) in enumerate(folds,1)}
    report={"schema":"travnr-e09-origin-missing-cancel-bank-v1","status":"MATCHED_CANCELLATION_RANKING_RESEARCH","actualNativeFits":6,
      "sourceMonths":list(MONTHS),"bankFeatureCount":18,"folds":result,"sourceMasksAreHypothetical":True,"globallySealedHoldout":False,
      "originalSourceClocksVerified":False,"protectedMonthsOpened":False,"any2026Opened":False,"selectionPerformed":False,
      "calibrationPerformed":False,"promotionAllowed":False,"customerReady":False}
    write(out/"report.json",report)
    print("E09_CANCEL_BANK_RESULT",json.dumps({k:{s:{"brier":{n:m["brier"] for n,m in v["metrics"].items()},
        "capture10":{n:m["caughtKnownEvents"] for n,m in v["capacity"]["capacities"]["0.1"]["models"].items()}} for s,v in f["scenarios"].items()} for k,f in result.items()},allow_nan=False),flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser()
    for k in ("lgb","cat","out"):p.add_argument(k,type=Path)
    a=p.parse_args();run(a.lgb,a.cat,a.out)
