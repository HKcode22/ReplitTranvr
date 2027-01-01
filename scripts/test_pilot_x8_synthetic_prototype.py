import unittest
import numpy as np
from pilot_x8_synthetic_prototype import beta,safe_pair,fixtures,FAA,NET_FAA
class PrototypeTests(unittest.TestCase):
    def test_coherence_fail_closed(self):
        self.assertEqual(safe_pair(.3,.2)["status"],"WITHHELD_INCOHERENT_PAIR")
        self.assertIsNone(safe_pair(.3,.2)["material60"])
        self.assertEqual(safe_pair(.2,.3)["material60"],.3)
        with self.assertRaises(ValueError):safe_pair(float("nan"),.3)
    def test_calibrator_monotone(self):
        p=np.linspace(0,1,101);q=beta(p,[1,1,0])
        self.assertTrue(np.all(np.diff(q)>0))
        with self.assertRaises(ValueError):beta(p,[-1,1,0])
    def test_fixed_synthetic_masks(self):
        a=fixtures("ALL_FAA_UNAVAILABLE");b=fixtures("ORIGIN_UNAVAILABLE")
        self.assertEqual(len(a),4);self.assertTrue(a[list(FAA)+list(NET_FAA)].isna().all().all())
        self.assertTrue(b[list(FAA)].isna().all().all());self.assertTrue(b[list(NET_FAA)].notna().all().all())
        with self.assertRaises(ValueError):fixtures("NOMINAL")
if __name__=="__main__":unittest.main()
