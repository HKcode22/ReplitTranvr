#!/usr/bin/env python3
"""Read, verify and score an existing SIX-head CatBoost research artifact.

This command only handles anonymized Jan--Mar 2024 historical schedules.
It NEVER forecasts a current flight, edits a model, verifies a live source,
publishes a new endpoint, or writes customer/production records.

Important: CatBoost .cbm files contain the *January-fit* trees. The February
intercept shifts were learned separately and MUST be reapplied after loading.
"""
import argparse
import hashlib
import json
import math
import re
from datetime import date
from pathlib import Path

import numpy as np
from catboost import CatBoostClassifier
from scipy.special import expit, logit

HEADS=("cancellation","operated_15","operated_30","operated_60","operated_120","material_60")
FEATURES=("carrier","origin","dest","route","month","dow","hour","hourbin","distancebin")
INPUTS=("FlightDate","Reporting_Airline","Flight_Number_Reporting_Airline",
        "Origin","Dest","CRSDepTime","Distance")
BUNDLE_STATUS="AUTHENTIC_BTS_SAME_COHORT_CATBOOST_DEVELOPMENT_ONLY"
HEX64=re.compile(r"^[a-f0-9]{64}$")


def refuse(reason):
    raise ValueError("CATBOOST_RESEARCH_SCORE_REFUSED: "+reason)


def clean_schedule(raw):
    if type(raw) is not dict or set(raw)!=set(INPUTS):
        refuse("exactly seven anonymous schedule attributes required, no passenger/PNR/outcome")
    if any(type(raw[k]) is not str or len(raw[k])>50 for k in INPUTS):
        refuse("all normalized anonymous schedule fields must be short strings")
    try:
        d=date.fromisoformat(raw["FlightDate"])
    except (ValueError,TypeError):
        refuse("invalid calendar date")
    # The archived four-month study reserved April, so it is not a scoring
    # sandbox. This CLI is not a current-dated flight prediction route.
    if not date(2024,1,1)<=d<=date(2024,3,31):
        refuse("historical Jan-Mar 2024 research-only scoring window")
    carrier=raw["Reporting_Airline"].upper()
    origin=raw["Origin"].upper()
    dest=raw["Dest"].upper()
    number=raw["Flight_Number_Reporting_Airline"]
    if not re.fullmatch(r"[A-Z0-9]{2,3}",carrier) or not re.fullmatch(r"[A-Z]{3}",origin) or not re.fullmatch(r"[A-Z]{3}",dest) or origin==dest or not re.fullmatch(r"[0-9]{1,6}",number):
        refuse("invalid reporting-service identity")
    t=raw["CRSDepTime"]
    if not re.fullmatch(r"[0-9]{1,4}",t):
        refuse("invalid scheduled departure HHMM")
    minute=int(t)%100
    hour=int(t)//100
    if hour>23 or minute>59:
        refuse("scheduled departure out of local-clock bounds")
    raw_distance=raw["Distance"]
    if raw_distance and not re.fullmatch(r"[0-9]+(?:\.[0-9]+)?",raw_distance):
        refuse("invalid nonnegative distance")
    distance=float(raw_distance) if raw_distance else float("nan")
    if math.isfinite(distance) and distance>=0:
        distancebin=str(int(distance//250))
    else:
        distancebin="missing"
    values=(carrier,origin,dest,origin+"-"+dest,str(d.month),
            str((d.weekday()+1)%7),str(hour),str(hour//4),distancebin)
    return {k:v for k,v in zip(FEATURES,values)}


def verify_report(report):
    if type(report) is not dict or report.get("status")!=BUNDLE_STATUS:
        refuse("wrong six-head research report schema")
    for key in ("holdoutOutcomesEvaluated","modelServingChanged",
                "independentTMinusQualified","customerReady","automaticPromotionAllowed"):
        if report.get(key) is not False:
            refuse("report claims non-research state: "+key)
    if set(report.get("sixFamilies",{}))!=set(HEADS):
        refuse("incomplete six-head artifact set")
    cohort=report.get("cohort",{})
    if not all(type(cohort.get(k)) is int and cohort[k]>0 for k in ("train","calibration","comparison","sealed")):
        refuse("invalid protected chronology")
    if cohort["sealed"]!=31001:
        refuse("unexpected protected 2024 April cohort count")
    source=report.get("sourceSha256")
    if type(source) is not list or len(source)!=4 or any(
        type(row) is not dict or not HEX64.fullmatch(row.get("sha256","")) for row in source
    ):
        refuse("four source SHA256 pins required")
    for name,meta in report["sixFamilies"].items():
        if type(meta) is not dict or not HEX64.fullmatch(meta.get("modelSha256","")):
            refuse("missing exact fitted weights SHA: "+name)
        shift=meta.get("calibrationInterceptShift")
        if type(shift) not in (int,float) or not math.isfinite(shift) or abs(shift)>20:
            refuse("missing bounded February intercept correction: "+name)
        if meta.get("customerReady") is not False or not 0<meta.get("trainRows",0)<cohort["train"]+1:
            refuse("invalid research-only family support: "+name)


def calibrated_probability(p,shift):
    if type(p) not in (int,float) or not math.isfinite(p) or not 0<=p<=1:
        refuse("nonfinite or nonprobability model output")
    return float(expit(logit(float(np.clip(p,1e-6,1-1e-6)))+shift))


def score_bundle(root,raw):
    root=Path(root)
    report_path=root/"catboost-report.json"
    if not report_path.is_file() or report_path.is_symlink() or report_path.stat().st_size>512*1024:
        refuse("bounded research report unavailable")
    report_bytes=report_path.read_bytes()
    report=json.loads(report_bytes)
    verify_report(report)
    fields=clean_schedule(raw)
    data=np.asarray([[fields[k] for k in FEATURES]],dtype=object)
    scores={}
    artifacts={}
    # Check all six SHA pins BEFORE using any model result.
    for name in HEADS:
        path=root/"models"/(name+".cbm")
        if not path.is_file() or path.is_symlink() or path.stat().st_size>24*1024*1024:
            refuse("missing bounded fitted CatBoost file: "+name)
        actual=hashlib.sha256(path.read_bytes()).hexdigest()
        if actual!=report["sixFamilies"][name]["modelSha256"]:
            refuse("model SHA mismatch: "+name)
        artifacts[name]=actual
    for name in HEADS:
        model=CatBoostClassifier()
        model.load_model(str(root/"models"/(name+".cbm")))
        if model.feature_names_!=[str(i) for i in range(len(FEATURES))]:
            refuse("wrong frozen schedule feature count: "+name)
        raw_score=float(model.predict_proba(data)[0,1])
        scores[name]=calibrated_probability(
            raw_score,report["sixFamilies"][name]["calibrationInterceptShift"])
    nested=[scores["operated_"+str(n)] for n in (15,30,60,120)]
    ordered=[min(nested[:i+1]) for i in range(len(nested))]
    composed=scores["cancellation"]+(1-scores["cancellation"])*ordered[2]
    return {
        "status":"RESEARCH_ONLY_FEB_CALIBRATED_CATBOOST_UNPROMOTED",
        "scores":scores,
        "conditionalOperatedDelayThresholdsMonotone":{
            str(n):ordered[i] for i,n in enumerate((15,30,60,120))},
        "directMaterialRaw":scores["material_60"],
        "composedMaterialFromCancellationAndOperated":composed,
        "materialModelCompositionDisagreement":abs(scores["material_60"]-composed),
        "calibration":"FEB_2024_INTERCEPT_REAPPLIED_TO_JAN_FIT_TREES",
        "featureContract":"FROZEN_NINE_BTS_RETROSPECTIVE_SCHEDULE_FIELDS",
        "researchPeriod":"2024-01-01..2024-03-31",
        "reportSha256":hashlib.sha256(report_bytes).hexdigest(),
        "modelSha256":artifacts,
        "sourceSha256":[x["sha256"] for x in report["sourceSha256"]],
        "protectedAprilOutcomesScored":False,
        "perFamilyTrainingSupportVerified":False,
        "independentAsOfSourceProven":False,
        "liveForecast":False,
        "customerReady":False,
        "automaticPromotionAllowed":False,
        "limitations":"Historical research only; no qualified T-minus source receipts, no head-specific deployment coverage catalog or independent prospective acceptance."
    }


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("bundle_dir",type=Path)
    ap.add_argument("anonymous_schedule_json",type=Path)
    args=ap.parse_args()
    if args.anonymous_schedule_json.stat().st_size>8192:
        refuse("anonymous schedule JSON too large")
    raw=json.loads(args.anonymous_schedule_json.read_text())
    print(json.dumps(score_bundle(args.bundle_dir,raw),indent=2,sort_keys=True))


if __name__=="__main__":
    main()
