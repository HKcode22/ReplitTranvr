import unittest
import numpy as np
from diagnose_catboost_calibration import fit_may_update
from compare_family_catboost import metrics
class MayOnlyCalibration(unittest.TestCase):
 def test_fixed_feb_predictors_and_may_only_labels_calibrate_june(self):
  may=np.full(500,.1,dtype=float)
  may_labels=np.zeros(500,dtype=np.int8);may_labels[:150]=1
  june=np.asarray([.1,.2,.3,.4,.7],dtype=float)
  # diagnostic helper refuses fewer than 100 June observations.
  with self.assertRaisesRegex(ValueError,"calendar data too small"):
   fit_may_update(may,may_labels,june)
  june=np.tile(june,30)
  out,shift=fit_may_update(may,may_labels,june)
  self.assertGreater(shift,0.)
  self.assertTrue(np.all(out>june))
  self.assertTrue(np.array_equal(np.argsort(june),np.argsort(out)))
  self.assertEqual(len(out),len(june))
  self.assertAlmostEqual(float(np.mean(1/(1+np.exp(-(
   np.log(may/(1-may))+shift))))),.3,places=8)
 def test_zero_and_unknown_may_classes_refused_before_examining_june(self):
  may=np.full(200,.2)
  june=np.full(200,.1)
  with self.assertRaisesRegex(ValueError,"calibration classes missing"):
   fit_may_update(may,np.zeros(200,dtype=np.int8),june)
  with self.assertRaisesRegex(ValueError,"non-finite"):
   fit_may_update(np.full(200,float("nan")),np.r_[np.ones(100),np.zeros(100)],june)
 def test_brier_is_unchanged_if_candidate_probability_is_same(self):
  y=np.asarray([0,1]*100,dtype=int)
  p=np.full(200,.4)
  self.assertAlmostEqual(metrics(y,p)["brier"],metrics(y,p.copy())["brier"])
if __name__=="__main__":unittest.main()
