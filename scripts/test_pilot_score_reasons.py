import unittest
import numpy as np,pandas as pd
from catboost import CatBoostClassifier
import pilot_score_reasons as sr
class ReasonTests(unittest.TestCase):
    def test_reasons_name_the_input_group_that_moves_the_score(self):
        rng=np.random.default_rng(0);cols=["origin","today_origin_n","usual_known_delay","wx_sknt","retained_origin_gs24"]
        x=pd.DataFrame(rng.random((800,5)),columns=cols);x["origin"]=rng.choice(["ORD","ATL"],800)
        m=CatBoostClassifier(iterations=30,depth=2,verbose=False,allow_writing_files=False);m.fit(x,(x.usual_known_delay>.5).astype(int),cat_features=["origin"])
        class C:cat=m
        C.m={"candidateColumns":cols,"categoricalFields":["origin"]}
        rows=pd.DataFrame([{"origin":"ORD","usual_known_delay":.9},{"origin":"ORD","usual_known_delay":.1}])
        high,low=sr.reasons(C,rows)
        self.assertEqual((high[0]["factor"],high[0]["effect"]),("The incoming flight","raises risk"));self.assertEqual(low[0]["effect"],"lowers risk")
        self.assertNotIn("Weather",[r["factor"] for r in high])
        with self.assertRaises(ValueError):sr.group_of("mystery",["origin"])
if __name__=="__main__":unittest.main()
