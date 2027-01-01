#!/usr/bin/env python3
"""X6: matched daily ranking versus binary objectives, 2025 exposed research only."""
import argparse,json,time,zipfile
from pathlib import Path
import numpy as np,pandas as pd
from scipy.special import expit,logit
from scipy.optimize import minimize
from lightgbm import LGBMClassifier,LGBMRanker,Booster
from catboost import CatBoostClassifier,CatBoostRanker,Pool
from pilot_e07_early_ensemble_calibration import roles,MONTHS,CAL_MONTHS,MIN_CLASS
from pilot_e05_full_year_faa_robustness import (source_month,source_vectors,verify,original_faa_index,training_view,mask,FIELDS,FAA,NET_FAA,TARGETS,PARAMS,SCENARIOS,binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget,write,sha_file)
from pilot_e06_forward_catboost_faa import CAT_PARAMS
from audit_pilot_e05_2025_forward_archive import inspect_archive,SCHEMA
from audit_pilot_e06_forward_catboost_archive import root
from pilot_e04_full_year_rich import audit_target_nesting
from compare_family_catboost import probability_vector
from datetime import date
DIGEST="97e05c43ecd4a4cfc94d7fcb1532b48fb255ddd982bd4cf4f788150cb675689f"
KINDS=("LGBM_BINARY","LGBM_RANK","CAT_BINARY","CAT_RANK")
def require(ok,msg):
    if not ok:raise ValueError("X6_DAILY_RANK_REFUSED: "+msg)
def grouped_fit_rows(d,fit):
    require(np.asarray(fit).shape==(len(d),) and d.index.is_unique and d.identity.is_unique,"unique aligned fit scope")
    v=d.loc[fit,["date","identity"]].sort_values(["date","identity"],kind="stable")
    require(len(v)>0 and v.date.map(lambda x:date.fromisoformat(x).isoformat()==x and x[:7] in MONTHS[:4]).all(),"fit dates January to April 2025 only")
    groups=v.groupby("date",sort=False).size().to_numpy(dtype=int)
    require(groups.sum()==len(v) and (groups>0).all(),"contiguous groups")
    return v.index,groups,v.date.to_numpy()
def fit_monotone(scores,y,dates):
    p=np.asarray(scores,dtype=float);y=binary_labels(y);d=np.asarray(dates,dtype=str)
    require(p.shape==y.shape==d.shape and np.isfinite(p).all() and all(date.fromisoformat(v).isoformat()==v and v[:7] in CAL_MONTHS for v in d) and min(int(y.sum()),len(y)-int(y.sum()))>=MIN_CLASS,"May-June calibration scope")
    center=float(p.mean());scale=float(p.std());require(scale>1e-10,"nonconstant calibration score")
    z=(p-center)/scale;X=np.column_stack([z,np.ones(len(z))]);prior=np.array([1.,float(logit(y.mean()))]);lam=.002
    def objective(t):
        eta=X@t
        return float(np.mean(np.logaddexp(0.,eta)-y*eta)+lam*np.sum((t-prior)**2)),X.T@(expit(eta)-y)/len(y)+2*lam*(t-prior)
    fit=minimize(objective,prior,jac=True,method="L-BFGS-B",bounds=[(.0001,12.),(-20.,20.)],options={"maxiter":300,"ftol":1e-12})
    require(fit.success and np.isfinite(fit.x).all(),"calibration convergence")
    return {"mean":center,"std":scale,"slope":float(fit.x[0]),"intercept":float(fit.x[1]),"knownRows":len(y),"events":int(y.sum()),"firstDate":min(d),"lastDate":max(d),"evaluationLabelsUsed":False}
def apply_map(scores,m):
    p=np.asarray(scores,dtype=float)
    require(p.ndim==1 and np.isfinite(p).all() and m["evaluationLabelsUsed"] is False and "2025-05-01"<=m["firstDate"]<=m["lastDate"]<="2025-06-30" and np.isfinite([m[k] for k in ("mean","std","slope","intercept")]).all() and m["std"]>0 and .0001<=m["slope"]<=12 and abs(m["intercept"])<=20,"bounded frozen monotone map")
    return probability_vector(expit(m["slope"]*(p-m["mean"])/m["std"]+m["intercept"]))
def encoded(frame,cat,categories):
    q=frame.copy()
    for k in FIELDS:
        require(q[k].notna().all(),"schedule category")
        q[k]=q[k].astype(str) if cat else pd.Categorical(q[k],categories=categories[k])
    return q
def scores(model,frame,cat,rank):
    if cat and rank:return np.asarray(model.predict(frame,thread_count=2),dtype=float)  # CatBoostRanker.predict has no prediction_type; it returns raw scores
    if cat:return np.asarray(model.predict(frame,prediction_type="RawFormulaVal",thread_count=2),dtype=float)
    if isinstance(model,Booster):return np.asarray(model.predict(frame,raw_score=True,num_threads=2),dtype=float)
    return np.asarray(model.predict(frame,raw_score=True),dtype=float)
def train(d,x,target,out):
    tr,ca,ev=roles(d);known=d[target].notna().to_numpy();fit=tr&known;c=ca&known;e=ev&known
    y=binary_labels(d.loc[fit,target].to_numpy());yc=binary_labels(d.loc[c,target].to_numpy());ye=binary_labels(d.loc[e,target].to_numpy())
    require(all(min(int(v.sum()),len(v)-int(v.sum()))>=MIN_CLASS for v in (y,yc,ye)),"class support")
    ix,groups,group_ids=grouped_fit_rows(d,fit);ys=binary_labels(d.loc[ix,target].to_numpy())
    cats={k:sorted(d.loc[fit,k].unique().tolist()) for k in FIELDS}
    raw,census=training_view(x,d[["date","origin"]],fit,"DROPOUT_FULL");cols=list(raw.columns)
    preds={s:{} for s in SCENARIOS};receipts=[]
    for kind in KINDS:
        cat=kind.startswith("CAT");rank=kind.endswith("RANK")
        frame=encoded(raw,cat,cats).loc[ix]
        if cat:
            params=dict(CAT_PARAMS)
            if rank:params["loss_function"]="YetiRank";model=CatBoostRanker(**params)
            else:model=CatBoostClassifier(**params)
        else:
            params=dict(PARAMS)
            if rank:params.update(objective="lambdarank",lambdarank_truncation_level=50,label_gain=[0,1]);model=LGBMRanker(**params)
            else:model=LGBMClassifier(**params)
        start=time.perf_counter()
        if cat and rank:model.fit(Pool(frame,ys,group_id=group_ids,cat_features=list(FIELDS)))
        elif cat:model.fit(frame,ys,cat_features=list(FIELDS))
        elif rank:model.fit(frame,ys,group=groups,categorical_feature=list(FIELDS))
        else:model.fit(frame,ys,categorical_feature=list(FIELDS))
        seconds=time.perf_counter()-start;path=out/(kind+(".cbm" if cat else ".txt"))
        if cat:
            model.save_model(str(path));native=CatBoostRanker() if rank else CatBoostClassifier();native.load_model(str(path))
        else:
            model.booster_.save_model(str(path));native=Booster(model_file=str(path))
        maps={}
        for state in SCENARIOS:
            v=encoded(mask(x,state)[cols],cat,cats).loc[ca|ev]
            a=scores(model,v,cat,rank);b=scores(native,v,cat,rank)
            require(a.shape==b.shape==(int(ca.sum()+ev.sum()),) and np.isfinite(a).all() and np.allclose(a,b,rtol=0,atol=1e-9),"native raw score parity")
            pc=b[:int(ca.sum())];pv=b[int(ca.sum()):]
            m=fit_monotone(pc[known[ca]],yc,d.loc[c,"date"].to_numpy());maps[state]=m
            preds[state][kind]=apply_map(pv,m)
            if not rank:preds[state][kind+"_RAW"]=probability_vector(expit(pv))
        rec={"candidate":kind,"nativeObjective":params.get("loss_function",params.get("objective","binary")),"artifact":path.name,"sha256":sha_file(path),"fitRows":len(ys),"fitEvents":int(ys.sum()),"fitSeconds":seconds,"firstFitDate":d.loc[ix,"date"].min(),"lastFitDate":d.loc[ix,"date"].max(),"trainingDayGroups":len(groups),"ranker":rank,"features":cols,"trainingCategories":cats,"trainOutageCensus":census,"nativeReloadParity":True,"maps":maps}
        receipts.append(rec);write(out/"partial-fits.json",receipts);print("ACTUAL_X6_NATIVE_FIT",target,kind,len(ys),seconds,flush=True)
    labels=[None if pd.isna(z) else int(z) for z in d.loc[ev,target]]
    dates=d.loc[ev,"date"].to_numpy();ids=d.loc[ev,"identity"].to_numpy();good=known[ev]
    results={}
    for state,v in preds.items():
        results[state]={"metrics":{k:metrics(ye,p[good]) for k,p in v.items()},
          "pairedRankMinusBinary":{a:paired_day_ci(dates[good],ye,v[a+"_BINARY"][good],v[a+"_RANK"][good]) for a in ("LGBM","CAT")},
          "allScheduledCapacity":evaluate_all_scheduled_review_budget(dates,ids,labels,v)}
    return {"target":target,"fits":receipts,"fitScheduledRows":int(tr.sum()),"calibrationScheduledRows":int(ca.sum()),"evaluationScheduledRows":int(ev.sum()),"evaluationKnownRows":len(ye),"evaluationEvents":int(ye.sum()),"scenarios":results}
def run(original,target,out):
    require(target in TARGETS and sha_file(original)==DIGEST and inspect_archive(original)["actualNativeFits"]==20,"pinned source admission")
    with zipfile.ZipFile(original) as z:
        p,r=root(z,SCHEMA);old=json.loads(z.read(p+"bts-receipts.json"))["records"]
    out.mkdir();src=verify();idx,_=original_faa_index(pd.read_parquet(src["events"]["path"]),pd.read_parquet(src["plans"]["path"]))
    ds=[];xs=[];receipts=[]
    for month,prior in zip(MONTHS,old):
        d,rec=source_month(month);v,st=source_vectors(d[["date","origin","localMinute"]],idx,month)
        require(all(rec[k]==prior[k] for k in ("month","sourceSha256","privateCohortSha256","selectedSixHubSchedules","rawRows","sourceSelectionUsesLabels")) and st==r["sourceStatusByMonth"][month],"exact original monthly source")
        ds.append(d);xs.append(v);receipts.append(rec);write(out/"bts-receipts.json",receipts)
    d=pd.concat(ds,ignore_index=True);audit_target_nesting(d);x=pd.concat([d[list(FIELDS)],pd.concat(xs,ignore_index=True)],axis=1)
    require(x.index.equals(d.index) and list(x.columns)==list(FIELDS)+list(FAA)+list(NET_FAA),"exact feature alignment")
    result=train(d,x,target,out)
    report={"schema":"travnr-x6-daily-ranking-v1","status":"EXPOSED_HISTORICAL_RANKING_RESEARCH","actualNativeFits":len(result["fits"]),"actualCalibrationMaps":sum(len(v["maps"]) for v in result["fits"]),"baseFitMonths":list(MONTHS[:4]),"calibrationMonths":list(CAL_MONTHS),"evaluationMonths":list(MONTHS[6:]),"sourceMasksAreHypothetical":True,"originalSourceClocksVerified":False,"protectedMonthsOpened":False,"selectionPerformed":False,"customerReady":False,"promotionAllowed":False,**result}
    write(out/"report.json",report)
    print("X6_DAILY_RANK_COMPLETE",json.dumps({s:{"brier":{k:m["brier"] for k,m in q["metrics"].items()},"capture10":{k:m["caughtKnownEvents"] for k,m in q["allScheduledCapacity"]["capacities"]["0.1"]["models"].items()}} for s,q in report["scenarios"].items()},allow_nan=False),flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("target",choices=TARGETS);p.add_argument("out",type=Path);a=p.parse_args();run(a.archive,a.target,a.out)
