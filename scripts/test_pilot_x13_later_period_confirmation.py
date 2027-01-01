import tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np
from catboost import CatBoostClassifier,CatBoostRanker
import pilot_x9_routed_ranker as x9,pilot_x13_later_period_confirmation as x13
from test_pilot_x9_x10_synthetic_e2e import synth
class X13Tests(unittest.TestCase):
    def test_hypotheses_are_fixed(self):
        self.assertEqual(x13.HYPOTHESES,{"H1a":("NOMINAL","BLEND"),"H1b":("ORIGIN_UNAVAILABLE","BLEND"),"H2":("ORIGIN_UNAVAILABLE","RANK_MEAN")})
    def test_support_requires_lower_bound_strictly_positive(self):
        def res(lo):return {"scenarios":{s:{"0.1":{"minusBinary":{c:{"difference":5,"interval95":[lo,9]} for c in ("BLEND","RANK_MEAN")}}} for s in x13.SCENARIOS}}
        self.assertFalse(x13.verdicts(res(0.0))["H2"]["supported"]);self.assertTrue(x13.verdicts(res(0.5))["H2"]["supported"])
    def test_synthetic_native_reload_scoring(self):
        d,x=synth()
        with mock.patch.dict(x9.CAT_PARAMS,iterations=80,depth=4,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            o=Path(t);x9.train(d,x,"material_60",o);models={}
            for n in x9.KINDS:
                m=CatBoostClassifier() if n=="CAT_BINARY" else CatBoostRanker();m.load_model(str(o/(n+".cbm")));models[n]=m
            later=d.date.str[:7].isin(["2025-07","2025-08"])
            r=x13.score_later(models,d[later].reset_index(drop=True),x[later].reset_index(drop=True),"material_60")
        self.assertEqual(set(r["scenarios"]),set(x13.SCENARIOS))
        for v in r["scenarios"].values():
            for q in v.values():
                for k,m in q["minusBinary"].items():self.assertEqual(m["difference"],q["caught"][k]-q["caught"]["BINARY"])
        self.assertEqual(set(x13.verdicts(r)),{"H1a","H1b","H2"})
if __name__=="__main__":unittest.main()
