import unittest
from audit_pilot_e06_novdec_algorithm_stability import compare_windows,BASE,WINDOWS
def row(b=.1,e=.01,c=3,ci=(-.03,-.01)):
    k="CATBOOST_DROPOUT"
    return {"brier":{BASE:.12,k:b},"ece":{BASE:.02,k:e},"auc":{BASE:.7,k:.75},"tenPctCaptured":{BASE:2,k:c},"pairedIntervals":{k:list(ci)}}
class StabilityTests(unittest.TestCase):
 def test_signs_and_tradeoffs(self):
    r=compare_windows(dict(zip(WINDOWS,(row(),row(.13,.01,3,(.001,.02)),row(.11,.03,1,(-.03,.01))))),"CATBOOST_DROPOUT")
    self.assertEqual(r["lowerBrierWindows"],2)
    self.assertEqual(r["higherCaptureWindows"],2)
    self.assertEqual(r["lowerECEWindows"],2)
    self.assertEqual(r["intervalWhollyBelowZeroWindows"],1)
    self.assertEqual(r["worstCaptureLoss"],1)
    self.assertTrue(r["windows"][WINDOWS[1]]["brierCaptureTradeoff"])
    self.assertTrue(r["windows"][WINDOWS[2]]["brierCalibrationTradeoff"])
 def test_refuses_missing_window_and_nan(self):
    with self.assertRaises(ValueError):compare_windows({},"CATBOOST_DROPOUT")
    with self.assertRaises(ValueError):compare_windows(dict(zip(WINDOWS,(row(),row(),row(float("nan"))))),"CATBOOST_DROPOUT")
if __name__=="__main__":unittest.main()
