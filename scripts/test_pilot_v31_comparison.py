import unittest
import numpy as np,pandas as pd
import pilot_v31_comparison as c

class ComparisonTests(unittest.TestCase):
    def test_capture_counts_serious_delays_in_the_top_share_each_day(self):
        dates=np.array(["a"]*10);y=np.array([1,0,0,0,0,0,0,0,0,1]);p=np.linspace(1,0,10)
        self.assertEqual(c.capture(p,y,dates,.10),.5)

    def test_matrix_follows_model_order_and_leaves_unbuilt_inputs_missing(self):
        meta={"prior":.1,"encodings":{k:{} for k in ("carrier","origin","dest","route","flight")},"features":["enc_carrier","hour","z_seats","o_today_rate"]}
        base={"flight_date":pd.to_datetime(["2025-07-01","2025-07-01"]),"carrier":["WN","AA"],"flight_num":[1,2],"origin":["STL","DEN"],"dest":["DEN","STL"],"dep_min":[600,700],"z_seats":[150.0,180.0]}
        keys,full=c.v31_matrix(pd.DataFrame(base),pd.DataFrame({k:base[k] for k in ("flight_date","carrier","flight_num","origin","dest","dep_min")}),meta)
        self.assertEqual(list(full.columns),meta["features"]);self.assertTrue(full.o_today_rate.isna().all());self.assertEqual(list(full.hour),[10,11])
if __name__=="__main__":unittest.main()
