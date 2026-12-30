import unittest
from pilot_e06_novdec_frozen_catboost_transfer import bounded,match_baseline
class TransferTests(unittest.TestCase):
 def test_probability_bounds(self):
  self.assertEqual(bounded([0,.3,1],3).tolist(),[0,.3,1])
  for x,n in [([0],2),([float("nan")],1),([1.1],1),([[0]],1)]:
   with self.assertRaises(ValueError):bounded(x,n)
 def test_original_parity(self):
  m={"rows":100,"positives":10,"brier":.1,"rocAuc":.7,"averagePrecision":.2,"ece":.03}
  match_baseline(m,m)
  for k,v in [("rows",99),("positives",11),("brier",.11),("ece",float("nan"))]:
   with self.assertRaises(ValueError):match_baseline(dict(m,**{k:v}),m)
if __name__=="__main__":unittest.main()
