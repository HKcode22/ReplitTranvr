import unittest
import numpy as np,pandas as pd
import pilot_bank_experiments as be
import pilot_x95_candidate_audit as x95
class Model:
    fingerprint="f";m={"files":{}}
class Ctx:
    target="material_60"
    def __init__(self):
        n=400;self.m=pd.DataFrame({"date":[f"2025-07-{i%10+1:02d}" for i in range(n)],"identity":[str(i) for i in range(n)],"carrier":["AA"]*200+["UA"]*200,"origin":["ORD"]*n,
            "material_60":[float(i%4==0) for i in range(n)]})
        self.m.loc[0,"material_60"]=np.nan;self.periods={"TEST":np.ones(n,bool)}
    def y(self,rows):return be.binary_labels(self.m.loc[rows,self.target].to_numpy())
class X95Tests(unittest.TestCase):
    def test_denominators_and_gaps(self):
        c=Ctx();p=np.where(c.m.carrier=="AA",.25,.6)+np.random.default_rng(0).uniform(0,.01,400)
        got=x95.card(c,Model(),{"TEST":p})["periods"]["TEST"]
        self.assertEqual((got["scheduledRows"],got["knownOutcomeRows"],got["unknownOutcomeRows"],got["events"]),(400,399,1,99))
        self.assertEqual({(g["key"],g["group"]) for g in got["groupsOffByMoreThanAQuarter"]},{("carrier","UA"),("origin","ORD"),("month","2025-07")})
        for k in ("brier","rocAuc","averagePrecision","slope","intercept","caughtAt10PercentReview"):self.assertIn(k,got)
if __name__=="__main__":unittest.main()
