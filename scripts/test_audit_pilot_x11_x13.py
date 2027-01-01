import unittest
from audit_pilot_x11_x13 import check_cell,interval
from pilot_x11_capture_uncertainty import block_interval
import numpy as np
class AuditTests(unittest.TestCase):
    def test_independent_interval_equals_experiment_interval(self):
        d=np.random.default_rng(5).integers(-4,6,size=61)
        self.assertTrue(np.allclose(interval(d),block_interval(d)["interval95"]))
    def test_tampered_counts_refused(self):
        a=[2]*10;b=[1]*10
        cell={"daily":{"BINARY":b,"BLEND":a},"caught":{"BINARY":10,"BLEND":20},"minusBinary":{"BLEND":{"difference":10,"interval95":interval([1]*10)}}}
        self.assertEqual(check_cell(cell)["BLEND"]["difference"],10)
        cell["caught"]["BLEND"]=21
        with self.assertRaises(ValueError):check_cell(cell)
        cell["caught"]["BLEND"]=20;cell["minusBinary"]["BLEND"]["interval95"]=[1.0,99.0]
        with self.assertRaises(ValueError):check_cell(cell)
if __name__=="__main__":unittest.main()
