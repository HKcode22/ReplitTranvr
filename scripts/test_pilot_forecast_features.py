import json,math,unittest
from datetime import datetime,timezone
from pathlib import Path
import numpy as np,pandas as pd
import pilot_forecast_features as ff,pilot_x30_full_forecast as x30,pilot_scoring_service as svc,pilot_demo as demo
from test_pilot_x30_full_forecast import BODY
class ForecastFeatureTests(unittest.TestCase):
    def test_matches_the_training_columns(self):
        # 2 March 2025 09:00 in Chicago is 15:00 UTC; the model cutoff is 150 minutes earlier.
        flight={"origin":"ORD","dest":"CUN","schedDep":"2025-03-02T15:00:00Z"}
        got=ff.features(flight,{"ORD":BODY},datetime(2025,3,2,12,30,tzinfo=timezone.utc))
        products,_=x30.parse(BODY.encode(),"ORD")
        want=x30.forecast_frame(pd.DataFrame([{"date":"2025-03-02","origin":"ORD","dest":"CUN","localMinute":540}]),{"ORD":(products,sorted(products))},150).iloc[0]
        self.assertEqual(sorted(got),sorted(x30.COLS))
        for k,v in got.items():self.assertTrue((math.isnan(v) and math.isnan(want[k])) or v==want[k],(k,v,want[k]))
        self.assertEqual((got["origin_full_taf_wind"],got["dest_full_taf_available"]),(40.,0.))
    def test_saved_model_refuses_without_a_forecast_or_with_injected_values(self):
        sets=dict(svc.load_sets([demo.MODELS/"pilot-x71-forecast-material60"]));models=sets["SIX_HUB_FORECAST"]
        flight={"carrier":"AA","flight":1,"origin":"ORD","dest":"ATL","schedDep":"2025-03-02T15:00:00Z","schedArr":"2025-03-02T17:00:00Z"}
        base={"carrier":"AA","origin":"ORD","dest":"ATL","route":"ORD-ATL","month":"3","dow":"0","hour":"9","hourbin":"2","distancebin":"2"}
        request={"asOf":"2025-03-02T12:30:00Z","flight":flight,"base":base}
        self.assertIn("forecast",svc.score(models,request)["reason"])
        self.assertIn("may not be supplied",svc.score(models,{**request,"base":{**base,"origin_full_taf_wind":1}})["reason"])
        self.assertIn("weather",svc.score(models,{**request,"taf":{"ORD":BODY}})["reason"])
if __name__=="__main__":unittest.main()
