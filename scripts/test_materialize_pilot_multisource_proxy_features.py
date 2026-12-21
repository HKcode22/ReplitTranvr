import unittest
from materialize_pilot_multisource_proxy_features import numeric_features
from bts_faa_horizon_join import FAMILIES

class MultiSourceActualFeatureSemanticsTests(unittest.TestCase):
 def test_original_missing_faa_bounds_are_null_active_not_three_hour_truth(self):
    states={x:"NO_RECORDED_SIGNED_ADVISORY_IN_36H" for x in FAMILIES}
    states["GDP"]="UNKNOWN_ORIGINAL_PROGRAM_BOUNDS"
    v=numeric_features(states,"NO_PUBLISHED_PLAN_IN_18H_PROXY",
                        {"status":"NO_EXPLICIT_SEGMENT_END_NO_BACKFILL"})
    self.assertIsNone(v["faa_gdp_signed_active_proxy"])
    self.assertEqual(v["faa_gdp_bounds_unknown"],1)
    self.assertIsNone(v["faa_gs_signed_active_proxy"])
    self.assertIsNone(v["faa_plan_named_origin_proxy"])
    self.assertIsNone(v["taf_wind_knots"])
    self.assertIsNone(v["taf_strict_bounded_issue_proxy"])
    self.assertFalse(any(k.endswith("score") or k=="Cancelled" for k in v))
 def test_real_issued_bounded_taf_and_explicit_signed_faa_feature_mapping(self):
    states={x:"NO_RECORDED_SIGNED_ADVISORY_IN_36H" for x in FAMILIES}
    states["GS"]="SIGNED_ACTIVE_EXPLICIT_ORIGINAL_BOUNDS_PROXY_ONLY"
    states["GDP"]="LATEST_SIGNED_CANCELLATION_ADVISORY"
    states["SCH"]="PROPOSED_NOT_CONFIRMED_ACTIVE"
    v=numeric_features(states,"PLAN_NAMES_AIRPORT",{
       "status":"HISTORICAL_ISSUE_TIME_AND_SEGMENT_PROXY_ONLY",
       "featureValues":{"windKnots":21,"windGustKnots":37,
          "visibilityMilesLowerBound":4.0,"ceilingFeetProxy":600}})
    self.assertEqual(v["faa_gs_signed_active_proxy"],1)
    self.assertEqual(v["faa_gdp_signed_active_proxy"],0)
    self.assertEqual(v["faa_sch_proposed"],1)
    self.assertIsNone(v["faa_sch_signed_active_proxy"])
    self.assertEqual(v["faa_plan_named_origin_proxy"],1)
    self.assertEqual(v["taf_wind_knots"],21)
    self.assertEqual(v["taf_ceiling_ft_proxy"],600)
    self.assertEqual(v["taf_strict_bounded_issue_proxy"],1)
 def test_same_minute_conflict_is_nullable_not_false_no_delay(self):
    states={x:"NO_RECORDED_SIGNED_ADVISORY_IN_36H" for x in FAMILIES}
    states["GDP"]="CONFLICTING_LATEST_SIGNED_ADVISORIES"
    f=numeric_features(states,"NO_PUBLISHED_PLAN_IN_18H_PROXY",
        {"status":"NO_EXPLICIT_SEGMENT_END_NO_BACKFILL"})
    self.assertIsNone(f["faa_gdp_signed_active_proxy"])
    self.assertIsNone(f["faa_gdp_bounds_unknown"])
    self.assertEqual(f["faa_gdp_same_signature_conflict"],1)
    self.assertIsNone(f["faa_gs_same_signature_conflict"])
    self.assertIsNone(f["taf_wind_knots"])

 def test_untrusted_interval_and_nonfinite_weather_values_refused(self):
    states={x:"NO_RECORDED_SIGNED_ADVISORY_IN_36H" for x in FAMILIES}
    states["GS"]="NOT_A_REAL_FAA_STATE"
    with self.assertRaisesRegex(ValueError,"Unknown FAA historical program class"):
      numeric_features(states,"NO_PUBLISHED_PLAN_IN_18H_PROXY",{"status":"NO_WEATHER"})
    states["GS"]="NO_RECORDED_SIGNED_ADVISORY_IN_36H"
    with self.assertRaisesRegex(ValueError,"Invalid finite forecast feature"):
      numeric_features(states,"NO_PUBLISHED_PLAN_IN_18H_PROXY",
          {"status":"HISTORICAL_ISSUE_TIME_AND_SEGMENT_PROXY_ONLY",
           "featureValues":{"windKnots":float("nan")}})
if __name__=="__main__":unittest.main()
