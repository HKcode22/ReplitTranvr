import unittest
import numpy as np,pandas as pd
from pilot_e05_full_year_faa_robustness import (FAA,NET_FAA,FIELDS,mask,training_view,outage_assignment,CANDIDATES,SCENARIOS,COMPATIBLE)

class E05Tests(unittest.TestCase):
    def setUp(self):
        self.s=pd.DataFrame({'date':['2025-01-01','2025-01-01','2026-01-01','2026-03-01'],'origin':['STL','STL','ORD','ATL']})
        self.x=pd.DataFrame({**{k:['a']*4 for k in FIELDS},**{k:[1.,2.,3.,4.] for k in FAA+NET_FAA}})
    def test_group_assignment_order_and_no_outcomes(self):
        a=outage_assignment(self.s);self.assertEqual(a[0],a[1])
        self.assertEqual(a[::-1].tolist(),outage_assignment(self.s.iloc[::-1]).tolist())
        with self.assertRaises(ValueError):outage_assignment(self.s.assign(label=0))
        with self.assertRaises(ValueError):outage_assignment(self.s.assign(date='2024-04-01'))
    def test_only_declared_sources_masked(self):
        x=mask(self.x,'ORIGIN_UNAVAILABLE')
        self.assertTrue(x[list(FAA)].isna().all().all())
        pd.testing.assert_frame_equal(x[list(NET_FAA)+list(FIELDS)],self.x[list(NET_FAA)+list(FIELDS)])
        self.assertTrue(self.x[list(FAA)].notna().all().all())
        with self.assertRaises(ValueError):mask(self.x,'UNKNOWN')
    def test_train_only_dropout(self):
        train=np.array([True,True,False,False]);v,c=training_view(self.x,self.s,train,'DROPOUT_FULL')
        self.assertEqual(sum(c.values()),2)
        pd.testing.assert_frame_equal(v.iloc[2:],self.x.iloc[2:])
        for name,cols in CANDIDATES.items():
            v,_=training_view(self.x,self.s,train,name);self.assertEqual(list(v.columns),list(FIELDS)+list(cols))
    def test_compatible_specialists_have_no_masked_family(self):
        from pilot_e05_full_year_faa_robustness import GROUPS
        for s in SCENARIOS:self.assertFalse(set(CANDIDATES[COMPATIBLE[s]])&set(GROUPS[s]))

    def test_stronger_training_only_correlated_outage_mix_and_label_refusal(self):
        from pilot_e05_full_year_faa_robustness import stress_outage_assignment,STRESS_BUCKETS
        self.assertEqual(STRESS_BUCKETS.count('ALL_FAA_UNAVAILABLE'),4)
        self.assertEqual(STRESS_BUCKETS.count('NOMINAL'),2)
        self.assertEqual(STRESS_BUCKETS.count('ORIGIN_UNAVAILABLE'),1)
        self.assertEqual(STRESS_BUCKETS.count('PEER_UNAVAILABLE'),1)
        a=stress_outage_assignment(self.s)
        self.assertEqual(a[0],a[1], 'same date and origin are a correlated source outage')
        self.assertEqual(a[::-1].tolist(),stress_outage_assignment(self.s.iloc[::-1]).tolist())
        for bad in (self.s.assign(label=[0,1,0,1]),self.s.assign(date='2024-04-01'),
                    self.s.assign(origin='BAD')):
            with self.assertRaises(ValueError):stress_outage_assignment(bad)
        train=np.array([True,True,False,False])
        stressed,c=training_view(self.x,self.s,train,'STRESS_DROPOUT_FULL')
        self.assertEqual(sum(c.values()),2)
        pd.testing.assert_frame_equal(stressed.iloc[2:],self.x.iloc[2:],
            check_dtype=False)
        self.assertEqual(list(stressed.columns),list(FIELDS)+list(FAA)+list(NET_FAA))
        self.assertTrue(all(x>=0 for x in c.values()))
        with self.assertRaises(ValueError):
            training_view(self.x,self.s.assign(target=[1,0,0,1]),train,'STRESS_DROPOUT_FULL')

if __name__=='__main__':unittest.main()
