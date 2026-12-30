#!/usr/bin/env python3
"""Independent pinned E07 individual specialist aggregate and byte audit, no native inference."""
import argparse,hashlib,json,zipfile
from pathlib import Path
from audit_pilot_e05_2025_forward_archive import inspect_archive,SCHEMA,TARGETS,SCENARIOS
from audit_pilot_e06_forward_catboost_archive import root
from audit_pilot_e07_early_ensemble_calibration import ROWS,check_map,check_metrics,require,nat,finite
from audit_pilot_e09_novdec_frozen_report import check_review,close
DIGEST="535a5486515514fccd1ebbe5af8026ae4354d3fc1361f6c90d10c35667690302"
ORIGINAL="97e05c43ecd4a4cfc94d7fcb1532b48fb255ddd982bd4cf4f788150cb675689f"
MODES=("DROPOUT_FULL","PEER_SPECIALIST")
STATES=("ORIGIN_UNAVAILABLE","ALL_FAA_UNAVAILABLE")
MODELS={m+"_"+k for m in MODES for k in ("RAW","INTERCEPT","PLATT")}
BASE="DROPOUT_FULL_RAW"
def paired(v,expected):
    ci=v["interval95"]
    require(v["status"]=="PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE" and v["dateBlocks"]==62 and v["replicates"]==320 and v["notProspective"] is True and v["noPromotion"] is True and close(v["catboostMinusNodeBrierPoint"],expected) and len(ci)==2 and all(finite(x) and -1<=x<=1 for x in ci) and ci[0]<=ci[1],"paired Brier arithmetic")
def cell(c,known,events):
    m=c["metrics"];require(set(m)==MODELS,"six fixed predictors")
    for v in m.values():check_metrics(v,known,events)
    q=c["pairedMinusDropoutRaw"];require(set(q)==MODELS-{BASE},"baseline comparisons")
    for k,v in q.items():paired(v,m[k]["brier"]-m[BASE]["brier"])
    q2=c["pairedCalibrationMinusOwnRaw"];require(set(q2)=={k for k in MODELS if not k.endswith("_RAW")},"within-model comparisons")
    for k,v in q2.items():paired(v,m[k]["brier"]-m[k.rsplit("_",1)[0]+"_RAW"]["brier"])
    cap=c["capacity"];require(cap["denominator"]=="ALL_SCHEDULED_INCLUDING_UNKNOWN_LABELS" and cap["selectedUsingLabels"] is False and cap["unverifiedSourceClocks"] is True and cap["noAutomaticModelPromotion"] is True and set(cap["capacities"])=={"0.05","0.1","0.2"},"review scope")
    captures={};invariance={}
    for fraction,v in cap["capacities"].items():
        slots=v["reviewSlots"]
        require(v["scheduledFlights"]==ROWS[2] and v["dailyDates"]==62 and v["knownPositiveEvents"]==events and v["unknownOutcomes"]==ROWS[2]-known and v["dailySlotsFromAllSchedules"] is True and nat(slots,ROWS[2]) and slots>0 and close(v["fraction"],float(fraction)) and set(v["models"])==MODELS,"same workload population")
        for q in v["models"].values():check_review(q,known,events,ROWS[2],slots)
        captures[fraction]={k:q["caughtKnownEvents"] for k,q in v["models"].items()}
        invariance[fraction]={k:captures[fraction][k]==captures[fraction][k.rsplit("_",1)[0]+"_RAW"] for k in q2}
    return {"brier":{k:v["brier"] for k,v in m.items()},"ece":{k:v["ece"] for k,v in m.items()},"auc":{k:v["rocAuc"] for k,v in m.items()},"logLoss":{k:v["logLoss"] for k,v in m.items()},"capture":captures,"sameCaptureAsOwnRaw":invariance,"pairedCalibrationIntervals":{k:v["interval95"] for k,v in q2.items()},"pairedBaselineIntervals":{k:v["interval95"] for k,v in c["pairedMinusDropoutRaw"].items()}}
def audit(path,old):
    for p,d in ((path,DIGEST),(old,ORIGINAL)):require(hashlib.sha256(p.read_bytes()).hexdigest()==d,"pinned archive bytes")
    require(inspect_archive(old)["actualNativeFits"]==20,"original source archive")
    with zipfile.ZipFile(path) as z,zipfile.ZipFile(old) as oz:
        p,r=root(z,"travnr-e07-early-individual-catboost-v1");op,o=root(oz,SCHEMA)
        require(r["status"]=="EARLY_INDIVIDUAL_CATBOOST_CALIBRATION_RESEARCH" and r["scheduledRoleRows"]==list(ROWS) and r["actualNativeFits"]==4 and r["actualInterceptMaps"]==r["actualPlattFits"]==8 and r["sourceMasksAreHypothetical"] is True,"fixed protocol")
        months=[f"2025-{i:02d}" for i in range(1,9)]
        require(r["baseFitMonths"]==months[:4] and r["calibrationMonths"]==months[4:6] and r["evaluationMonths"]==months[6:],"time roles")
        for k in ("globallySealedHoldout","originalSourceClocksVerified","protectedMonthsOpened","any2026Opened","calibrationUsesEvaluationLabels","selectionPerformed","promotionAllowed","customerReady"):require(r[k] is False,"no release "+k)
        receipts=json.loads(z.read(p+"bts-receipts.json"));prior=json.loads(oz.read(op+"bts-receipts.json"))["records"]
        require(len(receipts)==8 and [a["month"] for a in receipts]==months,"eight source receipts")
        for a,b in zip(receipts,prior):
            require(all(a[k]==b[k] for k in ("month","sourceSha256","privateCohortSha256","selectedSixHubSchedules","rawRows","sourceSelectionUsesLabels")),"source receipt parity")
        require(set(r["targets"])==set(TARGETS),"both targets")
        expected=set();scores={};support={}
        for t,v in r["targets"].items():
            require(v==json.loads(z.read(p+t+"/report.json")),"target report parity")
            require(v["target"]==t and v["actualNativeFits"]==2 and v["actualInterceptMaps"]==v["actualPlattFits"]==4 and v["evaluationScheduledRows"]==ROWS[2] and v["calibrationUsesEvaluationLabels"] is False and v["selectionPerformed"] is False,"target receipts")
            original=o["targetsByFold"]["fold1"][t];known=v["evaluationKnownRows"];events=v["evaluationEvents"]
            require(known==original["validationKnownRows"] and events==original["byScenario"]["NOMINAL"]["metrics"]["STANDARD_DROPOUT"]["positives"],"original evaluation census")
            require(len(v["nativeFits"])==2 and {x["mode"] for x in v["nativeFits"]}==set(MODES),"two native fits")
            require(v["nativeFits"]==json.loads(z.read(p+t+"/partial-native-fits.json")),"native fit receipt parity")
            fit_support=set();cal_support=set()
            for x in v["nativeFits"]:
                mode=x["mode"];name=p+t+"/"+mode+".cbm";expected.add(name);raw=z.read(name)
                prev=next(f for f in original["fits"] if f["candidate"]==mode)
                require(x["features"]==prev["features"] and x["artifact"]==mode+".cbm" and raw.startswith(b"CBM1") and hashlib.sha256(raw).hexdigest()==x["sha256"] and x["nativeReloadParity"] is True,"native byte/recipe")
                require("2025-01-01"<=x["firstFitDate"]<=x["lastFitDate"]<="2025-04-30" and nat(x["fitRows"],ROWS[0]) and nat(x["fitEvents"],x["fitRows"]) and min(x["fitEvents"],x["fitRows"]-x["fitEvents"])>=100 and finite(x["fitSeconds"]) and x["fitSeconds"]>0 and sum(x["trainOutageCensus"].values())==x["fitRows"] and set(x["trainOutageCensus"])==set(SCENARIOS),"fit roles")
                fit_support.add((x["fitRows"],x["fitEvents"]))
            require(len(fit_support)==1 and set(v["maps"])==set(MODES) and set(v["scores"])==set(STATES),"matched specialist roles")
            for maps in v["maps"].values():
                require(set(maps)==set(STATES),"two fixed mask maps")
                for m in maps.values():check_map(m);cal_support.add((m["knownRows"],m["events"]))
            require(len(cal_support)==1,"calibration label parity")
            f,fe=next(iter(fit_support));c,ce=next(iter(cal_support))
            require(f+c==original["trainKnownRows"] and fe+ce==o["sourceEligibility"]["folds"][0]["targetSupport"][t]["fit"]["positive"],"Jan-Jun combined original label support")
            support[t]={"fitRows":f,"fitEvents":fe,"calibrationRows":c,"calibrationEvents":ce,"evaluationKnown":known,"evaluationEvents":events}
            scores[t]={s:cell(q,known,events) for s,q in v["scores"].items()}
        require(len(expected)==4 and expected=={k for k in z.namelist() if k.endswith((".cbm",".txt"))},"exact four native weights")
    return {"status":"VERIFIED_INDIVIDUAL_FOUR_NATIVE_FITS_SIXTEEN_MAPS_NO_SELECTION","sourceRun":52710139409,"sourceArtifact":18224142730,"sourceZipSha256":DIGEST,"actualNativeFits":4,"actualInterceptMaps":8,"actualPlattFits":8,"auditNewFits":0,"nativeWeightsReexecutedByAudit":False,"scheduledRoleRows":list(ROWS),"support":support,"scorecard":scores,"customerReady":False,"promotionAllowed":False}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("original",type=Path);p.add_argument("--out",type=Path,required=True);a=p.parse_args()
    r=audit(a.archive,a.original);a.out.write_text(json.dumps(r,sort_keys=True,indent=2,allow_nan=False)+"\n")
    print("E07_INDIVIDUAL_INDEPENDENT_AUDIT",json.dumps(r,sort_keys=True,allow_nan=False))
