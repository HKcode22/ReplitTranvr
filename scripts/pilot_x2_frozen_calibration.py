#!/usr/bin/env python3
"""X2: archived early CatBoost calibration challenger; zero base model fits.
Fixed May–June 2025 calibration, July–August descriptive evaluation. No selection.
"""
import argparse,json,zipfile,tempfile
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np,pandas as pd
from scipy.special import expit
from scipy.optimize import minimize
from sklearn.isotonic import IsotonicRegression
from catboost import CatBoostClassifier
from pilot_e07_early_ensemble_calibration import roles,apply,MONTHS,CAL_MONTHS,require,MIN_CLASS
from pilot_e07_early_individual_catboost import encode,validate_recipe,MODES,STATES
from pilot_e05_full_year_faa_robustness import (source_month,source_vectors,verify,original_faa_index,mask,FIELDS,FAA,NET_FAA,TARGETS,binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget,write,sha_file)
from audit_pilot_e07_early_individual_catboost import audit
from audit_pilot_e05_2025_forward_archive import SCHEMA
from audit_pilot_e06_forward_catboost_archive import root
from pilot_e04_full_year_rich import audit_target_nesting
from compare_family_catboost import probability_vector
from datetime import date

def design(p):
    p=np.clip(probability_vector(p),1e-6,1-1e-6)
    return np.column_stack([np.log(p),-np.log1p(-p),np.ones(len(p))])

def fit_challengers(p,y,dates):
    p=probability_vector(p);y=binary_labels(y);d=np.asarray(dates,dtype=str)
    require(p.shape==y.shape==d.shape and all(date.fromisoformat(v).isoformat()==v and v[:7] in CAL_MONTHS for v in d) and min(int(y.sum()),len(y)-int(y.sum()))>=MIN_CLASS,"fixed May–June only class support")
    x=design(p);initial=np.array([1.,1.,0.]);lam=.002
    def objective(t):
        eta=x@t
        return float(np.mean(np.logaddexp(0.,eta)-y*eta)+lam*np.sum((t-initial)**2)),x.T@(expit(eta)-y)/len(y)+2*lam*(t-initial)
    fit=minimize(objective,initial,jac=True,method="L-BFGS-B",bounds=[(.01,8.),(.01,8.),(-12.,12.)],options={"maxiter":300,"ftol":1e-12,"gtol":1e-8})
    require(fit.success and np.isfinite(fit.x).all(),"monotone beta convergence")
    iso=IsotonicRegression(increasing=True,out_of_bounds="clip").fit(p,y)
    return {"beta":fit.x.tolist(),"isotonicX":iso.X_thresholds_.tolist(),"isotonicY":iso.y_thresholds_.tolist(),"calibrationRows":len(y),"calibrationEvents":int(y.sum()),"firstDate":min(d),"lastDate":max(d),"evaluationLabelsUsed":False}

def apply_challengers(p,m):
    p=probability_vector(p);a=np.asarray(m["beta"]);x=np.asarray(m["isotonicX"]);y=np.asarray(m["isotonicY"])
    require(m["evaluationLabelsUsed"] is False and "2025-05-01"<=m["firstDate"]<=m["lastDate"]<="2025-06-30","calibration role")
    require(a.shape==(3,) and np.isfinite(a).all() and np.all((a[:2]>=.01)&(a[:2]<=8)) and abs(a[2])<=12,"beta coefficients")
    require(x.ndim==y.ndim==1 and x.shape==y.shape and len(x)>=1 and np.isfinite(x).all() and np.isfinite(y).all() and np.all((x>=0)&(x<=1)) and np.all((y>=0)&(y<=1)) and np.all(np.diff(x)>0) and np.all(np.diff(y)>=0),"monotone isotonic knots")
    return {"BETA":probability_vector(expit(design(p)@a)),"ISOTONIC":probability_vector(np.interp(p,x,y))}

def evaluate_target(d,x,scope,target,report,archive,prefix):
    tr,ca,ev=scope;known=d[target].notna().to_numpy();c=ca&known;e=ev&known
    yc=binary_labels(d.loc[c,target].to_numpy());ye=binary_labels(d.loc[e,target].to_numpy())
    require(min(int(ye.sum()),len(ye)-int(ye.sum()))>=MIN_CLASS,"evaluation support")
    dates=d.loc[ev,"date"].to_numpy();ids=d.loc[ev,"identity"].to_numpy();good=known[ev]
    labels=[None if pd.isna(v) else int(v) for v in d.loc[ev,target]]
    r=report["targets"][target];result={}
    with tempfile.TemporaryDirectory() as tmp,zipfile.ZipFile(archive) as z:
        for mode in MODES:
            receipt=next(v for v in r["nativeFits"] if v["mode"]==mode);cols=receipt["features"]
            validate_recipe(mode,cols)
            path=Path(tmp)/(mode+".cbm");path.write_bytes(z.read(prefix+target+"/"+mode+".cbm"))
            require(sha_file(path)==receipt["sha256"],"frozen native digest")
            native=CatBoostClassifier();native.load_model(str(path))
            require(native.feature_names_==cols,"native feature order")
            result[mode]={}
            for state in STATES:
                frame=encode(mask(x,state)[cols]);p=probability_vector(native.predict_proba(frame.loc[ca|ev],thread_count=2)[:,1])
                pc=p[:int(ca.sum())];pv=p[int(ca.sum()):]
                old=r["maps"][mode][state];base=apply(pv,old,"PLATT")
                raw_metrics=metrics(ye,pv[good]);base_metrics=metrics(ye,base[good])
                for k in ("brier","rocAuc","logLoss"):
                    require(abs(raw_metrics[k]-r["scores"][state]["metrics"][mode+"_RAW"][k])<1e-8 and abs(base_metrics[k]-r["scores"][state]["metrics"][mode+"_PLATT"][k])<1e-8,"original native and Platt score replay parity")
                m=fit_challengers(pc[known[ca]],yc,d.loc[c,"date"].to_numpy())
                candidates={"RAW":pv,"PLATT":base,**apply_challengers(pv,m)}
                result[mode][state]={"maps":m,"metrics":{k:metrics(ye,v[good]) for k,v in candidates.items()},"pairedMinusPlatt":{k:paired_day_ci(dates[good],ye,base[good],candidates[k][good]) for k in ("BETA","ISOTONIC")},"capacity":evaluate_all_scheduled_review_budget(dates,ids,labels,candidates),"modelSha256":receipt["sha256"],"originalReplayVerified":True}
    return result

def run(archive,original,out):
    audit(archive,original)
    with zipfile.ZipFile(archive) as z:
        prefix,report=root(z,"travnr-e07-early-individual-catboost-v1")
        expected=json.loads(z.read(prefix+"bts-receipts.json"))
    with zipfile.ZipFile(original) as z:
        _,orig=root(z,SCHEMA)
    out.mkdir();src=verify();idx,_=original_faa_index(pd.read_parquet(src["events"]["path"]),pd.read_parquet(src["plans"]["path"]))
    ds=[];xs=[];receipts=[]
    require(len(expected)==len(MONTHS),"complete original receipts")
    for month,old in zip(MONTHS,expected):
        d,rec=source_month(month);x,state=source_vectors(d[["date","origin","localMinute"]],idx,month)
        require(all(rec[k]==old[k] for k in ("month","sourceSha256","privateCohortSha256","selectedSixHubSchedules","rawRows","sourceSelectionUsesLabels")) and state==orig["sourceStatusByMonth"][month],"monthly source parity")
        ds.append(d);xs.append(x);receipts.append(rec);write(out/"bts-receipts.json",receipts)
    d=pd.concat(ds,ignore_index=True);audit_target_nesting(d);scope=roles(d)
    x=pd.concat([d[list(FIELDS)],pd.concat(xs,ignore_index=True)],axis=1)
    require(list(x.columns)==list(FIELDS)+list(FAA)+list(NET_FAA) and x.index.equals(d.index),"feature alignment")
    require([int(v.sum()) for v in scope]==report["scheduledRoleRows"],"exact original role census")
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={t:pool.submit(evaluate_target,d,x,scope,t,report,archive,prefix) for t in TARGETS}
        targets={t:j.result() for t,j in jobs.items()}
    result={"schema":"travnr-x2-frozen-beta-isotonic-v1","status":"EXPOSED_HISTORICAL_CALIBRATION_RESEARCH","sourceRun":52710139409,"baseFitMonths":list(MONTHS[:4]),"calibrationMonths":list(CAL_MONTHS),"evaluationMonths":list(MONTHS[6:]),"scheduledRoleRows":[int(v.sum()) for v in scope],"baseModelFits":0,"archivedNativeModelsReplayed":4,"newBetaFits":8,"newIsotonicFits":8,"targets":targets,"evaluationLabelsUsedForCalibration":False,"selectionPerformed":False,"protectedMonthsOpened":False,"originalSourceClocksVerified":False,"customerReady":False,"promotionAllowed":False}
    write(out/"report.json",result)
    print("X2_FROZEN_CALIBRATION_COMPLETE",json.dumps({t:{m:{s:{k:v["brier"] for k,v in q["metrics"].items()} for s,q in a.items()} for m,a in b.items()} for t,b in targets.items()},allow_nan=False),flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("original",type=Path);p.add_argument("out",type=Path);a=p.parse_args();run(a.archive,a.original,a.out)
