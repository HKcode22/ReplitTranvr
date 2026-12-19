import unittest
import numpy as np
from compare_family_catboost import calibrate,metrics,paired_day_ci

class CatboostResearchContract(unittest.TestCase):
 def test_int8_calibration_positive_count_does_not_overflow(self):
  y=np.zeros(500,dtype=np.int8);y[:200]=1
  probabilities=np.full(len(y),.25,dtype=float)
  p,shift=calibrate(probabilities,y,np.asarray([.1,.5]))
  self.assertEqual(p.shape,(2,))
  self.assertTrue(np.isfinite(p).all())
  self.assertGreater(float(shift),0)
 def test_development_metrics_and_paired_block_are_bounded(self):
  y=np.asarray([0,1]*20,dtype=np.int8)
  pred=np.asarray([.2,.8]*20)
  r=metrics(y,pred)
  self.assertEqual(r['rows'],40)
  self.assertAlmostEqual(r['brier'],.04)
  self.assertAlmostEqual(r['rocAuc'],1.0)
  dates=[f'2024-03-{1+(i//4):02d}' for i in range(40)]
  ci=paired_day_ci(dates,y,np.full(40,.5),pred,replicates=100)
  self.assertEqual(ci['dateBlocks'],10)
  self.assertLess(ci['interval95'][1],0)
  self.assertTrue(ci['noPromotion'])
if __name__=='__main__':unittest.main()
