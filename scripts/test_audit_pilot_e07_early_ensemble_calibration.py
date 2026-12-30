import unittest
from audit_pilot_e07_early_ensemble_calibration import check_map,check_metrics
class EarlyAuditTests(unittest.TestCase):
 def test_role_and_map(self):
    m=dict(fitOnlyMayJune2025=True,evaluationLabelsUsed=False,firstDate="2025-05-01",lastDate="2025-06-30",knownRows=300,events=100,intercept=.2,platt=[1.,0.])
    check_map(m)
    for k,v in [("lastDate","2025-07-01"),("evaluationLabelsUsed",True),("events",99),("platt",[-1,0])]:
        with self.assertRaises(ValueError):check_map(dict(m,**{k:v}))
 def test_reliability_conservation(self):
    m=dict(rows=100,positives=20,prevalence=.2,brier=.16,rocAuc=.5,averagePrecision=.2,ece=0.,logLoss=.5,reliabilityBins=[dict(bin=2,rows=100,predicted=.2,observed=.2)])
    check_metrics(m,100,20)
    with self.assertRaises(ValueError):check_metrics(dict(m,ece=.1),100,20)
if __name__=="__main__":unittest.main()
