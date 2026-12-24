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
  j=os.environ.get('PILOT_PINNED_JANUARY_REPORT')
  cls.january=json.loads(Path(j).read_text()) if j else None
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
 def test_january_actual_original_artifact_and_no_hindsight_selector(self):
  if self.january is None:self.skipTest('Pinned January original artifact not mounted')
  x=audit(self.january)
  self.assertAlmostEqual(x['targets']['cancellation']['januaryGuard']['earlyJanEvents']/
     x['targets']['cancellation']['januaryGuard']['earlyJanRows'],.0051,places=3)
  self.assertAlmostEqual(x['targets']['cancellation']['januaryGuard']['lateJanEvents']/
     x['targets']['cancellation']['januaryGuard']['lateJanRows'],.0832,places=3)
  self.assertEqual(x['targets']['cancellation']['januaryGuard']['models']['CatBoost_UNWEIGHTED']['selectedMethod'],'RAW')
  self.assertAlmostEqual(x['targets']['material_60']['januaryGuard']['models']['MEAN_UNWEIGHTED']['earlyGuardedBrier'],.08306999625265526,places=8)
  self.assertEqual(x['targets']['material_60']['januaryGuard']['models']['MEAN_UNWEIGHTED']['earlyGuardedTenPercentCaptures'],1337)
  self.assertIn('January guard:',markdown(x))
  self.assertFalse(x['customerReady'])

 def test_tampered_january_method_dates_or_review_count_cannot_pass(self):
  if self.january is None:self.skipTest('Pinned January original artifact not mounted')
  changes=(
   lambda x:x['targets']['cancellation']['models']['CatBoost_UNWEIGHTED']['januaryTemporalGuard'].__setitem__('selectedMethod','EARLY_JAN_INTERCEPT'),
   lambda x:x['targets']['material_60']['models']['CatBoost_UNWEIGHTED']['januaryTemporalGuard'].__setitem__('earlyJanEvents',999),
   lambda x:x['targets']['material_60']['januaryGuardDevelopmentComparison']['MEAN_UNWEIGHTED']['fullJanuaryIntercept'].__setitem__('brier',.00001),
   lambda x:x['targets']['material_60']['models']['CatBoost_UNWEIGHTED']['developmentEarlyGuarded'].__setitem__('brier',.00001),
   lambda x:x['targets']['cancellation']['januaryGuardAllScheduledAdvisorCapacity']['capacities']['0.1']['models']['CatBoost_UNWEIGHTED_EARLY_GUARDED'].__setitem__('caughtKnownEvents',999),
   lambda x:x.__setitem__('januaryGuardUsesDevelopmentLabelsForSelection',True),
  )
  for change in changes:
   bad=copy.deepcopy(self.january);change(bad)
   with self.assertRaises(ValueError):audit(bad)
if __name__=='__main__':unittest.main()
