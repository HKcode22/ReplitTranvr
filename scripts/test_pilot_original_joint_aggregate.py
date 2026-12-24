import copy
import json
import os
from pathlib import Path
import unittest
from audit_pilot_joint_aggregate import audit,markdown

class HistoricalOriginalAggregateAudit(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  p=Path(os.environ['PILOT_PINNED_AGGREGATE_REPORT'])
  cls.original=json.loads(p.read_text())
 def test_genuine_pinned_original_aggregate_and_its_scientific_warnings(self):
  q=audit(self.original)
  self.assertEqual(q['status'],'ORIGINAL_AGGREGATE_CONTRACT_VERIFIED_NOT_PROSPECTIVE')
  self.assertEqual(q['targets']['cancellation']['known']['development'],51878)
  self.assertEqual(q['targets']['cancellation']['events']['development'],1124)
  self.assertEqual(q['targets']['material_60']['events']['development'],5584)
  self.assertAlmostEqual(q['targets']['material_60']['fixedEnsembles']['MEAN_UNWEIGHTED']['calibratedBrier'],0.08328076585492451,places=9)
  self.assertIn('0.083281',markdown(q))
  self.assertTrue(q['targets']['cancellation']['models']['CatBoost_UNWEIGHTED']['calibrationWorsenedBrier'])
  self.assertFalse(q['customerReady'])
  m=markdown(q)
  self.assertIn('previously exposed development',m)
 def test_falsified_or_badly_joined_counts_fail_closed(self):
  for edit in (
   lambda d:d.__setitem__('customerReady',True),
   lambda d:d['targets']['cancellation']['models']['CatBoost_UNWEIGHTED']['developmentRaw'].__setitem__('rows',1),
   lambda d:d['targets']['material_60']['allScheduledAdvisorCapacity']['capacities']['0.1']['models']['CatBoost_UNWEIGHTED'].__setitem__('caughtKnownEvents',999999),
   lambda d:d['targets']['cancellation']['sourceFeaturePresentByRole']['development'].__setitem__('faa_active_valid_gs_proxy',999999),
   lambda d:d['targets']['cancellation']['weightedVsIncumbent']['CatBoost_EVENT_WEIGHTED']['knownCaptureDeltaByDailyCapacity'].__setitem__('0.1',42),
   lambda d:d['targets']['cancellation']['models']['CatBoost_UNWEIGHTED']['byAirport']['STL'].__setitem__('rows',1),
  ):
   bad=copy.deepcopy(self.original);edit(bad)
   with self.assertRaises(ValueError):audit(bad)
if __name__=='__main__':unittest.main()
