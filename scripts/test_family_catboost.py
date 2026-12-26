import unittest
import numpy as np
from compare_family_catboost import calibrate,metrics,paired_day_ci,review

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

 def test_invalid_labels_cannot_be_narrowed_into_binary_outcomes(self):
  for bad in ([0,.9],[0,256],[1,-256],[0,None],[0,float('nan')],['0','1'],[[0],[1]]):
   with self.subTest(bad=bad):
    with self.assertRaises(ValueError):metrics(bad,[.1,.9])
  for bad in ([0,1]*5+[.9],[0,1]*5+[256],[0,1]*5+[None]):
   with self.assertRaises(ValueError):calibrate([.2]*11,bad,[.2])
 def test_exact_probabilities_retained_for_brier_and_rank(self):
  a=metrics([0,1],[0,1])
  self.assertEqual(a['brier'],0)
  self.assertEqual(a['ece'],0)
  self.assertTrue(np.isfinite(a['logLoss']))
  self.assertEqual(metrics([0,1],[1e-10,2e-10])['rocAuc'],1)
 def test_calibration_rejects_invalid_probabilities_and_shape(self):
  y=[0,1]*10
  for p in ([.2]*19,[.2]*19+[float('nan')],[.2]*19+[1.01],[.2]*19+[-.01],[[.2]]*20):
   with self.assertRaises(ValueError):calibrate(p,y,[.2])
  for p in ([1.1],[-.1],[float('inf')],[],['0.2']):
   with self.assertRaises(ValueError):calibrate([.2]*20,y,p)
 def test_paired_blocks_and_review_reject_mismatches(self):
  days=[f'2024-03-{i+1:02d}' for i in range(8)]
  y=[0,1]*4;p=[.2,.8]*4
  for args in [(days[:-1],y,p,p),(days,y,p[:-1],p),(days,y,p,p[:-1]),
               (days,[0,256]*4,p,p),(days,y,p,[1.1]*8)]:
   with self.assertRaises(ValueError):paired_day_ci(*args)
  with self.assertRaises(ValueError):paired_day_ci(days,y,p,p,replicates=0)
  with self.assertRaises(ValueError):review(days,['same']*8,y,p,p)
  with self.assertRaises(ValueError):review(days,list(range(8)),[0,.9]*4,p,p)
  a=review(days,list(range(8)),[0]*8,p,p)
  self.assertTrue(all(x['nodeRecall'] is None and x['catboostRecall'] is None for x in a))
 def test_paired_blocks_require_real_canonical_service_dates(self):
  days=[f'2024-03-{i+1:02d}' for i in range(8)]
  y=[0,1]*4;p=[.2,.8]*4
  for bad in ['2024-02-30','2024-3-08','20240308','not-a-date',None,float('nan')]:
   with self.subTest(bad=bad):
    with self.assertRaisesRegex(ValueError,'invalid service date block'):
     paired_day_ci(days[:-1]+[bad],y,p,p)
  leap=days[:-1]+['2024-02-29']
  self.assertEqual(paired_day_ci(leap,y,p,p)['dateBlocks'],8)
if __name__=='__main__':unittest.main()
