#!/usr/bin/env python3
"""Read original aggregate archives; no fitting, selection or new predictions."""
import argparse,hashlib,json,math,zipfile
from pathlib import Path
from audit_pilot_e05_novdec_frozen_archive import verify as verify_old, TARGETS, STATES
from audit_pilot_e06_forward_catboost_archive import verify_weights, compare_metric
BASE="ORIGINAL_LGBM_DROPOUT"
MODELS=(BASE,"ORIGINAL_LGBM_CLEAN","CATBOOST_DROPOUT","CATBOOST_CLEAN","FIXED_DROPOUT_MEAN")
CANDIDATES=("CATBOOST_DROPOUT","FIXED_DROPOUT_MEAN")
OLD={BASE:"STANDARD_DROPOUT","ORIGINAL_LGBM_CLEAN":"CLEAN_FULL"}
WINDOWS=("JUL_AUG_2025","SEP_OCT_2025","NOV_DEC_2025")
def require(ok,msg):
    if not ok:raise ValueError("E06_TRANSFER_AUDIT_REFUSED: "+msg)
def finite(x):return type(x) in (int,float) and math.isfinite(x)
def nat(x,hi):return type(x) is int and 0<=x<=hi
def read(path):
    with zipfile.ZipFile(path) as z:
        require(z.namelist()==["report.json"] and z.getinfo("report.json").file_size<1_000_000,"bounded unique report")
        raw=z.read("report.json")
    return json.loads(raw),hashlib.sha256(raw).hexdigest()
def checked_cell(cell,old,support):
    m=cell["metrics"];require(set(m)==set(MODELS),"five algorithms")
    for k,v in m.items():compare_metric(v,old["metrics"][OLD[k]] if k in OLD else None,support["known"],support["positive"])
    q=cell["pairedMinusDropout"];require(set(q)==set(MODELS)-{BASE},"four paired comparisons")
    for k,v in q.items():
        d=v["catboostMinusNodeBrierPoint"];ci=v["interval95"]
        require(v["status"]=="PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE" and v["dateBlocks"]==61 and v["replicates"]==320
          and v["notProspective"] is True and v["noPromotion"] is True and finite(d)
          and abs(d-(m[k]["brier"]-m[BASE]["brier"]))<1e-10 and type(ci) is list and len(ci)==2
          and all(finite(x) and -1<=x<=1 for x in ci) and ci[0]<=ci[1],"paired day interval and loss arithmetic")
    cap=cell["allScheduledCapacity"];oldcap=old["allScheduledCapacity"]
    for k in ("status","denominator","selectedUsingLabels","unverifiedSourceClocks","noAutomaticModelPromotion"):
        require(cap[k]==oldcap[k],"original reviewer policy")
    require(set(cap["capacities"])=={"0.05","0.1","0.2"},"three budgets")
    captures={}
    for budget,v in cap["capacities"].items():
        prior=oldcap["capacities"][budget];slots=v["reviewSlots"]
        require(all(v[k]==prior[k] for k in ("scheduledFlights","reviewSlots","knownPositiveEvents","unknownOutcomes","dailyDates","dailySlotsFromAllSchedules","expectedUniformRandomKnownCaptures"))
          and v["scheduledFlights"]==52472 and v["dailyDates"]==61 and v["dailySlotsFromAllSchedules"] is True,"same daily review roster")
        require(set(v["models"])==set(MODELS),"five rankings")
        for k,c in v["models"].items():
            caught,false,unknown=(c[j] for j in ("caughtKnownEvents","knownFalseReviews","unknownOutcomeReviews"))
            require(all(nat(j,slots) for j in (caught,false,unknown)) and caught+false+unknown==slots
              and caught<=support["positive"] and false<=support["known"]-support["positive"]
              and unknown<=support["unknown"] and c["missedKnownEvents"]==support["positive"]-caught,"review conservation")
            if k in OLD:require(c==prior["models"][OLD[k]],"original review parity")
        captures[budget]={"slots":slots,"models":v["models"]}
    return {"brier":{k:v["brier"] for k,v in m.items()},"auc":{k:v["rocAuc"] for k,v in m.items()},
      "ece":{k:v["ece"] for k,v in m.items()},"tenPctCaptured":{k:v["caughtKnownEvents"] for k,v in captures["0.1"]["models"].items()},
      "pairedIntervals":{k:v["interval95"] for k,v in q.items()},"allBudgets":captures}
def compare_windows(cells,candidate):
    require(tuple(cells)==WINDOWS and candidate in CANDIDATES,"fixed windows and algorithms")
    out={}
    for w,v in cells.items():
        d=v["brier"][candidate]-v["brier"][BASE];e=v["ece"][candidate]-v["ece"][BASE]
        a=v["auc"][candidate]-v["auc"][BASE];c=v["tenPctCaptured"][candidate]-v["tenPctCaptured"][BASE]
        ci=v["pairedIntervals"][candidate]
        require(all(finite(j) for j in (d,e,a)) and type(c) is int and len(ci)==2 and all(finite(j) for j in ci) and ci[0]<=ci[1],"finite comparison")
        out[w]={"brierDelta":d,"eceDelta":e,"aucDelta":a,"captureDelta":c,"paired95Descriptive":ci,
          "brierCaptureTradeoff":d*c>0,"brierCalibrationTradeoff":d*e<0}
    v=list(out.values())
    return {"windows":out,"lowerBrierWindows":sum(x["brierDelta"]<0 for x in v),"higherCaptureWindows":sum(x["captureDelta"]>0 for x in v),
      "lowerECEWindows":sum(x["eceDelta"]<0 for x in v),"intervalWhollyBelowZeroWindows":sum(x["paired95Descriptive"][1]<0 for x in v),
      "worstBrierPenalty":max(0,*[x["brierDelta"] for x in v]),"worstCaptureLoss":max(0,*[-x["captureDelta"] for x in v])}
def audit(lgb,cat,oldpath,newpath):
    oldaudit=verify_old(oldpath);forward=verify_weights(cat,lgb)
    old,_=read(oldpath);new,digest=read(newpath)
    require(oldaudit["scheduledRows"]==52472 and forward["actualNativeFits"]==8,"prior independent admission")
    require(new["schema"]=="travnr-e06-novdec-frozen-catboost-transfer-v1" and new["status"]=="HISTORICAL_FROZEN_ALGORITHM_TRANSFER_NO_NEW_FITS"
      and new["actualNewModelFitCount"]==0 and new["frozenLightGBMWeightsRead"]==new["frozenCatBoostWeightsRead"]==4
      and new["fixedEnsembleWeight"]==.5 and finite(new["durationSeconds"]) and new["durationSeconds"]>0,"frozen eight-weight protocol")
    for k in ("sourceMonths","originalBtsReceipts","originalSourceStatusByMonth","knownTargetSupport","scheduledRows"):require(new[k]==old[k],"source cohort "+k)
    for k,v in {"originalLgbmArchiveId":18212814296,"originalCatBoostArchiveId":18215554552,"originalLaterReportArchiveId":18214777154}.items():require(new[k]==v,"pinned original artifact")
    for k in ("globallySealedHoldout","modelSelectionPerformed","calibrationPerformed","originalSourceClocksVerified","protectedMonthsOpened","any2026Opened","independentProspectiveValidation","promotionAllowed","customerReady"):require(new[k] is False,"no release "+k)
    require(new["sourceMasksAreHypothetical"] is True and set(new["targets"])==set(TARGETS),"source masks and targets")
    later={};stability={};totals={k:{"lowerBrier":0,"higherCapture":0,"lowerECE":0,"intervalWhollyBelowZero":0} for k in CANDIDATES}
    for t in TARGETS:
        require(set(new["targets"][t])==set(STATES),"four scenarios")
        later[t]={};stability[t]={}
        for s in STATES:
            v=checked_cell(new["targets"][t][s],old["targets"][t][s],new["knownTargetSupport"][t]);later[t][s]=v
            cells=dict(zip(WINDOWS,(forward["scorecard"]["fold1"][t][s],forward["scorecard"]["fold2"][t][s],v)))
            stability[t][s]={}
            for k in CANDIDATES:
                c=compare_windows(cells,k);stability[t][s][k]=c
                for a,b in (("lowerBrier","lowerBrierWindows"),("higherCapture","higherCaptureWindows"),("lowerECE","lowerECEWindows"),("intervalWhollyBelowZero","intervalWhollyBelowZeroWindows")):totals[k][a]+=c[b]
    return {"schema":"travnr-e06-three-window-algorithm-stability-v1","status":"VERIFIED_FROZEN_TRANSFER_AND_DESCRIPTIVE_STABILITY",
      "sourceRun":52693741084,"sourceArtifact":18217202573,"reportSha256":digest,"scheduledLaterRows":52472,"totalHistoricalWindowRows":160071,
      "laterModelFits":0,"originalCatBoostFits":8,"comparisonCellsPerCandidate":24,"totals":totals,"laterScorecard":later,"stability":stability,
      "modelSelectionPerformed":False,"pooledIntervalComputed":False,"independentProspectiveValidation":False,"customerReady":False,"promotionAllowed":False,"liveCustomerHold":True}
if __name__=="__main__":
    p=argparse.ArgumentParser()
    for k in ("lgb","cat","old","new"):p.add_argument(k,type=Path)
    p.add_argument("--out",required=True,type=Path);a=p.parse_args();v=audit(a.lgb,a.cat,a.old,a.new)
    a.out.write_text(json.dumps(v,indent=2,sort_keys=True,allow_nan=False)+"\n")
    print("E06_THREE_WINDOW_ALGORITHM_STABILITY",json.dumps(v,sort_keys=True,allow_nan=False))
