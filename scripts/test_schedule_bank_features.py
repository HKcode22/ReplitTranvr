import unittest
import numpy as np
import pandas as pd
from schedule_bank_features import train_only_schedule_bank
def cohort():
 return pd.DataFrame([
  ['2025-06-02','AA','STL','BOS','STL-BOS','6','1','8','2','3'],
  ['2025-06-02','AA','STL','BOS','STL-BOS','6','1','9','2','3'],
  ['2025-06-03','DL','STL','ORD','STL-ORD','6','2','8','2','2'],
  ['2026-04-01','AA','STL','BOS','STL-BOS','4','3','8','2','3']],
  columns=['date','carrier','origin','dest','route','month','dow','hour','hourbin','distancebin'])
class BankTests(unittest.TestCase):
 def test_matched_train_only_counts_and_calendar(self):
  f=cohort();r=train_only_schedule_bank(f.iloc[:3],f)
  self.assertEqual(r.shape,(4,16))
  self.assertAlmostEqual(float(r.loc[3,'bank_origin_log_count']),np.log1p(3),places=5)
  # Only one BOS destination flight leaves at 08:00; the other departs 09:00.
  self.assertAlmostEqual(float(r.loc[3,'bank_dest_hour_log_count']),np.log1p(1),places=5)
  # Both STL-BOS flights share the same four-hour bank despite different hours.
  self.assertAlmostEqual(float(r.loc[3,'bank_route_hourbin_log_count']),np.log1p(2),places=5)
  self.assertAlmostEqual(float(r.loc[3,'bank_origin_hour_log_count']),np.log1p(2),places=5)
  self.assertEqual(r.loc[3,'calendar_day_of_month'],1.)
  self.assertTrue(np.isfinite(r.to_numpy()).all())
 def test_never_reads_postflight_labels_or_comparison_future_density(self):
  f=cohort();train=f.iloc[:3].copy()
  a=train_only_schedule_bank(train,f)
  fake=f.assign(cancelled=1,arrivalDelayMinutes=90,tailNumber='FAKE')
  pd.testing.assert_frame_equal(a,train_only_schedule_bank(fake.iloc[:3],fake))
  larger=pd.concat([f,f.iloc[[3]]],ignore_index=True)
  pd.testing.assert_frame_equal(a,train_only_schedule_bank(train,larger).iloc[:4])
  new=f.iloc[[3]].copy();new.loc[3,'dest']='MIA';new.loc[3,'route']='STL-MIA'
  self.assertEqual(train_only_schedule_bank(train,new).loc[3,'bank_route_hourbin_log_count'],0.)
 def test_sunday_zero_and_saturday_six_match_original_bts_source(self):
  f=cohort()
  sunday=f.iloc[[0]].copy();sunday.loc[0,'date']='2025-06-01'
  sunday.loc[0,'dow']='0'
  saturday=f.iloc[[1]].copy();saturday.loc[1,'date']='2025-05-31'
  saturday.loc[1,'dow']='6';saturday.loc[1,'month']='5'
  fit=pd.concat([sunday,saturday],ignore_index=True)
  out=train_only_schedule_bank(fit,fit)
  self.assertEqual(len(out),2)
  self.assertTrue(np.isfinite(out.to_numpy()).all())
  bad=fit.copy();bad.loc[0,'dow']='7'
  with self.assertRaises(ValueError):train_only_schedule_bank(bad,fit)
  bad=fit.copy();bad.loc[0,'dow']='1'
  with self.assertRaises(ValueError):train_only_schedule_bank(bad,fit)
 def test_protected_dates_and_inconsistent_schedules_rejected(self):
  f=cohort()
  for bad in [f.assign(month='13'),f.assign(dow='9'),f.assign(route='BOS-STL'),
   f.assign(date='2026-07-01'),f.assign(date='2026-04-31')]:
   with self.assertRaises(ValueError):train_only_schedule_bank(f.iloc[:3],bad)
  wrong=f.iloc[:3].copy();wrong['date']='2026-05-01';wrong['month']='5';wrong['dow']='5'
  with self.assertRaises(ValueError):train_only_schedule_bank(wrong,f)
if __name__=='__main__':unittest.main()
