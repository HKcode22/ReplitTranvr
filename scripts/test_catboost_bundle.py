import unittest
from score_catboost_bundle import clean_schedule,verify_report,calibrated_probability,refuse,HEADS

class CatboostBundleResearch(unittest.TestCase):
 def setUp(self):
  self.raw={"FlightDate":"2024-03-12","Reporting_Airline":"AA",
   "Flight_Number_Reporting_Airline":"1234","Origin":"STL",
   "Dest":"BOS","CRSDepTime":"0615","Distance":"1031"}
 def test_python_schedule_features_match_node_utc_weekday_and_bins(self):
  self.assertEqual(clean_schedule(self.raw),{
   "carrier":"AA","origin":"STL","dest":"BOS","route":"STL-BOS",
   "month":"3","dow":"2","hour":"6","hourbin":"1","distancebin":"4"})
 def test_research_only_no_sealed_april_or_current_flight_or_identifiers(self):
  for changed in [
   {"FlightDate":"2024-04-01"},{"FlightDate":"2026-12-19"},
   {"PNR":"PRIVATE"},{"Distance":"inf"},{"CRSDepTime":"2461"},
   {"Origin":"BOS","Dest":"BOS"}]:
   x={**self.raw,**changed}
   with self.assertRaisesRegex(ValueError,"CATBOOST_RESEARCH_SCORE_REFUSED"):
    clean_schedule(x)
 def test_bounded_known_unnormalized_distance_missing(self):
  x={**self.raw,"Distance":""}
  self.assertEqual(clean_schedule(x)["distancebin"],"missing")
 def test_calibration_is_separate_from_tree_weights_and_bounded(self):
  self.assertAlmostEqual(calibrated_probability(.5,0),.5)
  self.assertGreater(calibrated_probability(.3,.7),.3)
  self.assertLess(calibrated_probability(.3,-.7),.3)
  with self.assertRaisesRegex(ValueError,"nonfinite"):
   calibrated_probability(float("nan"),0)
 def test_release_flags_are_never_accepted_by_report_verifier(self):
  report={"status":"AUTHENTIC_BTS_SAME_COHORT_CATBOOST_DEVELOPMENT_ONLY",
   "holdoutOutcomesEvaluated":False,"modelServingChanged":False,
   "independentTMinusQualified":False,"customerReady":False,
   "automaticPromotionAllowed":False,
   "cohort":{"train":1,"calibration":1,"comparison":1,"sealed":31001},
   "sourceSha256":[{"sha256":"0"*64} for _ in range(4)],
   "sixFamilies":{k:{"modelSha256":"1"*64,
    "calibrationInterceptShift":0., "customerReady":False,"trainRows":1} for k in HEADS}}
  verify_report(report)
  for flag in ("customerReady","holdoutOutcomesEvaluated","automaticPromotionAllowed"):
   changed={**report,flag:True}
   with self.assertRaisesRegex(ValueError,"non-research"):
    verify_report(changed)
  bad={**report,"sixFamilies":dict(report["sixFamilies"])}
  bad["sixFamilies"].pop("cancellation")
  with self.assertRaisesRegex(ValueError,"incomplete six-head"):
   verify_report(bad)

if __name__=="__main__":
 unittest.main()
