"""Synthetic-only unit tests; real 285,714-row BTS model audit runs in CI."""
import unittest
import numpy as np
import pandas as pd
from pilot_consensus_reviewer import (
 FAMILIES,actual_consensus_budget,frozen_train_only_matrix)

def example():
    dates=['2026-04-01']*5+['2026-04-02']*5
    ids=[format(i+1,'064x') for i in range(10)]
    labels=[1,None,0,0,0,1,0,0,0,0]
    scores={
        'logistic_sgd':[.9,.8,.7,.6,.5, .9,.8,.7,.6,.5],
        'lightgbm':[.7,.9,.8,.6,.5, .9,.8,.7,.6,.5],
        'catboost':[.7,.6,.9,.8,.5, .9,.8,.7,.6,.5],
        'xgboost':[.7,.6,.5,.9,.8, .9,.8,.7,.6,.5]}
    return dates,ids,labels,scores,np.ones(10,dtype=bool)

class GenuineConsensusTests(unittest.TestCase):
    def test_original_daily_top_decile_vs_strict_majority_review_burden(self):
        z=actual_consensus_budget(*example())
        self.assertEqual(z['scheduledFlights'],10)
        self.assertEqual(z['unknownOutcomes'],1)
        self.assertEqual(z['calendarDays'],2)
        baseline=z['models']['original_logistic_top10']
        self.assertEqual(baseline['reviewed'],2)
        self.assertEqual(baseline['caughtKnownEvents'],2)
        for name in ('two_of_four','three_of_four','four_of_four'):
            q=z['models'][name]
            self.assertEqual(q['reviewed'],1)
            self.assertEqual(q['caughtKnownEvents'],1)
            self.assertEqual(q['knownFalseReviews'],0)
            self.assertEqual(q['missedKnownEvents'],1)
        self.assertEqual(z['zeroToFourMemberVoteHistogram']['4'],1)
        self.assertEqual(sum(z['zeroToFourMemberVoteHistogram'].values()),10)
        self.assertTrue(z['noComparisonOutcomeSelection'])
        self.assertFalse(z['customerReady'])

    def test_unknown_label_is_neither_positive_nor_non_event_when_reviewed(self):
        d,i,y,p,e=example()
        # On first day, pick the unknown-outcome row for both of the
        # first two rankers so it has two source-model votes.
        p['logistic_sgd'][1]=.99
        p['lightgbm'][1]=.99
        r=actual_consensus_budget(d,i,y,p,e)
        got=r['models']['two_of_four']
        self.assertEqual(got['unknownOutcomeReviews'],1)
        self.assertEqual(got['knownFalseReviews'],0)
        self.assertEqual(got['caughtKnownEvents'],1)

    def test_critical_unknown_abstains_without_filling_from_missing_cohort(self):
        d,i,y,p,e=example()
        e[5]=False
        r=actual_consensus_budget(d,i,y,p,e)
        self.assertEqual(r['criticalOrContradictoryAbstentions'],1)
        self.assertEqual(r['models']['two_of_four']['reviewed'],1)
        self.assertEqual(r['models']['two_of_four']['caughtKnownEvents'],0)
        self.assertEqual(r['models']['original_logistic_top10']['reviewed'],2)
        self.assertEqual(r['models']['original_logistic_top10']['caughtKnownEvents'],1)

    def test_reordering_rows_preserves_deterministic_voting_with_anonymous_ties(self):
        d,i,y,p,e=example()
        original=actual_consensus_budget(d,i,y,p,e)
        order=[8,1,9,3,4,2,5,7,6,0]
        shuffled=actual_consensus_budget(
            [d[k] for k in order],[i[k] for k in order],
            [y[k] for k in order],
            {key:[v[k] for k in order] for key,v in p.items()},
            e[order])
        self.assertEqual(original,shuffled)

    def test_labels_never_set_vote_rank_or_daily_review_slot_count(self):
        d,i,y,p,e=example()
        original=actual_consensus_budget(d,i,y,p,e)
        # Future label changes alter evaluation only, never what model
        # consensus was allowed to select from the same schedules.
        switched=actual_consensus_budget(d,i,[0]*10,p,e)
        self.assertEqual(original['zeroToFourMemberVoteHistogram'],
                         switched['zeroToFourMemberVoteHistogram'])
        for key in original['models']:
            self.assertEqual(original['models'][key]['reviewed'],
                             switched['models'][key]['reviewed'])

    def test_invalid_outcomes_scores_dates_eligibility_and_duplicates_rejected(self):
        d,i,y,p,e=example()
        for corrupt in ([*y[:2],True,*y[3:]],
                        [*y[:2],-1,*y[3:]]):
            with self.assertRaises(ValueError):
                actual_consensus_budget(d,i,corrupt,p,e)
        with self.assertRaises(ValueError):
            actual_consensus_budget(d,[i[0]]*10,y,p,e)
        with self.assertRaises(ValueError):
            actual_consensus_budget(d,i,y,{'catboost':[.1]*10},e)
        with self.assertRaises(ValueError):
            actual_consensus_budget(d,i,y,p,np.ones(10,dtype=float))
        for value in (float('nan'),-1,1.1):
            bad={k:list(v) for k,v in p.items()}
            bad['lightgbm'][3]=value
            with self.assertRaises(ValueError):
                actual_consensus_budget(d,i,y,bad,e)
        with self.assertRaises(ValueError):
            actual_consensus_budget(d,i,y,p,e,budget_fraction=.25)

    def test_frozen_nine_train_categorical_encoder_does_not_refit_on_q2(self):
        fields=('carrier','origin','dest','route','month','dow','hour','hourbin','distancebin')
        vocab={key:['a','b','c'] for key in fields}
        frame=pd.DataFrame([{key:'b' for key in fields},
            {key:'after-training' for key in fields}])
        X,critical,unseen=frozen_train_only_matrix(frame,vocab)
        self.assertEqual(X.shape,(2,27))
        self.assertEqual(X.nnz,9)
        np.testing.assert_array_equal(X[0].indices,np.arange(1,27,3))
        np.testing.assert_array_equal(critical,[False,True])
        self.assertEqual(unseen['route'],1)
        self.assertEqual(set(FAMILIES),{'catboost','lightgbm','xgboost','logistic_sgd'})

if __name__=='__main__':unittest.main()
