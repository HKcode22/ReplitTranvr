import unittest
import numpy as np
from scipy.special import expit
from priority_calibration import fit_slope,apply_slope,rare_positive_weight
class CalibrationTests(unittest.TestCase):
    def test_overconfident_probabilities_shrink_and_preserve_order(self):
        p=np.repeat(expit(np.array([-4.,-2.,0.,2.,4.])),200)
        y=np.concatenate([np.r_[np.ones(k),np.zeros(200-k)] for k in [40,65,100,135,160]])
        params=fit_slope(p,y)
        self.assertGreater(params['slope'],0)
        self.assertLess(params['slope'],.7)
        z=apply_slope(p,params)
        self.assertTrue(np.all(np.diff(z)>=0))
        self.assertLess(np.mean((z-y)**2),np.mean((p-y)**2))
        self.assertFalse(params['developmentLabelsUsed'])
        self.assertEqual(params,fit_slope(p,y))
    def test_strict_inputs_and_class_support(self):
        with self.assertRaises(ValueError):fit_slope([.2]*100,[0]*99+[1])
        with self.assertRaises(ValueError):fit_slope([.2]*100,[0]*49+[1]*50+[2])
        with self.assertRaises(ValueError):fit_slope([float('nan')]*100,[0]*50+[1]*50)
        with self.assertRaises(ValueError):apply_slope([.2],{'method':'invalid'})
    def test_rare_weight_uses_only_fit_labels(self):
        self.assertAlmostEqual(rare_positive_weight([0]*99+[1]),np.sqrt(99))
        self.assertEqual(rare_positive_weight([0]*999+[1]),12)
        self.assertEqual(rare_positive_weight([0,1]),1)
        with self.assertRaises(ValueError):rare_positive_weight([0]*100)
if __name__=='__main__':unittest.main()
