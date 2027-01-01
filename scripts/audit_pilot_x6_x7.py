#!/usr/bin/env python3
"""Independent aggregate readback of X6 (daily ranking) and X7 (balanced-mask) target reports.
No native inference, no selection. Checks schema, prohibited claims, fit/map inventory,
metric/reliability arithmetic, review-slot conservation and paired-interval arithmetic."""
import argparse,json,math
from pathlib import Path
from audit_pilot_e07_early_ensemble_calibration import check_metrics,ROWS
from audit_pilot_e09_novdec_frozen_report import check_review,close
SCEN=("NOMINAL","ORIGIN_UNAVAILABLE","PEER_UNAVAILABLE","ALL_FAA_UNAVAILABLE")
TARGETS={"cancellation","material_60"}
CAP={"0.05","0.1","0.2"}
X6_KINDS=("LGBM_BINARY","LGBM_RANK","CAT_BINARY","CAT_RANK")
X7_ALGOS=("LIGHTGBM","CATBOOST")
FLAGS=("originalSourceClocksVerified","protectedMonthsOpened","selectionPerformed","customerReady","promotionAllowed")
def require(ok,msg):
    if not ok:raise ValueError("PILOT_X6_X7_READBACK_REFUSED: "+msg)
def finite(x):return type(x) in (int,float) and math.isfinite(x)
def expected_scores(exp):
    if exp=="X6":return {k for k in X6_KINDS}|{k+"_RAW" for k in X6_KINDS if k.endswith("BINARY")}
    return {a+s for a in X7_ALGOS for s in ("_BASE_RAW","_AUG_RAW","_BASE_CAL","_AUG_CAL")}
def check_paired(v):
    require(finite(v["interval95"][0]) and finite(v["interval95"][1]) and v["interval95"][0]<=v["interval95"][1],"paired interval order")
    require(v.get("notProspective") is True and v.get("noPromotion") is True,"paired descriptive-only flags")
def check_scenario(exp,q,known,events,scheduled):
    m=q["metrics"];require(set(m)==expected_scores(exp),"fixed predictor roster")
    for v in m.values():check_metrics(v,known,events)
    cap=q["allScheduledCapacity" if exp=="X6" else "capacity"]
    require(cap["denominator"]=="ALL_SCHEDULED_INCLUDING_UNKNOWN_LABELS" and set(cap["capacities"])==CAP and cap.get("selectedUsingLabels") is False,"review scope")
    out={}
    for f,v in cap["capacities"].items():
        require(v["scheduledFlights"]==scheduled and v["knownPositiveEvents"]==events and set(v["models"])==set(m),"review roster")
        for a in v["models"].values():check_review(a,known,events,scheduled,v["reviewSlots"])
        out[f]={k:a["caughtKnownEvents"] for k,a in v["models"].items()}
    paired=q["pairedRankMinusBinary"] if exp=="X6" else q["pairedAugMinusBaselineCal"]
    require(set(paired)==({"LGBM","CAT"} if exp=="X6" else set(X7_ALGOS)),"paired inventory")
    for v in paired.values():check_paired(v)
    return {"brier":{k:v["brier"] for k,v in m.items()},"capture":out,"paired":{k:v["interval95"] for k,v in paired.items()}}
def audit_report(exp,r,known,events):
    require(r["schema"]=={"X6":"travnr-x6-daily-ranking-v1","X7":"travnr-x7-balanced-mask-v1"}[exp],"schema")
    require(r["status"].startswith("EXPOSED_HISTORICAL") and r["sourceMasksAreHypothetical"] is True,"exposed-historical scope")
    for k in FLAGS:require(r[k] is False,"prohibited claim "+k)
    require(r["target"] in TARGETS,"target")
    fits=r["fits"];n=len(fits)
    if exp=="X6":
        require(n==4 and r["actualNativeFits"]==4 and [f["candidate"] for f in fits]==list(X6_KINDS) and r["actualCalibrationMaps"]==16,"X6 fit/map inventory")
        require(r["evaluationKnownRows"]==known and r["evaluationEvents"]==events and r["evaluationScheduledRows"]==ROWS[2] and r["fitScheduledRows"]>0,"X6 cohort")
        for f in fits:require(f["nativeReloadParity"] is True and len(f["sha256"])==64 and set(f["maps"])==set(SCEN) and f["fitEvents"]>0,"X6 native receipt")
    else:
        require(n==2 and r["actualNativeFits"]==2 and r["frozenBaselineWeights"]==2 and r["actualCalibrationMaps"]==16 and r["scheduledRoleRows"]==list(ROWS),"X7 fit/map inventory")
        for f in fits:
            require(f["nativeReloadParity"] is True and f["originalReplayVerified"] is True and len(f["sha256"])==64 and f["sha256"]!=f["baselineSha256"] and set(f["maps"])==set(SCEN),"X7 native receipt")
            require(abs(f["effectiveWeight"]-f["originalFitRows"])<1e-6 and f["augmentedViews"]==4*f["originalFitRows"],"X7 weight conservation")
    require(set(r["scenarios"])==set(SCEN),"four source masks")
    return {s:check_scenario(exp,q,known,events,ROWS[2]) for s,q in r["scenarios"].items()}
def main():
    p=argparse.ArgumentParser();p.add_argument("experiment",choices=("X6","X7"));p.add_argument("cancellation",type=Path);p.add_argument("material_60",type=Path)
    p.add_argument("out",type=Path);p.add_argument("--known",type=int,default=ROWS[2]);p.add_argument("--events",type=str,default="cancellation=938,material_60=7214");a=p.parse_args()
    ev=dict(x.split("=") for x in a.events.split(","));res={}
    for t,path in (("cancellation",a.cancellation),("material_60",a.material_60)):
        r=json.loads(path.read_text());require(r["target"]==t,"target/file match")
        res[t]=audit_report(a.experiment,r,a.known,int(ev[t]))
    out={"status":"INDEPENDENT_AGGREGATE_READBACK_NO_NEW_FITS","experiment":a.experiment,"scorecard":res,"nativeInferenceRepeated":False,"customerReady":False,"promotionAllowed":False}
    a.out.write_text(json.dumps(out,sort_keys=True,indent=2,allow_nan=False)+"\n");print(a.experiment+"_INDEPENDENT_READBACK",json.dumps(out,sort_keys=True),flush=True)
if __name__=="__main__":main()
