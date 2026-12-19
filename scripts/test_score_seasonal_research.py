import copy
import unittest
from score_seasonal_research import validate_seasonal_report
from score_catboost_bundle import clean_schedule,HEADS,FEATURES
def fixture():
 sha=lambda v:v*64
 return dict(status="SIX_HEAD_MATCHED_2023_SEASONS_HISTORICAL_ABLATION_NO_PROMOTION",
  originalModelRunId=50477543604,heldApril2024OutcomesUsed=False,
  automaticPromotionAllowed=False,customerReady=False,modelServingChanged=False,
  preCutoffTrainingMonths=["2023-02","2023-05","2023-08","2023-11","2024-01"],
  features=list(FEATURES),originalJanFebMar={"sealed":31001},
  sampledOlderSchedules=100000,
  olderSeasonSources=[{"sha256":sha("a")} for _ in range(4)],
  originalSourceSha256=[{"sha256":sha("b")} for _ in range(4)],
  sixHeads={k:dict(seasonalModelSha256=sha("c"),originalJanOnlyModelSha256=sha("d"),
   noAprilOutcomeUse=True,noCustomerModelPromotion=True,
   februaryOnlyCalibrationInterceptShift=0.1) for k in HEADS})
class SixRealSeasonalResearchModelGuard(unittest.TestCase):
 def test_seasonal_sha_report_is_strictly_research_only(self):
  r=fixture()
  self.assertTrue(validate_seasonal_report(r))
  for mutate in [
   lambda x:x.update(customerReady=True),
   lambda x:x.update(heldApril2024OutcomesUsed=True),
   lambda x:x.update(modelServingChanged=True),
   lambda x:x["sixHeads"].pop("material_60"),
   lambda x:x["sixHeads"]["cancellation"].update(seasonalModelSha256="forged"),
   lambda x:x.update(preCutoffTrainingMonths=["2024-04"]),
   lambda x:x.update(features=["actualdeparturetime"]),
   lambda x:x["sixHeads"]["material_60"].update(februaryOnlyCalibrationInterceptShift=float("nan"))
  ]:
   y=copy.deepcopy(r);mutate(y)
   with self.assertRaisesRegex(ValueError,"CATBOOST_RESEARCH_SCORE_REFUSED"):
    validate_seasonal_report(y)
 def test_schedule_restricts_april_current_flight_pnr_and_future_feature(self):
  raw={"FlightDate":"2024-03-12","Reporting_Airline":"AA",
   "Flight_Number_Reporting_Airline":"1234","Origin":"STL","Dest":"BOS",
   "CRSDepTime":"0615","Distance":"1031"}
  self.assertEqual(clean_schedule(raw)["route"],"STL-BOS")
  for change in [
   {"FlightDate":"2024-04-04"},{"FlightDate":"2026-12-19"},
   {"PNR":"NOT_ALLOWED"},{"Cancelled":"1"},{"CRSDepTime":"2640"}]:
   with self.assertRaisesRegex(ValueError,"CATBOOST_RESEARCH_SCORE_REFUSED"):
    clean_schedule({**raw,**change})
if __name__=="__main__":
 unittest.main()
