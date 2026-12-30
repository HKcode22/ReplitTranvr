import unittest
from audit_pilot_e06_forward_catboost_archive import compare_metric
class NativeMetricTests(unittest.TestCase):
 def test_matched_metrics(self):
  m={"rows":100,"positives":10,"brier":.1,"rocAuc":.7,"averagePrecision":.2,"ece":.03}
  compare_metric(m,m,100,10)
  for k,v in [("rows",99),("positives",11),("brier",float("nan")),("ece",1.1),("rocAuc",.6)]:
   with self.assertRaises(ValueError):compare_metric(dict(m,**{k:v}),m,100,10)
if __name__=="__main__":unittest.main()
