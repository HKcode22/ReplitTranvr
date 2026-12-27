import unittest
import numpy as np,pandas as pd
from pilot_faa_outage_robust_models import outage_groups,training_view,masked,FAA,NAMES,SCENARIOS,GROUPS
class TestOutage(unittest.TestCase):
 def test_correlated_masks_only_training(self):
  s=pd.DataFrame({'date':['2025-01-01']*2+['2025-04-02','2026-01-01','2026-02-01'],'origin':['ORD','ORD','ATL','ORD','ORD']})
  x=pd.DataFrame({k:[0.,1.,2.,3.,4.] for k in (*FAA,*NAMES)},index=s.index);x['schedule']=7.
  train=np.array([True,True,True,False,False])
  g=outage_groups(s);self.assertEqual(g[0],g[1])
  y,c=training_view(x,s,train,'OUTAGE_TRAINED')
  self.assertEqual(sum(c.values()),3);pd.testing.assert_frame_equal(y.loc[~train],x.loc[~train])
  for i in range(3):
   for k in (*FAA,*NAMES):
    self.assertEqual(pd.isna(y.loc[i,k]),k in GROUPS[SCENARIOS[g[i]]])
  self.assertTrue((y.schedule==7).all())
  pd.testing.assert_frame_equal(training_view(x,s,train,'CLEAN')[0],x)
  self.assertTrue(masked(x,'ALL_FAA_MISSING')[list(FAA)+list(NAMES)].isna().all().all())
  self.assertEqual(x.loc[0,FAA[0]],0.)
 def test_no_outcomes_or_future_months(self):
  for s in [pd.DataFrame({'date':['2026-04-01'],'origin':['ORD']}),pd.DataFrame({'date':['2025-01-01'],'origin':['ORD'],'outcome':[1]})]:
   with self.assertRaises(ValueError):outage_groups(s)
