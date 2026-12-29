import unittest
import numpy as np
from pilot_review_displacement import paired_review_displacement
class DisplacementTest(unittest.TestCase):
    def test_displaced_known_unknown_and_global_group_budget(self):
        ids=[f'{i:064x}' for i in range(4)]
        r=paired_review_displacement(['2026-02-01']*4,ids,[1,None,0,1],
            [.9,.8,.2,.1],[.9,.1,.2,.8],{'origin':['STL','STL','JFK','JFK']},rates=(.5,))['capacities']['0.5']
        self.assertEqual(r['reviewSlotsEach'],2)
        self.assertEqual(r['reviewOverlap'],1)
        self.assertEqual(r['total']['netKnownEventsCaptured'],1)
        self.assertEqual(r['total']['netUnknownReviews'],-1)
        self.assertEqual(r['slices']['origin']['STL']['partitions']['baselineOnly']['unknownOutcomes'],1)
        self.assertEqual(r['slices']['origin']['JFK']['partitions']['challengerOnly']['knownEvents'],1)
    def test_stable_ties_no_displacement(self):
        ids=[f'{i:064x}' for i in [2,0,1]]
        r=paired_review_displacement(['2026-02-01']*3,ids,[1,0,None],[.2]*3,[.2]*3,
            {'origin':['STL']*3},rates=(.1,))['capacities']['0.1']
        self.assertEqual(r['replacedSlotsEach'],0)
        self.assertEqual(r['total']['partitions']['both']['knownNonEvents'],1)
    def test_refusal(self):
        ids=['0'*64,'1'*64]
        for probs,groups in [([.2,np.nan],{'origin':['STL','ORD']}),([.2,.3],{'origin':['STL']})]:
            with self.assertRaises(ValueError):
                paired_review_displacement(['2026-02-01']*2,ids,[1,0],[.3,.4],probs,groups)
if __name__=='__main__':unittest.main()
