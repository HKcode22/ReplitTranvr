"""Offline synthetic corruption tests of 64-fit original artifact integrity."""
import unittest
from audit_pilot_weekly_64_artifact import validate

def fixture():
 c={"eligibleThreeAirportSevenServiceDaySchedules":14764,"originalSourceCsvRowsRead":597919,
    "didNotLimitRowsTo120kSample":True,"originalBtsCsvSha256":"bts"}
 f={"completeApril1To7ThreeAirportScheduleReportRows":14764,"customerReady":False,
    "sourceOriginalSHA256":{"originalBtsMonthSha256":"bts"},
    "horizons":{h:{"rows":14764,"strictTAFResearchCandidate":10,
      "FAAOriginalExplicitSignedActive":1,"FAAOriginalIntervalUnknown":3}
      for h in ("90","120","360","1440")}}
 p={"originalDistinctBtsReportRows":14764,"customerReady":False,
    "originalSourceMonthSha256":"bts","originalJoinedPrivateSha256":"joined",
    "outcomes":{h:{} for h in ("90","120","360","1440")}}
 l={"distinctBtsSelectedFlightReportRows":14764,"privateFourHorizonRows":59056,
    "privateLabeledRowsNotUploaded":True,"originalBtsSha256":"bts",
    "privateJoinedVectorSha256":"joined"}
 ex={}
 for h in ("120","360"):
  ex[h]={}
  for target in ("cancel","material"):
   cand=[]
   for alg in ("LOGREG_L2","LOGREG_BALANCED","LGBM_REGULARIZED","EXTRA_TREES"):
    for group in ("STATIC","FAA_ONLY","TAF_ONLY","FAA_TAF"):
     val=.02 if (alg,group)==("EXTRA_TREES","FAA_TAF") else .03
     metric=lambda rows,brier:dict(rows=rows,brier=brier,rocAuc=.6,averagePrecision=.2)
     cand.append({"algorithm":alg,"featureGroup":group,"fittedTrainRows":8325,
      "validationRows":2173,"evaluationAllScheduledRows":4266,"evaluationKnownRows":4266,
      "commerciallyDeployable":False,"actualOriginalProviderReceiveTimeQualified":False,
      "sourceOutageExperimentNoNewFits":True,"validationRaw":metric(2173,val),
      "testRaw":metric(4266,.04),"testValidationIsotonic":metric(4266,.05),
      "reviewCapacityOnAllScheduled":{"10pct":{"reviewed":428,"nominalSlots":428,
        "knownEventsInAllScheduledTestDays":52 if target=="cancel" else 256,
        "knownDisruptionsCaught":5,"knownFalseReviews":423,"unknownOutcomeReviews":0}}})
   ex[h][target]={"candidateCount":16,"candidates":cand,
     "validationOnlySelection":{"algorithm":"EXTRA_TREES","featureGroup":"FAA_TAF",
       "notPromoted":True,"evaluationAlreadyPreviouslySeen":True,"validationBrier":.02}}
 s={"schema":"travnr-pilot-seven-day-alternative-model-and-source-ablation-v1",
    "sourceOriginalPopulation":14764,"sourceFeatureColumns":26,"customerReady":False,
    "automaticModelPromotion":False,"sourceOriginalReceiptTimeQualified":False,
    "finalPublishedScheduleIssueTimeQualified":False,
    "evaluationAlreadySeenDuringPriorDevelopment":True,
    "originalBtsSha256":"bts","originalPrivateJoinedSourceSha256":"joined",
    "experiments":ex}
 return s,f,p,l,c

class OriginalSixtyFourAuditTests(unittest.TestCase):
 def test_valid_64_fit_fixture(self):
  x=validate(*fixture())
  self.assertEqual(x["totalOriginalFits"],64)
  self.assertEqual(len(x["matchedValidationSelectedComparisons"]),4)
 def test_missing_and_duplicate_models_fail(self):
  for mutation in (
    lambda v:v[0]["experiments"]["120"]["cancel"]["candidates"].pop(),
    lambda v:v[0]["experiments"]["360"]["material"]["candidates"][0].update(
       algorithm="EXTRA_TREES",featureGroup="FAA_TAF")):
   x=fixture();mutation(x)
   with self.assertRaisesRegex(ValueError,"PILOT_ORIGINAL_64_FIT_AUDIT_REFUSED"):validate(*x)
 def test_forged_capture_and_denominator_fail(self):
  for key,value in (("knownDisruptionsCaught",429),("knownFalseReviews",424),
                    ("knownEventsInAllScheduledTestDays",999)):
   x=fixture();x[0]["experiments"]["120"]["cancel"]["candidates"][0][
       "reviewCapacityOnAllScheduled"]["10pct"][key]=value
   with self.assertRaisesRegex(ValueError,"PILOT_ORIGINAL_64_FIT_AUDIT_REFUSED"):validate(*x)
 def test_fabricated_release_and_wrong_original_sha_fail(self):
  for mutation in (
    lambda v:v[0].update(customerReady=True),
    lambda v:v[0].update(sourceOriginalReceiptTimeQualified=True),
    lambda v:v[3].update(originalBtsSha256="wrong"),
    lambda v:v[1]["horizons"]["120"].update(rows=0)):
   x=fixture();mutation(x)
   with self.assertRaisesRegex(ValueError,"PILOT_ORIGINAL_64_FIT_AUDIT_REFUSED"):validate(*x)
 def test_selection_requires_validation_brier_not_exposed_test(self):
  x=fixture();x[0]["experiments"]["120"]["material"]["validationOnlySelection"][
      "featureGroup"]="STATIC"
  with self.assertRaisesRegex(ValueError,"PILOT_ORIGINAL_64_FIT_AUDIT_REFUSED"):validate(*x)
if __name__=="__main__":unittest.main()
