import os, unittest
from unittest.mock import patch
import numpy as np,pandas as pd
from live_feature_profile import PROFILE,EXCLUSIONS,effective_drops,check_roles,check_feature_inventory
from train_combined_source_profile import matrix,ENC,fit_learner,predict
class ProfileTests(unittest.TestCase):
 def test_fixed_exclusions_preserve_legacy_and_existing_ablation(self):
  self.assertEqual(len(EXCLUSIONS),32)
  self.assertEqual(effective_drops('legacy','h_days_to_holiday'),('h_days_to_holiday',))
  self.assertEqual(set(effective_drops(PROFILE,'h_days_to_holiday')),set(EXCLUSIONS)|{'h_days_to_holiday'})
  with self.assertRaises(ValueError):effective_drops('made-up')
  with self.assertRaises(ValueError):check_feature_inventory(['z_o_plan'],PROFILE)
 def test_chronological_roles(self):
  check_roles(['2025-10','2026-01'],['2026-02'],['2026-03'])
  for a,b,c in [(['2026-01'],['2026-01'],['2026-03']),(['2026-04'],['2026-02'],['2026-03']),(['2026-01'],[],['2026-03'])]:
   with self.assertRaises(ValueError):check_roles(a,b,c)
 def test_original_matrix_and_native_training_smoke(self):
  n=300
  d=pd.DataFrame({'recent_dis':np.zeros(n),'recent_n':np.ones(n),'log_distance':np.ones(n),
   'hour':np.arange(n)%24,'dow':np.arange(n)%7,'month':np.ones(n),'dep_min':np.arange(n)%1440,
   'z_o_gs':np.arange(n)%2,**{k:np.ones(n) for k in EXCLUSIONS}})
  enc={k:np.full(n,.2) for k in ENC}
  with patch.dict(os.environ,{'DROP_FEATS':','.join(effective_drops(PROFILE,'h_days_to_holiday'))}):
   x=matrix(d,enc,.2,.2,'combined',plane=False)
  check_feature_inventory(list(x.columns),PROFILE)
  self.assertIn('z_o_gs',x);self.assertFalse(set(x.columns)&set(EXCLUSIONS))
  y=np.arange(n)%2
  m=fit_learner('lgbm',x,y,{'rounds':3,'lgb':{'num_threads':1,'min_data_in_leaf':10}})
  p=predict(m,x);self.assertEqual(len(p),n);self.assertTrue(np.isfinite(p).all())
