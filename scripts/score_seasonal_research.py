#!/usr/bin/env python3
"""Verify and score original six REAL 2023-season CBMs on fictional March 2024 inputs.

RESEARCH-ONLY. The six genuine models fit four 2023 seasons + Jan 2024 and
applied February 2024 intercepts; they were NOT promoted. This command
cannot accept April 2024, today's flights, PNR, names, current status,
tail or arrival evidence and cannot create an airline issued-at forecast.
"""
import argparse,hashlib,json,math
from pathlib import Path
import numpy as np
from catboost import CatBoostClassifier
from score_catboost_bundle import clean_schedule,FEATURES,HEADS,refuse,calibrated_probability
from audit_seasonal_coherence import reconcile

def require(ok,reason):
 if not ok:refuse("seasonal: "+reason)

def validate_seasonal_report(report):
 require(type(report) is dict and
  report.get("status")=="SIX_HEAD_MATCHED_2023_SEASONS_HISTORICAL_ABLATION_NO_PROMOTION",
  "unverified 2023 seasonal model report")
 require(report.get("originalModelRunId")==50477543604 and
  report.get("heldApril2024OutcomesUsed") is False and
  report.get("automaticPromotionAllowed") is False and
  report.get("customerReady") is False and report.get("modelServingChanged") is False,
  "not a frozen/no-customer-research model")
 require(report.get("preCutoffTrainingMonths")==[
  "2023-02","2023-05","2023-08","2023-11","2024-01"],
  "wrong or post-cutoff training period")
 require(report.get("features")==list(FEATURES),"changed or postflight source feature list")
 require(report.get("originalJanFebMar",{}).get("sealed",0)>0 and
  report.get("sampledOlderSchedules",0)>=10000,
  "missing original protected holdout or older season fit")
 needhex=lambda x:type(x) is str and len(x)==64 and all(y in '0123456789abcdef' for y in x)
 for k in ("olderSeasonSources","originalSourceSha256"):
  group=report.get(k)
  require(type(group) is list and len(group)==4 and
   all(type(r) is dict and needhex(r.get("sha256")) for r in group),
   "missing source SHA provenance")
 heads=report.get("sixHeads")
 require(type(heads) is dict and set(heads)==set(HEADS),"all six trained heads required")
 for name,meta in heads.items():
  require(type(meta) is dict and needhex(meta.get("seasonalModelSha256")) and
   needhex(meta.get("originalJanOnlyModelSha256")) and
   meta.get("noAprilOutcomeUse") is True and
   meta.get("noCustomerModelPromotion") is True and
   type(meta.get("februaryOnlyCalibrationInterceptShift")) in (float,int) and
   math.isfinite(meta["februaryOnlyCalibrationInterceptShift"]) and
   abs(meta["februaryOnlyCalibrationInterceptShift"])<20,
   "invalid fitted CBM or February offset for "+name)
 return True

def score_seasonal(root,schedule):
 root=Path(root)
 reportPath=root/"seasonal"/"seasonal-catboost-comparison.json"
 require(reportPath.is_file() and not reportPath.is_symlink() and
  0<reportPath.stat().st_size<512*1024,"bounded seasonal report missing")
 reportBytes=reportPath.read_bytes()
 metadata=json.loads(reportBytes)
 validate_seasonal_report(metadata)
 f=clean_schedule(schedule)  # March historical only, April SEALED, no traveler records.
 x=np.asarray([[f[k] for k in FEATURES]],dtype=object)
 found={}
 for name in HEADS:
  path=root/"seasonal"/"models"/(name+".cbm")
  require(path.is_file() and not path.is_symlink() and
   0<path.stat().st_size<40*1024*1024,"invalid bounded CBM: "+name)
  digest=hashlib.sha256(path.read_bytes()).hexdigest()
  require(digest==metadata["sixHeads"][name]["seasonalModelSha256"],
   "rejected CBM mismatch "+name)
  found[name]=digest
 scores={}
 for name in HEADS:
  model=CatBoostClassifier()
  model.load_model(str(root/"seasonal"/"models"/(name+".cbm")))
  require(model.feature_names_==[str(i) for i in range(len(FEATURES))],
   "nine-category schedule input order was altered")
  raw=float(model.predict_proba(x)[0,1])
  shift=metadata["sixHeads"][name]["februaryOnlyCalibrationInterceptShift"]
  scores[name]=calibrated_probability(raw,shift)
 diag=reconcile({k:np.asarray([v],dtype=float) for k,v in scores.items()})
 ordered=diag["clipped"][0].tolist()
 return {
  "status":"SIX_FITTED_SEASONAL_CATBOOST_RESEARCH_ONLY_NOT_ADMITTED",
  "scores":scores,
  "conditionalOperatedThresholdsMonotone":dict(zip(
   ["15","30","60","120"],ordered)),
  "directMaterialProbability":scores["material_60"],
  "coherentComposedMaterialProbability":float(diag["composed"][0]),
  "riskCrossedBeforeProjection":bool(diag["rawAnyThresholdCrossing"]),
  "directMinusComposed":float(scores["material_60"]-diag["composed"][0]),
  "sourceScheduleTokens":f,
  "modelSha256":found,
  "researchReportSha256":hashlib.sha256(reportBytes).hexdigest(),
  "sourceSha256":metadata["olderSeasonSources"],
  "calibration":"EACH_ORIGINAL_FEB2024_INTERCEPT_ONLY_APPLIED_TO_FROZEN_2023_SEASON_TREES",
  "historicalStudy":"2024_JAN_MAR_ONLY","April2024ProtectedOutcomesRead":False,
  "familySpecificSupportVerified":False,
  "customerReady":False,"independentAsOfTMinusQualified":False,
  "liveFlightForecast":False,"automaticPromotionAllowed":False,
  "notice":"For development comparison only. Not a live flight status, licensed as-of forecast, airline action, ticket/waiver recommendation or production alert."
 }

def main():
 p=argparse.ArgumentParser(description=__doc__)
 p.add_argument("frozen_seasonal_artifact",type=Path)
 p.add_argument("anonymous_2024_march_schedule",type=Path)
 a=p.parse_args()
 s=a.anonymous_2024_march_schedule
 require(s.is_file() and not s.is_symlink() and 0<s.stat().st_size<=2048,
  "bounded fictional schedule JSON required")
 score=score_seasonal(a.frozen_seasonal_artifact,json.loads(s.read_text()))
 print(json.dumps(score,indent=2,sort_keys=True))
if __name__=="__main__":main()
