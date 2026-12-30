import unittest
import numpy as np,pandas as pd
from pilot_e09_origin_missing_cancel_bank import bank_features
class BankTests(unittest.TestCase):
 def test_earlier_schedule_only(self):
    d=pd.DataFrame([["2025-06-02","AA","STL","BOS","STL-BOS","6","1","8","2","3",480],
        ["2025-06-03","AA","STL","BOS","STL-BOS","6","2","9","2","3",540],
        ["2025-07-01","AA","STL","BOS","STL-BOS","7","2","8","2","3",480]],
        columns=["date","carrier","origin","dest","route","month","dow","hour","hourbin","distancebin","localMinute"])
    tr=np.array([True,True,False]);va=~tr
    a=bank_features(d,tr,va);self.assertEqual(a.shape,(3,18))
    self.assertAlmostEqual(float(a.iloc[-1]["bank_origin_log_count"]),np.log1p(2),places=6)
    pd.testing.assert_frame_equal(a,bank_features(d.assign(cancellation=[0,1,1]),tr,va))
    with self.assertRaises(ValueError):bank_features(d,va,tr)
    with self.assertRaises(ValueError):bank_features(d,tr,tr)
    with self.assertRaises(ValueError):bank_features(d.assign(localMinute=-1),tr,va)
if __name__=="__main__":unittest.main()
