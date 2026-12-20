import unittest
import numpy as np
import pandas as pd
from compare_history_weather import historical_features,FIELDS
class HistoryWeatherTests(unittest.TestCase):
    def row(self,d,split,route,head):
        return dict(date=d,split=split,carrier='AA',origin='STL',dest=route.split('-')[1],route=route,month='1',dow='1',hour='8',hourbin='2',distancebin='2',material_60=head)
    def test_frozen_reference_and_unknown_support(self):
        ref=pd.DataFrame([self.row('2024-01-01','history','STL-BOS',1),self.row('2024-01-02','history','STL-BOS',0),self.row('2024-03-01','history','STL-ORD',np.nan)])
        frame=pd.DataFrame([self.row('2025-01-01','train','STL-BOS',0),self.row('2026-04-01','comparison','STL-ATL',1)],index=[8,4])
        a,p=historical_features(ref,frame)
        b,_=historical_features(ref,frame.assign(material_60=[1,0]))
        pd.testing.assert_frame_equal(a,b)
        self.assertEqual(p,.5)
        self.assertEqual(list(a.index),[8,4])
        self.assertAlmostEqual(float(a.loc[8,'hist_route_log_n']),np.log1p(2),places=6)
        self.assertEqual(a.loc[4,'hist_route_log_n'],0)
        self.assertEqual(a.loc[4,'hist_route_risk'],.5)
        with self.assertRaises(ValueError):historical_features(ref.assign(date='2024-04-01'),frame)
        with self.assertRaises(ValueError):historical_features(ref,frame.assign(date='2026-07-01'))
if __name__=='__main__':unittest.main()
