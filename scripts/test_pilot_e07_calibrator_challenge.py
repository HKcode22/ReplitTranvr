import unittest
import numpy as np
from pilot_e07_calibrator_challenge import (fit_january_calibrators,apply_calibrator,FAMILIES,LAMBDA)

class JanuaryCalibrationTest(unittest.TestCase):
    def make(self):
        x=np.linspace(-4.,4.,800)
        p=1/(1+np.exp(-x))
        y=(np.arange(800)%4==0).astype(int)
        return p,y,np.array(['2026-01-15']*800)
    def test_two_fixed_monotone_calibrator_fits(self):
        p,y,d=self.make()
        m=fit_january_calibrators(p,y,d)
        self.assertEqual(set(m),set(FAMILIES))
        for kind,fit in m.items():
            self.assertEqual(fit['fitMonth'],'2026-01')
            self.assertFalse(fit['developmentLabelsUsed'])
            self.assertEqual(fit['fitEvents'],200)
            self.assertEqual(fit['penaltyL2'],LAMBDA)
            q=apply_calibrator(p,fit)
            self.assertEqual(q.shape,p.shape)
            self.assertTrue(np.isfinite(q).all())
            self.assertTrue((np.diff(q)>=-1e-12).all())
    def test_refuse_dev_and_partial_support(self):
        p,y,d=self.make()
        for dates in ([*d[:799],'2026-02-01'],['2024-04-01']*800,['2026-01-32']*800):
            with self.assertRaises(ValueError):
                fit_january_calibrators(p,y,dates)
        with self.assertRaises(ValueError):
            fit_january_calibrators(p,np.zeros(800,dtype=int),d)
        with self.assertRaises(ValueError):
            fit_january_calibrators(p[:400],y,d)
        with self.assertRaises(ValueError):
            fit_january_calibrators(np.full(800,np.nan),y,d)
    def test_apply_requires_prespecified_monotone_receipt(self):
        p,y,d=self.make()
        f=fit_january_calibrators(p,y,d)['BETA_MONOTONE']
        for bad in ({**f,'parameters':[-1,1,0]},
                    {**f,'fitMonth':'2026-02'},
                    {**f,'developmentLabelsUsed':True},
                    {**f,'family':'UNKNOWN'}):
            with self.assertRaises(ValueError):
                apply_calibrator(p,bad)

if __name__=='__main__':
    unittest.main()
