import unittest
import numpy as np
import pandas as pd
from pilot_large_priority_feature_ablation import (
 INPUT,FIELDS,features_only,public_calendar_features,bank_from_earlier_schedules,
 schedule_input,require,GROUPS)
class MultiSeasonFeatureSourceFirstTests(unittest.TestCase):
 def row(self,date,route='STL-BOS',carrier='AA',hour=10):
  d=pd.Timestamp(date)
  return {'date':date,'carrier':carrier,'origin':route.split('-')[0],
   'dest':route.split('-')[1],'route':route,'month':str(d.month),
   'dow':str((d.dayofweek+1)%7),'hour':str(hour),
   'hourbin':str(hour//4),'distancebin':'2'}
 def test_feature_build_is_label_blind_and_receipts_are_older_than_target(self):
  ref=pd.DataFrame([self.row('2024-01-01'),
   self.row('2024-02-01'),self.row('2024-03-11','ORD-BOS')])
  dev=pd.DataFrame([self.row('2025-01-02'),
   self.row('2025-07-04','ORD-BOS'),
   self.row('2026-04-05','ATL-ORD')])
  a,b=features_only(ref[list(INPUT)],dev[list(INPUT)])
  self.assertEqual(a.shape,(3,15))
  self.assertEqual(b.shape,(3,13))
  self.assertTrue((b['old_route_log_n']>=0).all())
  self.assertTrue((a['cal_federal_today']>=0).all())
  self.assertTrue(np.isfinite(a.to_numpy()).all())
  with self.assertRaisesRegex(ValueError,'NO labels'):
   features_only(ref.assign(material_60=1),dev)
  with self.assertRaisesRegex(ValueError,'NO labels'):
   features_only(ref,dev.assign(cancellation=1))
 def test_early_research_sources_cannot_look_ahead(self):
  ref=pd.DataFrame([self.row('2024-02-02')])
  future=pd.DataFrame([self.row('2026-07-01')])
  with self.assertRaisesRegex(ValueError,'allowed 2025/2026 development'):
   public_calendar_features(future)
  with self.assertRaisesRegex(ValueError,'strictly before'):
   features_only(pd.DataFrame([self.row('2026-04-01')]),
     pd.DataFrame([self.row('2025-01-01')]))
  with self.assertRaisesRegex(ValueError,'Prior source must'):
   bank_from_earlier_schedules(pd.DataFrame([self.row('2025-01-01')]),
      pd.DataFrame([self.row('2026-04-01')]))
 def test_route_month_and_dow_are_validated_and_research_variants_counted(self):
  r=pd.DataFrame([self.row('2025-01-02')])
  self.assertEqual(len(GROUPS),4)
  with self.assertRaisesRegex(ValueError,'Route mismatch'):
   schedule_input(r.assign(route='INVALID'))
  with self.assertRaisesRegex(ValueError,'Month differs'):
   schedule_input(r.assign(month='12'))
  with self.assertRaisesRegex(ValueError,'Sunday=0'):
   schedule_input(r.assign(dow='1'))

 def test_original_frozen_history_is_fourteen_extra_numeric_columns_not_duplicate_nine_static(self):
  from compare_large_priority import rate_features
  ref=pd.DataFrame([
   self.row('2024-01-01'),self.row('2024-02-01'),
   self.row('2024-03-02','ORD-BOS')]).assign(
     material_60=[1,0,0])
  target=pd.DataFrame([
   self.row('2025-01-02'),
   self.row('2026-04-02','ORD-BOS')])
  history,prior=rate_features(ref,target,'material_60')
  self.assertEqual(len(history.columns),23)
  original=history.drop(columns=list(FIELDS))
  self.assertEqual(len(original.columns),14)
  self.assertTrue(set(original).isdisjoint(FIELDS))
  self.assertTrue(pd.concat([target[list(FIELDS)],original],axis=1).columns.is_unique)
if __name__=='__main__':unittest.main()
