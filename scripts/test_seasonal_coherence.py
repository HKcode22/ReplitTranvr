import unittest
import numpy as np
from audit_seasonal_coherence import reconcile,check_labels
from compare_family_catboost import HEADS
def sample(p15=.30,p30=.25,p60=.10,p120=.05,pc=.05,material=.14):
 return {"cancellation":np.array([pc]),
  "operated_15":np.array([p15]),"operated_30":np.array([p30]),
  "operated_60":np.array([p60]),"operated_120":np.array([p120]),
  "material_60":np.array([material])}
class HeadCoherence(unittest.TestCase):
 def test_noncrossing_valid_family_preserves_conditional_nesting(self):
  r=reconcile(sample())
  self.assertEqual(r["rawAnyThresholdCrossing"],0)
  self.assertEqual(r["nestedProjectionModifiedRows"],0)
  self.assertAlmostEqual(float(r["composed"][0]),.145)
  self.assertEqual(r["directBelowCancellation"],0)
 def test_crossing_reports_original_and_repaired_values_without_fitting(self):
  r=reconcile(sample(p15=.15,p30=.3,p60=.4,p120=.45,pc=.20,material=.10))
  self.assertEqual(r["rawAnyThresholdCrossing"],1)
  self.assertEqual(r["nestedProjectionModifiedRows"],1)
  self.assertEqual(r["directBelowCancellation"],1)
  self.assertAlmostEqual(float(r["composed"][0]),.32)
  self.assertTrue(np.all(np.diff(r["clipped"],axis=1)<=1e-12))
 def test_wrong_missing_probs_and_fabricated_postflight_family_rejected(self):
  for p in [{**sample(),"airline_waiver":np.array([.2])},
   {**sample(),"operated_60":np.array([float("nan")])},
   {**sample(),"operated_60":np.array([1.1])}]:
   with self.assertRaisesRegex(ValueError,"SEASONAL_COHERENCE_REFUSED"):
    reconcile(p)
 def test_true_operated_and_cancel_labels_are_nested_and_cancels_not_false_negatives(self):
  cancelled={k:None for k in HEADS}
  cancelled.update({"cancellation":1,"material_60":1})
  operated={k:0 for k in HEADS}
  operated.update({"operated_15":1,"operated_30":1,"operated_60":0,
   "operated_120":0,"cancellation":0,"material_60":0})
  expected=check_labels([{"labels":cancelled},{"labels":operated}])
  self.assertEqual(expected["cancelled"],1)
  self.assertEqual(expected["fullyOperatedLabeled"],1)
  wrong={**operated,"operated_60":1}
  with self.assertRaisesRegex(ValueError,"SEASONAL_COHERENCE_REFUSED"):
   check_labels([{"labels":wrong}])
if __name__=="__main__":unittest.main()
