#!/usr/bin/env python3
"""Descriptive three-window source-routing stability; no training/selection/release."""
import argparse,json,math
from pathlib import Path
from audit_pilot_e05_2025_forward_archive import inspect_archive, TARGETS, SCENARIOS, COMPATIBLE
from audit_pilot_e05_novdec_frozen_archive import verify

WINDOWS=("JUL_AUG_2025","SEP_OCT_2025","NOV_DEC_2025")
ROWS=(53507,54092,52472)
def require(ok,msg):
    if not ok:raise ValueError("E09_CROSS_WINDOW_REFUSED: "+msg)
def finite(v):return type(v) in (int,float) and math.isfinite(v)
def count(v,hi):return type(v) is int and 0<=v<=hi

def cell(row,slots,routed,dropout,unknown,route_brier,dropout_brier,delta,interval,expert):
    require(type(row) is int and row>0 and count(slots,row) and slots>0,"scheduled capacity")
    require(all(count(v,slots) for v in (routed,dropout,unknown)) and routed+unknown<=slots,"review counts")
    require(all(finite(v) and 0<=v<=1 for v in (route_brier,dropout_brier)),"Brier bounds")
    require(finite(delta) and abs(delta-(route_brier-dropout_brier))<1e-10,"Brier arithmetic")
    require(type(interval) is list and len(interval)==2 and all(finite(v) and -1<=v<=1 for v in interval)
            and interval[0]<=interval[1],"descriptive interval")
    direction="ROUTE_LOWER" if interval[1]<0 else "DROPOUT_LOWER" if interval[0]>0 else "UNRESOLVED"
    return {"scheduledRows":row,"reviewSlots":slots,"routedCaught":routed,"dropoutCaught":dropout,
            "routedUnknownReviews":unknown,"captureDelta":routed-dropout,
            "captureDeltaPer100Slots":100*(routed-dropout)/slots,
            "routedBrier":route_brier,"dropoutBrier":dropout_brier,"brierDelta":delta,
            "interval95Descriptive":interval,"intervalDirection":direction,"fixedExpert":expert}

def summarize(cells):
    require(list(cells)==list(WINDOWS),"exact ordered three windows")
    v=list(cells.values());d=[x["brierDelta"] for x in v];c=[x["captureDelta"] for x in v]
    direction=[x["intervalDirection"] for x in v]
    return {"windows":cells,"brierPointDirectionReversal":min(d)<0<max(d),
      "captureDirectionReversal":min(c)<0<max(c),
      "opposedDescriptiveIntervals":"ROUTE_LOWER" in direction and "DROPOUT_LOWER" in direction,
      "brierCaptureTradeoffWindows":[w for w,x in cells.items() if x["brierDelta"]*x["captureDelta"]>0],
      "routeLowerBrierWindows":sum(x<0 for x in d),"routeHigherCaptureWindows":sum(x>0 for x in c),
      "routeLowerDescriptiveIntervalWindows":direction.count("ROUTE_LOWER"),
      "dropoutLowerDescriptiveIntervalWindows":direction.count("DROPOUT_LOWER"),
      "unresolvedDescriptiveIntervalWindows":direction.count("UNRESOLVED"),
      "worstObservedRouteBrierPenalty":max(0,*d),
      "worstObservedDropoutBrierPenalty":max(0,*[-x for x in d]),
      "worstObservedRouteCaptureLoss":max(0,*[-x for x in c]),
      "worstObservedDropoutCaptureLoss":max(0,*c)}

def analyze(forward,later):
    require(forward.get("status")=="VERIFIED_TWENTY_2025_NATIVE_FITS_NO_PROMOTION"
            and forward.get("sourceRunId")==52683620977 and forward.get("actualNativeFits")==20,"original forward audit")
    require(later.get("status")=="VERIFIED_COMPLETED_ORIGINAL_REPORT_FAILED_ONLY_AFTER_LAST_OUTPUT"
            and later.get("sourceRunId")==52687266807 and later.get("newModelFits")==0
            and later.get("nativeOriginalFold2WeightsRead")==10 and later.get("scheduledRows")==ROWS[2],"original frozen transfer audit")
    require(all(z.get("liveCustomerHold") is True and z.get("customerReady") is False
                and z.get("independentProspectiveValidation") is False for z in (forward,later))
            and forward.get("canPromote") is False and later.get("promotionAllowed") is False,"release boundaries")
    require(set(forward["historicalResearchScorecard"])=={"fold1","fold2"} and set(later["scorecard"])==set(TARGETS),"target/fold roster")
    for v in forward["historicalResearchScorecard"].values():require(set(v)==set(TARGETS),"target roster")
    result={}
    for target in TARGETS:
        result[target]={}
        for scenario in SCENARIOS:
            cells={}
            for i,fold in enumerate(("fold1","fold2")):
                target_rows=forward["historicalResearchScorecard"][fold][target]
                require(set(target_rows)==set(SCENARIOS),"forward scenario roster")
                x=target_rows[scenario];q=x["tenPctAllScheduledReview"]
                require(x["scheduledValidationRows"]==ROWS[i] and x["fixedExpert"]==COMPATIBLE[scenario],"original fold population and route")
                cells[WINDOWS[i]]=cell(ROWS[i],q["slots"],q["routedKnownCaught"],q["dropoutKnownCaught"],q["unknownOutcomeReviewsRouted"],
                    x["routedBrier"],x["dropoutBrier"],x["routedMinusDropoutBrier"],x["descriptive95PairedDayInterval"],x["fixedExpert"])
            require(set(later["scorecard"][target])==set(SCENARIOS),"later scenario roster")
            x=later["scorecard"][target][scenario];q=x["tenPctReview"]
            require(x["routedModel"]==COMPATIBLE[scenario],"later route")
            cells[WINDOWS[2]]=cell(ROWS[2],q["slots"],q["routedCaught"],q["dropoutCaught"],q["routedUnknown"],
                x["routedBrier"],x["dropoutBrier"],x["routedMinusDropoutBrier"],x["paired61Day95Descriptive"],x["routedModel"])
            result[target][scenario]=summarize(cells)
    return {"schema":"travnr-e09-cross-window-source-routing-stability-v1",
      "status":"DESCRIPTIVE_HISTORICAL_STABILITY_NO_SELECTION","windows":list(WINDOWS),
      "scheduledRowsByWindow":dict(zip(WINDOWS,ROWS)),"totalScheduledWindowRows":sum(ROWS),
      "priorNativeFitsAudited":20,"laterFrozenWeightsReused":10,"newModelFits":0,
      "scenarioCells":24,"scorecard":result,"independentProspectiveValidation":False,
      "globallySealedHoldout":False,"originalSourceClocksVerified":False,"realOutageRatesVerified":False,
      "pooledConfidenceIntervalComputed":False,"modelSelectionPerformed":False,
      "promotionAllowed":False,"customerReady":False,"liveCustomerHold":True}

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("forward",type=Path);p.add_argument("later",type=Path)
    p.add_argument("--out",type=Path,required=True);a=p.parse_args()
    result=analyze(inspect_archive(a.forward),verify(a.later))
    a.out.write_text(json.dumps(result,sort_keys=True,indent=2,allow_nan=False)+"\n")
    print("E09_CROSS_WINDOW_STABILITY",json.dumps(result,sort_keys=True,allow_nan=False))
