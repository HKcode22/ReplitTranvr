import unittest
import numpy as np,pandas as pd
from pilot_e05_2025_forward_source_routing import chronological_folds,support,EXPERTS,FOLDS,MONTHS,MIN_TARGET_EVENTS
from pilot_e05_full_year_faa_robustness import FIELDS,FAA,NET_FAA,COMPATIBLE,CANDIDATES,GROUPS,SCENARIOS

class ForwardRouteTests(unittest.TestCase):
 def setUp(self):
  months=['2025-01-01','2025-06-30','2025-07-01','2025-08-31',
          '2025-09-01','2025-10-31']
  self.d=pd.DataFrame({'date':months,'split':['train']*6,
   'identity':[str(i).zfill(64) for i in range(6)],
   'origin':['STL']*6,'cancellation':[0,1,0,1,0,1],
   'material_60':[0,1,1,1,0,1]})
  self.x=pd.DataFrame({**{k:['a']*6 for k in FIELDS},
   **{k:[1.]*6 for k in FAA+NET_FAA}})
 def test_exact_two_2025_forward_folds_exclude_2026_and_protected(self):
  self.assertEqual(len(FOLDS),2)
  self.assertEqual(len(MONTHS),10)
  pairs=chronological_folds(self.d)
  self.assertEqual(np.flatnonzero(pairs[0][0]).tolist(),[0,1])
  self.assertEqual(np.flatnonzero(pairs[0][1]).tolist(),[2,3])
  self.assertEqual(np.flatnonzero(pairs[1][0]).tolist(),[0,1,2,3])
  self.assertEqual(np.flatnonzero(pairs[1][1]).tolist(),[4,5])
  self.assertFalse((pairs[0][1]&pairs[1][1]).any())
  for bad in ('2024-04-01','2026-01-01','2026-03-01','2025-02-30'):
   d=self.d.copy();d.loc[0,'date']=bad
   with self.subTest(date=bad),self.assertRaises(ValueError):
    chronological_folds(d)
 def test_no_label_or_source_columns_accepted_for_source_fold_assignment(self):
  with self.assertRaises(ValueError):
   chronological_folds(self.d.assign(split='development'))
  with self.assertRaises(ValueError):
   chronological_folds(self.d.assign(identity='a'*64))
  with self.assertRaises(ValueError):
   chronological_folds(self.d.assign(date='2025-10-01'))
 def test_prespecified_source_routing_consumes_no_masked_families(self):
  self.assertEqual(EXPERTS,('CLEAN_FULL','DROPOUT_FULL','ORIGIN_SPECIALIST',
   'PEER_SPECIALIST','STATIC'))
  self.assertEqual(MIN_TARGET_EVENTS,100)
  for s in SCENARIOS:
   self.assertFalse(set(CANDIDATES[COMPATIBLE[s]])&set(GROUPS[s]))
  self.assertEqual(COMPATIBLE['ALL_FAA_UNAVAILABLE'],'STATIC')
 def test_support_preflight_holds_before_any_fit(self):
  x=self.x.copy();pairs=chronological_folds(self.d)
  receipt=support(self.d,x,pairs)
  self.assertFalse(receipt['passed'])
  self.assertEqual(len(receipt['folds']),2)
  x.loc[2,FAA[0]]=np.nan
  self.assertFalse(support(self.d,x,pairs)['passed'])
  x=x.drop(columns=FAA[0])
  with self.assertRaisesRegex(ValueError,'alignment'):
   support(self.d,x,pairs)
  with self.assertRaises(ValueError):
   chronological_folds(self.d.assign(date=['2025-01-01']*6))
if __name__=='__main__':unittest.main()
