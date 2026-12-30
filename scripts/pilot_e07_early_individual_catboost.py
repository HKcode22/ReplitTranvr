#!/usr/bin/env python3
"""Prespecified early-only peer/dropout CatBoost probability calibration.
Two targets, two native models each; no selection on exposed diagnostics.
"""
import argparse,hashlib,json,time,zipfile
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np,pandas as pd
from catboost import CatBoostClassifier
from pilot_e07_early_ensemble_calibration import roles,fit_maps,apply,MONTHS,CAL_MONTHS,require,MIN_CLASS
from pilot_e05_full_year_faa_robustness import (source_month,source_vectors,verify,original_faa_index,training_view,mask,FIELDS,FAA,NET_FAA,TARGETS,binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget,write,sha_file)
from pilot_e06_forward_catboost_faa import CAT_PARAMS
from audit_pilot_e05_2025_forward_archive import inspect_archive,SCHEMA
from audit_pilot_e06_forward_catboost_archive import root
from pilot_e04_full_year_rich import audit_target_nesting
from compare_family_catboost import probability_vector
MODES=("DROPOUT_FULL","PEER_SPECIALIST")
STATES=("ORIGIN_UNAVAILABLE","ALL_FAA_UNAVAILABLE")
DIGEST="97e05c43ecd4a4cfc94d7fcb1532b48fb255ddd982bd4cf4f788150cb675689f"
def encode(frame):
    q=frame.copy()
    for k in FIELDS:
        require(q[k].notna().all(),"categorical identity")
        q[k]=q[k].astype(str)
    return q
def validate_recipe(mode,columns):
    expected=list(FIELDS)+list(NET_FAA) if mode=="PEER_SPECIALIST" else list(FIELDS)+list(FAA)+list(NET_FAA)
    require(mode in MODES and list(columns)==expected and len(set(expected))==len(expected),"exact source recipe")
def target_run(d,x,scope,target,out):
    out.mkdir();tr,ca,ev=scope;known=d[target].notna().to_numpy()
    t=tr&known;c=ca&known;e=ev&known
    yt=binary_labels(d.loc[t,target].to_numpy());yc=binary_labels(d.loc[c,target].to_numpy());ye=binary_labels(d.loc[e,target].to_numpy())
    require(all(min(int(y.sum()),len(y)-int(y.sum()))>=MIN_CLASS for y in (yt,yc,ye)),"minimum class support each chronological role")
    good=known[ev];dates=d.loc[ev,"date"].to_numpy();ids=d.loc[ev,"identity"].to_numpy()
    labels=[None if pd.isna(v) else int(v) for v in d.loc[ev,target]]
    scores={s:{} for s in STATES};maps={};receipts=[]
    for mode in MODES:
        raw,census=training_view(x,d[["date","origin"]],t,mode)
        validate_recipe(mode,raw.columns);frame=encode(raw)
        model=CatBoostClassifier(**CAT_PARAMS);start=time.perf_counter()
        model.fit(frame.loc[t],yt,cat_features=list(FIELDS))
        seconds=time.perf_counter()-start;path=out/(mode+".cbm")
        model.save_model(str(path));native=CatBoostClassifier();native.load_model(str(path))
        require(path.read_bytes().startswith(b"CBM1"),"native artifact")
        receipts.append({"mode":mode,"fitRows":len(yt),"fitEvents":int(yt.sum()),"firstFitDate":d.loc[t,"date"].min(),"lastFitDate":d.loc[t,"date"].max(),"fitSeconds":seconds,"artifact":path.name,"sha256":sha_file(path),"features":list(raw.columns),"trainOutageCensus":census,"nativeReloadParity":True})
        maps[mode]={}
        for state in STATES:
            f=encode(mask(x,state)[list(raw.columns)]).loc[ca|ev]
            p=probability_vector(native.predict_proba(f,thread_count=2)[:,1])
            require(np.allclose(p,model.predict_proba(f,thread_count=2)[:,1],rtol=0,atol=1e-10),"native reload parity")
            pcal=p[:int(ca.sum())];pval=p[int(ca.sum()):]
            m=fit_maps(pcal[known[ca]],yc,d.loc[c,"date"].to_numpy());maps[mode][state]=m
            scores[state][mode+"_RAW"]=pval
            for kind in ("INTERCEPT","PLATT"):
                scores[state][mode+"_"+kind]=apply(pval,m,kind)
        write(out/"partial-native-fits.json",receipts)
        print("E07_INDIVIDUAL_NATIVE_FIT",target,mode,len(yt),seconds,flush=True)
    result={}
    for state,pred in scores.items():
        base=pred["DROPOUT_FULL_RAW"]
        result[state]={"metrics":{k:metrics(ye,v[good]) for k,v in pred.items()},
          "pairedMinusDropoutRaw":{k:paired_day_ci(dates[good],ye,base[good],v[good]) for k,v in pred.items() if k!="DROPOUT_FULL_RAW"},
          "pairedCalibrationMinusOwnRaw":{mode+"_"+kind:paired_day_ci(dates[good],ye,pred[mode+"_RAW"][good],pred[mode+"_"+kind][good]) for mode in MODES for kind in ("INTERCEPT","PLATT")},
          "capacity":evaluate_all_scheduled_review_budget(dates,ids,labels,pred)}
    report={"target":target,"nativeFits":receipts,"maps":maps,"scores":result,"actualNativeFits":2,"actualInterceptMaps":4,"actualPlattFits":4,
       "evaluationScheduledRows":int(ev.sum()),"evaluationKnownRows":len(ye),"evaluationEvents":int(ye.sum()),"calibrationUsesEvaluationLabels":False,"selectionPerformed":False}
    write(out/"report.json",report);return report
def run(source,out):
    require(sha_file(source)==DIGEST and inspect_archive(source)["actualNativeFits"]==20,"pinned original archive")
    with zipfile.ZipFile(source) as z:
        prefix,orig=root(z,SCHEMA);expected=json.loads(z.read(prefix+"bts-receipts.json"))["records"]
    out.mkdir();src=verify();idx,_=original_faa_index(pd.read_parquet(src["events"]["path"]),pd.read_parquet(src["plans"]["path"]))
    ds=[];xs=[];receipts=[]
    for month,old in zip(MONTHS,expected):
        d,rec=source_month(month);x,state=source_vectors(d[["date","origin","localMinute"]],idx,month)
        require(all(rec[k]==old[k] for k in ("month","sourceSha256","privateCohortSha256","selectedSixHubSchedules","rawRows","sourceSelectionUsesLabels")) and state==orig["sourceStatusByMonth"][month],"original monthly source parity")
        ds.append(d);xs.append(x);receipts.append(rec);write(out/"bts-receipts.json",receipts)
    d=pd.concat(ds,ignore_index=True);audit_target_nesting(d);scope=roles(d)
    x=pd.concat([d[list(FIELDS)],pd.concat(xs,ignore_index=True)],axis=1)
    require(list(x.columns)==list(FIELDS)+list(FAA)+list(NET_FAA) and x.index.equals(d.index),"exact feature alignment")
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={t:pool.submit(target_run,d,x,scope,t,out/t) for t in TARGETS};result={t:j.result() for t,j in jobs.items()}
    report={"schema":"travnr-e07-early-individual-catboost-v1","status":"EARLY_INDIVIDUAL_CATBOOST_CALIBRATION_RESEARCH",
       "baseFitMonths":list(MONTHS[:4]),"calibrationMonths":list(CAL_MONTHS),"evaluationMonths":list(MONTHS[6:]),
       "scheduledRoleRows":[int(v.sum()) for v in scope],"actualNativeFits":sum(t["actualNativeFits"] for t in result.values()),
       "actualInterceptMaps":sum(t["actualInterceptMaps"] for t in result.values()),"actualPlattFits":sum(t["actualPlattFits"] for t in result.values()),
       "sourceMasksAreHypothetical":True,"originalSourceClocksVerified":False,"globallySealedHoldout":False,"protectedMonthsOpened":False,"any2026Opened":False,
       "calibrationUsesEvaluationLabels":False,"selectionPerformed":False,"promotionAllowed":False,"customerReady":False,"targets":result}
    write(out/"report.json",report)
    print("E07_INDIVIDUAL_CALIBRATION_RESULT",json.dumps({t:{s:{"brier":{k:v["brier"] for k,v in c["metrics"].items()},"capture10":{k:v["caughtKnownEvents"] for k,v in c["capacity"]["capacities"]["0.1"]["models"].items()}} for s,c in q["scores"].items()} for t,q in result.items()},allow_nan=False),flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("source",type=Path);p.add_argument("out",type=Path);a=p.parse_args();run(a.source,a.out)
