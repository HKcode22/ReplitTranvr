import json,unittest
import pilot_x99_no_observed_weather as x99
class X99Tests(unittest.TestCase):
    def test_only_observed_weather_is_removed(self):
        m=json.loads((x99.x94.MODELS/"pilot-x71-forecast-material60/model.json").read_text())
        cols=x99.x98.variants(m["candidateColumns"])["NO_OBSERVED_WEATHER"]
        self.assertFalse([c for c in cols if c.startswith(("wx_","dest_wx_","peer_wx_","trend_"))])
        self.assertTrue([c for c in cols if "_full_taf_" in c]);self.assertTrue([c for c in cols if c.startswith("retained_")])
if __name__=="__main__":unittest.main()
