import copy,unittest
from pilot_source_feature_coverage_card import audit,as_markdown

def sample():
 n=105
 h={}
 for horizon in ("1440","360","120","90"):
  h[horizon]={
   "sourceIntersections":{"TAF_ISSUE_BOUNDED:FAA_NO_EXPLICIT_ACTIVE":30,
       "TAF_UNKNOWN_OR_AMBIGUOUS:FAA_NO_EXPLICIT_ACTIVE":75},
   "tafSourceStatuses":{"HISTORICAL_ISSUE_TIME_AND_SEGMENT_PROXY_ONLY":30,
       "NO_EXPLICIT_SEGMENT_END_NO_BACKFILL":75},
   "faaLatestOriginalByFamily":{"GDP:NO_RECORDED_SIGNED_ADVISORY_IN_36H":4*n},
   "operationsPlanStates":{"PLAN_NAMES_AIRPORT":105},
   "featureMissingAndPresent":{
     "faa_gdp_signed_active_proxy:PRESENT":40,
     "faa_gdp_signed_active_proxy:MISSING":65,
     "taf_wind_knots:PRESENT":10,
     "taf_wind_knots:MISSING":95},
   "byOriginAirport":{apt:{"rows":35,"FAAUnknownOriginalBounds":0,
      "FAAConflictingSameMinuteOriginal":0} for apt in ("ATL","ORD","STL")},
   "byServiceDate":{f"2026-04-{d:02d}":{"rows":15} for d in range(1,8)}
  }
 return {
 "schema":"travnr-pilot-2026-apr-seven-day-complete-source-bts-faa-iem-taf-v1",
 "status":"COMPLETE_SEVEN_DAY_SCHEDULE_THREE_REAL_SOURCES_PROXY_ONLY_NO_TRAINING",
 "actualFlightOutcomeLabelsRead":False,"perFlightFeaturesOrOriginalSourceRecordsExported":False,
 "trainingPerformed":False,"modelComparedOrLiftMeasured":False,"customerReady":False,
 "realReceiverDurableOrCommercialSourceRightsVerified":False,
 "scheduledVersionNotProvenAtRealHistoricalFlightCutoff":True,
 "wholeOriginalBtsMonthRowsRead":500000,
 "finalSourceScheduleProxyPopulation":105,
 "originalBtsMonthSha256":"a"*64,
 "originalTeamFAAEventsSha256":"b"*64,
 "originalTeamFAAPlansSha256":"c"*64,
 "originalArchivedIEMTAFBytesSha256":"d"*64,
 "horizons":h}

class OriginalSourceCardTests(unittest.TestCase):
 def test_show_actual_feature_coverage_not_model_skill(self):
  x=audit(sample());t=as_markdown(x)
  self.assertEqual(x["completeApril1To7ThreeAirportScheduleReportRows"],105)
  self.assertEqual(x["horizons"]["120"]["featurePresent"]["taf_wind_knots"],10)
  self.assertIn("38.1%",t)
  self.assertIn("9.5%",t)
  self.assertIn("NOT accuracy",t)
  self.assertFalse(x["modelTrainingPerformed"])
  self.assertFalse(x["originalSourceReceiverDurableRightsVerified"])
  self.assertFalse(x["customerReady"])
  self.assertNotIn("customerName",t)
 def test_missing_feature_source_denominator_refused(self):
  s=sample();s["horizons"]["120"]["featureMissingAndPresent"]["taf_wind_knots:PRESENT"]=11
  with self.assertRaisesRegex(ValueError,"missingness denominator"):
   audit(s)
 def test_cannot_publish_postflight_outcome_or_customer_identifiers(self):
  s=sample();s["horizons"]["360"]["featureMissingAndPresent"]["traveler_name:PRESENT"]=105
  with self.assertRaisesRegex(ValueError,"raw, postflight"):
   audit(s)
  s=sample();s["actualFlightOutcomeLabelsRead"]=True
  with self.assertRaisesRegex(ValueError,"no-outcome"):
   audit(s)
 def test_cross_horizon_missing_column_fails_closed(self):
  s=sample();del s["horizons"]["90"]["featureMissingAndPresent"]["taf_wind_knots:PRESENT"]
  del s["horizons"]["90"]["featureMissingAndPresent"]["taf_wind_knots:MISSING"]
  with self.assertRaisesRegex(ValueError,"same schema"):
   audit(s)
 def test_forecast_source_and_origin_population_must_match(self):
  s=sample();s["horizons"]["1440"]["byOriginAirport"]["ATL"]["rows"]=34
  with self.assertRaisesRegex(ValueError,"day and airport denominator"):
   audit(s)
  s=sample();s["horizons"]["1440"]["sourceIntersections"]["TAF_ISSUE_BOUNDED:FAA_NO_EXPLICIT_ACTIVE"]=29
  with self.assertRaisesRegex(ValueError,"sourceIntersection origin population"):
   audit(s)
if __name__=="__main__":unittest.main()
