import unittest
import numpy as np,pandas as pd
import pilot_x97_recent_cancellations as x97
def flights(cancelled):
    return pd.DataFrame({"date":[f"2025-03-0{d}" for d in (1,1,2,2,3,3)],"carrier":["AA","UA"]*3,"origin":["ORD"]*6,"dest":["ATL"]*6,"cancelled":cancelled})
ROWS=pd.DataFrame({"date":["2025-03-01","2025-03-03","2025-03-03"],"carrier":["AA","AA","DL"],"origin":["ORD"]*3,"dest":["ATL"]*3})
class X97Tests(unittest.TestCase):
    def test_rates_use_only_earlier_dates(self):
        got=x97.history(flights([1,0,0,0,1,1]),ROWS)
        self.assertTrue(np.isnan(got.cancelled_carrier_1d[0]))
        self.assertEqual((got.cancelled_carrier_1d[1],got.cancelled_carrier_3d[1],got.cancelled_hubs_3d[1]),(0.,.5,.25))
        self.assertTrue(np.isnan(got.cancelled_carrier_1d[2]));self.assertEqual(got.cancelled_route_1d[2],0.)
        pd.testing.assert_frame_equal(got,x97.history(flights([1,0,0,0,0,0]),ROWS))
if __name__=="__main__":unittest.main()
