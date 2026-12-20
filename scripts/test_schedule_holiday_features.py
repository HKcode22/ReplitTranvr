import unittest
import numpy as np
import pandas as pd
from schedule_holiday_features import lookup,COLUMNS,thanksgiving
from test_schedule_bank_features import cohort

def synthetic(day,dow):
 f=cohort().iloc[[0]].copy()
 f.loc[0,'date']=day
 f.loc[0,'dow']=str(dow)
 f.loc[0,'month']=str(int(day[5:7]))
 return f
class HolidayTests(unittest.TestCase):
 def test_us_known_holiday_periods_without_outcome_or_live_schedule(self):
  self.assertEqual(str(thanksgiving(2025)),'2025-11-27')
  th=lookup(synthetic('2025-11-27',4)).iloc[0]
  self.assertEqual(th.cal_federal_today,1)
  self.assertEqual(th.cal_thanksgiving_signed_window,0)
  sun=lookup(synthetic('2025-11-30',0)).iloc[0]
  self.assertEqual(sun.cal_thanksgiving_return_sunday,1)
  self.assertEqual(sun.cal_thanksgiving_signed_window,3)
  christmas=lookup(synthetic('2025-12-25',4)).iloc[0]
  self.assertEqual(christmas.cal_christmas_distance_14,0)
  self.assertEqual(christmas.cal_federal_today,1)
  self.assertEqual(lookup(synthetic('2025-07-04',5)).iloc[0].cal_independence_distance_14,0)
  self.assertEqual(lookup(synthetic('2026-01-01',4)).iloc[0].cal_new_year_distance_14,0)
 def test_same_date_same_features_and_no_outcome_dependency(self):
  f=cohort()
  x=lookup(f)
  self.assertEqual(x.shape,(4,11))
  self.assertTrue(np.isfinite(x.to_numpy()).all())
  fake=f.assign(Cancelled=1,DepDelay=1000,Tail_Number='UNAVAILABLE')
  pd.testing.assert_frame_equal(x,lookup(fake))
  repeated=pd.concat([f,f.iloc[[0]]],ignore_index=True)
  pd.testing.assert_frame_equal(x,lookup(repeated).iloc[:4])
 def test_refuse_protected_future_dates_and_wrong_original_weekday_encoding(self):
  f=cohort()
  for bad in [f.assign(date='2026-07-02',dow='4',month='7'),
   f.assign(date='2024-04-01',dow='1',month='4'),
   f.assign(date='2025-06-02',dow='0')]:
   with self.assertRaises(ValueError):lookup(bad)
if __name__=='__main__':unittest.main()
