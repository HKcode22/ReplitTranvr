import unittest
from audit_pilot_x9_x10 import route,pick,audit,X10_FITS
class AuditTests(unittest.TestCase):
    def test_independent_rule_matches_boundary(self):
        self.assertEqual(route(100,110,100),"RANK");self.assertEqual(route(100,109,500),"BINARY");self.assertEqual(route(0,0,500),"BINARY");self.assertEqual(route(10,99,99),"BINARY")
    def test_independent_grid_pick(self):
        a={k:.05 for k in X10_FITS};self.assertEqual(pick(a),"DEFAULT_D6_LR035")
        a["D4_LR035"]=.0495;self.assertEqual(pick(a),"D4_LR035");a["D4_LR035"]=.0496;self.assertEqual(pick(a),"DEFAULT_D6_LR035")
    def test_refuses_prohibited_claim_and_bad_chronology(self):
        r={"schema":"travnr-x10-catboost-grid-v1","status":"EXPOSED_HISTORICAL_X","sourceMasksAreHypothetical":True,"originalSourceClocksVerified":False,"protectedMonthsOpened":False,"customerReady":True,"promotionAllowed":False}
        with self.assertRaises(ValueError):audit("X10",r,1,1)
        r["customerReady"]=False;r["baseFitMonths"]=["2025-01","2025-02","2025-03","2025-04"]
        with self.assertRaises((ValueError,KeyError)):audit("X10",r,1,1)
if __name__=="__main__":unittest.main()
