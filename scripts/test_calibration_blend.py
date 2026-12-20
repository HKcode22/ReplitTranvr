import unittest
import numpy as np
from calibration_blend import blend,choose_blend_on_calibration
class BlendTests(unittest.TestCase):
    def test_fixed_selection_calibration_only(self):
        y=np.asarray([1]*60+[0]*60)
        w=np.asarray([.7]*60+[.3]*60);c=np.asarray([.9]*60+[.1]*60)
        a=choose_blend_on_calibration(w,c,y)
        self.assertEqual(a['blendWeightOnCombined'],1.)
        self.assertEqual(a['calibrationRows'],120)
        self.assertTrue(a['weightsFrozenBeforeMarchAndDevelopment'])
        self.assertTrue(np.array_equal(blend(w,c,0),w))
        self.assertTrue(np.array_equal(blend(w,c,1),c))
    def test_weather_default_when_combined_worse_or_tied(self):
        y=np.asarray([1]*60+[0]*60);w=np.asarray([.8]*60+[.2]*60)
        self.assertEqual(choose_blend_on_calibration(w,1-w,y)['blendWeightOnCombined'],0.)
        self.assertEqual(choose_blend_on_calibration(w,w,y)['blendWeightOnCombined'],0.)
    def test_refuse_missing_mismatched_nan_and_one_class(self):
        with self.assertRaises(ValueError):blend([.5],[.5,.6],.5)
        with self.assertRaises(ValueError):blend([.5],[.6],-1)
        with self.assertRaises(ValueError):blend([float('nan')],[.5],.5)
        with self.assertRaises(ValueError):choose_blend_on_calibration([.5]*100,[.5]*100,[0]*100)
        with self.assertRaises(ValueError):choose_blend_on_calibration([.5]*100,[.5]*100,[0]*99+[1])
if __name__=='__main__':unittest.main()
