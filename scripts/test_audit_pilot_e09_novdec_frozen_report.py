import unittest
from audit_pilot_e09_novdec_frozen_report import check_review
class FrozenReadbackTests(unittest.TestCase):
    def test_review_accounting(self):
        v={"caughtKnownEvents":2,"knownFalseReviews":3,"unknownOutcomeReviews":1,"missedKnownEvents":2,"knownEventRecall":.5,"knownFalseReviewsAreNotAllFalseReviews":True,"precisionAcrossAllReviewsBounds":{"lower":2/6,"upper":3/6,"notStatisticalConfidenceInterval":True}}
        check_review(v,9,4,10,6)
        for patch in ({"caughtKnownEvents":3},{"missedKnownEvents":1},{"knownEventRecall":.75},{"unknownOutcomeReviews":0},{"precisionAcrossAllReviewsBounds":{"lower":.5,"upper":.5,"notStatisticalConfidenceInterval":True}}):
            with self.assertRaises(ValueError):check_review({**v,**patch},9,4,10,6)
if __name__=="__main__":unittest.main()
