import unittest
from unittest.mock import patch
import numpy as np
import pandas as pd
from pilot_e04_source_support_masks import (availability_features,support_receipt,
 eligible_support,MASKS,MIN_SUPPORT,VARIANTS)
from pilot_e04_full_year_rich import FAA,NET_FAA,COLUMNS,PEER_WX,DEST

class SourceSupportMaskTest(unittest.TestCase):
    def frames(self):
        # Four source-only input rows, no flight outcome/label field admitted.
        n=4
        f=pd.DataFrame(np.full((n,len(FAA)+len(NET_FAA)),np.nan),
                       columns=list(FAA)+list(NET_FAA))
        w=pd.DataFrame(np.full((n,len(COLUMNS)+len(PEER_WX)+len(DEST)),np.nan),
                       columns=list(COLUMNS)+list(PEER_WX)+list(DEST))
        f.loc[0,FAA[0]]=2.
        f.loc[0,NET_FAA[2]]=1.
        f.loc[1,NET_FAA[2]]=0. # value 0 retained in original network vector
        w.loc[0,COLUMNS[0]]=12.
        w.loc[0,PEER_WX[0]]=4.
        w.loc[0,DEST[0]]=5.
        w.loc[1,PEER_WX[0]]=0.
        w.loc[2,COLUMNS[0]]=0.
        w.loc[3,DEST[0]]=7.
        return f,w

    def test_availability_preserves_unknown_and_does_not_use_labels(self):
        f,w=self.frames()
        result=availability_features(f,w)
        self.assertEqual(tuple(result.columns),MASKS)
        self.assertEqual(result.shape,(4,6))
        self.assertEqual(result.dtypes.tolist(),[np.float32]*6)
        self.assertEqual(result.iloc[0].tolist(),[1.,1.,1.,1.,1.,1.])
        self.assertEqual(result.iloc[1].tolist(),[0.,1.,0.,0.,0.,0.])
        self.assertEqual(result.iloc[2].tolist(),[0.,0.,1.,0.,0.,0.])
        self.assertEqual(result.iloc[3].tolist(),[0.,0.,0.,0.,1.,0.])
        # Unknown FAA is not certified absence of active restrictions.
        self.assertNotIn('no_active_faa_restriction',result.columns)

    def test_refuses_extra_labels_mismatch_and_infinite_sources(self):
        f,w=self.frames()
        with self.assertRaisesRegex(ValueError,'aligned source'):
            availability_features(f.assign(cancellation=[0,1,1,0]),w)
        with self.assertRaisesRegex(ValueError,'aligned source'):
            availability_features(f,w.assign(material_60=[0,0,1,1]))
        with self.assertRaisesRegex(ValueError,'aligned source'):
            availability_features(f.iloc[:-1],w)
        bad=f.copy();bad.loc[0,FAA[0]]=float('inf')
        with self.assertRaisesRegex(ValueError,'aligned source'):
            availability_features(bad,w)
        badw=w.copy();badw.loc[0,COLUMNS[0]]=-float('inf')
        with self.assertRaisesRegex(ValueError,'aligned source'):
            availability_features(f,badw)

    def test_exact_role_receipt_and_prespecified_contrast_hold(self):
        f,w=self.frames();mask=availability_features(f,w)
        roles={'train':np.array([True,True,False,False]),
               'calibration':np.array([False,False,True,False]),
               'development':np.array([False,False,False,True])}
        support=support_receipt(mask,roles)
        self.assertEqual(support['train']['counts'][MASKS[0]],{'present':1,'missing':1})
        self.assertEqual(support['development']['counts'][MASKS[4]],{'present':1,'missing':0})
        self.assertFalse(eligible_support(support)['sourceSupportPassed'])
        self.assertEqual(MIN_SUPPORT,250)
        self.assertEqual(VARIANTS,('JOINT_NATIVE_NAN','JOINT_EXPLICIT_SUPPORT'))
        with self.assertRaisesRegex(ValueError,'role shape'):
            support_receipt(mask,{**roles,'train':np.array([True,False])})
        with self.assertRaisesRegex(ValueError,'role / feature'):
            support_receipt(mask,{'train':roles['train']})

    def test_support_threshold_exactly_two_independent_families(self):
        def state(on):return {'present':MIN_SUPPORT if on else MIN_SUPPORT-1,
                              'missing':MIN_SUPPORT}
        complete={role:{'rows':2*MIN_SUPPORT,
           'counts':{name:state(name in MASKS[:2]) for name in MASKS}}
                  for role in ('train','calibration','development')}
        self.assertTrue(eligible_support(complete)['sourceSupportPassed'])
        complete['calibration']['counts'][MASKS[1]]['present']-=1
        self.assertFalse(eligible_support(complete)['sourceSupportPassed'])

    def test_no_network_before_forbidden_role(self):
        from pilot_e04_full_year_rich import source_month
        with patch('pilot_e04_full_year_rich.fetch') as fetch:
            for month in ('2024-04','2026-04','2027-01'):
                with self.assertRaises(ValueError):source_month(month)
            fetch.assert_not_called()

if __name__=='__main__':unittest.main()
