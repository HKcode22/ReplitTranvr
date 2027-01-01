import tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np,pandas as pd
import pilot_x61_status_age as x61,pilot_x47_candidate_model as x47,pilot_bank_matrix as bm,pilot_bank_experiments as be,pilot_candidate_scorer as scorer
from test_pilot_x14_weather_ablation_audit import synth
class X61Tests(unittest.TestCase):
    def test_saved_model_is_scored_at_every_age(self):
        d,f,w=synth(150);m,g=bm.assemble(d,f,w);m["localMinute"]=np.tile([360,600,900,1200],len(m))[:len(m)];rng=np.random.default_rng(3)
        today=x47.x28.observable_features(m,x47.x26.departure_minutes(m));usual=pd.DataFrame(rng.normal(size=(len(m),6)),columns=list(x47.x46.COLS),index=m.index)
        with mock.patch.dict(be.CAT_PARAMS,iterations=15,depth=3,learning_rate=.1),mock.patch.dict(be.PARAMS,n_estimators=15,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            x47.run_target(m,g,today,usual,usual,today,"material_60",Path(t)/"m")
            both=pd.concat([today,usual],axis=1)
            r=x61.study(m,g,{a:both for a in x61.AGES},scorer.Candidate(Path(t)/"m"),"material_60",Path(t))
        periods=r["periods"]["LATER"]["candidates"]
        self.assertEqual(periods["AGE_0"]["brier"],periods["AGE_90"]["brier"]);self.assertEqual(set(r["keepsGain"]),set(x61.AGES))
if __name__=="__main__":unittest.main()
