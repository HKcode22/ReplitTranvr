#!/usr/bin/env python3
"""Out-of-training-window Nov–Dec 2025 transfer of frozen original 2025 E05 experts.

NO FITTING, CALIBRATION, MODEL SELECTION OR PROMOTION. Reuse the native fold2
Jan–Aug 2025 weights authenticated by the independent original audit, then
score only Nov–Dec 2025 original BTS/FAA retrospective source proxies.
Post-hoc exploratory temporal transfer, NOT a sealed independent evaluation:
other Travnr historical studies have previously accessed Nov/Dec 2025.
"""
import argparse,hashlib,json,math,tempfile,time,zipfile
from pathlib import Path
import numpy as np,pandas as pd
from lightgbm import Booster
from pilot_e05_full_year_faa_robustness import (
    source_month,source_vectors,verify,original_faa_index,mask,
    FIELDS,FAA,NET_FAA,TARGETS,SCENARIOS,COMPATIBLE,CANDIDATES,
    binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget,write)
from pilot_e04_full_year_rich import audit_target_nesting
from audit_pilot_e05_2025_forward_archive import inspect_archive

TRANSFER_MONTHS=("2025-11","2025-12")
SOURCE_RUN=52683620977
SOURCE_SHA="b928afc65318057e635e84ac409e52c91aa7e2ba"
ALLOWED=("CLEAN_FULL","DROPOUT_FULL","ORIGIN_SPECIALIST","PEER_SPECIALIST","STATIC")

def require(ok,why):
    if not ok:raise ValueError("E05_NOVDEC_TRANSFER_REFUSED: "+why)

def preflight_transfer(source_months,source_rows):
    require(tuple(source_months)==TRANSFER_MONTHS and
        isinstance(source_rows,pd.DataFrame),"November/December source-only")
    d=source_rows
    require(len(d)>100 and d.index.is_unique and
        d.date.str[:7].isin(TRANSFER_MONTHS).all() and
        d.split.eq("train").all() and d.identity.str.fullmatch("[0-9a-f]{64}").all() and
        not d.identity.duplicated().any(),"no repeated or future schedule identity")
    require(d.date.min()>="2025-11-01" and d.date.max()<="2025-12-31",
        "strict post-Aug2025 temporal role")
    audit_target_nesting(d)
    classes={}
    for target in TARGETS:
        k=d[target].notna()
        y=binary_labels(d.loc[k,target].to_numpy())
        require(min(int(y.sum()),len(y)-int(y.sum()))>=100,
            "target support for frozen-model temporal comparison")
        classes[target]={"known":len(y),"positive":int(y.sum()),"unknown":len(d)-len(y)}
    return classes

def frozen_fold2_receipt(audit,source_root):
    require(audit.get("status")=="VERIFIED_TWENTY_2025_NATIVE_FITS_NO_PROMOTION" and
        audit.get("sourceRunId")==SOURCE_RUN and audit.get("sourceCommit")==SOURCE_SHA and
        audit.get("actualNativeFits")==20 and audit.get("customerReady") is False and
        audit.get("canPromote") is False,"original weight/pinned audit admission")
    require(source_root.get("status")=="MATCHED_2025_FORWARD_RESEARCH",
        "original complete chronological source report")
    out=source_root.get("targetsByFold",{}).get("fold2",{})
    require(set(out)==set(TARGETS),"original fold2 target receipts")
    for target,r in out.items():
        require(r.get("target")==target and r.get("fold")==2 and
            len(r.get("fits",[]))==5 and set(x.get("candidate") for x in r["fits"])==set(ALLOWED),
            "exact original fold2 trained expert roster")
        for x in r["fits"]:
            require(x.get("nativeReloadParity") is True and
                "2025-01-01"<=x.get("firstFitDate","")<=x.get("lastFitDate","")<="2025-08-31" and
                "2025-09-01"<=x.get("firstValidationDate","")<=x.get("lastValidationDate","")<="2025-10-31",
                "original saved model trained through earlier 2025 only")
            require(list(x.get("features",[]))==list(FIELDS)+list(CANDIDATES[x["candidate"]]),
                "fixed exact original trained source feature schema")
            cats=x.get("trainCategories")
            require(isinstance(cats,dict) and set(cats)==set(FIELDS) and
                all(isinstance(v,list) and v and len(v)==len(set(v)) for v in cats.values()),
                "train-only original categorical vocabularies")
    return out

def source_native(z,report,target,candidate,prefix):
    name=prefix+f"fold2/{target}/{candidate}.txt"
    require(name in z.namelist(),"original saved fold2 weight absent")
    b=z.read(name)
    old=next(x for x in report[target]["fits"] if x["candidate"]==candidate)
    require(hashlib.sha256(b).hexdigest()==old.get("modelSha256") and len(b)>100,
        "original weight bytes not pinned to source SHA")
    return b,old

def emit_completion(scheduled_rows, targets):
    """Flush stdout, not the JSON encoder; refuse nonfinite summary values."""
    summary={"scheduledRows":scheduled_rows,"newFits":0,"fold2OriginalWeights":10,
        "pairedBrier":{t:{k:round(v["pairedCompatibleMinusDropoutBrier"]
            ["catboostMinusNodeBrierPoint"],9) for k,v in rows.items()}
            for t,rows in targets.items()}}
    print("E05_NOVDEC_FROZEN_TRANSFER_COMPLETED",
          json.dumps(summary,allow_nan=False),flush=True)

def run(source_zip,out):
    out.mkdir(parents=True,exist_ok=False)
    start=time.perf_counter()
    audited=inspect_archive(source_zip)  # Strong 20-file native SHA/role/paired audit before any scoring.
    with zipfile.ZipFile(source_zip) as z:
        candidates=[p for p in z.namelist() if p.endswith("report.json") and p.count("/")<=1]
        require(len(candidates)==1,"single original root")
        report_path=candidates[0];prefix=report_path[:-len("report.json")]
        root=json.loads(z.read(report_path))
        frozen=frozen_fold2_receipt(audited,root)
        src=verify()
        index,_=original_faa_index(pd.read_parquet(src["events"]["path"]),
                                   pd.read_parquet(src["plans"]["path"]))
        months=[];parts=[];receipts=[];states={}
        for month in TRANSFER_MONTHS:
            d,r=source_month(month)
            f,state=source_vectors(d[["date","origin","localMinute"]],index,month)
            months.append(d);parts.append(f);states[month]=state
            receipts.append({"month":month,"sourceSha256":r["sourceSha256"],
              "privateCohortSha256":r["privateCohortSha256"],
              "selectedSixHubSchedules":r["selectedSixHubSchedules"],
              "sourcePopulationIsSampled":r["populationIntegrity"]["sixHubEligibleCensusEstablished"] is False,
              "sourceSelectionUsesLabels":r["sourceSelectionUsesLabels"]})
            print("E05_NOVDEC_TRANSFER_ORIGINAL_MONTH",month,len(d),json.dumps(state),flush=True)
        d=pd.concat(months,ignore_index=True)
        x=pd.concat([d[list(FIELDS)],pd.concat(parts,ignore_index=True)],axis=1)
        known=preflight_transfer(TRANSFER_MONTHS,d)
        require(list(x.columns)==list(FIELDS)+list(FAA)+list(NET_FAA) and
            x.index.equals(d.index),"exact frozen original E05 numeric/categorical schema")
        must_months={r["month"]:r["selectedSixHubSchedules"] for r in receipts}
        require(set(must_months)==set(TRANSFER_MONTHS) and
            sum(must_months.values())==len(d) and
            all(r["sourceSelectionUsesLabels"] is False and r["sourcePopulationIsSampled"] is True
                for r in receipts),"sampled source/label source isolation")
        scenarios={name:mask(x,name) for name in SCENARIOS}
        result={"schema":"travnr-e05-2025-novdec-frozen-forward-transfer-v1",
          "status":"PREFLIGHT_NO_FITS","originalSourceRunId":SOURCE_RUN,
          "originalSourceCommit":SOURCE_SHA,"sourceMonths":list(TRANSFER_MONTHS),
          "originalBtsReceipts":receipts,"originalSourceStatusByMonth":states,
          "scheduledRows":len(d),"knownTargetSupport":known,
          "actualNewModelFitCount":0,"originalNativeFold2WeightsRead":0,
          "sourcePopulationIsSampled":True,"sixHubEligibleCensusEstablished":False,
          "novDecNeverTrainedInTheseFold2Weights":True,
          "novDecGloballyUnexposedSealed":False,
          "originalHistoricalReceiverClocksVerified":False,
          "realProviderOutageRateMeasured":False,
          "faaPlansUsedAsFeatures":False,"protectedMonthsOpened":False,
          "january2026Opened":False,"febMarch2026Opened":False,
          "independentProspectiveValidation":False,
          "customerReady":False,"promotionAllowed":False,
          "sourceRegimesAreHypothetical":True}
        write(out/"report.json",result)
        out_by_target={}
        with tempfile.TemporaryDirectory(prefix="e05-novdec-frozen-") as td:
            for target in TARGETS:
                weights={}
                for candidate in ALLOWED:
                    b,receipt=source_native(z,frozen,target,candidate,prefix)
                    path=Path(td)/(target+"-"+candidate+".txt")
                    path.write_bytes(b)
                    native=Booster(model_file=str(path))
                    features=receipt["features"]
                    cats=receipt["trainCategories"]
                    weights[candidate]={}
                    for state,frame in scenarios.items():
                        q=frame[list(features)].copy()
                        for c in FIELDS:
                            q[c]=pd.Categorical(q[c],categories=cats[c])
                        p=np.asarray(native.predict(q),dtype=float)
                        require(p.shape==(len(d),) and np.isfinite(p).all() and
                            ((p>=0)&(p<=1)).all(),"original native frozen forecast bounds")
                        weights[candidate][state]=p
                    result["originalNativeFold2WeightsRead"]+=1
                labels=[None if pd.isna(v) else int(v) for v in d[target]]
                is_known=d[target].notna().to_numpy()
                y=binary_labels(d.loc[is_known,target].to_numpy())
                subset={}
                for state in SCENARIOS:
                    expert=COMPATIBLE[state]
                    routed=weights[expert][state]
                    require(np.allclose(routed,weights[expert]["NOMINAL"],rtol=0,atol=1e-12),
                        "routed specialist unexpectedly uses missing source family")
                    preds={"FIXED_SOURCE_COMPATIBLE":routed,
                        "STANDARD_DROPOUT":weights["DROPOUT_FULL"][state],
                        "CLEAN_FULL":weights["CLEAN_FULL"][state]}
                    m={name:metrics(y,p[is_known]) for name,p in preds.items()}
                    interval=paired_day_ci(d.date.to_numpy()[is_known],y,
                        preds["STANDARD_DROPOUT"][is_known],routed[is_known])
                    require(abs(interval["catboostMinusNodeBrierPoint"]-
                        (m["FIXED_SOURCE_COMPATIBLE"]["brier"]-
                         m["STANDARD_DROPOUT"]["brier"]))<1e-10 and
                        interval["notProspective"] is True and interval["noPromotion"] is True,
                        "matching NovDec paired date reference")
                    review=evaluate_all_scheduled_review_budget(
                        d.date.to_numpy(),d.identity.to_numpy(),labels,preds)
                    require(review["selectedUsingLabels"] is False and
                        review["noAutomaticModelPromotion"] is True and
                        set(review["capacities"])=={"0.05","0.1","0.2"},
                        "NovDec all scheduled capacity")
                    subset[state]={"fixedExpert":expert,"metrics":m,
                        "pairedCompatibleMinusDropoutBrier":interval,
                        "allScheduledCapacity":review}
                out_by_target[target]=subset
                result["targets"]=out_by_target
                write(out/"report.json",result)
        require(result["originalNativeFold2WeightsRead"]==10,
            "expected ten unchanged fold2 source-compatible native weights")
        result["status"]="EXPLORE_HISTORICAL_NOVDEC_TRANSFER_NO_NEW_FITS"
        result["durationSeconds"]=time.perf_counter()-start
        write(out/"report.json",result)
        emit_completion(len(d),out_by_target)

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("source_zip",type=Path)
    p.add_argument("out",type=Path)
    a=p.parse_args()
    run(a.source_zip,a.out)
