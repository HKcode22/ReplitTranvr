import unittest
import numpy as np
from pilot_e08_coherent_rich import receipt_map,compare_receipt,add_mean,check_coherence
class Rich(unittest.TestCase):
    def test_exact_receipts(self):
        r={'month':'2025-01','airport':'STL','sha':'a'*64}
        x=receipt_map([r],('month','airport'),'sha');compare_receipt(r,('month','airport'),'sha',x)
        with self.assertRaises(ValueError):receipt_map([r,r],('month','airport'),'sha')
        with self.assertRaises(ValueError):compare_receipt({**r,'sha':'b'*64},('month','airport'),'sha',x)
    def test_fixed_mean_and_coherence(self):
        def model(c,m):return {s:{k:{'cancellation':np.array([c]),'material_60':np.array([m])} for k in ('DIRECT','CONDITIONAL','JOINT','COHERENT_MEAN')} for s in ('RAW','CALIBRATED')}
        p=add_mean({'LightGBM':model(.1,.2),'CatBoost':model(.3,.4)})
        self.assertAlmostEqual(p['ALGORITHM_MEAN']['RAW']['JOINT']['cancellation'][0],.2)
        check_coherence(p)
        p['LightGBM']['RAW']['JOINT']['material_60'][0]=0
        with self.assertRaises(ValueError):check_coherence(p)
if __name__=='__main__':unittest.main()
