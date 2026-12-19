#!/usr/bin/env python3
"""Real six-CBM conditional-delay probability coherence on fixed May/June BTS.

Six unchanged four-season CatBoost weights are SHA-verified, February offsets
reapplied, and original May/June labels/source cohort rechecked. Analyze
raw conditional 15/30/60/120 crossing, monotone clipped composition and direct
cancellation-OR-operated-60 scoring on SAME previously exposed real services.
No April 2024 outcomes, re-fitting, tuning or customer model deployment.
"""
import argparse,json
from pathlib import Path
import numpy as np
from compare_family_catboost import HEADS,FIELDS,metrics,paired_day_ci,review
from compare_seasonal_transfer import load_sha_checked_model,calibrated
from evaluate_catboost_transfer import read_export

def require(yes,reason):
 if not yes: raise ValueError("SEASONAL_COHERENCE_REFUSED: "+reason)

def reconcile(probs):
 """Return deterministic non-trained probability diagnostics, not a new model."""
 require(type(probs) is dict and set(probs)==set(HEADS),
  "all six genuine model heads required")
 values={}
 for name,p in probs.items():
  arr=np.asarray(p,dtype=np.float64)
  require(arr.ndim==1 and arr.size>=1 and np.isfinite(arr).all() and
   ((arr>=0)&(arr<=1)).all(),"invalid probability: "+name)
  values[name]=arr
 n=len(values["material_60"])
 require(all(len(v)==n for v in values.values()),"head cohort mismatch")
 raw=np.column_stack([values["operated_"+str(k)] for k in (15,30,60,120)])
 bad=raw[:,1:]>raw[:,:-1]+1e-12
 clipped=np.minimum.accumulate(raw,axis=1)
 cancel=values["cancellation"]
 composed=cancel+(1-cancel)*clipped[:,2]
 direct=values["material_60"]
 return {
  "rawCrossingByAdjacentThreshold":dict(zip(("15_to_30","30_to_60","60_to_120"),
   [int(bad[:,i].sum()) for i in range(3)])),
  "rawAnyThresholdCrossing":int(np.any(bad,axis=1).sum()),
  "directBelowCancellation":int((direct+1e-12<cancel).sum()),
  "directMinusComposedMean":float(np.mean(direct-composed)),
  "directVsComposedAbsMean":float(np.mean(np.abs(direct-composed))),
  "nestedProjectionModifiedRows":int(np.any(np.abs(raw-clipped)>1e-12,axis=1).sum()),
  "projection":"NON_FITTED_CUMULATIVE_MIN_OF_CONDITIONAL_OPERATED_EXCEEDANCES",
  "composed":composed,"raw":raw,"clipped":clipped
 }

def check_labels(rows):
 cancellation=0;operated=0;ineligible=0
 for r in rows:
  y=r["labels"]
  require(set(y)==set(HEADS),"wrong target families")
  c=y["cancellation"]
  material=y["material_60"]
  operateds=[y["operated_"+str(t)] for t in (15,30,60,120)]
  require(c in (0,1) and material in (0,1,None),"invalid cancellation/material label")
  if c==1:
   require(material==1 and all(x is None for x in operateds),
    "canceled flights cannot be operated negatives")
   cancellation+=1
  elif all(x is None for x in operateds):
   ineligible+=1
   require(material is None,"unknown operated outcome cannot mean no disruption")
  else:
   require(all(x in (0,1) for x in operateds) and
    all(operateds[j]>=operateds[j+1] for j in range(3)) and
    material==operateds[2],"non-nested or inconsistent physical targets")
   operated+=1
 return dict(cancelled=cancellation,fullyOperatedLabeled=operated,
  ineligibleOperatedUnknown=ineligible)

def evaluate(seasonal_dir,prior_json,export_dir):
 seasonal_dir=Path(seasonal_dir);export_dir=Path(export_dir)
 train=json.loads((seasonal_dir/"seasonal"/"seasonal-catboost-comparison.json").read_text())
 prior=json.loads(Path(prior_json).read_text())
 manifest,rows=read_export(export_dir)
 require(train.get("status")=="SIX_HEAD_MATCHED_2023_SEASONS_HISTORICAL_ABLATION_NO_PROMOTION" and
  train.get("heldApril2024OutcomesUsed") is False and train.get("customerReady") is False and
  train.get("automaticPromotionAllowed") is False,
  "unapproved seasonal training/research");
 require(prior.get("status")=="SIX_HEAD_SAME_2024_MAY_JUNE_SEASONAL_TRANSFER_NO_PROMOTION" and
  prior.get("original2024AprilProtectedOutcomesUnscored") is True and
  prior.get("mayJuneProjectWideAlreadyExposed") is True and
  prior.get("customerReady") is False and prior.get("automaticPromotionAllowed") is False,
  "prior external evidence cannot establish research-only scientific lineage")
 require(prior.get("preCutoffSeasonalRunId")==50482298739 and
  prior.get("originalTemporalTransferRunId")==50479474224 and
  prior["seasonalSourceSha256"]==train["olderSeasonSources"] and
  prior["originalSourceSha256"]==train["originalSourceSha256"] and
  prior["transferSourceSha256"]==manifest["sourceSha256"] and
  prior["samples"]==len(rows)==manifest["rows"]==120000,
  "same signed-off historical source/sample required")
 ycheck=check_labels(rows)
 x=np.asarray([[r["fields"][k] for k in FIELDS] for r in rows],dtype=object)
 dates=np.asarray([r["date"] for r in rows])
 ids=np.asarray([r["identity"] for r in rows])
 predictions={}
 headParity={}
 for name in HEADS:
  ref=train["sixHeads"][name]
  past=prior["sixHeads"][name]
  require(ref["seasonalModelSha256"]==past["modelSha256Seasonal"] and
   ref["februaryOnlyCalibrationInterceptShift"]==past["frozenFebruaryShifts"]["seasonal"] and
   past["heldAprilOutcomeScored"] is False,
   "six head model/source/February shift mismatch: "+name)
  model=load_sha_checked_model(seasonal_dir/"seasonal"/"models",
   name,ref["seasonalModelSha256"])
  score=calibrated(model,x,ref["februaryOnlyCalibrationInterceptShift"])
  predictions[name]=score
  mask=np.asarray([r["labels"][name] is not None for r in rows],dtype=bool)
  observed=np.asarray([r["labels"][name] for r,yes in zip(rows,mask) if yes],dtype=np.int8)
  now=metrics(observed,score[mask])
  old=past["preCutoffSeasonal"]
  require(now["rows"]==old["rows"] and now["positives"]==old["positives"] and
   abs(now["brier"]-old["brier"])<2e-8,
   "unchanged original six head score parity: "+name)
  headParity[name]=dict(sha256=ref["seasonalModelSha256"],
   eligibleRows=now["rows"],brier=now["brier"],knownLabelCount=int(mask.sum()))
 result=reconcile(predictions)
 eligibleMaterial=np.asarray([r["labels"]["material_60"] is not None for r in rows],dtype=bool)
 require(int(eligibleMaterial.sum())==prior["sixHeads"]["material_60"]["rows"],
  "MayJune actual material known-label denominator differs")
 actual=np.asarray([r["labels"]["material_60"] for r,yes in zip(rows,eligibleMaterial) if yes],dtype=np.int8)
 direct=predictions["material_60"][eligibleMaterial]
 composed=result.pop("composed")[eligibleMaterial]
 dates=dates[eligibleMaterial]
 ids=ids[eligibleMaterial]
 result.pop("raw");result.pop("clipped")
 frozenDirect=metrics(actual,direct)
 adjusted=metrics(actual,composed)
 priorConst=prior["sixHeads"]["material_60"]["originalJanTrainConstant"]
 require(abs(frozenDirect["brier"]-prior["sixHeads"]["material_60"]["preCutoffSeasonal"]["brier"])<2e-8,
  "material source/audit mismatch")
 constBins=priorConst["reliabilityBins"]
 require(sum(x["rows"] for x in constBins)==len(actual) and
  len(constBins)>0,"missing trained prior calibration bins")
 constantP=sum(x["rows"]*x["predicted"] for x in constBins)/len(actual)
 constM=metrics(actual,np.full(len(actual),constantP))
 require(abs(constM["brier"]-priorConst["brier"])<2e-8,
  "train-only true constant mismatch")
 byMonth={}
 for month in ("2024-05","2024-06"):
  mask=(dates.astype(str)>=month+"-01")&(dates.astype(str)<=month+"-31")
  require(int(mask.sum())>20000,"source monthly coverage too low "+month)
  byMonth[month]=dict(rows=int(mask.sum()),
   direct=metrics(actual[mask],direct[mask]),
   composed=metrics(actual[mask],composed[mask]),
   rawAnyThresholdCrossing=reconcile({k:v[eligibleMaterial][mask] for k,v in predictions.items()})["rawAnyThresholdCrossing"])
 reviewed=review(dates,ids,actual,direct,composed)
 interval=paired_day_ci(dates,actual,direct,composed,replicates=320)
 return {
  "status":"REAL_SIX_HEAD_CATBOOST_COMPOSITION_COHERENCE_AUDIT_NO_MODEL_PROMOTION",
  "trainingRunId":50482298739,"fixedTransferRunId":50483712377,
  "sampledSourceRows":len(rows),"materialKnownLabelRows":len(actual),"sourceSha256":manifest["sourceSha256"],
  "precutoffSeasonalModelSha256":{k:v["sha256"] for k,v in headParity.items()},
  "headObservedLabelParity":headParity,
  "labelCoherence":ycheck,"predictionCoherence":result,
  "materialDirect":frozenDirect,"materialComposed":adjusted,
  "originalJanTrainingConstant":constM,
  "materialComposedMinusDirectBrier":adjusted["brier"]-frozenDirect["brier"],
  "materialComposedMinusConstantBrier":adjusted["brier"]-constM["brier"],
  "pairedServiceDayCompositionMinusDirectBrier":interval,
  "byMonth":byMonth,"dailyReviewDirectVsComposed":reviewed,
  "originalAprilProtectedOutcomesRead":False,
  "sourceInputsHaveTrueAsOfIssuance":False,
  "newModelWeightsTrained":False,
  "newThresholdLearnedFromMayJune":False,
  "MayJunePreviouslyProjectWideExposed":True,
  "customerReady":False,"automaticPromotionAllowed":False,
  "interpretation":"Only diagnostic composition of already trained, frozen research probabilities. Does not establish early flight forecasts, calibrated alert thresholds or real advisor action.",
 }
def main():
 p=argparse.ArgumentParser()
 p.add_argument("frozen_seasonal_archive",type=Path)
 p.add_argument("original_may_june_report",type=Path)
 p.add_argument("identical_may_june_cohort",type=Path)
 a=p.parse_args()
 report=evaluate(a.frozen_seasonal_archive,a.original_may_june_report,
  a.identical_may_june_cohort)
 path=a.identical_may_june_cohort/"six-head-coherence.json"
 path.write_text(json.dumps(report,indent=2)+"\n")
 print("SIX_AUTHENTIC_CBM_CONDITIONAL_PROBABILITY_COHERENCE_DIAGNOSTIC_PASS")
 for k,v in report["predictionCoherence"].items():print("COHERENCE",k,v)
 for k in ("materialDirect","materialComposed","originalJanTrainingConstant"):
  m=report[k];print("MATERIAL",k,"Brier",round(m["brier"],8),
   "AUC",m["rocAuc"],"AP",m["averagePrecision"],"ECE",round(m["ece"],6))
 print("REVIEW_5_10_20",json.dumps(report["dailyReviewDirectVsComposed"]))
if __name__=="__main__":main()
