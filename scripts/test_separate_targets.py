import unittest
import numpy as np
from separate_targets import eligible_target, ordered_exceedance, ordered_quantiles

class SeparateTargetsTests(unittest.TestCase):
    def test_canceled_and_missing_are_not_zero_delay(self):
        self.assertEqual(eligible_target({"cancelled":1,"operatedDelayMinutes":0}),(1,None))
        self.assertEqual(eligible_target({"cancelled":0,"operatedDelayMinutes":None}),(0,None))
        self.assertEqual(eligible_target({"cancelled":None,"operatedDelayMinutes":10}),(None,None))
        self.assertEqual(eligible_target({"cancelled":0,"operatedDelayMinutes":-8}),(0,-8.0))
    def test_ordered_outputs(self):
        p=ordered_exceedance([[.8,.3,.5,.1]])
        self.assertTrue(np.all(np.diff(p,axis=1)<=0))
        self.assertEqual(p.tolist(),[[.8,.3,.3,.1]])
        self.assertEqual(ordered_quantiles([[12,3,20]]).tolist(),[[3,12,20]])
if __name__=="__main__":unittest.main()
