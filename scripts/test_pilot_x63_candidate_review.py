import tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np,pandas as pd
import pilot_x63_candidate_review as x63,pilot_x47_candidate_model as x47,pilot_bank_matrix as bm,pilot_bank_experiments as be,pilot_candidate_scorer as scorer
from test_pilot_x14_weather_ablation_audit import synth
class X63Tests(unittest.TestCase):
    def test_review_and_tuning_run_on_a_saved_model(self):
        d,f,w=synth(150);m,g=bm.assemble(d,f,w);m["localMinute"]=np.tile([360,600,900,1200],len(m))[:len(m)];rng=np.random.default_rng(3)
        today=x47.x28.observable_features(m,x47.x26.departure_minutes(m));usual=pd.DataFrame(rng.normal(size=(len(m),6)),columns=list(x47.x46.COLS),index=m.index)
        with mock.patch.dict(be.CAT_PARAMS,iterations=10,depth=3,learning_rate=.1),mock.patch.dict(be.PARAMS,n_estimators=10,learning_rate=.1),mock.patch.object(x63,"SETTINGS",{"seed1":{"random_seed":1}}),tempfile.TemporaryDirectory() as t:
            x47.run_target(m,g,today,usual,usual,today,"material_60",Path(t)/"m")
            full=pd.concat([m,today,usual],axis=1);model=scorer.Candidate(Path(t)/"m")
            r=x63.review(full,model,"material_60");tune=x63.tuning(be.Ctx(full,g,"material_60"),model.m["candidateColumns"])
        a=r["LATER"]["alerts"]["0.1"];self.assertAlmostEqual(a["flagsPer100"],a["caughtPer100"]+a["falseAlarmsPer100"])
        self.assertEqual(sum(b["flights"] for b in r["TEST"]["reliability"]),int(full.date.str[:7].isin(be.TEST).sum()))
        self.assertIn(tune["chosenByCalibration"],("saved","seed1"))
if __name__=="__main__":unittest.main()
