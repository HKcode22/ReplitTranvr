#!/usr/bin/env python3
"""Independent digest-pinned X2/X4 aggregate evidence; no native inference or model selection."""
import argparse,hashlib,json,math,zipfile
from pathlib import Path
from audit_pilot_e06_forward_catboost_archive import root
from audit_pilot_e07_early_ensemble_calibration import check_metrics,ROWS
from audit_pilot_e09_novdec_frozen_report import check_review,close
from audit_pilot_e07_early_individual_catboost import paired
from audit_pilot_e05_novdec_frozen_archive import verify as verify_later
from audit_pilot_e07_early_individual_catboost import MODES,STATES
X2="6bb80876a2a9bc7f69d4a6638902d78064edc3baf7b6f76fc59fca2df8da7b40"
X4="f70687c2b191210fdaa176582fb5658f2d0045b2ff798040d5c227d51967e725"
OLD="535a5486515514fccd1ebbe5af8026ae4354d3fc1361f6c90d10c35667690302"
TARGETS={"cancellation","material_60"}
CAP={"0.05","0.1","0.2"}
THRESHOLDS=("1.0","0.2","0.1","0.05","0.02")
def require(ok,msg):
    if not ok:raise ValueError("PILOT_X2_X4_READBACK_REFUSED: "+msg)
def n(x,hi):return type(x) is int and 0<=x<=hi
def finite(x):return type(x) in (int,float) and math.isfinite(x)
def pin(p,d):
    require(p.stat().st_size<=30_000_000 and hashlib.sha256(p.read_bytes()).hexdigest()==d,"archive digest/size")
def flags(r,ks):
    require(all(r[k] is False for k in ks),"false research/release flags")
def check_map(m,prior):
    a=m["beta"];x=m["isotonicX"];y=m["isotonicY"]
    require(len(a)==3 and all(finite(v) for v in a) and all(.01<=v<=8 for v in a[:2]) and abs(a[2])<=12,"beta bounds")
    require(1<=len(x)==len(y)<=52764 and all(finite(v) and 0<=v<=1 for v in x+y) and all(a<b for a,b in zip(x,x[1:])) and all(a<=b for a,b in zip(y,y[1:])),"isotonic knots")
    require(m["calibrationRows"]==prior["knownRows"] and m["calibrationEvents"]==prior["events"] and m["firstDate"]==prior["firstDate"] and m["lastDate"]==prior["lastDate"] and m["evaluationLabelsUsed"] is False,"same earlier calibration support")
def x2(path,old):
    pin(path,X2);pin(old,OLD)
    with zipfile.ZipFile(path) as z,zipfile.ZipFile(old) as oz:
        p,r=root(z,"travnr-x2-frozen-beta-isotonic-v1");op,o=root(oz,"travnr-e07-early-individual-catboost-v1")
        require(r["status"]=="EXPOSED_HISTORICAL_CALIBRATION_RESEARCH" and r["sourceRun"]==52710139409 and r["scheduledRoleRows"]==o["scheduledRoleRows"]==list(ROWS),"X2 source scope")
        require(all(r[k]==o[k] for k in ("baseFitMonths","calibrationMonths","evaluationMonths")) and r["baseModelFits"]==0 and r["archivedNativeModelsReplayed"]==4 and r["newBetaFits"]==r["newIsotonicFits"]==8,"native and calibration count")
        flags(r,("evaluationLabelsUsedForCalibration","selectionPerformed","protectedMonthsOpened","originalSourceClocksVerified","customerReady","promotionAllowed"))
        require(json.loads(z.read(p+"bts-receipts.json"))==json.loads(oz.read(op+"bts-receipts.json")),"original eight source receipts")
        require(set(r["targets"])==TARGETS,"both targets")
        summary={};tot={k:{"lowerBrier":0,"capture10Higher":0,"capture10Same":0,"capture10Lower":0,"intervalBelowZero":0} for k in ("BETA","ISOTONIC")}
        for t,modes in r["targets"].items():
            require(set(modes)==set(MODES),"fixed modes")
            prior=o["targets"][t];known=prior["evaluationKnownRows"];events=prior["evaluationEvents"];summary[t]={}
            for mode,states in modes.items():
                require(set(states)==set(STATES),"fixed states");summary[t][mode]={}
                receipt=next(a for a in prior["nativeFits"] if a["mode"]==mode)
                for state,q in states.items():
                    require(q["modelSha256"]==receipt["sha256"] and q["originalReplayVerified"] is True,"original native identity")
                    check_map(q["maps"],prior["maps"][mode][state])
                    m=q["metrics"];base=prior["scores"][state]
                    require(set(m)=={"RAW","PLATT","BETA","ISOTONIC"},"four scores")
                    for v in m.values():check_metrics(v,known,events)
                    for k in ("RAW","PLATT"):
                        require(all(abs(m[k][j]-base["metrics"][mode+"_"+k][j])<1e-8 for j in ("brier","rocAuc","logLoss")),"baseline score parity")
                    require(set(q["pairedMinusPlatt"])=={"BETA","ISOTONIC"},"paired inventory")
                    cap=q["capacity"];flags(cap,("selectedUsingLabels",))
                    require(cap["denominator"]=="ALL_SCHEDULED_INCLUDING_UNKNOWN_LABELS" and set(cap["capacities"])==CAP,"review scope")
                    for f,v in cap["capacities"].items():
                        prev=base["capacity"]["capacities"][f];slots=v["reviewSlots"]
                        require(all(v[k]==prev[k] for k in ("scheduledFlights","dailyDates","reviewSlots","knownPositiveEvents","unknownOutcomes")) and set(v["models"])==set(m),"review roster")
                        for a in v["models"].values():check_review(a,known,events,ROWS[2],slots)
                        for k in ("RAW","PLATT"):require(v["models"][k]==prev["models"][mode+"_"+k],"baseline review parity")
                    capture={k:v["caughtKnownEvents"] for k,v in cap["capacities"]["0.1"]["models"].items()}
                    for k in ("BETA","ISOTONIC"):
                        v=q["pairedMinusPlatt"][k];paired(v,m[k]["brier"]-m["PLATT"]["brier"])
                        tot[k]["lowerBrier"]+=int(m[k]["brier"]<m["PLATT"]["brier"])
                        delta=capture[k]-capture["PLATT"];tot[k]["capture10Higher" if delta>0 else "capture10Lower" if delta<0 else "capture10Same"]+=1
                        tot[k]["intervalBelowZero"]+=int(v["interval95"][1]<0)
                    summary[t][mode][state]={"brier":{k:v["brier"] for k,v in m.items()},"capture10":capture,"intervals":{k:v["interval95"] for k,v in q["pairedMinusPlatt"].items()}}
        return {"sourceRun":53082407868,"sourceArtifact":18379515260,"newBaseFits":0,"verifiedMapReceipts":16,"comparisons":tot,"scorecard":summary}
def curve(q,base,known,events,scheduled):
    require(q["status"]=="EXPOSED_HISTORICAL_DESCRIPTIVE_ONLY" and q["fixedDisagreementThresholds"]==[1.,.2,.1,.05,.02] and q["scoresAreFixedMean"] is True and q["sourceMasksAreHypothetical"] is True,"fixed curve")
    flags(q,("thresholdSelectedUsingLabels","customerReady","promotionAllowed"))
    require(set(q["curve"])==set(THRESHOLDS),"five thresholds")
    prev=scheduled;prev_events=0;summary={}
    for key in THRESHOLDS:
        v=q["curve"][key];s=v["scored"];a=v["abstained"];k=v["knownOutcomesScored"];u=v["unknownOutcomesScored"];e=v["knownEventsAbstained"]
        require(v["maxAbsoluteDisagreement"]==float(key) and v["scheduled"]==scheduled and n(s,prev) and n(a,scheduled) and s+a==scheduled and close(v["coverage"],s/scheduled),"coverage conservation")
        require(n(k,known) and n(u,scheduled-known) and k+u==s and n(e,events) and e>=prev_events and e<=a and events-e<=k and v["knownEventsAllScheduled"]==events,"label conservation")
        loss=v["brierOnScoredKnown"];require((loss is None and k==0) or (k>0 and finite(loss) and 0<=loss<=1),"conditional loss")
        require(set(v["dailyCapacity"])==CAP,"three capacities")
        for f,c in v["dailyCapacity"].items():
            ref=base["allScheduledCapacity"]["capacities"][f];slots=ref["reviewSlots"]
            r=c["reviewed"];tp=c["capturedKnownEvents"];fp=c["knownFalseReviews"];ur=c["unknownOutcomeReviews"]
            require(c["slots"]==slots and n(r,min(slots,s)) and c["unusedSlots"]==slots-r and n(tp,events-e) and n(fp,known-events) and n(ur,u) and tp+fp+ur==r and c["missedKnownEvents"]==events-tp and close(c["recallAllKnownEvents"],tp/events),"review conservation")
            if key=="1.0":
                old=ref["models"]["FIXED_DROPOUT_MEAN"]
                require(r==slots and tp==old["caughtKnownEvents"] and fp==old["knownFalseReviews"] and ur==old["unknownOutcomeReviews"],"full coverage baseline review parity")
        if key=="1.0":require(s==scheduled and e==0 and close(loss,base["metrics"]["FIXED_DROPOUT_MEAN"]["brier"]),"full coverage loss parity")
        summary[key]={"coverage":v["coverage"],"abstainedKnownEvents":e,"brierScored":loss,**v["dailyCapacity"]["0.1"]}
        prev=s;prev_events=e
    return summary
def x4(path,old):
    pin(path,X4);prior=verify_later(old)
    with zipfile.ZipFile(path) as z,zipfile.ZipFile(old) as oz:
        _,r=root(z,"travnr-x4-novdec-frozen-risk-coverage-v1");o=json.loads(oz.read("report.json"))
        require(r["status"]=="HISTORICAL_FROZEN_RISK_COVERAGE_NO_NEW_FITS" and r["scheduledRows"]==52472 and r["actualNewModelFitCount"]==0 and r["frozenLightGBMWeightsRead"]==r["frozenCatBoostWeightsRead"]==4 and r["fixedEnsembleWeight"]==.5,"fixed replay")
        flags(r,("globallySealedHoldout","modelSelectionPerformed","calibrationPerformed","originalSourceClocksVerified","protectedMonthsOpened","any2026Opened","independentProspectiveValidation","promotionAllowed","customerReady"))
        require(all(r[k]==o[k] for k in ("sourceMonths","originalBtsReceipts","originalSourceStatusByMonth","knownTargetSupport")),"original audited roster")
        require(set(r["targets"])==TARGETS,"two targets");out={}
        for t,states in r["targets"].items():
            require(set(states)==set(o["targets"][t]),"four states");out[t]={}
            k=r["knownTargetSupport"][t];known=k["known"];events=k["positive"]
            for state,q in states.items():
                for key,name in (("ORIGINAL_LGBM_DROPOUT","STANDARD_DROPOUT"),("ORIGINAL_LGBM_CLEAN","CLEAN_FULL")):
                    require(all(abs(q["metrics"][key][m]-o["targets"][t][state]["metrics"][name][m])<1e-9 for m in ("brier","rocAuc","averagePrecision","ece")),"frozen baseline parity")
                out[t][state]=curve(q["riskCoverage"],q,known,events,52472)
        return {"sourceRun":53083165794,"sourceArtifact":18378253229,"newBaseFits":0,"scheduledRows":52472,"scorecard":out}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("experiment",choices=("X2","X4"));p.add_argument("archive",type=Path);p.add_argument("baseline",type=Path);p.add_argument("out",type=Path);a=p.parse_args()
    r=(x2 if a.experiment=="X2" else x4)(a.archive,a.baseline)
    result={"status":"INDEPENDENT_AGGREGATE_READBACK_NO_NEW_FITS",**r,"nativeInferenceRepeated":False,"customerReady":False,"promotionAllowed":False}
    a.out.write_text(json.dumps(result,sort_keys=True,indent=2,allow_nan=False)+"\n")
    print(a.experiment+"_INDEPENDENT_READBACK",json.dumps(result,sort_keys=True,allow_nan=False),flush=True)
