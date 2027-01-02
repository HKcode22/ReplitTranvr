import unittest
import pilot_t2f_official_features as t2f
class T2FTests(unittest.TestCase):
    def test_weather_switches_stay_off(self):
        self.assertEqual(set(t2f.FEATURE_ENV),{"TRAVNR_CHAIN","TRAVNR_ARRIVALS"})
    def test_scored_months_are_before_training(self):
        self.assertTrue(all(m<"2025-10" for m in t2f.SCORED))
    def test_never_reads_sealed_april_2024(self):
        self.assertTrue(all(m.startswith("2025") for m in t2f.SCORED))
if __name__=="__main__":unittest.main()
