import tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np,pandas as pd
import pilot_x81_runnable_model as x81,pilot_x47_candidate_model as x47,pilot_bank_matrix as bm,pilot_bank_experiments as be,pilot_candidate_scorer as scorer,pilot_scoring_service as svc
from test_pilot_x14_weather_ablation_audit import synth
class X81Tests(unittest.TestCase):
    def test_hour_shift_matches_the_observed_rate_per_band(self):
        rng=np.random.default_rng(0);hours=rng.integers(5,23,6000);p=np.full(6000,.1);y=(rng.random(6000)<np.where(hours<10,.05,.2)).astype(float)
        q=x81.apply_offsets(p,hours,x81.hour_offsets(p,y,hours))
        for k in (hours<10,hours>=16):self.assertAlmostEqual(q[k].mean(),y[k].mean(),places=6)
    def test_runnable_model_needs_no_weather_or_faa(self):
        d,f,w=synth(150);m,g=bm.assemble(d,f,w);m["localMinute"]=np.tile([360,600,900,1200],len(m))[:len(m)];rng=np.random.default_rng(3)
        today=x47.x28.observable_features(m,x47.x26.departure_minutes(m));usual=pd.DataFrame(rng.normal(size=(len(m),6)),columns=list(x47.x46.COLS),index=m.index)
        with mock.patch.dict(be.CAT_PARAMS,iterations=10,depth=3,learning_rate=.1),mock.patch.dict(be.PARAMS,n_estimators=10,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            x47.run_target(m,g,today,usual,usual,today,"material_60",Path(t)/"saved")
            full=pd.concat([m,today,usual],axis=1)
            r=x81.study(full,g,list(today.columns),scorer.Candidate(Path(t)/"saved"),"material_60",Path(t)/"run")
            model=scorer.Candidate(Path(t)/"run")
        self.assertEqual(svc.missing_groups(model,full.iloc[:1]),[])
        self.assertIn("X56_WEATHER_FAA_BLANK",r["periods"]["LATER"]["candidates"])
if __name__=="__main__":unittest.main()
