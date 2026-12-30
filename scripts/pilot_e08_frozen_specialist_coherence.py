#!/usr/bin/env python3
"""Frozen E07 specialist joint-probability replay; no fit, calibration or selection."""
import argparse,hashlib,json,tempfile,zipfile
from pathlib import Path
import numpy as np,pandas as pd
from catboost import CatBoostClassifier
from audit_pilot_e07_early_individual_catboost import audit,MODES,STATES,DIGEST
from audit_pilot_e06_forward_catboost_archive import root
from audit_pilot_e05_2025_forward_archive import SCHEMA
from pilot_e07_early_individual_catboost import encode,validate_recipe
from pilot_e07_early_ensemble_calibration import apply,require
from pilot_e05_full_year_faa_robustness import (source_month,source_vectors,verify,original_faa_index,mask,FIELDS,FAA,NET_FAA,TARGETS,binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget,write)
from pilot_e04_full_year_rich import audit_target_nesting
from compare_family_catboost import probability_vector
MONTHS=("2025-07","2025-08")
STAGES=("RAW","INTERCEPT","PLATT")
CORRECTIONS=("UNCORRECTED","MIDPOINT","CAP_CANCEL","FLOOR_MATERIAL")
ROUTE={"ORIGIN_UNAVAILABLE":"PEER_SPECIALIST","ALL_FAA_UNAVAILABLE":"DROPOUT_FULL"}
def pair(c,m,kind):
    c=probability_vector(c);m=probability_vector(m)
    require(c.shape==m.shape and kind in CORRECTIONS,"matched pair and fixed method")
    if kind=="UNCORRECTED":return c.copy(),m.copy()
    bad=c>m
    if kind=="MIDPOINT":
        v=(c+m)/2
        a=np.where(bad,v,c);b=np.where(bad,v,m)
    elif kind=="CAP_CANCEL":a=np.minimum(c,m);b=m.copy()
    else:a=c.copy();b=np.maximum(c,m)
    require(np.all(a<=b) and np.array_equal(a[~bad],c[~bad]) and np.array_equal(b[~bad],m[~bad]),"nested and unchanged compliant rows")
    return a,b
def nested(c,m):
    delta=c-m;bad=delta>0
    return {"rows":len(c),"violations":int(bad.sum()),"fraction":float(bad.mean()),"maximumGap":float(np.maximum(delta,0).max()),"meanPositiveGap":float(delta[bad].mean()) if bad.any() else 0.}
def evaluate(d,raw):
    all_results={}
    for state in STATES:
        all_results[state]={}
        for stage in STAGES:
            per_mode={}
            for mode in MODES:
                c=raw[state]["cancellation"][mode+"_"+stage];m=raw[state]["material_60"][mode+"_"+stage]
                per_mode[mode]={}
                for kind in CORRECTIONS:
                    a,b=pair(c,m,kind)
                    per_mode[mode][kind]={"nested":nested(a,b),"pred":{"cancellation":a,"material_60":b}}
            # Source routing is fixed by the simulated mask only; identical
            # pair for both targets, no outcome-derived switch or live claim.
            routed=ROUTE[state]
            scores={}
            for target in TARGETS:
                known=d[target].notna().to_numpy();y=binary_labels(d.loc[known,target].to_numpy());dates=d.date.to_numpy()
                pred={mode+"_"+kind:per_mode[mode][kind]["pred"][target] for mode in MODES for kind in CORRECTIONS}
                base=pred[routed+"_UNCORRECTED"]
                scores[target]={"metrics":{k:metrics(y,p[known]) for k,p in pred.items()},
                    "pairedMinusFixedRouteRaw":{k:paired_day_ci(dates[known],y,base[known],p[known]) for k,p in pred.items() if k!=routed+"_UNCORRECTED"},
                    "capacity":evaluate_all_scheduled_review_budget(dates,d.identity.to_numpy(),[None if pd.isna(v) else int(v) for v in d[target]],pred)}
            all_results[state][stage]={"fixedRoute":routed,"coherence":{mode:{kind:v["nested"] for kind,v in vals.items()} for mode,vals in per_mode.items()},"targets":scores}
    return all_results
def run(individual,original,out):
    verified=audit(individual,original);require(verified["actualNativeFits"]==4,"independent source admission")
    out.mkdir();source=verify();idx,_=original_faa_index(pd.read_parquet(source["events"]["path"]),pd.read_parquet(source["plans"]["path"]))
    with zipfile.ZipFile(individual) as z,zipfile.ZipFile(original) as oz:
        p,r=root(z,"travnr-e07-early-individual-catboost-v1");op,o=root(oz,SCHEMA)
        prior={v["month"]:v for v in json.loads(z.read(p+"bts-receipts.json"))}
        ds=[];fs=[];receipts=[]
        for month in MONTHS:
            d,rec=source_month(month);f,status=source_vectors(d[["date","origin","localMinute"]],idx,month)
            require(all(rec[k]==prior[month][k] for k in ("month","sourceSha256","privateCohortSha256","selectedSixHubSchedules","rawRows","sourceSelectionUsesLabels")) and status==o["sourceStatusByMonth"][month],"source cohort/clock-state parity")
            ds.append(d);fs.append(f);receipts.append(rec)
            write(out/"source-receipts.json",receipts)
        d=pd.concat(ds,ignore_index=True);support=audit_target_nesting(d)
        require(d.identity.is_unique and d.date.str[:7].isin(MONTHS).all() and len(d)==53507 and d.split.eq("train").all(),"exact exposed evaluation roster")
        x=pd.concat([d[list(FIELDS)],pd.concat(fs,ignore_index=True)],axis=1)
        require(list(x.columns)==list(FIELDS)+list(FAA)+list(NET_FAA) and x.index.equals(d.index),"exact feature schema")
        pred={s:{t:{} for t in TARGETS} for s in STATES};hashes={}
        with tempfile.TemporaryDirectory(prefix="travnr-e08-specialist-") as td:
            for t in TARGETS:
                v=r["targets"][t];known=d[t].notna().to_numpy();y=binary_labels(d.loc[known,t].to_numpy())
                require(len(y)==v["evaluationKnownRows"] and int(y.sum())==v["evaluationEvents"],"original target support")
                for rec in v["nativeFits"]:
                    mode=rec["mode"];validate_recipe(mode,rec["features"])
                    data=z.read(p+t+"/"+rec["artifact"]);h=hashlib.sha256(data).hexdigest()
                    require(h==rec["sha256"],"native digest")
                    hashes[t+"/"+mode]=h;path=Path(td)/rec["artifact"];path.write_bytes(data)
                    model=CatBoostClassifier();model.load_model(str(path))
                    for s in STATES:
                        f=encode(mask(x,s)[rec["features"]]);q=probability_vector(model.predict_proba(f,thread_count=2)[:,1])
                        for stage in STAGES:
                            k=mode+"_"+stage;score=q if stage=="RAW" else apply(q,v["maps"][mode][s],stage)
                            actual=metrics(y,score[known]);old=v["scores"][s]["metrics"][k]
                            require(all(abs(actual[j]-old[j])<=1e-9 for j in ("brier","rocAuc","ece","logLoss","averagePrecision")),"frozen source score replay")
                            pred[s][t][k]=score
        require(len(hashes)==4,"four saved native weights")
        results=evaluate(d,pred)
        # All uncorrected predictor budget dispositions reproduce the source.
        for s,stages in results.items():
            for stage,res in stages.items():
                for t,v in res["targets"].items():
                    old=r["targets"][t]["scores"][s]["capacity"]["capacities"]
                    for frac,b in v["capacity"]["capacities"].items():
                        for mode in MODES:
                            require(b["models"][mode+"_UNCORRECTED"]==old[frac]["models"][mode+"_"+stage],"frozen source review replay")
        report={"schema":"travnr-e08-frozen-specialist-coherence-v1","status":"FROZEN_SPECIALIST_COHERENCE_RESEARCH","sourceMonths":list(MONTHS),"sourceArtifact":18224142730,"sourceZipSha256":DIGEST,"sourceNativeHashes":hashes,"nativeWeightsRead":4,"newModelFits":0,"newCalibrationMaps":0,"sourceMetricAndCapacityReplayPassed":True,"scheduledRows":len(d),"labelSupport":support,"fixedRoute":ROUTE,"sourceMasksAreHypothetical":True,"globallySealedHoldout":False,"originalSourceClocksVerified":False,"protectedMonthsOpened":False,"any2026Opened":False,"selectionPerformed":False,"promotionAllowed":False,"customerReady":False,"results":results}
        write(out/"report.json",report)
        print("E08_FROZEN_SPECIALIST_COHERENCE",json.dumps({s:{stage:{"coherence":v["coherence"],"brier":{t:{k:q["brier"] for k,q in x["metrics"].items()} for t,x in v["targets"].items()},"capture10":{t:{k:q["caughtKnownEvents"] for k,q in x["capacity"]["capacities"]["0.1"]["models"].items()} for t,x in v["targets"].items()}} for stage,v in stages.items()} for s,stages in results.items()},allow_nan=False),flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("individual",type=Path);p.add_argument("original",type=Path);p.add_argument("out",type=Path);a=p.parse_args();run(a.individual,a.original,a.out)
