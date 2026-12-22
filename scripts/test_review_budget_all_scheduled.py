import unittest
from review_budget import evaluate_all_scheduled_review_budget as audit

class AllScheduledAdvisorReviewTest(unittest.TestCase):
    def example(self):
        days=['2026-04-01']*5+['2026-04-02']*5
        identities=[format(i+1,'064x') for i in range(10)]
        labels=[1,None,0,0,0, 0,1,None,0,0]
        scores={'priority':[.95,.5,.4,.3,.2, .2,.95,.5,.3,.1],
                'unknown_first':[.1,.95,.3,.2,.1, .2,.1,.95,.3,.2]}
        return days,identities,labels,scores

    def test_true_all_scheduled_capacity_counts_unknowns_not_negatives(self):
        r=audit(*self.example(),rates=(.2,))
        x=r['capacities']['0.2']
        self.assertEqual(x['scheduledFlights'],10)
        self.assertEqual(x['knownPositiveEvents'],2)
        self.assertEqual(x['unknownOutcomes'],2)
        self.assertEqual(x['reviewSlots'],2)
        self.assertEqual(x['models']['priority']['caughtKnownEvents'],2)
        self.assertEqual(x['models']['priority']['unknownOutcomeReviews'],0)
        self.assertEqual(x['models']['unknown_first']['caughtKnownEvents'],0)
        self.assertEqual(x['models']['unknown_first']['unknownOutcomeReviews'],2)
        self.assertEqual(x['models']['unknown_first']['knownFalseReviews'],0)
        self.assertEqual(x['models']['unknown_first']['precisionAcrossAllReviewsBounds']['upper'],1)
        self.assertTrue(r['noAutomaticModelPromotion'])

    def test_permutation_independent_ties_and_dates(self):
        a=self.example()
        original=audit(*a)
        shuffled=audit(a[0][::-1],a[1][::-1],a[2][::-1],
            {k:v[::-1] for k,v in a[3].items()})
        self.assertEqual(original,shuffled)
        self.assertEqual(set(original['capacities']),{'0.05','0.1','0.2'})

    def test_malformed_outcomes_invalid_scores_duplicates_and_bad_dates_refused(self):
        d,i,y,p=self.example()
        for bad in [y[:1]+[2]+y[2:],y[:1]+[-1]+y[2:],
                    y[:1]+[True]+y[2:]]:
            with self.assertRaises(ValueError):audit(d,i,bad,p)
        with self.assertRaises(ValueError):audit(d,i[:1]+i[:1]+i[2:],y,p)
        with self.assertRaises(ValueError):audit(['2026-02-30']+d[1:],i,y,p)
        with self.assertRaises(ValueError):audit(d,i,y,{'bad':[float('nan')]*10})
        with self.assertRaises(ValueError):audit(d,i,y,{'bad':[1.2]*10})
        with self.assertRaises(ValueError):audit(d,i,y,{},rates=(.2,))
        with self.assertRaises(ValueError):audit(d,i,y,p,rates=(1.1,))

if __name__=='__main__':unittest.main()
