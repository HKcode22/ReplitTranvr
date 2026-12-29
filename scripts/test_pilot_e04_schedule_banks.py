import unittest
import numpy as np,pandas as pd
from pilot_e04_schedule_banks import bank_features,SCHEDULE,BANK
class BankTests(unittest.TestCase):
    def test_exact_sample_counts_and_order(self):
        s=pd.DataFrame([['2025-02-10','a','STL','ORD','AA',600],['2025-02-10','b','STL','ORD','AA',630],
          ['2025-02-10','c','STL','LAX','UA',660],['2025-02-10','d','ORD','LAX','UA',600],
          ['2025-02-10','e','LAX','ORD','AA',480]],columns=SCHEDULE)
        f=bank_features(s,'2025-02')
        self.assertEqual(f.loc[0,'bank_origin_30m'],1);self.assertEqual(f.loc[0,'bank_origin_60m'],2)
        self.assertEqual(f.loc[0,'bank_carrier_origin_60m'],1);self.assertEqual(f.loc[0,'bank_route_60m'],1)
        self.assertEqual(f.loc[0,'bank_peer_hubs_60m'],2)
        self.assertAlmostEqual(f.loc[0,'bank_carrier_origin_day_share'],2/3)
        pd.testing.assert_frame_equal(f,bank_features(s.iloc[::-1],'2025-02').sort_index())
        with self.assertRaises(ValueError):bank_features(s.assign(cancellation=0),'2025-02')
    def test_boundary_and_dst_unknown(self):
        s=pd.DataFrame([['2025-03-01','a','STL','ORD','AA',600],['2025-03-09','b','STL','ORD','AA',150],
          ['2025-03-09','c','ORD','STL','AA',600],['2025-03-15','d','STL','ORD','AA',600]],columns=SCHEDULE)
        f=bank_features(s,'2025-03');self.assertTrue(f.loc[[0,1,2],BANK[0]].isna().all())
        self.assertEqual(f.loc[3,BANK[0]],0)
        with self.assertRaises(ValueError):bank_features(s,'2026-04')
if __name__=='__main__':unittest.main()
