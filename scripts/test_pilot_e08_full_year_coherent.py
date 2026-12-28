import unittest
import numpy as np,pandas as pd
from pilot_e08_full_year_coherent import labels,probability_heads,CONDITIONAL,JOINT

class E08Tests(unittest.TestCase):
    def setUp(self):
        self.d=pd.DataFrame({'date':['2025-01-01','2025-02-01','2026-01-01','2026-03-01','2026-03-02'],
            'split':['train','train','calibration','development','development'],'identity':['a','b','c','d','e'],
            'cancellation':[0,1,0,0,0],'material_60':[0,1,1,1,np.nan]})
    def test_joint_common_population_and_conditional_exclusion(self):
        x=labels(self.d)
        self.assertEqual(x[JOINT].iloc[:4].tolist(),[0,2,1,1])
        self.assertTrue(np.isnan(x[CONDITIONAL].iloc[1]))
        self.assertTrue(np.isnan(x.cancellation.iloc[4]))
        self.assertTrue(np.isnan(x[JOINT].iloc[4]))
        self.assertEqual(self.d.cancellation.iloc[4],0)
    def test_nested_violation_refused(self):
        d=self.d.copy();d.loc[1,'material_60']=0
        with self.assertRaises(ValueError):labels(d)
        d=self.d.copy();d.loc[0,'date']='2024-04-01'
        with self.assertRaises(ValueError):labels(d)
    def test_coherent_heads_and_fixed_mean(self):
        p=probability_heads([.4,.1],[.2,.5],[.3,.2],[[.5,.3,.2],[.6,.2,.2]])
        self.assertLess(p['DIRECT']['material_60'][0],p['DIRECT']['cancellation'][0])
        np.testing.assert_allclose(p['CONDITIONAL']['material_60'],[.58,.28])
        for mode in ('CONDITIONAL','JOINT','COHERENT_MEAN'):
            self.assertTrue(np.all(p[mode]['material_60']>=p[mode]['cancellation']))
        np.testing.assert_allclose(p['COHERENT_MEAN']['material_60'],[.54,.34])
        with self.assertRaises(ValueError):probability_heads([.4],[.2],[.3],[[.5,.5,.5]])
if __name__=='__main__':unittest.main()
