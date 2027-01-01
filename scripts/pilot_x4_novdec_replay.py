#!/usr/bin/env python3
"""X4 fixed disagreement and review coverage on frozen Nov-Dec 2025 model transfer; no fits."""
import argparse,hashlib,json,tempfile,time,zipfile
from pathlib import Path
import numpy as np,pandas as pd
from catboost import CatBoostClassifier
from lightgbm import Booster
from pilot_e05_novdec_frozen_transfer import (TRANSFER_MONTHS,preflight_transfer,
    frozen_fold2_receipt,source_native,source_month,source_vectors,verify,original_faa_index,
    mask,FIELDS,FAA,NET_FAA,TARGETS,SCENARIOS,binary_labels,metrics,paired_day_ci,
    evaluate_all_scheduled_review_budget,write)
from audit_pilot_e05_2025_forward_archive import inspect_archive,SCHEMA
from audit_pilot_e05_novdec_frozen_archive import verify as verify_later
from audit_pilot_e06_forward_catboost_archive import verify_weights,root,MODES
from pilot_e06_forward_catboost_faa import mean_probability
from pilot_x4_risk_coverage import risk_coverage

def require(ok,msg):
    if not ok:raise ValueError("E06_NOVDEC_TRANSFER_REFUSED: "+msg)

def match_baseline(actual,expected):
    require(actual["rows"]==expected["rows"] and actual["positives"]==expected["positives"],
            "original outcome population")
    require(all(abs(actual[k]-expected[k])<1e-9 for k in ("brier","rocAuc","averagePrecision","ece")),
            "original frozen score parity")

def bounded(p,n):
    p=np.asarray(p,dtype=float)
    require(p.shape==(n,) and np.isfinite(p).all() and ((p>=0)&(p<=1)).all(),"bounded native predictions")
    return p

def run(lgb_zip,cat_zip,later_zip,out):
    out.mkdir(parents=True,exist_ok=False);start=time.perf_counter()
    audit=inspect_archive(lgb_zip);cat_audit=verify_weights(cat_zip,lgb_zip);later_audit=verify_later(later_zip)
    require(cat_audit["actualNativeFits"]==8 and cat_audit["promotionAllowed"] is False
            and later_audit["scheduledRows"]==52472 and later_audit["promotionAllowed"] is False,
            "independent historical archive admission")
    with zipfile.ZipFile(lgb_zip) as lz,zipfile.ZipFile(cat_zip) as cz,zipfile.ZipFile(later_zip) as nz:
        lp,lroot=root(lz,SCHEMA);cp,croot=root(cz,"travnr-e06-2025-forward-catboost-v1")
        # verify_later has already checked the exact original report SHA.
        later=json.loads(nz.read("report.json"))
        frozen=frozen_fold2_receipt(audit,lroot)
        src=verify();idx,_=original_faa_index(pd.read_parquet(src["events"]["path"]),pd.read_parquet(src["plans"]["path"]))
        parts=[];features=[];receipts=[];states={}
        for month in TRANSFER_MONTHS:
            d,r=source_month(month);x,states[month]=source_vectors(d[["date","origin","localMinute"]],idx,month)
            parts.append(d);features.append(x)
            receipts.append({"month":month,"sourceSha256":r["sourceSha256"],
              "privateCohortSha256":r["privateCohortSha256"],"selectedSixHubSchedules":r["selectedSixHubSchedules"],
              "sourcePopulationIsSampled":r["populationIntegrity"]["sixHubEligibleCensusEstablished"] is False,
              "sourceSelectionUsesLabels":r["sourceSelectionUsesLabels"]})
        d=pd.concat(parts,ignore_index=True);known=preflight_transfer(TRANSFER_MONTHS,d)
        require(receipts==later["originalBtsReceipts"] and states==later["originalSourceStatusByMonth"]
                and known==later["knownTargetSupport"] and len(d)==52472,"exact previously audited NovDec source/role roster")
        x=pd.concat([d[list(FIELDS)],pd.concat(features,ignore_index=True)],axis=1)
        require(list(x.columns)==list(FIELDS)+list(FAA)+list(NET_FAA) and x.index.equals(d.index),"source schema")
        frames={s:mask(x,s) for s in SCENARIOS}
        result={"schema":"travnr-x4-novdec-frozen-risk-coverage-v1","status":"PREFIT_NO_FITS",
          "sourceMonths":list(TRANSFER_MONTHS),"originalBtsReceipts":receipts,"originalSourceStatusByMonth":states,
          "knownTargetSupport":known,"scheduledRows":len(d),"originalLgbmArchiveId":18212814296,
          "originalCatBoostArchiveId":18215554552,"originalLaterReportArchiveId":18214777154,
          "frozenLightGBMWeightsRead":0,"frozenCatBoostWeightsRead":0,"actualNewModelFitCount":0,
          "fixedEnsembleWeight":0.5,"globallySealedHoldout":False,"modelSelectionPerformed":False,
          "calibrationPerformed":False,"sourceMasksAreHypothetical":True,"originalSourceClocksVerified":False,
          "protectedMonthsOpened":False,"any2026Opened":False,"independentProspectiveValidation":False,
          "promotionAllowed":False,"customerReady":False,"targets":{}}
        write(out/"report.json",result)
        with tempfile.TemporaryDirectory() as td:
            for t in TARGETS:
                preds={}
                for mode in MODES:
                    raw,rec=source_native(lz,frozen,t,mode,lp);lgb=Booster(model_str=raw.decode("utf8"))
                    cr=next(v for v in croot["targetsByFold"]["fold2"][t]["fits"] if v["candidate"]==mode)
                    raw=cz.read(cp+f"fold2/{t}/{mode}.cbm")
                    require(hashlib.sha256(raw).hexdigest()==cr["modelSha256"] and cr["lastFitDate"]<="2025-08-31"
                            and rec["features"]==cr["features"],"frozen earlier CatBoost native receipt")
                    path=Path(td)/(t+"-"+mode+".cbm");path.write_bytes(raw)
                    cat=CatBoostClassifier();cat.load_model(str(path));preds[mode]={}
                    for state,frame in frames.items():
                        q=frame[rec["features"]].copy();c=q.copy()
                        for k in FIELDS:
                            require(c[k].notna().all(),"static category")
                            c[k]=c[k].astype(str);q[k]=pd.Categorical(q[k],categories=rec["trainCategories"][k])
                        preds[mode][state]=(bounded(lgb.predict(q,num_threads=2),len(d)),
                            bounded(cat.predict_proba(c,thread_count=2)[:,1],len(d)))
                    result["frozenLightGBMWeightsRead"]+=1;result["frozenCatBoostWeightsRead"]+=1
                labels=[None if pd.isna(v) else int(v) for v in d[t]]
                good=d[t].notna().to_numpy();y=binary_labels(d.loc[good,t].to_numpy());score={}
                for s in SCENARIOS:
                    l,c=preds["DROPOUT_FULL"][s];lc,cc=preds["CLEAN_FULL"][s]
                    pp={"ORIGINAL_LGBM_DROPOUT":l,"ORIGINAL_LGBM_CLEAN":lc,
                        "CATBOOST_DROPOUT":c,"CATBOOST_CLEAN":cc,"FIXED_DROPOUT_MEAN":mean_probability(l,c)}
                    m={k:metrics(y,v[good]) for k,v in pp.items()};prior=later["targets"][t][s]
                    for k,j in (("ORIGINAL_LGBM_DROPOUT","STANDARD_DROPOUT"),("ORIGINAL_LGBM_CLEAN","CLEAN_FULL")):
                        match_baseline(m[k],prior["metrics"][j])
                    cap=evaluate_all_scheduled_review_budget(d.date.to_numpy(),d.identity.to_numpy(),labels,pp)
                    for budget,v in cap["capacities"].items():
                        old=prior["allScheduledCapacity"]["capacities"][budget]
                        require(all(v[k]==old[k] for k in ("scheduledFlights","reviewSlots","knownPositiveEvents","unknownOutcomes","dailyDates")),"original review roster")
                        for k,j in (("ORIGINAL_LGBM_DROPOUT","STANDARD_DROPOUT"),("ORIGINAL_LGBM_CLEAN","CLEAN_FULL")):
                            require(v["models"][k]==old["models"][j],"original review replay")
                    score[s]={"metrics":m,"allScheduledCapacity":cap,
                      "riskCoverage":risk_coverage(d.date.to_numpy(),d.identity.to_numpy(),labels,l,c),
                      "pairedMinusDropout":{k:paired_day_ci(d.date.to_numpy()[good],y,l[good],v[good])
                          for k,v in pp.items() if k!="ORIGINAL_LGBM_DROPOUT"}}
                result["targets"][t]=score;write(out/"report.json",result)
        require(result["frozenLightGBMWeightsRead"]==result["frozenCatBoostWeightsRead"]==4,"eight frozen weights")
        result["status"]="HISTORICAL_FROZEN_RISK_COVERAGE_NO_NEW_FITS"
        result["durationSeconds"]=time.perf_counter()-start;write(out/"report.json",result)
        print("X4_FROZEN_NOVDEC_RISK_COVERAGE_RESULT",json.dumps({"rows":len(d),"fits":0,"scores":{t:{s:{
            "brier":{k:v["brier"] for k,v in q["metrics"].items()},
            "capture10":{k:v["caughtKnownEvents"] for k,v in q["allScheduledCapacity"]["capacities"]["0.1"]["models"].items()}}
            for s,q in sc.items()} for t,sc in result["targets"].items()}},allow_nan=False),flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser()
    for k in ("lgb","cat","later","out"):p.add_argument(k,type=Path)
    a=p.parse_args();run(a.lgb,a.cat,a.later,a.out)
