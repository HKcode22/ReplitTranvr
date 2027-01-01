import unittest
import numpy as np,pandas as pd
import pilot_x73_recent_cancellations as x73
class X73Tests(unittest.TestCase):
    def test_only_finished_flights_of_earlier_days_count(self):
        row=lambda date,minute,cancel:dict(date=date,carrier="AA",origin="ORD",dest="ATL",localMinute=minute,cancellation=cancel)
        census=pd.DataFrame([row("2025-03-01",600,1.),row("2025-03-03",600,0.),row("2025-03-03",1200,1.),row("2025-03-04",600,1.),row("2025-02-28",600,1.)])
        m=pd.DataFrame([row("2025-03-04",900,0.),row("2025-02-27",900,0.)],index=[5,6])
        f=x73.recent_features(census,m)
        self.assertEqual(f.recent_origin_n.loc[5],2.);self.assertEqual(f.recent_origin_cancel_share.loc[5],.5)   # 03-03 before 18:00 and 03-01
        self.assertTrue(np.isnan(f.recent_origin_cancel_share.loc[6]));self.assertEqual(list(f.index),[5,6])
if __name__=="__main__":unittest.main()
