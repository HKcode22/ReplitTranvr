import unittest
import numpy as np,pandas as pd
from pilot_e07_early_ensemble_calibration import roles,fit_maps,apply,MONTHS
class EarlyCalibrationTests(unittest.TestCase):
 def test_dates(self):
    d=pd.DataFrame({"date":[m+"-01" for m in MONTHS],"identity":list(range(8)),"split":"train"})
    self.assertEqual([int(x.sum()) for x in roles(d)],[4,2,2])
    with self.assertRaises(ValueError):roles(d.assign(date=d.date.replace("2025-08-01","2025-09-01")))
 def test_fit_only_earlier_and_monotone(self):
    p=np.linspace(.01,.99,240);y=np.array([0,1]*120);d=np.array(["2025-05-01"]*240)
    m=fit_maps(p,y,d);q=apply(p,m,"PLATT")
    self.assertTrue((np.diff(q)>0).all())
    with self.assertRaises(ValueError):fit_maps(p,y,np.array(["2025-07-01"]*240))
    with self.assertRaises(ValueError):fit_maps(p,np.zeros(240),d)
    with self.assertRaises(ValueError):apply(p,dict(m,platt=[-1,0]),"PLATT")
if __name__=="__main__":unittest.main()
