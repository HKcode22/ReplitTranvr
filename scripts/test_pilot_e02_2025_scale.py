import unittest
import pandas as pd
from pilot_e02_2025_scale import allocation,verify_month_receipt,verify_nested,SIZES,FIT_MONTHS
class SafeScaleTest(unittest.TestCase):
    def test_nested_quotas(self):
        for a,b in zip(SIZES,SIZES[1:]):
            x,y=allocation(a),allocation(b)
            self.assertEqual(tuple(x),FIT_MONTHS)
            self.assertEqual(sum(x.values()),a)
            self.assertTrue(all(x[m]<=y[m] for m in x))
        with self.assertRaises(ValueError):allocation(3000000)
    def test_original_receipt_and_protected_refusal(self):
        r={'month':'2025-01','role':'train','sourceSelectionUsesLabels':False,'csv_sha256':'a','sourceSha256':'a'}
        verify_month_receipt('2025-01',r,{'2025-01':'a'})
        with self.assertRaises(ValueError):verify_month_receipt('2025-01',r,{'2025-01':'b'})
        with self.assertRaises(ValueError):verify_month_receipt('2024-04',r,{})
    def test_nested_population(self):
        a=pd.DataFrame({'identity':['a'],'date':['2025-01-01']})
        b=pd.DataFrame({'identity':['a','b'],'date':['2025-01-01','2025-01-02']})
        verify_nested(a,b)
        with self.assertRaises(ValueError):verify_nested(a,b.assign(identity=['b','c']))
        with self.assertRaises(ValueError):verify_nested(a,b.assign(date=['2025-01-01','2024-04-01']))
if __name__=='__main__':unittest.main()
