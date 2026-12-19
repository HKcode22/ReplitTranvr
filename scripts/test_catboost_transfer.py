import unittest
import numpy as np
from evaluate_catboost_transfer import daily_capture
class TemporalResearch(unittest.TestCase):
 def test_review_expected_and_stable_day_cap(self):
  dates=['2024-05-01']*20+['2024-05-02']*20
  ids=[f'service{i:03}' for i in range(40)]
  y=np.array([1,1]+[0]*18)*2 if False else np.asarray(([1,1]+[0]*18)*2)
  rank=np.asarray(([.9,.8]+[.1]*18)*2)
  a=daily_capture(dates,ids,y,rank)
  self.assertEqual([v['reviewed'] for v in a],[2,4,8])
  self.assertEqual([v['captured'] for v in a],[2,4,4])
  self.assertAlmostEqual(a[1]['uniformDailyRandomExpected'],.4)
 def test_zero_material_event_recall_is_null_not_magic_success(self):
  r=daily_capture(['2024-05-02']*12,[str(x) for x in range(12)],
   [0]*12,[.1]*12)
  self.assertIsNone(r[0]['recall'])
if __name__=='__main__':unittest.main()
