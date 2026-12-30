#!/usr/bin/env python3
"""Independent aggregate and native byte audit; no fitting or model selection."""
import argparse,hashlib,json,math,zipfile
from pathlib import Path
from audit_pilot_e05_2025_forward_archive import inspect_archive,SCHEMA,TARGETS,SCENARIOS
from audit_pilot_e06_forward_catboost_archive import root,compare_metric
MODELS=("LIGHTGBM_RAW","CATBOOST_RAW","MEAN_RAW","MEAN_GLOBAL_INTERCEPT","MEAN_SCENARIO_INTERCEPT","MEAN_SCENARIO_PLATT")
BASE="MEAN_RAW"
MAPS=MODELS[3:]
ROWS=(101215,52764,53507)
def require(ok,msg):
    if not ok:raise ValueError("E07_ARCHIVE_REFUSED: "+msg)
def finite(x):return type(x) in (int,float) and math.isfinite(x)
def nat(x,hi):return type(x) is int and 0<=x<=hi
def check_map(m):
    require(m["fitOnlyMayJune2025"] is True and m["evaluationLabelsUsed"] is False and
        "2025-05-01"<=m["firstDate"]<=m["lastDate"]<="2025-06-30","earlier calibration only")
    require(nat(m["knownRows"],ROWS[1]) and nat(m["events"],m["knownRows"]) and
        min(m["events"],m["knownRows"]-m["events"])>=100,"calibration class support")
    require(finite(m["intercept"]) and abs(m["intercept"])<=20 and len(m["platt"])==2
        and all(finite(x) for x in m["platt"]) and .1<=m["platt"][0]<=5 and -12<=m["platt"][1]<=12,"monotone calibration")
def check_metrics(m,known,events):
    compare_metric(m,None,known,events)
    require(finite(m["logLoss"]) and m["logLoss"]>=0 and abs(m["prevalence"]-events/known)<1e-10,"proper loss")
    bins=m["reliabilityBins"]
    require(isinstance(bins,list) and 1<=len(bins)<=10 and len({b["bin"] for b in bins})==len(bins),"unique reliability bins")
    total=pos=ece=0
    for b in bins:
        k=b["bin"];n=b["rows"];p=b["predicted"];y=b["observed"]
        require(nat(k,9) and nat(n,known) and n>0 and finite(p) and finite(y)
            and k/10-1e-12<=p<=(k+1)/10+1e-12 and 0<=y<=1,"reliability support")
        require(abs(n*y-round(n*y))<1e-7,"observed events integer")
        total+=n;pos+=round(n*y);ece+=n/known*abs(p-y)
    require(total==known and pos==events and abs(ece-m["ece"])<1e-10,"reliability census/ECE")
def check_cell(c,known,events):
    m=c["metrics"];require(set(m)==set(MODELS),"six fixed predictors")
    for v in m.values():check_metrics(v,known,events)
    paired=c["pairedMinusRawMean"];require(set(paired)==set(MODELS)-{BASE},"five paired comparisons")
    for k,v in paired.items():
        ci=v["interval95"];d=v["catboostMinusNodeBrierPoint"]
        require(v["status"]=="PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE" and v["dateBlocks"]==62 and v["replicates"]==320
            and v["notProspective"] is True and v["noPromotion"] is True and finite(d)
            and abs(d-(m[k]["brier"]-m[BASE]["brier"]))<1e-10 and len(ci)==2
            and all(finite(x) and -1<=x<=1 for x in ci) and ci[0]<=ci[1],"paired 62-day Brier")
    cap=c["capacity"];require(cap["denominator"]=="ALL_SCHEDULED_INCLUDING_UNKNOWN_LABELS"
        and cap["selectedUsingLabels"] is False and cap["unverifiedSourceClocks"] is True and cap["noAutomaticModelPromotion"] is True,"review scope")
    require(set(cap["capacities"])=={"0.05","0.1","0.2"},"three reviewer budgets")
    capture={}
    for fraction,v in cap["capacities"].items():
        slots=v["reviewSlots"]
        require(v["scheduledFlights"]==ROWS[2] and v["dailyDates"]==62 and v["knownPositiveEvents"]==events
            and v["unknownOutcomes"]==ROWS[2]-known and v["dailySlotsFromAllSchedules"] is True
            and nat(slots,ROWS[2]) and slots>0 and set(v["models"])==set(MODELS),"same review population")
        for k,q in v["models"].items():
            a,b,d=(q[j] for j in ("caughtKnownEvents","knownFalseReviews","unknownOutcomeReviews"))
            require(all(nat(j,slots) for j in (a,b,d)) and a+b+d==slots and a<=events and b<=known-events
                and d<=ROWS[2]-known and q["missedKnownEvents"]==events-a,"review slot conservation")
        capture[fraction]={k:q["caughtKnownEvents"] for k,q in v["models"].items()}
    return {"brier":{k:v["brier"] for k,v in m.items()},"ece":{k:v["ece"] for k,v in m.items()},
        "auc":{k:v["rocAuc"] for k,v in m.items()},"logLoss":{k:v["logLoss"] for k,v in m.items()},
        "capture":capture,"pairedIntervals":{k:v["interval95"] for k,v in paired.items()}}
def audit(path,oldpath):
    require(inspect_archive(oldpath)["actualNativeFits"]==20,"original source archive")
    with zipfile.ZipFile(path) as z,zipfile.ZipFile(oldpath) as oz:
        p,r=root(z,"travnr-e07-early-ensemble-calibration-v1");op,o=root(oz,SCHEMA)
        require(r["status"]=="EARLY_CHRONOLOGICAL_CALIBRATION_RESEARCH" and r["scheduledRoleRows"]==list(ROWS)
            and r["actualBaseFitCount"]==4 and r["actualPlattFitCount"]==r["actualInterceptMapCount"]==8
            and r["fixedEnsembleWeight"]==.5 and r["sourceMasksAreHypothetical"] is True,"completed fixed protocol")
        months=[f"2025-{i:02d}" for i in range(1,9)]
        require(r["baseFitMonths"]==months[:4] and r["calibrationMonths"]==months[4:6] and r["evaluationMonths"]==months[6:],"strict chronological dates")
        for k in ("globallySealedHoldout","originalSourceClocksVerified","protectedMonthsOpened","any2026Opened","calibrationUsesEvaluationLabels","selectionPerformed","promotionAllowed","customerReady"):
            require(r[k] is False,"no release "+k)
        receipts=json.loads(z.read(p+"bts-receipts.json"));prior=json.loads(oz.read(op+"bts-receipts.json"))["records"]
        require(len(receipts)==8,"eight source receipts")
        for a,b in zip(receipts,prior):
            require(all(a[k]==b[k] for k in ("month","sourceSha256","privateCohortSha256","selectedSixHubSchedules","rawRows","sourceSelectionUsesLabels")),"original source receipt")
        require(set(r["targets"])==set(TARGETS),"both targets")
        expected=set();scores={};totals={k:{"lowerBrier":0,"lowerECE":0,"higherCapture":0,"sameCapture":0,"intervalBelowZero":0} for k in MAPS}
        for t,v in r["targets"].items():
            require(v["target"]==t and v["actualBaseFitCount"]==2 and v["actualPlattFitCount"]==v["actualInterceptMapCount"]==4
                and v["evaluationScheduledRows"]==ROWS[2] and v["calibrationUsesEvaluationLabels"] is False and v["selectionPerformed"] is False,"target receipts")
            original=o["targetsByFold"]["fold1"][t];known=v["evaluationKnownRows"];events=v["evaluationEvents"]
            require(known==original["validationKnownRows"] and events==original["byScenario"]["NOMINAL"]["metrics"]["STANDARD_DROPOUT"]["positives"],"original evaluation labels census")
            require(len(v["nativeFits"])==2 and {x["algorithm"] for x in v["nativeFits"]}=={"LIGHTGBM","CATBOOST"},"two native fits")
            for x in v["nativeFits"]:
                name=p+t+"/"+x["artifact"];expected.add(name);raw=z.read(name)
                require(x["nativeReloadParity"] is True and "2025-01-01"<=x["firstFitDate"]<=x["lastFitDate"]<="2025-04-30"
                    and nat(x["fitRows"],ROWS[0]) and nat(x["fitEvents"],x["fitRows"]) and min(x["fitEvents"],x["fitRows"]-x["fitEvents"])>=100
                    and finite(x["fitSeconds"]) and x["fitSeconds"]>0 and sum(x["trainOutageCensus"].values())==x["fitRows"]
                    and set(x["trainOutageCensus"])==set(SCENARIOS) and hashlib.sha256(raw).hexdigest()==x["sha256"],"native weight and train-role receipt")
                require((x["algorithm"]=="CATBOOST" and x["artifact"]=="CATBOOST.cbm" and raw.startswith(b"CBM1")) or
                    (x["algorithm"]=="LIGHTGBM" and x["artifact"]=="LIGHTGBM.txt" and raw.startswith(b"tree")),"native file format")
            require(set(v["calibrationMaps"])==set(v["scores"])==set(SCENARIOS),"four fixed masks")
            for m in v["calibrationMaps"].values():check_map(m)
            scores[t]={}
            for s,c in v["scores"].items():
                card=check_cell(c,known,events);scores[t][s]=card
                for k in MAPS:
                    a=totals[k];a["lowerBrier"]+=card["brier"][k]<card["brier"][BASE]
                    a["lowerECE"]+=card["ece"][k]<card["ece"][BASE]
                    a["higherCapture"]+=card["capture"]["0.1"][k]>card["capture"]["0.1"][BASE]
                    a["sameCapture"]+=card["capture"]["0.1"][k]==card["capture"]["0.1"][BASE]
                    a["intervalBelowZero"]+=card["pairedIntervals"][k][1]<0
        require(len(expected)==4 and expected=={k for k in z.namelist() if k.endswith((".cbm",".txt"))},"exact four saved weights")
    return {"schema":"travnr-e07-early-ensemble-independent-audit-v1","status":"VERIFIED_FOUR_NATIVE_FITS_SIXTEEN_MAPS_NO_SELECTION",
        "sourceRun":52699403216,"sourceArtifact":18219571858,"actualBaseFits":4,"actualPlattFits":8,"actualInterceptMaps":8,
        "auditNewFits":0,"scheduledRoleRows":list(ROWS),"scorecard":scores,"calibrationTotals":totals,
        "customerReady":False,"promotionAllowed":False,"liveCustomerHold":True}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("original",type=Path);p.add_argument("--out",type=Path,required=True);a=p.parse_args()
    r=audit(a.archive,a.original);a.out.write_text(json.dumps(r,sort_keys=True,indent=2,allow_nan=False)+"\n")
    print("E07_EARLY_INDEPENDENT_AUDIT",json.dumps(r,sort_keys=True,allow_nan=False))
