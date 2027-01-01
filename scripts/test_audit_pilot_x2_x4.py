import unittest
from audit_pilot_x2_x4 import check_map,curve
class AuditTests(unittest.TestCase):
    def test_bad_map(self):
        prior={"knownRows":400,"events":200,"firstDate":"2025-05-01","lastDate":"2025-06-30"}
        m={"beta":[1,1,0],"isotonicX":[0,1],"isotonicY":[0,1],"calibrationRows":400,"calibrationEvents":200,"firstDate":"2025-05-01","lastDate":"2025-06-30","evaluationLabelsUsed":False}
        check_map(m,prior)
        for bad in [{"beta":[-1,1,0]},{"isotonicY":[1,0]},{"calibrationEvents":201},{"evaluationLabelsUsed":True}]:
            with self.assertRaises(ValueError):check_map({**m,**bad},prior)
    def test_threshold_reselection_refused(self):
        q={"status":"EXPOSED_HISTORICAL_DESCRIPTIVE_ONLY","fixedDisagreementThresholds":[1.,.2,.1,.05,.02],"scoresAreFixedMean":True,"sourceMasksAreHypothetical":True,"thresholdSelectedUsingLabels":True,"customerReady":False,"promotionAllowed":False}
        with self.assertRaises(ValueError):curve(q,{},10,2,10)
if __name__=="__main__":unittest.main()
