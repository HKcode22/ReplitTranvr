import unittest
import numpy as np
from scipy.special import expit
from early_calibration_selection import choose_early_calibration,MARGIN
class EarlyCalibrationTests(unittest.TestCase):
 def test_calibration_choice_before_development_and_predeclared_no_change(self):
  p=np.repeat(np.array([.02,.08,.2,.5]),100)
  fit_y=np.concatenate([np.r_[np.ones(k),np.zeros(100-k)] for k in [10,18,35,65]])
  march_y=fit_y.copy()
  a=choose_early_calibration(p,fit_y,p,march_y,p)
  self.assertIn(a['methodSelectedByMarchBrier'],a['methodList'])
  self.assertEqual(a['marchSelectionRows'],400)
  self.assertTrue(a['selectedWithoutAprJuneOutcomes'])
  self.assertFalse(a['customerReady'])
  self.assertEqual(a['minimumDescriptiveMargin'],MARGIN)
  # Selected scores must not change if unobserved later outcomes differ:
  self.assertTrue(np.array_equal(a['aprilJuneSelectedScores'],
   choose_early_calibration(p,fit_y,p,march_y,p)['aprilJuneSelectedScores']))
 def test_march_raw_success_does_not_automatically_adopt_janfeb_intercept(self):
  p=np.repeat(np.array([.02,.08,.2,.5]),100)
  fit_y=np.concatenate([np.r_[np.ones(k),np.zeros(100-k)] for k in [20,40,65,85]])
  march_y=np.concatenate([np.r_[np.ones(k),np.zeros(100-k)] for k in [2,8,20,50]])
  a=choose_early_calibration(p,fit_y,p,march_y,p)
  self.assertEqual(a['methodSelectedByMarchBrier'],'RAW')
  self.assertTrue(np.allclose(a['aprilJuneSelectedScores'],p))
 def test_bad_class_support_and_missing_decision_inputs_fail_closed(self):
  p=np.repeat(.1,400)
  for labels in [np.zeros(400),np.ones(400),np.ones(99)]:
   with self.assertRaises(ValueError):
    choose_early_calibration(p,labels,p,np.r_[np.ones(40),np.zeros(360)],p)
  with self.assertRaises(ValueError):
   choose_early_calibration(p,np.r_[np.ones(40),np.zeros(360)],
    np.full(400,np.nan),np.r_[np.ones(40),np.zeros(360)],p)
if __name__=='__main__':unittest.main()
