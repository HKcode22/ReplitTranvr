import unittest
import numpy as np,pandas as pd
from pilot_x6_daily_ranking import grouped_fit_rows,fit_monotone,apply_map
class RankingTests(unittest.TestCase):
    def test_contiguous_order_and_fit_only(self):
        d=pd.DataFrame({"date":["2025-02-01","2025-01-01","2025-01-01","2025-07-01"],"identity":["b","c","a","d"]})
        ix,g,days=grouped_fit_rows(d,np.array([True,True,True,False]))
        self.assertEqual(ix.tolist(),[2,1,0]);self.assertEqual(g.tolist(),[2,1])
        with self.assertRaises(ValueError):grouped_fit_rows(d,np.ones(4,dtype=bool))
    def test_calibration_monotone_and_role(self):
        p=np.linspace(-3,3,400);y=np.array([0]*200+[1]*200);dates=np.array(["2025-05-01"]*400)
        m=fit_monotone(p,y,dates);q=apply_map(p,m)
        self.assertTrue(np.all(np.diff(q)>0));self.assertTrue(np.all((q>=0)&(q<=1)))
        dates[0]="2025-07-01"
        with self.assertRaises(ValueError):fit_monotone(p,y,dates)
        with self.assertRaises(ValueError):apply_map(p,{**m,"slope":-1})
if __name__=="__main__":unittest.main()
