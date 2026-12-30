#!/usr/bin/env python3
"""Four early native fits; strictly later calibration, then exposed historical diagnosis."""
import argparse,json,time,zipfile
from datetime import date
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np,pandas as pd
from scipy.special import expit,logit
from scipy.optimize import minimize
from lightgbm import LGBMClassifier,Booster
from catboost import CatBoostClassifier
from pilot_e05_full_year_faa_robustness import (source_month,source_vectors,verify,original_faa_index,
    training_view,mask,FIELDS,FAA,NET_FAA,TARGETS,PARAMS,SCENARIOS,binary_labels,metrics,calibrate,
    paired_day_ci,evaluate_all_scheduled_review_budget,write,sha_file)
from pilot_e06_forward_catboost_faa import CAT_PARAMS,mean_probability
from audit_pilot_e05_2025_forward_archive import inspect_archive,SCHEMA
from audit_pilot_e06_forward_catboost_archive import root
from pilot_e04_full_year_rich import audit_target_nesting
from compare_family_catboost import probability_vector

MONTHS=tuple(f"2025-{m:02d}" for m in range(1,9))
CAL_MONTHS=("2025-05","2025-06")
MIN_CLASS=100
LAMBDA=.002
def require(ok,msg):
    if not ok:raise ValueError("E07_EARLY_ENSEMBLE_REFUSED: "+msg)

def roles(d):
    require(d.index.is_unique and d.identity.is_unique and d.split.eq("train").all()
            and d.date.map(lambda v:isinstance(v,str) and date.fromisoformat(v).isoformat()==v).all(),"source identity/date")
    m=d.date.str[:7];require(set(m)==set(MONTHS),"exact eight months, no later outcome access")
    tr=m.le("2025-04").to_numpy();ca=m.isin(CAL_MONTHS).to_numpy();ev=m.isin(MONTHS[6:]).to_numpy()
    require(np.all(tr.astype(int)+ca.astype(int)+ev.astype(int)==1)
            and d.loc[tr,"date"].max()<d.loc[ca,"date"].min()
            and d.loc[ca,"date"].max()<d.loc[ev,"date"].min(),"disjoint chronological roles")
    return tr,ca,ev

def fit_maps(p,y,dates):
    p=probability_vector(p);y=binary_labels(y);d=np.asarray(dates,dtype=str)
    require(p.shape==y.shape==d.shape and all(str(v)[:7] in CAL_MONTHS and date.fromisoformat(v).isoformat()==v for v in d)
            and min(int(y.sum()),len(y)-int(y.sum()))>=MIN_CLASS,"May–June only calibration class support")
    _,shift=calibrate(p,y,p)
    z=logit(np.clip(p,1e-6,1-1e-6));x=np.column_stack([z,np.ones(len(z))]);initial=np.array([1.,0.])
    def objective(t):
        eta=x@t;res=expit(eta)-y
        return float(np.mean(np.logaddexp(0.,eta)-y*eta)+LAMBDA*np.sum((t-initial)**2)),x.T@res/len(y)+2*LAMBDA*(t-initial)
    fit=minimize(objective,initial,jac=True,method="L-BFGS-B",bounds=[(.1,5.),(-12.,12.)],options={"maxiter":250,"ftol":1e-12,"gtol":1e-8})
    require(fit.success and np.isfinite(fit.x).all() and np.isfinite(shift) and abs(shift)<=20,"bounded calibration convergence")
    return {"intercept":float(shift),"platt":[float(v) for v in fit.x],"knownRows":len(y),"events":int(y.sum()),
      "firstDate":min(d),"lastDate":max(d),"fitOnlyMayJune2025":True,"evaluationLabelsUsed":False}

def apply(p,m,kind):
    z=logit(np.clip(probability_vector(p),1e-6,1-1e-6))
    require(m["fitOnlyMayJune2025"] is True and m["evaluationLabelsUsed"] is False and
            m["firstDate"]>="2025-05-01" and m["lastDate"]<="2025-06-30","frozen calibration role")
    if kind=="INTERCEPT":
        shift=m["intercept"];require(np.isfinite(shift) and abs(shift)<=20,"valid intercept");return expit(z+shift)
    require(kind=="PLATT" and len(m["platt"])==2,"valid family")
    a,b=m["platt"];require(np.isfinite(a) and np.isfinite(b) and .1<=a<=5 and -12<=b<=12,"monotone map")
    return expit(a*z+b)

def train_target(d,x,scope,target,out):
    out.mkdir();tr,ca,ev=scope;known=d[target].notna().to_numpy();t=tr&known;c=ca&known;e=ev&known
    yt=binary_labels(d.loc[t,target].to_numpy());yc=binary_labels(d.loc[c,target].to_numpy());ye=binary_labels(d.loc[e,target].to_numpy())
    require(all(min(int(y.sum()),len(y)-int(y.sum()))>=MIN_CLASS for y in (yt,yc,ye)),"target class support before fit")
    raw,census=training_view(x,d[["date","origin"]],t,"DROPOUT_FULL")
    cats={k:sorted(raw.loc[t,k].unique().tolist()) for k in FIELDS}
    def encode(v,cat):
        q=v.copy()
        for k in FIELDS:
            require(q[k].notna().all(),"static categorical support")
            q[k]=q[k].astype(str) if cat else pd.Categorical(q[k],categories=cats[k])
        return q
    preds={};receipts=[]
    for kind in ("LIGHTGBM","CATBOOST"):
        cat=kind=="CATBOOST";model=CatBoostClassifier(**CAT_PARAMS) if cat else LGBMClassifier(**PARAMS)
        v=encode(raw,cat);start=time.perf_counter()
        if cat:model.fit(v.loc[t],yt,cat_features=list(FIELDS))
        else:model.fit(v.loc[t],yt,categorical_feature=list(FIELDS))
        sec=time.perf_counter()-start;path=out/(kind+(".cbm" if cat else ".txt"))
        if cat:
            model.save_model(str(path));native=CatBoostClassifier();native.load_model(str(path))
        else:
            model.booster_.save_model(str(path));native=Booster(model_file=str(path))
        preds[kind]={}
        for s in SCENARIOS:
            vv=encode(mask(x,s)[list(raw.columns)],cat);a=vv.loc[ca|ev]
            p=model.predict_proba(a)[:,1]
            q=native.predict_proba(a,thread_count=2)[:,1] if cat else native.predict(a,num_threads=2)
            require(np.allclose(p,q,rtol=0,atol=1e-10),"native reload parity")
            p=probability_vector(q);preds[kind][s]=(p[:int(ca.sum())],p[int(ca.sum()):])
        receipts.append({"algorithm":kind,"fitRows":len(yt),"fitEvents":int(yt.sum()),"firstFitDate":d.loc[t,"date"].min(),
          "lastFitDate":d.loc[t,"date"].max(),"fitSeconds":sec,"artifact":path.name,"sha256":sha_file(path),
          "nativeReloadParity":True,"trainOutageCensus":census,"features":list(raw.columns),"trainCategories":cats})
        write(out/"partial-native-fits.json",receipts)
        print("ACTUAL_E07_EARLY_BASE_FIT",target,kind,len(yt),sec,flush=True)
    ck=known[ca];ek=known[ev];dates=d.loc[ev,"date"].to_numpy();ids=d.loc[ev,"identity"].to_numpy()
    labels=[None if pd.isna(z) else int(z) for z in d.loc[ev,target]]
    maps={};scores={}
    for s in SCENARIOS:
        pc=mean_probability(preds["LIGHTGBM"][s][0],preds["CATBOOST"][s][0])
        maps[s]=fit_maps(pc[ck],yc,d.loc[c,"date"].to_numpy())
    for s in SCENARIOS:
        l=preds["LIGHTGBM"][s][1];cat=preds["CATBOOST"][s][1];m=mean_probability(l,cat)
        candidates={"LIGHTGBM_RAW":l,"CATBOOST_RAW":cat,"MEAN_RAW":m,
          "MEAN_GLOBAL_INTERCEPT":apply(m,maps["NOMINAL"],"INTERCEPT"),
          "MEAN_SCENARIO_INTERCEPT":apply(m,maps[s],"INTERCEPT"),
          "MEAN_SCENARIO_PLATT":apply(m,maps[s],"PLATT")}
        scores[s]={"metrics":{k:metrics(ye,v[ek]) for k,v in candidates.items()},
          "pairedMinusRawMean":{k:paired_day_ci(dates[ek],ye,m[ek],v[ek]) for k,v in candidates.items() if k!="MEAN_RAW"},
          "capacity":evaluate_all_scheduled_review_budget(dates,ids,labels,candidates)}
    report={"target":target,"nativeFits":receipts,"calibrationMaps":maps,"actualBaseFitCount":2,
      "actualPlattFitCount":4,"actualInterceptMapCount":4,"evaluationScheduledRows":int(ev.sum()),
      "evaluationKnownRows":len(ye),"evaluationEvents":int(ye.sum()),"scores":scores,
      "calibrationUsesEvaluationLabels":False,"selectionPerformed":False}
    write(out/"report.json",report);return report

def run(source,out):
    audit=inspect_archive(source);require(audit["actualNativeFits"]==20,"original source admission")
    with zipfile.ZipFile(source) as z:
        prefix,orig=root(z,SCHEMA);expected=json.loads(z.read(prefix+"bts-receipts.json"))["records"]
    out.mkdir();src=verify();idx,_=original_faa_index(pd.read_parquet(src["events"]["path"]),pd.read_parquet(src["plans"]["path"]))
    rows=[];fs=[];receipts=[];states={}
    for month,old in zip(MONTHS,expected):
        d,rec=source_month(month);x,states[month]=source_vectors(d[["date","origin","localMinute"]],idx,month)
        require(all(rec[k]==old[k] for k in ("month","sourceSha256","privateCohortSha256","selectedSixHubSchedules","rawRows","sourceSelectionUsesLabels"))
          and states[month]==orig["sourceStatusByMonth"][month],"original monthly source parity")
        rows.append(d);fs.append(x);receipts.append(rec);write(out/"bts-receipts.json",receipts)
    d=pd.concat(rows,ignore_index=True);audit_target_nesting(d);scope=roles(d)
    x=pd.concat([d[list(FIELDS)],pd.concat(fs,ignore_index=True)],axis=1)
    require(list(x.columns)==list(FIELDS)+list(FAA)+list(NET_FAA) and x.index.equals(d.index),"exact feature alignment")
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={t:pool.submit(train_target,d,x,scope,t,out/t) for t in TARGETS};result={t:j.result() for t,j in jobs.items()}
    report={"schema":"travnr-e07-early-ensemble-calibration-v1","status":"EARLY_CHRONOLOGICAL_CALIBRATION_RESEARCH",
      "baseFitMonths":list(MONTHS[:4]),"calibrationMonths":list(CAL_MONTHS),"evaluationMonths":list(MONTHS[6:]),
      "scheduledRoleRows":[int(v.sum()) for v in scope],"actualBaseFitCount":4,"actualPlattFitCount":8,"actualInterceptMapCount":8,
      "fixedEnsembleWeight":.5,"targets":result,"sourceMasksAreHypothetical":True,"globallySealedHoldout":False,
      "originalSourceClocksVerified":False,"protectedMonthsOpened":False,"any2026Opened":False,
      "calibrationUsesEvaluationLabels":False,"selectionPerformed":False,"promotionAllowed":False,"customerReady":False}
    write(out/"report.json",report)
    print("E07_EARLY_CALIBRATION_COMPLETED",json.dumps({"baseFits":4,"plattFits":8,"interceptMaps":8,"roleRows":report["scheduledRoleRows"]},allow_nan=False),flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("source",type=Path);p.add_argument("out",type=Path);a=p.parse_args();run(a.source,a.out)
