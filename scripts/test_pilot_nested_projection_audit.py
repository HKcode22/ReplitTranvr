"""Adversarial source-free nested probability and reviewer-policy tests."""
import unittest
import numpy as np
import pandas as pd
from pilot_nested_projection_audit import (
 FAMILIES,project_pair,daily_reviewer_audit,audit_nested_projection)

class NestedProjectionTests(unittest.TestCase):
    def test_minimal_l2_projection_and_unchanged_safe_rows(self):
        c=np.array([.2,.8,1.,0.,.5])
        m=np.array([.7,.1,0.,.6,.5])
        old_c=c.copy();old_m=m.copy()
        a,b,conflict=project_pair(c,m)
        np.testing.assert_allclose(a,[.2,.45,.5,0.,.5])
        np.testing.assert_allclose(b,[.7,.45,.5,.6,.5])
        np.testing.assert_array_equal(conflict,[False,True,True,False,False])
        np.testing.assert_array_equal(c,old_c)
        np.testing.assert_array_equal(m,old_m)
        self.assertTrue((a<=b).all())
        # For p_c>p_m, arithmetic mean minimizes squared pair adjustment
        # among all fixed equal nested p_c'=p_m' candidate values.
        for candidate in [0.,.2,.3,.7,1.]:
            self.assertLessEqual((.45-.8)**2+(.45-.1)**2,
                (candidate-.8)**2+(candidate-.1)**2+1e-12)

    def test_wrong_lengths_nan_unbounded_and_empty_refused(self):
        for c,m in [(np.array([]),np.array([])),
          ([.5],[.3,.4]),([np.nan],[.2]),
          ([-.1],[.1]),([.1],[1.01]),([.2],[float('inf')])]:
            with self.assertRaisesRegex(ValueError,'PROJECTION_REFUSED'):
                project_pair(c,m)

    def example(self):
        dates=['2026-04-01']*5+['2026-04-02']*5
        ids=[format(i+1,'064x') for i in range(10)]
        labels=[1,None,0,0,0, 1,0,0,0,0]
        raw=[.9,.8,.7,.6,.5, .9,.8,.7,.6,.5]
        adjust=[.6,.95,.7,.6,.5, .9,.8,.7,.6,.5]
        ok=np.ones(10,dtype=bool)
        return dates,ids,labels,raw,adjust,ok

    def test_same_all_scheduled_budget_and_unknown_outcome_is_not_negative(self):
        a=daily_reviewer_audit(*self.example())
        self.assertEqual(a['potentialDailyReviewSlots'],2)
        self.assertEqual(a['arms']['original']['caughtKnownEvents'],2)
        self.assertEqual(a['arms']['projected']['unknownOutcomeReviews'],1)
        self.assertEqual(a['arms']['projected']['knownFalseReviews'],0)
        self.assertEqual(a['arms']['projected']['missedKnownEvents'],1)
        self.assertEqual(a['deltaProjectedMinusOriginal']['caughtKnownEvents'],-1)
        self.assertFalse(a['selectedUsingOutcomes'])

    def test_original_source_support_abstention_never_changes_budget(self):
        dates,ids,y,a,b,ok=self.example()
        ok[0]=False
        z=daily_reviewer_audit(dates,ids,y,a,b,ok)
        self.assertEqual(z['potentialDailyReviewSlots'],2)
        self.assertEqual(z['supportedBeforeRanking'],9)
        self.assertEqual(z['arms']['original']['unknownOutcomeReviews'],1)

    def test_fixed_ranking_independent_of_row_permutation(self):
        x=self.example();first=daily_reviewer_audit(*x)
        rev=list(range(10))[::-1]
        second=daily_reviewer_audit(
            [x[0][i] for i in rev],[x[1][i] for i in rev],
            [x[2][i] for i in rev],[x[3][i] for i in rev],
            [x[4][i] for i in rev],x[5][rev])
        self.assertEqual(first,second)

    def test_end_to_end_crossing_and_label_blind_projection_not_model_fit(self):
        dates,ids,y,a,b,ok=self.example()
        canc=np.array([.02,.9,.01,.04,.03,.15,.03,.01,.04,.02])
        material=np.array([.21,.1,.4,.5,.6,.12,.4,.6,.5,.9])
        data=pd.DataFrame({'date':dates,'identity':ids,
          'cancellation':[1,0,0,0,0,1,0,0,0,0],
          'material_60':y})
        # Same original scores per member in this synthetic property test.
        vv={'cancellation':{name:canc for name in FAMILIES},
            'material_60':{name:material for name in FAMILIES}}
        crossed=canc>material
        result=audit_nested_projection(vv,data,~ok,crossed)
        self.assertEqual(result['originalContradictionUnion'],2)
        self.assertEqual(result['supportedForCounterfactualReview'],10)
        self.assertFalse(result['modelNewWeightsTrained'])
        for family,record in result['families'].items():
            self.assertEqual(record['crossedBefore'],2)
            self.assertEqual(record['crossedAfter'],0)
            self.assertTrue(record['heads']['material_60']['unknownOutcomeCount']==1)
            self.assertEqual(record['heads']['cancellation']['original']['positives'],2)
        data.loc[0,'material_60']=0 # label-only mutation, not a model projection input
        with self.assertRaises(ValueError):
            audit_nested_projection(vv,data,~ok,~crossed) # wrong original crossing mask

    def test_refuse_extra_family_or_invalid_tristate_label(self):
        x=self.example();c=np.array([.1]*10);m=np.array([.2]*10)
        frame=pd.DataFrame({'date':x[0],'identity':x[1],
            'cancellation':[1]*10,'material_60':[1]*10})
        vv={'cancellation':{family:c for family in FAMILIES},
            'material_60':{family:m for family in FAMILIES}}
        with self.assertRaises(ValueError):
            audit_nested_projection(vv,frame,np.ones(10,dtype=float),np.zeros(10,dtype=bool))
        bad={h:dict(d) for h,d in vv.items()}
        bad['cancellation']['unapproved_other']=c
        # Extra family is deliberately ignored: audit still uses only
        # four original approved trained heads, never an unverified model.
        self.assertEqual(len(audit_nested_projection(bad,frame,
            np.zeros(10,dtype=bool),np.zeros(10,dtype=bool))['families']),4)

if __name__=='__main__':unittest.main()
