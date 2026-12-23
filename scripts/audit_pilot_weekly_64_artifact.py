#!/usr/bin/env python3
"""SHA-pinned, source-free verification of original 64-fit seven-day BTS/FAA/TAF results.

A genuine historical aggregate is NOT proof of licensed as-of sources or a
prospective customer decision. No model fitting, source API or network access.
"""
import argparse,hashlib,io,json,math,zipfile
from pathlib import Path
ZIP_SHA="dbd3671a5f50408d1f6e84ed48700b0adb2052348929f065cdf09bd2270bc2b0"
FILES={
"algorithm-ablation-64-candidates.json":"50bf8ae63d146d9429528f99c92df5b2a9c1f14ee7cec7425be9ce086753b7f6",
"readable-feature-coverage.json":"bbe9d8d3858bcb761bd0da45754781f9aaaea66db17cbcd2b6b1773c1c045895",
"exploratory-lgbm-challenger.json":"51b08382697724eb667f6d03808b0389e1dbcf8f863e7f15254d16841c7a5029",
"private-bts-outcome-join-summary.json":"9a126878cf7342678f753500120c855d8eae95120efb122ead0d2b8bde8a55dd",
"complete-original-source-seven-day-cohort.json":"ca5385b61d65afc6094db9ef527c10ccfa028ed676bdc69593bcf48603065786"}
ALGS={"LOGREG_L2","LOGREG_BALANCED","LGBM_REGULARIZED","EXTRA_TREES"}
GROUPS={"STATIC","FAA_ONLY","TAF_ONLY","FAA_TAF"}
def check(ok,why):
 if not ok: raise ValueError("PILOT_ORIGINAL_64_FIT_AUDIT_REFUSED: "+why)
def digest(raw):return hashlib.sha256(raw).hexdigest()
def read_pinned(raw):
 check(digest(raw)==ZIP_SHA,"original ZIP SHA")
 with zipfile.ZipFile(io.BytesIO(raw)) as z:
  check(set(FILES).issubset(set(z.namelist())),"original source members absent")
  out={}
  for p,sha in FILES.items():
   content=z.read(p)
   check(digest(content)==sha,"mutated original artifact member "+p)
   out[p]=json.loads(content)
  return out
def validate(sweep,coverage,prototype,labels,cohort):
 check(sweep["schema"]=="travnr-pilot-seven-day-alternative-model-and-source-ablation-v1"
  and sweep["sourceOriginalPopulation"]==14764 and sweep["sourceFeatureColumns"]==26,
  "study schema/population/feature count")
 check(sweep["customerReady"] is False and sweep["automaticModelPromotion"] is False
  and sweep["sourceOriginalReceiptTimeQualified"] is False
  and sweep["finalPublishedScheduleIssueTimeQualified"] is False
  and sweep["evaluationAlreadySeenDuringPriorDevelopment"] is True,
  "fabricated scientific promotion or original source timing")
 check(cohort["eligibleThreeAirportSevenServiceDaySchedules"]==14764
  and cohort["originalSourceCsvRowsRead"]==597919
  and cohort["didNotLimitRowsTo120kSample"] is True,"original BTS cohort")
 check(coverage["completeApril1To7ThreeAirportScheduleReportRows"]==14764
  and coverage["customerReady"] is False,"coverage missingness cohort")
 check(labels["distinctBtsSelectedFlightReportRows"]==14764
  and labels["privateFourHorizonRows"]==59056
  and labels["privateLabeledRowsNotUploaded"] is True,"private label cohort")
 check(prototype["originalDistinctBtsReportRows"]==14764
  and prototype["customerReady"] is False,"original prototype scope")
 bts=cohort["originalBtsCsvSha256"]
 check(bts==sweep["originalBtsSha256"]==labels["originalBtsSha256"]
  ==prototype["originalSourceMonthSha256"]
  ==coverage["sourceOriginalSHA256"]["originalBtsMonthSha256"],"original BTS SHA")
 check(sweep["originalPrivateJoinedSourceSha256"]==labels["privateJoinedVectorSha256"]
  ==prototype["originalJoinedPrivateSha256"],"joined label/feature SHA")
 check(set(sweep["experiments"])=={"120","360"}
  and set(coverage["horizons"])=={"90","120","360","1440"}
  and set(prototype["outcomes"])=={"90","120","360","1440"},"horizon coverage")
 result={"schema":"travnr-pilot-audited-seven-day-64-fit-evidence-v1",
  "sourceRun":51077165484,"sourceArtifact":17555008273,"originalZipSha256":ZIP_SHA,
  "originalBtsMonthSha256":bts,"totalOriginalFits":0,
  "matchedValidationSelectedComparisons":[],"researchOnly":True,"customerReady":False,
  "actualAsOfReceiveTimeQualified":False,"sourceCoverage":{}}
 for h,z in coverage["horizons"].items():
  check(z["rows"]==14764 and 0<=z["strictTAFResearchCandidate"]<=14764
   and 0<=z["FAAOriginalExplicitSignedActive"]<=14764,"source missingness "+h)
  result["sourceCoverage"][h]={"schedules":14764,
   "issueTimeTAFProxy":z["strictTAFResearchCandidate"],
   "explicitFAAActiveProxy":z["FAAOriginalExplicitSignedActive"],
   "FAAOriginalBoundsUnknown":z["FAAOriginalIntervalUnknown"]}
 for horizon,heads in sweep["experiments"].items():
  check(set(heads)=={"cancel","material"},"target families")
  for head,study in heads.items():
   cand=study["candidates"];check(study["candidateCount"]==len(cand)==16,"all 16 candidates")
   by={(c["algorithm"],c["featureGroup"]):c for c in cand}
   check(len(by)==16 and set(by)=={(a,g) for a in ALGS for g in GROUPS},
    "unique algorithm x ablation")
   event_count=52 if head=="cancel" else 256
   for c in cand:
    check(c["fittedTrainRows"]==8325 and c["validationRows"]==2173
     and c["evaluationAllScheduledRows"]==4266 and c["evaluationKnownRows"]==4266,
     "same fitting, validation and test cohorts")
    check(c["commerciallyDeployable"] is False
     and c["actualOriginalProviderReceiveTimeQualified"] is False
     and c["sourceOutageExperimentNoNewFits"] is True,
     "model source, outage or promotion scope")
    for name,rows in (("validationRaw",2173),("testRaw",4266),("testValidationIsotonic",4266)):
     m=c[name];check(m["rows"]==rows,"metric rows "+name)
     for k in ("brier","rocAuc","averagePrecision"):
      x=m[k];check(type(x) in (float,int) and math.isfinite(x) and 0<=x<=1,
       "invalid "+name+" "+k)
    cap=c["reviewCapacityOnAllScheduled"]["10pct"]
    check(cap["reviewed"]==cap["nominalSlots"]==428
     and cap["knownEventsInAllScheduledTestDays"]==event_count,
     "wrong identical daily review population")
    check(cap["knownDisruptionsCaught"]+cap["knownFalseReviews"]
      +cap["unknownOutcomeReviews"]==428
     and 0<=cap["knownDisruptionsCaught"]<=event_count,
     "fabricated advisor catches or unknown outcomes")
   selected=study["validationOnlySelection"]
   key=(selected["algorithm"],selected["featureGroup"])
   check(key in by and selected["notPromoted"] is True
    and selected["evaluationAlreadyPreviouslySeen"] is True,"unqualified selection")
   champ=by[key];base=by[(key[0],"STATIC")]
   check(abs(champ["validationRaw"]["brier"]-
    min(c["validationRaw"]["brier"] for c in cand))<1e-12
    and abs(selected["validationBrier"]-champ["validationRaw"]["brier"])<1e-12,
    "validation-only selection violated")
   def caught(c):return c["reviewCapacityOnAllScheduled"]["10pct"]["knownDisruptionsCaught"]
   result["matchedValidationSelectedComparisons"].append({
    "horizonMin":int(horizon),"target":head,"algorithm":key[0],"sourceGroup":key[1],
    "comparisonDenominator":4266,"knownTestEvents":event_count,"sameDailyReviewSlots":428,
    "selectedBrier":champ["testRaw"]["brier"],"sameAlgorithmStaticBrier":base["testRaw"]["brier"],
    "deltaBrier":champ["testRaw"]["brier"]-base["testRaw"]["brier"],
    "selectedAUC":champ["testRaw"]["rocAuc"],"sameAlgorithmStaticAUC":base["testRaw"]["rocAuc"],
    "selectedCatches":caught(champ),"sameAlgorithmStaticCatches":caught(base),
    "deltaCatches":caught(champ)-caught(base),"eligibleForCustomerPromotion":False})
   result["totalOriginalFits"]+=len(cand)
 check(result["totalOriginalFits"]==64 and
  len(result["matchedValidationSelectedComparisons"])==4,"64 cross-target candidates")
 return result
def main():
 p=argparse.ArgumentParser();p.add_argument("downloaded_original_zip",type=Path)
 args=p.parse_args();d=read_pinned(args.downloaded_original_zip.read_bytes())
 result=validate(d["algorithm-ablation-64-candidates.json"],
  d["readable-feature-coverage.json"],d["exploratory-lgbm-challenger.json"],
  d["private-bts-outcome-join-summary.json"],
  d["complete-original-source-seven-day-cohort.json"])
 print(json.dumps(result,indent=2,sort_keys=True))
if __name__=="__main__":main()
