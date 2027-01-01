import unittest
import numpy as np,pandas as pd
import pilot_bank_experiments as be
import pilot_x96_recalibration as x96
class Ctx:
    target="material_60"
    def __init__(self,y,month):
        self.m=pd.DataFrame({"material_60":y});self.month=pd.Series(month);self.periods={"TEST":np.isin(month,be.TEST),"LATER":np.isin(month,be.LATER)}
    def y(self,rows):return be.binary_labels(self.m.loc[rows,self.target].to_numpy())
class X96Tests(unittest.TestCase):
    def test_map_uses_only_earlier_months(self):
        self.assertEqual(x96.map_months("2025-07",2),("2025-05","2025-06"))
        rng=np.random.default_rng(0);month=np.repeat([f"2025-{i:02d}" for i in range(1,13)],300);p=rng.uniform(.05,.6,len(month));y=(rng.random(len(month))<p).astype(float)
        a=x96.recalibrate(Ctx(y,month),p);changed=y.copy();changed[month>="2025-09"]=1-changed[month>="2025-09"];b=x96.recalibrate(Ctx(changed,month),p)
        for v in x96.VARIANTS:
            np.testing.assert_allclose(a[v]["TEST"],b[v]["TEST"])
            np.testing.assert_allclose(a[v]["LATER"][:300],b[v]["LATER"][:300])
            self.assertFalse(np.allclose(a[v]["LATER"],b[v]["LATER"]))
if __name__=="__main__":unittest.main()
