#!/usr/bin/env python3
"""Independent aggregate report arithmetic, not native re-inference or promotion."""
import argparse, hashlib, json, math, re, zipfile
from pathlib import Path
from audit_pilot_e07_early_ensemble_calibration import check_metrics
BASE="ORIGINAL_LGBM_DROPOUT"
MODELS={BASE,"ORIGINAL_LGBM_PEER","ORIGINAL_LGBM_STATIC","ORIGINAL_CATBOOST_DROPOUT","LGBM_PEER_BANK","CATBOOST_PEER","CATBOOST_PEER_BANK"}
ALL=MODELS|{"FIXED_DROPOUT_MEAN","ORIGINAL_SOURCE_COMPATIBLE"}
STATES={"ORIGIN_UNAVAILABLE","ALL_FAA_UNAVAILABLE"}
DIGEST="e73459ddaf46794a0ec63c67391114f1163f04f924821726ef62d389e9c85e7c"
def req(ok,msg):
    if not ok: raise ValueError("E09_FROZEN_READBACK_REFUSED: "+msg)
def integer(v,n):
    return type(v) is int and 0<=v<=n
def finite(v):
    return type(v) in (int,float) and math.isfinite(v)
def close(a,b):
    return finite(a) and finite(b) and abs(a-b)<1e-10
def check_review(v,known,events,scheduled,slots):
    a,b,u=(v[k] for k in ("caughtKnownEvents","knownFalseReviews","unknownOutcomeReviews"))
    req(all(integer(x,slots) for x in (a,b,u)) and a+b+u==slots and a<=events and b<=known-events and u<=scheduled-known and v["missedKnownEvents"]==events-a,"review conservation")
    req(close(v["knownEventRecall"],a/events) and v["knownFalseReviewsAreNotAllFalseReviews"] is True,"recall semantics")
    p=v["precisionAcrossAllReviewsBounds"]
    req(close(p["lower"],a/slots) and close(p["upper"],(a+u)/slots) and p["notStatisticalConfidenceInterval"] is True,"precision bounds")
def check_report(r):
    req(r["schema"]=="travnr-e09-novdec-frozen-cancel-bank-v1" and r["status"]=="FROZEN_CANCEL_BANK_TRANSFER_NO_NEW_FITS","schema")
    req(r["bankFitMonths"]==[f"2025-{i:02d}" for i in range(1,9)] and r["replayMonths"]==["2025-09","2025-10"] and r["sourceMonths"]==["2025-11","2025-12"],"chronology")
    req(r["scheduledRows"]==52472 and r["replayRows"]==54092 and r["bankFitScheduledRows"]==207486 and r["nativeWeightsRead"]==7 and r["actualNewModelFitCount"]==0 and r["originalSpecialistReplayPassed"] is True and r["sourceMasksAreHypothetical"] is True,"fixed protocol")
    for k in ("bankUsesValidationSchedulesOrLabels","globallySealedHoldout","originalSourceClocksVerified","protectedMonthsOpened","any2026Opened","calibrationPerformed","selectionPerformed","promotionAllowed","customerReady"):
        req(r[k] is False,"prohibited claim "+k)
    req(set(r["nativeSha256"])==MODELS and all(isinstance(x,str) and re.fullmatch("[0-9a-f]{64}",x) for x in r["nativeSha256"].values()),"native digest roster")
    s=r["knownTargetSupport"]["cancellation"];known=s["known"];events=s["positive"];scheduled=r["scheduledRows"]
    req(integer(known,scheduled) and integer(events,known) and events==1201 and known+s["unknown"]==scheduled,"label support")
    rr=r["originalBtsReceipts"]
    req([x["month"] for x in rr]==r["sourceMonths"] and [x["selectedSixHubSchedules"] for x in rr]==[26401,26071] and all(x["sourcePopulationIsSampled"] is True and x["sourceSelectionUsesLabels"] is False for x in rr),"source receipt census")
    req(set(r["scenarios"])==STATES,"two source masks")
    result={}
    for state,c in r["scenarios"].items():
        m=c["metrics"];q=c["pairedMinusDropout"];cap=c["capacity"]
        route="ORIGINAL_LGBM_PEER" if state=="ORIGIN_UNAVAILABLE" else "ORIGINAL_LGBM_STATIC"
        req(set(m)==ALL and set(q)==ALL-{BASE} and m["ORIGINAL_SOURCE_COMPATIBLE"]==m[route],"predictor and compatible route")
        for v in m.values():check_metrics(v,known,events)
        for k,v in q.items():
            ci=v["interval95"]
            req(v["status"]=="PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE" and v["dateBlocks"]==61 and v["replicates"]==320 and v["notProspective"] is True and v["noPromotion"] is True and close(v["catboostMinusNodeBrierPoint"],m[k]["brier"]-m[BASE]["brier"]) and len(ci)==2 and all(finite(x) and -1<=x<=1 for x in ci) and ci[0]<=ci[1],"paired Brier")
        req(cap["denominator"]=="ALL_SCHEDULED_INCLUDING_UNKNOWN_LABELS" and cap["selectedUsingLabels"] is False and cap["unverifiedSourceClocks"] is True and cap["noAutomaticModelPromotion"] is True and set(cap["capacities"])=={"0.05","0.1","0.2"},"workload scope")
        for k,v in cap["capacities"].items():
            slots=v["reviewSlots"]
            req(v["scheduledFlights"]==scheduled and v["dailyDates"]==61 and v["knownPositiveEvents"]==events and v["unknownOutcomes"]==scheduled-known and v["dailySlotsFromAllSchedules"] is True and integer(slots,scheduled) and slots>0 and close(v["fraction"],float(k)) and set(v["models"])==ALL,"workload population")
            for t in v["models"].values():check_review(t,known,events,scheduled,slots)
            req(v["models"]["ORIGINAL_SOURCE_COMPATIBLE"]==v["models"][route],"compatible review parity")
        result[state]={"brier":{k:v["brier"] for k,v in m.items()},"ece":{k:v["ece"] for k,v in m.items()},"capture10":{k:v["caughtKnownEvents"] for k,v in cap["capacities"]["0.1"]["models"].items()},"pairedIntervals":{k:v["interval95"] for k,v in q.items()}}
    return {"status":"PINNED_FROZEN_REPORT_ARITHMETIC_VERIFIED_NO_SELECTION","sourceRun":52705774798,"sourceArtifact":18222509513,"sourceZipSha256":DIGEST,"scheduledRows":scheduled,"newFits":0,"nativeWeightsReexecutedByAudit":False,"scorecard":result,"customerReady":False,"promotionAllowed":False}
def audit(path):
    raw=path.read_bytes()
    req(hashlib.sha256(raw).hexdigest()==DIGEST,"original zip bytes")
    with zipfile.ZipFile(path) as z:
        req(z.namelist()==["report.json"] and z.getinfo("report.json").file_size<1000000,"bounded report archive")
        return check_report(json.loads(z.read("report.json")))
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("--out",type=Path,required=True);a=p.parse_args()
    r=audit(a.archive);a.out.write_text(json.dumps(r,indent=2,sort_keys=True,allow_nan=False)+"\n");print(json.dumps(r,sort_keys=True,allow_nan=False))
