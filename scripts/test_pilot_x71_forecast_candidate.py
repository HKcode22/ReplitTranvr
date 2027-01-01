import tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np,pandas as pd
import pilot_x71_forecast_candidate as x71
from test_pilot_x14_weather_ablation_audit import synth
class X71Tests(unittest.TestCase):
    def test_candidate_with_forecasts_saves_and_falls_back_without_status(self):
        d,f,w=synth(150);rng=np.random.default_rng(2);d["localMinute"]=np.tile([360,600,900,1200],len(d))[:len(d)]
        frame=lambda cols:pd.DataFrame(rng.random((len(d),len(cols))),columns=cols)
        live=frame(["today_origin_n",*x71.x46.COLS]);forecast=frame(list(x71.x30.COLS))
        with mock.patch.dict(x71.be.CAT_PARAMS,iterations=10,depth=3,learning_rate=.1),mock.patch.dict(x71.be.PARAMS,n_estimators=10,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            r=x71.build_candidate(d,(f,w),forecast,live,"T390","material_60",Path(t)/"m")
            model=x71.scorer.Candidate(Path(t)/"m")
        self.assertIn("CANDIDATE",r["periods"]["LATER"]["candidates"]);self.assertNotIn(x71.x30.COLS[0],model.m["liveStatusColumns"])
        self.assertIn(x71.x30.COLS[0],model.m["candidateColumns"])
if __name__=="__main__":unittest.main()
