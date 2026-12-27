import unittest,tempfile
from pathlib import Path
import numpy as np
import pandas as pd
from scipy.special import expit,logit
from pilot_spc_logit_stack_models import fit_stack,apply_stack,run_target,FAA,FIELDS,NAMES
class StackTests(unittest.TestCase):
 def test_joint_calibration_monotone_and_refuses_bad_inputs(self):
    rng=np.random.default_rng(19);a=rng.uniform(.01,.6,3000);b=rng.uniform(.01,.6,3000)
    y=rng.binomial(1,expit(-.4+logit(a)*1.7+logit(b)*.3))
    p=fit_stack(a,b,y);self.assertGreater(p['slopes'][0],p['slopes'][1])
    self.assertTrue(np.isfinite(apply_stack(a,b,p)).all())
    self.assertTrue(np.all(np.diff(apply_stack([.1,.2,.3],[.2,.2,.2],p))>=0))
    for x,z,t in [(a[:-1],b,y),(a,b,np.ones(len(y))),(np.r_[np.nan,a[1:]],b,y),(a,b,np.r_[2,y[1:]])]:
        with self.assertRaises(ValueError):fit_stack(x,z,t)
    with self.assertRaises(ValueError):apply_stack(a,b,{**p,'slopes':[-1.,1.]})
 def test_miniature_real_learners_and_two_calibrators(self):
    dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03') for day in range(1,9)],16)
    n=len(dates);rng=np.random.default_rng(42)
    d=pd.DataFrame({'date':dates,'identity':[f'{i+1:064x}' for i in range(n)],'origin':'STL','carrier':'WN','cancellation':np.arange(n,dtype=float)%2})
    base=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},**{k:rng.normal(size=n) for k in (*FAA,*NAMES)}})
    original=np.full((n,3),np.nan);original[::3]=[2,3,1]
    with tempfile.TemporaryDirectory() as tmp:
        r=run_target(d,base,original,'cancellation',Path(tmp)/'target')
        self.assertEqual(r['actualModelFitCount'],2);self.assertEqual(r['actualAdditionalCalibratorFitCount'],2)
        self.assertEqual({len(v['inputFeatures']) for v in r['models'].values()},{36})
        self.assertEqual(r['calibrators']['TWO_LOGIT_STACK']['rows'],128)
        self.assertFalse(r['originalComparatorReproduced']);self.assertFalse(r['customerReady'])
if __name__=='__main__':unittest.main()
