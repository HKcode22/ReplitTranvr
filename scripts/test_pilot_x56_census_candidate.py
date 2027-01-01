import unittest
import numpy as np,pandas as pd
import pilot_x56_census_candidate as x56
class X56Tests(unittest.TestCase):
    def test_counts_come_from_every_flight_not_the_sample(self):
        raw=pd.DataFrame([dict(FlightDate="2025-03-02",Reporting_Airline="AA",Origin="ORD",Dest="ATL",CRSDepTime=t,Cancelled=0,DepDelay=d,Diverted=0,DestState="GA")
            for t,d in ((600,90),(610,0),(620,0),(630,0),(640,0),(1200,0))])
        census=x56.census_rows(raw);m=census.iloc[[0,5]].copy();m.index=[10,11]
        f=x56.census_features(census,m)
        self.assertEqual(list(f.index),[10,11]);self.assertEqual(f.today_origin_n.loc[11],5.);self.assertAlmostEqual(f.today_origin_material_60_share.loc[11],.2)
        self.assertTrue(np.isnan(f.today_origin_material_60_share.loc[10]))
if __name__=="__main__":unittest.main()
