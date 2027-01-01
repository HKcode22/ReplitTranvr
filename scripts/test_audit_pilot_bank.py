import copy,unittest
from audit_pilot_bank import bank,x14,GROUPS,TARGETS
def report(g,t,hi=-.001,brier=.05):
    q={"reference":{"brier":brier,"caught10":10},"candidates":{"A":{"caught10":12,"caught10MinusReference":{"difference":2,"interval95":[0,4]},"brierMinusReference":{"interval95":[-.002,hi]}}}}
    return {"schema":"travnr-bank-v1","group":g,"target":t,"customerReady":False,"promotionAllowed":False,"periods":{"TEST":q,"LATER":copy.deepcopy(q)},"beatsReferenceBothPeriods":{"A":hi<0}}
class Tests(unittest.TestCase):
    def all(self,**k):return [report(g,t,**k) for g in GROUPS for t in TARGETS]
    def test_verdict_and_reproducibility(self):
        self.assertTrue(bank(self.all())["beatsReferenceBothTargetsBothPeriods"]["features"]["A"])
        self.assertFalse(bank(self.all(hi=0.0))["beatsReferenceBothTargetsBothPeriods"]["features"]["A"])
        r=self.all();r[0]=report(GROUPS[0],TARGETS[0],brier=.051)
        with self.assertRaises(ValueError):bank(r)
        with self.assertRaises(ValueError):bank(self.all()[:7])
        r=self.all();r[0]["beatsReferenceBothPeriods"]["A"]=False
        with self.assertRaises(ValueError):bank(r)
    def test_x14_refuses_forged_verdict(self):
        cell={"paired":{"CATBOOST_JOINT-minus-CATBOOST_FAA":{"brier":{"interval95":[-.002,.001]}}}}
        r={"schema":"travnr-x14-weather-ablation-v1","actualNativeFits":16,"customerReady":False,"promotionAllowed":False,"leakagePass":True,
           "targets":{t:{"periods":{"TEST":cell,"LATER":cell},"leakage":{"shuffledLabelPass":True,"nearPerfectFeatures":[]}} for t in TARGETS},
           "verdict":{"cells":{f"{t}:{p}":True for t in TARGETS for p in ("TEST","LATER")},"weatherAddsValueSupported":True}}
        with self.assertRaises(ValueError):x14(r)
if __name__=="__main__":unittest.main()
