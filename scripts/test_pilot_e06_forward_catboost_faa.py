import unittest
import numpy as np
from pilot_e06_forward_catboost_faa import mean_probability,EXPERTS,CAT_PARAMS
class FixedCatBoostTests(unittest.TestCase):
 def test_fixed_mean(self):
  np.testing.assert_allclose(mean_probability([0,.2,1],[.4,.6,0]),[.2,.4,.5])
  for a,b in [([0],[0,1]),([float('nan')],[0]),([1.1],[0])]:
   with self.assertRaises(ValueError):mean_probability(a,b)
 def test_frozen_modes(self):
  self.assertEqual(EXPERTS,('CLEAN_FULL','DROPOUT_FULL'))
  self.assertEqual(CAT_PARAMS['iterations'],300)
if __name__=='__main__':unittest.main()
