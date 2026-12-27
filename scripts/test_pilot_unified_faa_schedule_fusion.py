import unittest
import numpy as np,pandas as pd
from pilot_unified_faa_schedule_fusion import make_sets,ensembles_from,VARIANTS,FIELDS,FAA,NAMES

class UnifiedFusion(unittest.TestCase):
    def test_fixed_fusion_has_no_label_input(self):
        p={}
        for v,a,b in [('SCHEDULE',[.2,.4],[.4,.6]),('FAA',[.6,.2],[.8,.4]),('EARLY',[.3,.5],[.5,.7])]:
            p['LightGBM_'+v]=np.array(a);p['CatBoost_'+v]=np.array(b)
        m=ensembles_from(p)
        np.testing.assert_allclose(m['MEAN_LATE'],[.5,.4])
        np.testing.assert_allclose(m['MEAN_EARLY'],[.4,.6])
        p['CatBoost_FAA']=np.array([.6,np.nan])
        with self.assertRaises(ValueError):ensembles_from(p)
    def test_exact_feature_alignment_and_training_only_support(self):
        x=pd.DataFrame([['AA','ORD','LAX','ORD-LAX','1','3','8','2','3'],
          ['AA','ORD','LAX','ORD-LAX','2','3','8','2','3'],
          ['UA','DEN','ATL','DEN-ATL','3','2','8','2','3']],columns=FIELDS,index=[7,3,9])
        x=x.assign(date=['2025-01-01','2026-02-04','2026-03-03'])
        f=np.zeros((3,len(FAA)));n=np.ones((3,len(NAMES)))
        f[1,0]=np.nan
        out=make_sets(x,f,n)
        self.assertEqual({k:len(v.columns) for k,v in out.items()},VARIANTS)
        self.assertTrue(out['EARLY'].index.equals(x.index))
        self.assertTrue(np.isnan(out['EARLY'].loc[3,FAA[0]]))
        self.assertEqual(out['EARLY'].loc[9,'ref_log_count_origin'],0)
        self.assertTrue(np.isnan(out['EARLY'].loc[9,'ref_route_origin_share']))
        with self.assertRaises(ValueError):make_sets(x,f[:2],n)
        with self.assertRaises(ValueError):make_sets(x.assign(date='2026-04-01'),f,n)
        f[0,0]=np.inf
        with self.assertRaises(ValueError):make_sets(x,f,n)
if __name__=='__main__':unittest.main()
