import unittest
import numpy as np
import pandas as pd
from pilot_large_priority_lgbm import fit_categories,encoded,new_model,render
from compare_family_catboost import FIELDS
class MultiSeasonLightGBMSourceTests(unittest.TestCase):
 def test_train_only_category_dictionary_never_contains_development_only_carrier(self):
  frame=pd.DataFrame({k:['A','B','C','FUTURE_ONLY'] for k in FIELDS})
  frame['hist_carrier_route_risk']=[.03,.09,.04,.05]
  train=np.array([True,True,True,False]);test=~train
  cat=fit_categories(frame,train)
  x=encoded(frame,train,list(FIELDS)+['hist_carrier_route_risk'],cat)
  y=encoded(frame,test,list(FIELDS)+['hist_carrier_route_risk'],cat)
  self.assertEqual(len(x),3);self.assertEqual(len(y),1)
  self.assertTrue(pd.isna(y.iloc[0]['carrier']))
  self.assertAlmostEqual(float(x['hist_carrier_route_risk'].iloc[0]),.03,places=7)
  self.assertEqual(y['hist_carrier_route_risk'].dtype.name,'float32')
 def test_lgbm_models_have_fixed_research_conservatism(self):
  for name in ('LGBM_REGULARIZED','LGBM_CLASS_BALANCED'):
   m=new_model(name)
   self.assertLessEqual(m.n_estimators,250)
   self.assertGreater(m.min_child_samples,100)
   self.assertEqual(m.random_state,20261221)
   self.assertEqual(m.class_weight, 'balanced' if name.endswith('BALANCED') else None)
 def test_invalid_model_must_not_be_invented(self):
  with self.assertRaisesRegex(ValueError,'Unknown LightGBM'):
   new_model('MAGIC_NEW_MODEL')
 def test_no_customer_claim_in_render(self):
  r={'heads':{'material_60':{'candidates':{'LGBM_REGULARIZED__STATIC':{
    'trainRows':100,'comparisonRows':30,
    'calibrated':{'brier':.08,'rocAuc':.5,'averagePrecision':.08}}}}}}
  x=render(r)
  self.assertIn('NOT CUSTOMER READY',x)
  self.assertIn('Apr–Jun',x)
if __name__=='__main__':unittest.main()
