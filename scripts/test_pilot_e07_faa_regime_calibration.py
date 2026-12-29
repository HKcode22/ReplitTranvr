import unittest
import numpy as np,pandas as pd
from pilot_e07_faa_regime_calibration import regimes,fit_maps,apply_maps,FAA,NET_FAA
class RegimeTest(unittest.TestCase):
    def test_notice_metadata_not_peer_support(self):
        f=pd.DataFrame(np.nan,index=range(4),columns=list(FAA)+list(NET_FAA))
        f.loc[:,NET_FAA[0]]=0
        f.loc[[1,3],FAA[0]]=1
        f.loc[[2,3],NET_FAA[2]]=1
        self.assertEqual(regimes(f).tolist(),['NEITHER','ORIGIN_ONLY','PEER_ONLY','BOTH'])
    def test_shrink_and_sparse_fallback(self):
        p=np.full(800,.2);y=np.array([0,1]*400);g=np.array(['BOTH']*600+['NEITHER']*200)
        y[:600]=np.array([0]*300+[1]*300);y[600:]=np.array([0]*150+[1]*50)
        m=fit_maps(p,y,g,['2026-01-01']*800)
        self.assertEqual(m['groups']['NEITHER']['weight'],0)
        self.assertEqual(m['groups']['BOTH']['weight'],.75)
        self.assertEqual(m['groups']['ORIGIN_ONLY']['status'],'GLOBAL_FALLBACK')
        self.assertTrue(np.isfinite(apply_maps(p,g,m)).all())
    def test_refuse_exposed_calibration_and_invalid_group(self):
        p=np.full(400,.2);y=np.array([0,1]*200);g=['BOTH']*400
        with self.assertRaises(ValueError):fit_maps(p,y,g,['2026-02-01']*400)
        m=fit_maps(p,y,g,['2026-01-01']*400)
        with self.assertRaises(ValueError):apply_maps([.2],['UNKNOWN'],m)
    def test_numpy_dates_and_invalid_civil_dates(self):
        p=np.full(400,.2);y=np.array([0,1]*200);g=['BOTH']*400
        for dates in (np.full(400,'2026-01-31'),np.full(400,'2026-01-01')):
            self.assertEqual(fit_maps(p,y,g,dates)['groups']['BOTH']['rows'],400)
        for bad in ('2026-01-00','2026-01-32','2026-1-1','2026-01-01T00:00:00','2024-04-01'):
            with self.assertRaises(ValueError):fit_maps(p,y,g,[bad]*400)
if __name__=='__main__':unittest.main()
