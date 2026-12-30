import unittest
from audit_pilot_e09_cross_window_faa_stability import cell,summarize,WINDOWS,analyze
class StabilityTests(unittest.TestCase):
 def test_direction_and_tradeoff(self):
  x=cell(100,10,3,4,0,.1,.2,-.1,[-.2,-.01],"STATIC")
  y=cell(100,10,4,3,0,.2,.1,.1,[.01,.2],"STATIC")
  z=cell(100,10,3,3,0,.1,.1,0,[-.1,.1],"STATIC")
  r=summarize(dict(zip(WINDOWS,(x,y,z))))
  self.assertTrue(r["opposedDescriptiveIntervals"])
  self.assertTrue(r["brierPointDirectionReversal"])
  self.assertTrue(r["captureDirectionReversal"])
  self.assertEqual(r["brierCaptureTradeoffWindows"],list(WINDOWS[:2]))
  self.assertEqual(r["worstObservedRouteCaptureLoss"],1)
  self.assertEqual(r["unresolvedDescriptiveIntervalWindows"],1)
 def test_refuse_inconsistent_counts_and_loss(self):
  for args in [(100,10,11,1,0,.1,.2,-.1,[-.2,0],"STATIC"),
    (100,10,8,1,3,.1,.2,-.1,[-.2,0],"STATIC"),
    (100,10,1,1,0,.1,.2,.1,[-.2,0],"STATIC"),
    (100,10,1,1,0,.1,.2,-.1,[.2,-.1],"STATIC")]:
   with self.assertRaises(ValueError):cell(*args)
 def test_no_missing_windows_or_fake_source_audit(self):
  with self.assertRaises(ValueError):summarize({})
  with self.assertRaises(ValueError):analyze({}, {})
if __name__=="__main__":unittest.main()
