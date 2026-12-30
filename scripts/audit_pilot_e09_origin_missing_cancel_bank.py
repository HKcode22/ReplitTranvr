#!/usr/bin/env python3
"""Independent saved-weight/scorecard verification; no training or selection."""
import argparse,hashlib,json,math,zipfile
from pathlib import Path
from audit_pilot_e05_2025_forward_archive import SCHEMA,MONTHS,FOLD_WINDOWS,inspect_archive
from audit_pilot_e06_forward_catboost_archive import root,verify_weights,compare_metric
from audit_pilot_e07_early_ensemble_calibration import check_metrics
BASE="ORIGINAL_LGBM_DROPOUT"
NEW=("LGBM_PEER_BANK","CATBOOST_PEER","CATBOOST_PEER_BANK")
MODELS=(BASE,"ORIGINAL_LGBM_PEER","ORIGINAL_CATBOOST_DROPOUT",*NEW)
STATES=("ORIGIN_UNAVAILABLE","ALL_FAA_UNAVAILABLE")
BANK=tuple("bank_"+k+"_log_count" for k in ("origin","origin_hour","origin_dow_hourbin","carrier_origin_hour","carrier_origin_month","dest_hour","route_hourbin","route_dow","route_month","carrier_route_hourbin"))+("bank_origin_hour_share","bank_route_peak_share","calendar_day_of_month","calendar_year_sin","calendar_year_cos","calendar_iso_week","bank_minute_sin","bank_minute_cos")
def require(ok,msg):
    if not ok:raise ValueError("E09_CANCEL_BANK_ARCHIVE_REFUSED: "+msg)
def finite(x):return type(x) in (int,float) and math.isfinite(x)
def integer(x,hi):return type(x) is int and 0<=x<=hi
def check_features(features,peer,mode):
    require(mode in NEW and len(BANK)==18 and len(set(BANK))==18,"fixed feature protocol")
    require(features==peer+(list(BANK) if mode.endswith("BANK") else []),"exact peer-only and schedule feature allowlist")
def cell(c,old,cat,known,events,scheduled,days,state):
    m=c["metrics"];require(set(m)==set(MODELS),"six matched models")
    olds={BASE:old["metrics"]["STANDARD_DROPOUT"],"ORIGINAL_CATBOOST_DROPOUT":cat["metrics"]["CATBOOST_DROPOUT"]}
    if state=="ORIGIN_UNAVAILABLE":olds["ORIGINAL_LGBM_PEER"]=old["metrics"]["FIXED_SOURCE_COMPATIBLE"]
    for k,v in m.items():
        check_metrics(v,known,events);compare_metric(v,olds.get(k),known,events)
    q=c["pairedMinusDropout"];require(set(q)==set(MODELS)-{BASE},"paired comparisons")
    for k,v in q.items():
        ci=v["interval95"];delta=v["catboostMinusNodeBrierPoint"]
        require(v["status"]=="PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE" and v["dateBlocks"]==days and v["replicates"]==320 and v["notProspective"] is True and v["noPromotion"] is True
          and finite(delta) and abs(delta-(m[k]["brier"]-m[BASE]["brier"]))<1e-10 and len(ci)==2 and all(finite(x) and -1<=x<=1 for x in ci) and ci[0]<=ci[1],"paired loss arithmetic")
    cap=c["capacity"];require(cap["selectedUsingLabels"] is False and cap["unverifiedSourceClocks"] is True and cap["noAutomaticModelPromotion"] is True and cap["denominator"]=="ALL_SCHEDULED_INCLUDING_UNKNOWN_LABELS","review qualification")
    require(set(cap["capacities"])=={"0.05","0.1","0.2"},"three workload levels")
    captures={}
    for b,v in cap["capacities"].items():
        prev=old["capacity"]["capacities"][b];slots=v["reviewSlots"]
        require(all(v[k]==prev[k] for k in ("scheduledFlights","reviewSlots","knownPositiveEvents","unknownOutcomes","dailyDates","dailySlotsFromAllSchedules")) and v["scheduledFlights"]==scheduled and v["knownPositiveEvents"]==events and v["unknownOutcomes"]==scheduled-known and v["dailyDates"]==days and set(v["models"])==set(MODELS),"original review roster")
        for k,t in v["models"].items():
            a,n,u=(t[j] for j in ("caughtKnownEvents","knownFalseReviews","unknownOutcomeReviews"))
            require(all(integer(j,slots) for j in (a,n,u)) and a+n+u==slots and a<=events and n<=known-events and u<=scheduled-known and t["missedKnownEvents"]==events-a,"review accounting")
            if k==BASE:require(t==prev["models"]["STANDARD_DROPOUT"],"original dropout replay")
            if k=="ORIGINAL_LGBM_PEER" and state=="ORIGIN_UNAVAILABLE":require(t==prev["models"]["FIXED_SOURCE_COMPATIBLE"],"original peer replay")
            if k=="ORIGINAL_CATBOOST_DROPOUT":require(t==cat["capacity"]["capacities"][b]["models"]["CATBOOST_DROPOUT"],"original CatBoost replay")
        captures[b]={k:t["caughtKnownEvents"] for k,t in v["models"].items()}
    return {"brier":{k:v["brier"] for k,v in m.items()},"auc":{k:v["rocAuc"] for k,v in m.items()},"ece":{k:v["ece"] for k,v in m.items()},"capture":captures,"pairedIntervals":{k:v["interval95"] for k,v in q.items()}}
def audit(path,lgb,cat):
    require(inspect_archive(lgb)["actualNativeFits"]==20 and verify_weights(cat,lgb)["actualNativeFits"]==8,"prior native archives")
    with zipfile.ZipFile(path) as z,zipfile.ZipFile(lgb) as lz,zipfile.ZipFile(cat) as cz:
        p,r=root(z,"travnr-e09-origin-missing-cancel-bank-v1");lp,l=root(lz,SCHEMA);cp,c=root(cz,"travnr-e06-2025-forward-catboost-v1")
        require(r["status"]=="MATCHED_CANCELLATION_RANKING_RESEARCH" and r["actualNativeFits"]==6 and r["sourceMonths"]==MONTHS and r["bankFeatureCount"]==18 and r["sourceMasksAreHypothetical"] is True,"fixed protocol")
        for k in ("globallySealedHoldout","originalSourceClocksVerified","protectedMonthsOpened","any2026Opened","selectionPerformed","calibrationPerformed","promotionAllowed","customerReady"):require(r[k] is False,"no release "+k)
        old=json.loads(lz.read(lp+"bts-receipts.json"))["records"];new=json.loads(z.read(p+"bts-receipts.json"))
        require(len(old)==len(new)==10,"ten monthly receipts")
        for a,b in zip(old,new):require(all(a[k]==b[k] for k in ("month","sourceSha256","privateCohortSha256","selectedSixHubSchedules","rawRows","sourceSelectionUsesLabels")),"source cohort parity")
        require(set(r["folds"])=={"1","2"},"two folds")
        expected=set();scores={};totals={k:{"lowerBrier":0,"higherCapture":0,"lowerECE":0} for k in NEW}
        for i,f in r["folds"].items():
            key="fold"+i;prior=l["targetsByFold"][key]["cancellation"];catprior=c["targetsByFold"][key]["cancellation"]
            tr=next(v for v in prior["fits"] if v["candidate"]=="PEER_SPECIALIST")
            known=prior["validationKnownRows"];scheduled=prior["validationScheduledRows"];events=prior["byScenario"]["ORIGIN_UNAVAILABLE"]["metrics"]["STANDARD_DROPOUT"]["positives"];end,start,_,days=FOLD_WINDOWS[key]
            require(f["fold"]==int(i) and f["validationScheduledRows"]==scheduled and f["validationKnownRows"]==known and f["validationEvents"]==events,"original fold census")
            require(len(f["nativeFits"])==3 and {v["candidate"] for v in f["nativeFits"]}==set(NEW),"three matched fits")
            for v in f["nativeFits"]:
                mode=v["candidate"];check_features(v["features"],tr["features"],mode)
                require(v["nativeReloadParity"] is True and v["bankUsesValidationSchedulesOrLabels"] is False and v["originFaaUsed"] is False and v["lastFitDate"]==end and v["firstValidationDate"]==start and v["fitRows"]==tr["fitRows"] and v["fitEvents"]==tr["fitEvents"] and v["bankFitScheduleRows"]==l["sourceEligibility"]["folds"][int(i)-1]["fitScheduled"] and finite(v["fitSeconds"]) and v["fitSeconds"]>0,"fit role receipt")
                artifact=mode+(".txt" if mode.startswith("LGBM") else ".cbm");name=p+key+"/"+artifact;expected.add(name);raw=z.read(name)
                require(v["artifact"]==artifact and raw.startswith(b"tree" if artifact.endswith(".txt") else b"CBM1") and hashlib.sha256(raw).hexdigest()==v["modelSha256"],"native bytes")
            require(set(f["scenarios"])==set(STATES),"two fixed masks")
            scores[i]={}
            for s,v in f["scenarios"].items():
                q=cell(v,prior["byScenario"][s],catprior["byScenario"][s],known,events,scheduled,days,s);scores[i][s]=q
                for k in NEW:
                    totals[k]["lowerBrier"]+=q["brier"][k]<q["brier"][BASE]
                    totals[k]["higherCapture"]+=q["capture"]["0.1"][k]>q["capture"]["0.1"][BASE]
                    totals[k]["lowerECE"]+=q["ece"][k]<q["ece"][BASE]
        require(len(expected)==6 and expected=={k for k in z.namelist() if k.endswith((".cbm",".txt"))},"exact six saved native files")
    return {"schema":"travnr-e09-cancel-bank-independent-audit-v1","status":"VERIFIED_SIX_NATIVE_FITS_NO_SELECTION","sourceRun":52702050486,"sourceArtifact":18220454316,"actualNativeFits":6,"newFitsDuringAudit":0,"scorecard":scores,"totals":totals,"customerReady":False,"promotionAllowed":False,"liveCustomerHold":True}
if __name__=="__main__":
    p=argparse.ArgumentParser()
    for k in ("archive","lgb","cat"):p.add_argument(k,type=Path)
    p.add_argument("--out",required=True,type=Path);a=p.parse_args();r=audit(a.archive,a.lgb,a.cat)
    a.out.write_text(json.dumps(r,sort_keys=True,indent=2,allow_nan=False)+"\n")
    print("E09_CANCEL_BANK_INDEPENDENT_AUDIT",json.dumps(r,sort_keys=True,allow_nan=False))
