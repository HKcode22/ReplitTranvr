import unittest
from pilot_original_bts_advisor_utility import capacity_card


def fake(slots=10, caught=3, missed=2, false=6, unknown=1,
         base_caught=4, base_false=5, base_missed=1):
    return {'reviewSlots':slots,'scheduledFlights':100,'unknownOutcomes':1,
            'knownPositiveEvents':5,'expectedUniformRandomKnownCaptures':0.5,
            'models':{
             'FROZEN_Q1_2024_23_RAW':{
               'caughtKnownEvents':base_caught,'missedKnownEvents':base_missed,
               'knownFalseReviews':base_false,'unknownOutcomeReviews':1},
             'LAG120_TRAIN_HISTORY_34_RAW':{
               'caughtKnownEvents':caught,'missedKnownEvents':missed,
               'knownFalseReviews':false,'unknownOutcomeReviews':unknown}}}


class OriginalAllScheduledUtilityTests(unittest.TestCase):
    def test_real_ranker_accounting_and_expected_random_factor(self):
        x=capacity_card(fake(),5,1)
        self.assertEqual(x['reviewSlots'],10)
        self.assertEqual(x['baseline23']['caughtKnownEvents'],4)
        self.assertEqual(x['challengerMinusBaselineKnownCaptured'],-1)
        self.assertEqual(x['baseline23']['captureVsRandomExpectedFactor'],8)
        self.assertEqual(x['baseline23']['precisionLowerBound'],.4)
        self.assertEqual(x['baseline23']['precisionUpperBound'],.5)
        self.assertEqual(x['challenger34']['knownFalseReviews'],6)
        self.assertFalse(x['customerReady'])

    def test_unknown_outcome_must_occupy_real_slot_instead_of_being_labeled_false(self):
        x=fake()
        x['models']['FROZEN_Q1_2024_23_RAW']['unknownOutcomeReviews']=0
        with self.assertRaisesRegex(ValueError,'Review slots'):
            capacity_card(x,5,1)

    def test_random_baseline_cannot_exceed_budget_or_true_event_population(self):
        for value in (float('nan'),float('inf'),0,6,11):
            with self.subTest(value=value):
                x=fake();x['expectedUniformRandomKnownCaptures']=value
                with self.assertRaises(ValueError):capacity_card(x,5,1)

    def test_oversized_caught_or_negative_false_review_is_refused(self):
        for change in ({'caughtKnownEvents':6},{'knownFalseReviews':-1},
                       {'missedKnownEvents':0},{'unknownOutcomeReviews':2}):
            with self.subTest(change=change):
                x=fake()
                x['models']['LAG120_TRAIN_HISTORY_34_RAW'].update(change)
                with self.assertRaises(ValueError): capacity_card(x,5,1)

    def test_missing_comparator_and_invalid_denominator_are_refused(self):
        for modification in ('no_model','bad_slots','missing_unknown'):
            x=fake()
            if modification=='no_model':del x['models']['LAG120_TRAIN_HISTORY_34_RAW']
            if modification=='bad_slots':x['reviewSlots']=100
            if modification=='missing_unknown':x['unknownOutcomes']=0
            with self.assertRaises(ValueError): capacity_card(x,5,1)


if __name__=='__main__':
    unittest.main()
