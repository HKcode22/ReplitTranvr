import unittest
import numpy as np
import pandas as pd
from pilot_train_reference_features import (
    schedule_features, weather_features, SCHEDULE_COLS, SCHEDULE_NAMES, WEATHER_COLS, WEATHER_NAMES)

class ReferenceFeatures(unittest.TestCase):
    def schedule(self):
        return pd.DataFrame([
            ['2025-01-01','AA','ORD','LAX','ORD-LAX','3','08'],
            ['2025-01-02','UA','ORD','LAX','ORD-LAX','4','08'],
            ['2025-04-01','AA','ORD','STL','ORD-STL','2','12'],
            ['2026-01-01','AA','ORD','LAX','ORD-LAX','4','08'],
            ['2026-02-01','AA','DEN','ATL','DEN-ATL','7','08'],
        ],columns=SCHEDULE_COLS,index=[1,3,6,8,10])

    def test_training_only_counts_and_support(self):
        s=self.schedule()
        x=schedule_features(s)
        self.assertEqual(list(x.columns),list(SCHEDULE_NAMES))
        self.assertAlmostEqual(x.loc[8,'ref_log_count_route'],np.log1p(2))
        self.assertAlmostEqual(x.loc[8,'ref_carrier_route_share'],.5)
        self.assertEqual(x.loc[10,'ref_log_count_origin'],0)
        self.assertTrue(np.isnan(x.loc[10,'ref_route_origin_share']))
        # Appending any later queries must not alter earlier reference features.
        extended=pd.concat([s,s.loc[[8]].set_axis([12])])
        pd.testing.assert_frame_equal(x,schedule_features(extended).loc[s.index])
        pd.testing.assert_frame_equal(x,schedule_features(s.iloc[::-1]).loc[s.index])
        with self.assertRaises(ValueError):schedule_features(s.assign(cancellation=1))
        with self.assertRaises(ValueError):schedule_features(s.assign(date='2026-04-01'))

    def test_weather_midrank_missing_and_later_rows_excluded(self):
        s=pd.DataFrame({'date':['2025-01-01','2025-04-01','2025-07-01','2026-01-01','2026-02-01','2026-03-01'],
            'origin':['ORD','ORD','ORD','ORD','ORD','DEN']})
        for k in WEATHER_COLS:s[k]=[2.,2.,6.,4.,np.nan,1.]
        x=weather_features(s,minimum=3)
        self.assertEqual(list(x.columns),list(WEATHER_NAMES))
        self.assertTrue(np.allclose(x.iloc[0],1/3))
        self.assertTrue(np.allclose(x.iloc[3],2/3))
        self.assertTrue(x.iloc[4].isna().all() and x.iloc[5].isna().all())
        changed=s.copy()
        changed.loc[3,WEATHER_COLS[0]]=100000
        pd.testing.assert_frame_equal(x.iloc[:3],weather_features(changed,minimum=3).iloc[:3])
        with self.assertRaises(ValueError):weather_features(s.assign(outcome=0),minimum=3)
        bad=s.copy();bad.loc[3,WEATHER_COLS[0]]=np.inf
        with self.assertRaises(ValueError):weather_features(bad,minimum=3)

if __name__=='__main__':unittest.main()
