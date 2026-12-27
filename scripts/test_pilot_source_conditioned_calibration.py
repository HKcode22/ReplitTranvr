import unittest
import numpy as np,pandas as pd
from pilot_source_conditioned_calibration import feature_scope,iso_fit,checked_iso,FAA,NAMES
class TestSourceConditioned(unittest.TestCase):
 def test_scope_preserves_schedule_and_never_fills_unknown(self):
  x=pd.DataFrame({k:[0.,np.nan] for k in (*FAA,*NAMES)})
  x['schedule']=3.
  for state,expected in [('AVAILABLE',len(x.columns)),('ORIGIN_MISSING',len(NAMES)+1),('PEERS_MISSING',len(FAA)+1),('ALL_FAA_MISSING',1)]:
   a=feature_scope(x,state);self.assertEqual(len(a.columns),expected);self.assertTrue((a.schedule==3).all())
  self.assertTrue(pd.isna(x.loc[1,FAA[0]]))
  with self.assertRaises(ValueError):feature_scope(x,'INVALID')
 def test_isotonic_fixed_calibration_and_bounds(self):
  p=np.linspace(.01,.99,300);y=np.array([0]*150+[1]*150)
  m=iso_fit(p,y);q=checked_iso(m,np.array([0.,.4,.6,1.]))
  self.assertTrue(np.all(np.diff(q)>=0));self.assertTrue(np.all((q>0)&(q<1)))
  for bad in [np.array([np.nan]),np.array([1.1])]:
   with self.assertRaises(ValueError):checked_iso(m,bad)
  with self.assertRaises(ValueError):iso_fit(p,np.zeros(300))
