import unittest
import numpy as np
from pilot_x4_risk_coverage import risk_coverage
class RiskTests(unittest.TestCase):
    def fixture(self):
        ids=[f"{i:064x}" for i in range(20)]
        return ["2025-11-01"]*20,ids,[1,None]+[0]*18,[.9,.8]+[.1]*18,[.1,.8]+[.1]*18
    def test_abstention_does_not_hide_missed_events(self):
        r=risk_coverage(*self.fixture())["curve"]
        self.assertEqual(r["1.0"]["dailyCapacity"]["0.1"]["capturedKnownEvents"],1)
        v=r["0.2"];self.assertEqual(v["abstained"],1);self.assertEqual(v["knownEventsAbstained"],1)
        self.assertEqual(v["dailyCapacity"]["0.1"]["slots"],2);self.assertEqual(v["dailyCapacity"]["0.1"]["unknownOutcomeReviews"],1)
        self.assertEqual(v["dailyCapacity"]["0.1"]["missedKnownEvents"],1)
    def test_reorder_invariant(self):
        x=self.fixture();a=risk_coverage(*x);b=risk_coverage(*(v[::-1] for v in x))
        for k,v in a["curve"].items():
            self.assertEqual(v["dailyCapacity"],b["curve"][k]["dailyCapacity"])
            self.assertAlmostEqual(v["brierOnScoredKnown"],b["curve"][k]["brierOnScoredKnown"])
    def test_reject_invalid(self):
        d,i,y,a,b=self.fixture()
        for args in [(d,[i[0]]*20,y,a,b),(d,i,y,a,[float("nan")]*20),(d,i,[2]*20,a,b)]:
            with self.assertRaises(ValueError):risk_coverage(*args)
if __name__=="__main__":unittest.main()
