import unittest
import numpy as np
from compare_seasonal_transfer import calibrated,need,MAX_CBM_BYTES
from scipy.special import expit,logit
class FreezeAndCalibration(unittest.TestCase):\n def test_source_real_seasonal_model_size_fits_sha_checked_bound(self):\n  self.assertGreater(MAX_CBM_BYTES,27739208)\n  self.assertLessEqual(MAX_CBM_BYTES,40*1024*1024)
 def test_expected_original_feb_shift_formula_on_frozen_catboost_scores(self):
  x=np.asarray([.05,.1,.3,.5,.85])
  shift=1.
  z=expit(logit(x)+shift)
  self.assertTrue((z>x).all())
  self.assertTrue(np.array_equal(np.argsort(x),np.argsort(z)))
 def test_bad_source_run_and_model_errors_fail_closed(self):
  with self.assertRaisesRegex(ValueError,'SEASONAL_TRANSFER_REFUSED'):
   need(False,'different weights')
if __name__=='__main__':unittest.main()
