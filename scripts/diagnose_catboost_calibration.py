#!/usr/bin/env python3
"""Reproduce and diagnose calendar drift with a ONE-TIME May-intercept-only update.

Training and source science are unchanged: Jan 2024 fitted CatBoost trees,
February 2024 intercepts; March already exposed; April stays sealed.
May 2024 observed outcomes may be used to fit ONE further intercept per head.
June 2024 outcomes are evaluated ONCE and never used to fit a coefficient.
Since the project previously analyzed May/June, this is an exploratory
post-development diagnostic, NOT a pristine test or customer model.
"""
import argparse
import hashlib
import json
from pathlib import Path
import numpy as np
from catboost import CatBoostClassifier
from scipy.special import expit,logit
from compare_family_catboost import calibrate,metrics,paired_day_ci
from evaluate_catboost_transfer import read_export,daily_capture
from score_catboost_bundle import FEATURES,HEADS,verify_report

def require(ok,why):
 if not ok:raise ValueError("MAY_ONLY_CALIBRATION_REFUSED: "+why)

def score_with_february(model,features,offset):
 p=np.asarray(model.predict_proba(features)[:,1],dtype=float)
 return expit(logit(np.clip(p,1e-6,1-1e-6))+offset)

def fit_may_update(may_prob,may_labels,june_prob):
 """Use MAY labels only; preserve ranking by monotone intercept adjustment."""
 require(len(may_prob)>=100 and len(june_prob)>=100,
         "calendar data too small")
 require(np.asarray(may_prob).ndim==1 and np.asarray(june_prob).ndim==1,
         "probability array must be one-dimensional")
 require(np.isfinite(may_prob).all() and np.isfinite(june_prob).all(),
         "non-finite frozen probabilities")
 updated,offset=calibrate(may_prob,may_labels,june_prob)
 require(np.isfinite(updated).all() and np.isfinite(offset) and abs(offset)<=20,
         "nonfinite fitted May offset")
 return np.asarray(updated,dtype=float),float(offset)

def evaluate(bundle,original,previous,source):
 bundle=Path(bundle)
 archive=json.loads((bundle/"catboost-report.json").read_text())
 verify_report(archive)
 jan=json.loads(Path(original).read_text())
 prior=json.loads(Path(previous).read_text())
 manifest,rows=read_export(Path(source))
 require(prior.get("status")=="POST_MARCH_2024_HISTORICAL_TRANSFER_NO_PROMOTION",
         "unverified original May/June comparison")
 require(prior["transferSourceSha256"]==manifest["sourceSha256"] and
         prior["sourceAudit"]==manifest["sourceAudit"] and
         prior["transferRows"]==len(rows),
         "external source, cleaning or sample differs from original frozen comparison")
 require(jan["cohort"]["holdout"]["outcomes"]=="SEALED" and
         jan["cohort"]["sourceSelectionMode"]=="SCHEDULE_ONLY_ALL_OUTCOMES" and
         prior["aprilSealed"] is True,"protected April outcome contract")
 require(archive["sourceSha256"]==prior["originalModelSourceSha256"],
         "frozen source SHA changed")
 x=np.asarray([[r["fields"][k] for k in FEATURES] for r in rows],dtype=object)
 service_date=np.asarray([r["date"] for r in rows])
 may=service_date<"2024-06-01"
 june=service_date>="2024-06-01"
 require(int(may.sum())>=1000 and int(june.sum())>=1000 and
         not np.any((service_date<"2024-05-01")|(service_date>"2024-06-30")),
         "May and June only")
 result={}
 reviewOriginal=reviewUpdated=None
 for head in HEADS:
  meta=archive["sixFamilies"][head]
  path=bundle/"models"/(head+".cbm")
  require(path.is_file() and not path.is_symlink() and path.stat().st_size<24*1024*1024,
          "missing six original bounded files: "+head)
  sha=hashlib.sha256(path.read_bytes()).hexdigest()
  require(sha==meta["modelSha256"]==prior["sixFamilies"][head]["frozenModelSha256"],
          "unrecognized model SHA "+head)
  m=CatBoostClassifier()
  m.load_model(str(path))
  require(m.feature_names_==[str(i) for i in range(len(FEATURES))],
          "wrong frozen schedule feature schema "+head)
  eligible=np.asarray([r["labels"][head] is not None for r in rows],dtype=bool)
  mm=may&eligible;jj=june&eligible
  ym=np.asarray([r["labels"][head] for r,ok in zip(rows,mm) if ok],dtype=np.int8)
  yj=np.asarray([r["labels"][head] for r,ok in zip(rows,jj) if ok],dtype=np.int8)
  require(len(ym)>100 and len(yj)>100 and
          0<int(np.sum(ym,dtype=np.int64))<len(ym) and
          0<int(np.sum(yj,dtype=np.int64))<len(yj),
          "two class observed labels required: "+head)
  pm=score_with_february(m,x[mm],meta["calibrationInterceptShift"])
  pj=score_with_february(m,x[jj],meta["calibrationInterceptShift"])
  after,offset=fit_may_update(pm,ym,pj)
  old=metrics(yj,pj);candidate=metrics(yj,after)
  frozenJune=prior["sixFamilies"][head]["byMonth"]["2024-06"]
  require(old["rows"]==frozenJune["rows"] and
          old["positives"]==frozenJune["positives"] and
          abs(old["brier"]-frozenJune["brier"])<2e-8,
          "unaltered February original June validation parity: "+head)
  priorJan=jan["targets"][head]["trainPositives"]/jan["targets"][head]["trainedOn"]
  require(0<priorJan<1,"Jan prior not legitimate "+head)
  constantJan=metrics(yj,np.full(len(yj),priorJan,dtype=float))
  constantMay=metrics(yj,np.full(len(yj),float(np.mean(ym)),dtype=float))
  jd=service_date[jj]
  uncertainty=paired_day_ci(jd,yj,pj,after,replicates=320)
  uncertaintyConst=paired_day_ci(jd,yj,np.full(len(yj),priorJan),after,replicates=320)
  result[head]={
   "mayRowsUsedToFitOffset":int(len(ym)),
   "mayEventsUsedToFitOffset":int(np.sum(ym,dtype=np.int64)),
   "juneRowsEvaluated":int(len(yj)),"juneObservedEvents":int(np.sum(yj,dtype=np.int64)),
   "mayEventRate":float(np.mean(ym)),"juneEventRate":float(np.mean(yj)),
   "frozenFebruaryCalibrationShift":meta["calibrationInterceptShift"],
   "newMayOnlyAdditionalInterceptShift":offset,
   "originalFebruaryOnlyJune":old,
   "mayUpdatedJune":candidate,
   "janTrainingConstantJune":constantJan,
   "mayOnlyConstantJune":constantMay,
   "deltaBrierMayUpdatedMinusFebFrozen":candidate["brier"]-old["brier"],
   "deltaBrierMayUpdatedMinusJanConstant":candidate["brier"]-constantJan["brier"],
   "deltaBrierMayUpdatedMinusMayConstant":candidate["brier"]-constantMay["brier"],
   "pairedJuneDayBootstrapUpdatedMinusFebFrozen":uncertainty,
   "pairedJuneDayBootstrapUpdatedMinusJanConstant":uncertaintyConst,
   "frozenModelSha256":sha,
   "noTrainingOrHyperparameterChange":True,
   "juneLabelsUsedForCalibration":False}
  if head=="material_60":
   identity=np.asarray([r["identity"] for r in rows])[jj]
   reviewOriginal=daily_capture(jd.tolist(),identity.tolist(),yj,pj)
   reviewUpdated=daily_capture(jd.tolist(),identity.tolist(),yj,after)
   require([(v["reviewed"],v["captured"]) for v in reviewOriginal]==
           [(v["reviewed"],v["captured"]) for v in reviewUpdated],
           "monotone intercept should not change daily top-K ranking")
 require(len(result)==6,"incomplete six-family result")
 return {
  "status":"EXPLORATORY_MAY_ONLY_OFFSET_JUNE_ONLY_EVALUATION_NO_PROMOTION",
  "frozenOriginalRunId":50477543604,
  "earlierMayJuneTransferRunId":50479474224,
  "originalSourceSha256":archive["sourceSha256"],
  "transferSourceSha256":manifest["sourceSha256"],
  "sourceRowsBeforeSampling":manifest["sourceRows"],
  "originalSampledMayJune":len(rows),
  "partitionRule":"May 2024 outcome intercept update ONLY, June 2024 outcome evaluation ONLY",
  "aprilProtected2024Sealed":True,
  "projectWidePristineHoldout":False,
  "researchMonthExposedInEarlier34MonthStudy":True,
  "mayLabelUpdatesAreNewResearchAfterSeeingPreviouslyReportedMayJune":True,
  "allWeightsAndFeaturesFrozen":True,"juneLabelsUsedForFitting":False,
  "advisorActionObserved":False,"realTMinusAsOfProven":False,
  "customerReady":False,"automaticPromotionAllowed":False,
  "heads":result,
  "juneMaterialDailyReviewOriginal":reviewOriginal,
  "juneMaterialDailyReviewMayOffset":reviewUpdated,
  "caveat":"The entire pilot previously analyzed May and June, including both months in its 34-month archive. These frozen-month computations are a diagnostic for potential calibration drift, not independent prospective validation or evidence to authorize alerts."
 }

def main():
 ap=argparse.ArgumentParser()
 ap.add_argument("trained_catboost_artifact",type=Path)
 ap.add_argument("original_node_report",type=Path)
 ap.add_argument("previous_temporal_transfer_report",type=Path)
 ap.add_argument("may_june_source_export",type=Path)
 args=ap.parse_args()
 r=evaluate(args.trained_catboost_artifact,args.original_node_report,
  args.previous_temporal_transfer_report,args.may_june_source_export)
 path=args.may_june_source_export/"may_fit_june_diagnostic.json"
 path.write_text(json.dumps(r,indent=2)+"\n")
 print("MAY_ONLY_TRAINING_JUNE_ONLY_EVALUATION_DIAGNOSTIC_COMPLETE_NO_PROMOTION")
 for name,d in r["heads"].items():
  print(name,"May fit observations",d["mayRowsUsedToFitOffset"],
   "June comparison",d["juneRowsEvaluated"],
   "Feb frozen Brier",round(d["originalFebruaryOnlyJune"]["brier"],7),
   "May offset Brier",round(d["mayUpdatedJune"]["brier"],7),
   "Jan constant Brier",round(d["janTrainingConstantJune"]["brier"],7))
 print("MATERIAL_JUNE_REVIEW",json.dumps(r["juneMaterialDailyReviewMayOffset"]))
if __name__=="__main__":main()
