import unittest
from audit_pilot_x6_x7 import audit_report,expected_scores,check_paired,require
def base(exp):
    r={"status":"EXPOSED_HISTORICAL_RANKING_RESEARCH","sourceMasksAreHypothetical":True,"target":"cancellation","scenarios":{}}
    for k in ("originalSourceClocksVerified","protectedMonthsOpened","selectionPerformed","customerReady","promotionAllowed"):r[k]=False
    r["schema"]={"X6":"travnr-x6-daily-ranking-v1","X7":"travnr-x7-balanced-mask-v1"}[exp];return r
class T(unittest.TestCase):
    def test_score_rosters(self):
        self.assertEqual(len(expected_scores("X6")),6);self.assertEqual(len(expected_scores("X7")),8)
    def test_prohibited_claim_refused(self):
        r=base("X6");r["customerReady"]=True
        with self.assertRaises(ValueError):audit_report("X6",r,53507,938)
    def test_wrong_schema_and_scope_refused(self):
        r=base("X7");r["schema"]="travnr-x6-daily-ranking-v1"
        with self.assertRaises(ValueError):audit_report("X7",r,53507,938)
        r=base("X7");r["status"]="PROSPECTIVE"
        with self.assertRaises(ValueError):audit_report("X7",r,53507,938)
    def test_fit_inventory_refused(self):
        r=base("X6");r["fits"]=[];r["actualNativeFits"]=0
        with self.assertRaises(ValueError):audit_report("X6",r,53507,938)
        r=base("X7");r["fits"]=[{}];r["actualNativeFits"]=1;r["frozenBaselineWeights"]=2;r["actualCalibrationMaps"]=16;r["scheduledRoleRows"]=[1,2,3]
        with self.assertRaises(ValueError):audit_report("X7",r,53507,938)
    def test_interval_order(self):
        good={"interval95":[-.1,.1],"notProspective":True,"noPromotion":True};check_paired(good)
        with self.assertRaises(ValueError):check_paired({**good,"interval95":[.2,.1]})
        with self.assertRaises(ValueError):check_paired({**good,"noPromotion":False})
if __name__=="__main__":unittest.main()
