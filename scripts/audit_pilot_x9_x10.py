#!/usr/bin/env python3
"""Independent aggregate readback of X9 (routed ranker) and X10 (CatBoost grid) reports.
Re-derives the preregistered routing/selection decision from the reported April numbers with its OWN integer
arithmetic (not the experiment's function), and checks chronology flags, fit/map inventory, metric arithmetic,
review-slot conservation and paired-interval order. No native inference, no selection."""
import argparse,json,math
from pathlib import Path
from audit_pilot_e07_early_ensemble_calibration import check_metrics,ROWS
from audit_pilot_e09_novdec_frozen_report import check_review
SCEN=("NOMINAL","ORIGIN_UNAVAILABLE","PEER_UNAVAILABLE","ALL_FAA_UNAVAILABLE")
TARGETS={"cancellation","material_60"};CAP={"0.05","0.1","0.2"}
X9_FITS=("CAT_BINARY","CAT_RANK_S1","CAT_RANK_S2");X9_SCORES=set(X9_FITS)|{"ROUTED_S1"}
X10_FITS=("DEFAULT_D6_LR035","D4_LR035","D8_LR035","D6_LR070","D4_LR070","D6_LR035_I600")
FLAGS=("originalSourceClocksVerified","protectedMonthsOpened","customerReady","promotionAllowed")
def require(ok,msg):
    if not ok:raise ValueError("PILOT_X9_X10_READBACK_REFUSED: "+msg)
def finite(x):return type(x) in (int,float) and math.isfinite(x)
def route(b,r,ev):return "RANK" if ev>=100 and r>b and 10*r>=11*b else "BINARY"   # independent re-implementation
def pick(a):
    base=a["DEFAULT_D6_LR035"];best=min(sorted(a),key=lambda k:(a[k],k))
    return best if best!="DEFAULT_D6_LR035" and 100*a[best]<=99*base else "DEFAULT_D6_LR035"
def check_scenario(q,names,known,events,scheduled,paired_keys):
    m=q["metrics"];require(set(m)==set(names),"fixed predictor roster")
    for v in m.values():check_metrics(v,known,events)
    cap=q["allScheduledCapacity"];require(cap["denominator"]=="ALL_SCHEDULED_INCLUDING_UNKNOWN_LABELS" and set(cap["capacities"])==CAP and cap.get("selectedUsingLabels") is False,"review scope")
    out={}
    for f,v in cap["capacities"].items():
        require(v["scheduledFlights"]==scheduled and v["knownPositiveEvents"]==events and set(v["models"])==set(m),"review roster")
        for a in v["models"].values():check_review(a,known,events,scheduled,v["reviewSlots"])
        out[f]={k:a["caughtKnownEvents"] for k,a in v["models"].items()}
    for k in paired_keys:
        i=q[k]["interval95"];require(finite(i[0]) and finite(i[1]) and i[0]<=i[1] and q[k].get("noPromotion") is True,"paired "+k)
    return {"brier":{k:v["brier"] for k,v in m.items()},"capture":out,"paired":{k:q[k]["interval95"] for k in paired_keys}}
def audit(exp,r,known,events):
    require(r["schema"]=={"X9":"travnr-x9-routed-ranker-v1","X10":"travnr-x10-catboost-grid-v1"}[exp],"schema")
    require(r["status"].startswith("EXPOSED_HISTORICAL") and r["sourceMasksAreHypothetical"] is True,"exposed-historical scope")
    for k in FLAGS:require(r[k] is False,"prohibited claim "+k)
    require(r["baseFitMonths"]==["2025-01","2025-02","2025-03"] and r["selectionMonth"]=="2025-04" and r["calibrationMonths"]==["2025-05","2025-06"] and r["evaluationMonths"]==["2025-07","2025-08"],"chronology")
    require(r["target"] in TARGETS and r["evaluationKnownRows"]==known and r["evaluationEvents"]==events,"cohort")
    fits=r["fits"];names=X9_FITS if exp=="X9" else X10_FITS
    require([f["candidate"] for f in fits]==list(names) and r["actualNativeFits"]==len(names) and r["actualCalibrationMaps"]==4*len(names),"fit/map inventory")
    for f in fits:
        require(f["lastFitDate"]<="2025-03-31" and len(f["sha256"])==64 and set(f["maps"])==set(SCEN) and all(m["evaluationLabelsUsed"] is False for m in f["maps"].values()),"native receipt")
    derived={}
    if exp=="X9":
        require(r["evaluationLabelsUsedForRouting"] is False,"routing labels")
        for s,q in r["routing"].items():
            a=route(q["aprilBinaryCapture10"],q["aprilRankCaptureS1"],q["aprilKnownEvents"]);b=route(q["aprilBinaryCapture10"],q["aprilRankCaptureS2"],q["aprilKnownEvents"])
            require(a==q["routeS1"] and b==q["routeS2"] and q["seedsAgree"]==(a==b),"routing re-derivation "+s);derived[s]=a
        keys=("pairedRoutedMinusBinaryBrier","pairedRankMinusBinaryBrier");scores=X9_SCORES
    else:
        require(r["evaluationLabelsUsedForSelection"] is False and pick(r["meanAprilBrier"])==r["chosen"],"selection re-derivation");derived["chosen"]=r["chosen"]
        keys=("pairedChosenMinusDefaultBrier",);scores=set(X10_FITS)
    require(set(r["scenarios"])==set(SCEN),"four source masks")
    return {"derived":derived,"scenarios":{s:check_scenario(q,scores,known,events,ROWS[2],keys) for s,q in r["scenarios"].items()}}
def main():
    p=argparse.ArgumentParser();p.add_argument("experiment",choices=("X9","X10"));p.add_argument("cancellation",type=Path);p.add_argument("material_60",type=Path);p.add_argument("out",type=Path)
    p.add_argument("--known",type=int,default=ROWS[2]);p.add_argument("--events",default="cancellation=938,material_60=7214");a=p.parse_args()
    ev=dict(x.split("=") for x in a.events.split(","));res={}
    for t,path in (("cancellation",a.cancellation),("material_60",a.material_60)):
        r=json.loads(path.read_text());require(r["target"]==t,"target/file match");res[t]=audit(a.experiment,r,a.known,int(ev[t]))
    out={"status":"INDEPENDENT_AGGREGATE_READBACK_NO_NEW_FITS","experiment":a.experiment,"scorecard":res,"nativeInferenceRepeated":False,"customerReady":False,"promotionAllowed":False}
    a.out.write_text(json.dumps(out,sort_keys=True,indent=2,allow_nan=False)+"\n");print(a.experiment+"_INDEPENDENT_READBACK",json.dumps(out,sort_keys=True),flush=True)
if __name__=="__main__":main()
