import unittest
import numpy as np
from compare_weather_severity import point_metrics,ordered_quantiles,interval_offset,quantile_metrics,paired_rmse
class SeverityTests(unittest.TestCase):
    def test_point_metrics(self):
        a=point_metrics([0,10],[3,6])
        self.assertEqual(a['maeMinutes'],3.5)
        self.assertAlmostEqual(a['rmseMinutes'],np.sqrt(12.5))
        self.assertEqual(a['meanSignedErrorMinutes'],-.5)
        with self.assertRaises(ValueError):point_metrics([0,1],[2])
    def test_quantile_calibration_uses_only_supplied_calibration_rows(self):
        y=np.arange(100,dtype=float)
        q=np.tile([20.,40.,60.],(100,1))
        offset=interval_offset(y,q)
        self.assertEqual(offset,20.)
        dev=np.array([[-5,0,5],[10,0,5]],dtype=float)
        a=quantile_metrics([2,15],dev,offset)
        self.assertEqual(a['rawCrossingRows'],1)
        self.assertEqual(a['uncalibratedInterval']['coverage'],.5)
        self.assertEqual(a['calibratedInterval']['coverage'],1.)
        self.assertEqual(a['calibratedInterval']['meanWidthMinutes'],50.)
        self.assertEqual(interval_offset(y,q),offset)
        with self.assertRaises(ValueError):interval_offset([0],[[0,0,0]])
    def test_paired_days(self):
        d=np.repeat(np.arange(8),2);y=np.zeros(16)
        r=paired_rmse(d,y,np.full(16,3.),np.full(16,1.))
        self.assertEqual(r['candidateMinusControlMinutes'],-2.)
        self.assertEqual(r['interval95'],[-2.,-2.])
if __name__=='__main__':unittest.main()
