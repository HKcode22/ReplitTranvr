#!/usr/bin/env python3
"""X7 balanced counterfactual FAA-mask training; historical research only."""
import argparse,json,zipfile,tempfile,time
from pathlib import Path
import numpy as np,pandas as pd
from scipy.special import expit
from lightgbm import LGBMClassifier,Booster
from catboost import CatBoostClassifier
from pilot_x6_daily_ranking import (DIGEST,roles,MONTHS,CAL_MONTHS,MIN_CLASS,require,fit_monotone,apply_map,encoded,scores,source_month,source_vectors,verify,original_faa_index,mask,FIELDS,FAA,NET_FAA,TARGETS,PARAMS,SCENARIOS,binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget,write,sha_file,CAT_PARAMS,root,SCHEMA,audit_target_nesting)
from audit_pilot_e07_early_ensemble_calibration import audit,ROWS
EARLY_DIGEST="be67f30aafcc5aa3eb5531b6c417d4f4d44c994ea2c82a89e028d16d68cff99d"
def augment(x,fit,labels):
    fit=np.asarray(fit);y=binary_labels(labels)
    require(fit.dtype==bool and fit.shape==(len(x),) and fit.sum()==len(y),"aligned known fit rows")
    # Four views of each original fit identity; weight totals one per identity.
    views=[mask(x,s).loc[fit].copy() for s in SCENARIOS]
    q=pd.concat(views,ignore_index=True);yy=np.tile(y,4);weights=np.full(len(yy),.25)
    require(len(q)==4*len(y) and weights.sum()==len(y),"view and effective weight conservation")
    return q,yy,weights
def target_run(d,x,target,out,z,prefix,old):
    tr,ca,ev=roles(d);known=d[target].notna().to_numpy();fit=tr&known;c=ca&known;e=ev&known
    y=binary_labels(d.loc[fit,target].to_numpy());yc=binary_labels(d.loc[c,target].to_numpy());ye=binary_labels(d.loc[e,target].to_numpy())
    require(all(min(int(v.sum()),len(v)-int(v.sum()))>=MIN_CLASS for v in (y,yc,ye)),"target support")
    require(old["fitScheduledRows"]==int(tr.sum()) if "fitScheduledRows" in old else int(tr.sum())==ROWS[0],"fit schedule support")
    q,yy,w=augment(x,fit,y);preds={s:{} for s in SCENARIOS};receipts=[]
    for algo in ("LIGHTGBM","CATBOOST"):
        cat=algo=="CATBOOST";rec=next(v for v in old["nativeFits"] if v["algorithm"]==algo);cols=rec["features"];cats=rec["trainCategories"]
        require(cols==list(x.columns) and rec["fitRows"]==len(y) and rec["fitEvents"]==int(y.sum()) and rec["lastFitDate"]<="2025-04-30","matched earlier base fit")
        raw=z.read(prefix+target+"/"+rec["artifact"])
        with tempfile.TemporaryDirectory() as td:
            orig=Path(td)/rec["artifact"];orig.write_bytes(raw);require(sha_file(orig)==rec["sha256"],"frozen baseline native SHA")
            if cat:base=CatBoostClassifier();base.load_model(str(orig))
            else:base=Booster(model_file=str(orig))
            model=CatBoostClassifier(**CAT_PARAMS) if cat else LGBMClassifier(**PARAMS)
            frame=encoded(q,cat,cats);start=time.perf_counter()
            if cat:model.fit(frame,yy,sample_weight=w,cat_features=list(FIELDS))
            else:model.fit(frame,yy,sample_weight=w,categorical_feature=list(FIELDS))
            seconds=time.perf_counter()-start;path=out/(algo+("_AUG.cbm" if cat else "_AUG.txt"))
            if cat:model.save_model(str(path));native=CatBoostClassifier();native.load_model(str(path))
            else:model.booster_.save_model(str(path));native=Booster(model_file=str(path))
            maps={}
            for state in SCENARIOS:
                v=encoded(mask(x,state)[cols],cat,cats).loc[ca|ev]
                b=scores(base,v,cat,False);a=scores(model,v,cat,False);aa=scores(native,v,cat,False)
                require(a.shape==aa.shape==b.shape==(int(ca.sum()+ev.sum()),) and np.allclose(a,aa,rtol=0,atol=1e-9),"native parity")
                csize=int(ca.sum());rawb=expit(b[csize:]);rawa=expit(aa[csize:])
                prior=old["scores"][state]["metrics"][algo+"_RAW"]
                actual=metrics(ye,rawb[known[ev]])
                require(all(abs(actual[k]-prior[k])<1e-8 for k in ("brier","rocAuc","logLoss")),"original raw score replay")
                m0=fit_monotone(b[:csize][known[ca]],yc,d.loc[c,"date"].to_numpy())
                m1=fit_monotone(aa[:csize][known[ca]],yc,d.loc[c,"date"].to_numpy())
                maps[state]={"BASE":m0,"AUG":m1}
                preds[state].update({algo+"_BASE_RAW":rawb,algo+"_AUG_RAW":rawa,algo+"_BASE_CAL":apply_map(b[csize:],m0),algo+"_AUG_CAL":apply_map(aa[csize:],m1)})
            receipts.append({"algorithm":algo,"artifact":path.name,"sha256":sha_file(path),"baselineSha256":rec["sha256"],"originalFitRows":len(y),"originalFitEvents":int(y.sum()),"augmentedViews":len(yy),"effectiveWeight":float(w.sum()),"fitSeconds":seconds,"lastFitDate":d.loc[fit,"date"].max(),"nativeReloadParity":True,"originalReplayVerified":True,"maps":maps})
            write(out/"partial-fits.json",receipts);print("ACTUAL_X7_AUG_NATIVE_FIT",target,algo,len(y),len(yy),seconds,flush=True)
    labels=[None if pd.isna(v) else int(v) for v in d.loc[ev,target]];days=d.loc[ev,"date"].to_numpy();ids=d.loc[ev,"identity"].to_numpy();good=known[ev]
    result={}
    for state,v in preds.items():
        result[state]={"metrics":{k:metrics(ye,p[good]) for k,p in v.items()},
          "pairedAugMinusBaselineCal":{a:paired_day_ci(days[good],ye,v[a+"_BASE_CAL"][good],v[a+"_AUG_CAL"][good]) for a in ("LIGHTGBM","CATBOOST")},
          "capacity":evaluate_all_scheduled_review_budget(days,ids,labels,v)}
    return {"target":target,"fits":receipts,"scheduledRoleRows":[int(tr.sum()),int(ca.sum()),int(ev.sum())],"scenarios":result}
def run(original,early,target,out):
    require(target in TARGETS and sha_file(original)==DIGEST and sha_file(early)==EARLY_DIGEST,"pinned archives")
    require(audit(early,original)["actualBaseFits"]==4,"independent original weight admission")
    with zipfile.ZipFile(original) as z:
        p,r=root(z,SCHEMA);old=json.loads(z.read(p+"bts-receipts.json"))["records"]
    out.mkdir();src=verify();idx,_=original_faa_index(pd.read_parquet(src["events"]["path"]),pd.read_parquet(src["plans"]["path"]))
    ds=[];xs=[];receipts=[]
    for month,prior in zip(MONTHS,old):
        d,rec=source_month(month);v,st=source_vectors(d[["date","origin","localMinute"]],idx,month)
        require(all(rec[k]==prior[k] for k in ("month","sourceSha256","privateCohortSha256","selectedSixHubSchedules","rawRows","sourceSelectionUsesLabels")) and st==r["sourceStatusByMonth"][month],"exact original source")
        ds.append(d);xs.append(v);receipts.append(rec);write(out/"bts-receipts.json",receipts)
    d=pd.concat(ds,ignore_index=True);audit_target_nesting(d);x=pd.concat([d[list(FIELDS)],pd.concat(xs,ignore_index=True)],axis=1)
    require(x.index.equals(d.index) and list(x.columns)==list(FIELDS)+list(FAA)+list(NET_FAA) and tuple(int(v.sum()) for v in roles(d))==ROWS,"role census and feature alignment")
    with zipfile.ZipFile(early) as z:
        p,r=root(z,"travnr-e07-early-ensemble-calibration-v1");q=target_run(d,x,target,out,z,p,r["targets"][target])
    report={"schema":"travnr-x7-balanced-mask-v1","status":"EXPOSED_HISTORICAL_MASK_AUGMENTATION_RESEARCH","actualNativeFits":len(q["fits"]),"frozenBaselineWeights":2,"actualCalibrationMaps":sum(2*len(v["maps"]) for v in q["fits"]),"fitMonths":list(MONTHS[:4]),"calibrationMonths":list(CAL_MONTHS),"evaluationMonths":list(MONTHS[6:]),"sourceMasksAreHypothetical":True,"originalSourceClocksVerified":False,"protectedMonthsOpened":False,"selectionPerformed":False,"customerReady":False,"promotionAllowed":False,**q}
    write(out/"report.json",report)
    print("X7_BALANCED_MASK_COMPLETE",json.dumps({s:{"brier":{k:m["brier"] for k,m in a["metrics"].items()},"capture10":{k:m["caughtKnownEvents"] for k,m in a["capacity"]["capacities"]["0.1"]["models"].items()}} for s,a in q["scenarios"].items()},allow_nan=False),flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("original",type=Path);p.add_argument("early",type=Path);p.add_argument("target",choices=TARGETS);p.add_argument("out",type=Path);a=p.parse_args();run(a.original,a.early,a.target,a.out)
