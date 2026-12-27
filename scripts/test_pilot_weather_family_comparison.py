import unittest
import numpy as np,pandas as pd
from pilot_weather_family_comparison import group_errors,add_fixed_mean
class FamilyComparisonTests(unittest.TestCase):
 def test_sparse_and_supported_groups_count_unknown(self):
  n=51
  d=pd.DataFrame({'origin':['ORD']*50+['STL'],'carrier':['AA']*n,'date':['2026-02-01']*n,
      'target':[0]*25+[1]*24+[np.nan]+[1]})
  p=np.full(n,.2)
  r=group_errors(d,'target',{'candidate':p})
  self.assertEqual(r['airport']['ORD']['scheduled'],50)
  self.assertEqual(r['airport']['ORD']['known'],49)
  self.assertEqual(r['airport']['ORD']['positives'],24)
  self.assertEqual(r['airport']['STL']['status'],'SPARSE_DESCRIPTIVE_HOLD')
  self.assertIsNone(r['airport']['STL']['metrics'])
  with self.assertRaises(ValueError):group_errors(d,'target',{'candidate':np.full(n,1.1)})
 def test_all_unknown_group_is_held(self):
  d=pd.DataFrame({'origin':['ORD'],'carrier':['AA'],'date':['2026-02-01'],'target':[np.nan]})
  r=group_errors(d,'target',{'candidate':np.array([.2])})
  self.assertEqual(r['airport']['ORD']['known'],0)
  self.assertIsNone(r['airport']['ORD']['metrics'])
 def test_fixed_means_no_learned_selection(self):
  p={'LightGBM_FULL_WEATHER':np.array([.2,.3]),'CatBoost_FULL_WEATHER':np.array([.4,.5])}
  np.testing.assert_allclose(add_fixed_mean(p)['FIXED_MEAN_FULL_WEATHER'],[.3,.4])
  self.assertNotIn('FIXED_MEAN_WEATHER_FALLBACK',p)
