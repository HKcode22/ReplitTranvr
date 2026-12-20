import unittest
import numpy as np
import pandas as pd
from schedule_network_features import train_only_schedule_network
from test_schedule_bank_features import cohort

class NetworkTests(unittest.TestCase):
 def test_distinct_airport_carrier_and_route_market_structure(self):
  f=cohort();x=train_only_schedule_network(f.iloc[:3],f)
  self.assertEqual(x.shape,(4,11))
  self.assertAlmostEqual(float(x.loc[3,'net_origin_distinct_dest']),np.log1p(2),places=5)
  self.assertAlmostEqual(float(x.loc[3,'net_dest_distinct_origin']),np.log1p(1),places=5)
  self.assertAlmostEqual(float(x.loc[3,'net_origin_distinct_carrier']),np.log1p(2),places=5)
  self.assertAlmostEqual(float(x.loc[3,'net_route_distinct_carrier']),np.log1p(1),places=5)
  self.assertAlmostEqual(float(x.loc[3,'net_carrier_origin_share']),3/5,places=5)
  self.assertAlmostEqual(float(x.loc[3,'net_carrier_route_market_share']),3/4,places=5)
 def test_future_scoring_rows_and_all_hindsight_labels_cannot_modify_train_graph(self):
  f=cohort();x=train_only_schedule_network(f.iloc[:3],f)
  labeled=f.assign(material_60=1,cancelled=1,depdelay=400,actualTail='X')
  pd.testing.assert_frame_equal(x,train_only_schedule_network(labeled.iloc[:3],labeled))
  expanded=pd.concat([f,f.iloc[[3]]],ignore_index=True)
  pd.testing.assert_frame_equal(x,train_only_schedule_network(f.iloc[:3],expanded).iloc[:4])
 def test_sunday_zero_source_date_is_supported_by_network(self):
  f=cohort();sunday=f.iloc[[0]].copy()
  sunday.loc[0,'date']='2025-06-01';sunday.loc[0,'dow']='0'
  q=train_only_schedule_network(sunday,sunday)
  self.assertEqual(q.shape,(1,11))
 def test_unseen_route_still_has_population_safe_fallback_and_protected_days_fail(self):
  f=cohort();new=f.iloc[[3]].copy();new.loc[3,'route']='STL-MIA';new.loc[3,'dest']='MIA'
  v=train_only_schedule_network(f.iloc[:3],new)
  self.assertEqual(v.loc[3,'net_route_distinct_carrier'],0)
  self.assertEqual(v.loc[3,'net_carrier_route_market_share'],.5)
  for date in ['2026-07-01','2026-04-31']:
   with self.assertRaises(ValueError):
    train_only_schedule_network(f.iloc[:3],f.assign(date=date))
  with self.assertRaises(ValueError):
   train_only_schedule_network(f.iloc[:3].assign(date='2026-04-01',month='4',dow='3'),f)
if __name__=='__main__':unittest.main()
