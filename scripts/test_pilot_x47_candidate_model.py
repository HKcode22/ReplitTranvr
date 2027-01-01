import tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np,pandas as pd
import pilot_x47_candidate_model as x47,pilot_candidate_scorer as scorer,pilot_bank_matrix as bm,pilot_bank_experiments as be
from test_pilot_x14_weather_ablation_audit import synth
class X47Tests(unittest.TestCase):
    def test_saved_candidate_reloads_falls_back_and_refuses_changed_bytes(self):
        d,f,w=synth(150);m,g=bm.assemble(d,f,w);m["localMinute"]=np.tile([360,600,900,1200],len(m))[:len(m)];rng=np.random.default_rng(3)
        today=x47.x28.observable_features(m,x47.x26.departure_minutes(m))
        usual=pd.DataFrame(rng.normal(size=(len(m),6)),columns=list(x47.x46.COLS),index=m.index)
        with mock.patch.dict(be.CAT_PARAMS,iterations=15,depth=3,learning_rate=.1),mock.patch.dict(be.PARAMS,n_estimators=15,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            r=x47.run_target(m,g,today,usual,usual,today,"material_60",Path(t)/"m")
            self.assertEqual(r["reloadMaxDifference"],0.)
            model=scorer.Candidate(Path(t)/"m");rows=pd.concat([m,today,usual],axis=1).iloc[:5].copy();rows[model.m["liveStatusColumns"]]=np.nan
            self.assertTrue(model.score(rows).model.eq("REFERENCE_NO_LIVE_STATUS").all())
            one=rows.iloc[:1][["origin"]]
            self.assertTrue(0<=model.score(one).probability.iloc[0]<=1)   # almost everything missing still scores
            (Path(t)/"m"/"candidate.cbm").write_bytes(b"x")
            with self.assertRaises(ValueError):scorer.Candidate(Path(t)/"m")
if __name__=="__main__":unittest.main()
