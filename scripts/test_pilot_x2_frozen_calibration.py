import unittest
import numpy as np
from pilot_x2_frozen_calibration import fit_challengers,apply_challengers
class ChallengerTests(unittest.TestCase):
    def fixture(self):
        p=np.linspace(.001,.999,400);y=np.array([0]*200+[1]*200);d=np.array(["2025-05-15"]*400)
        return p,y,d
    def test_maps_monotone_bounded_and_roundtrip(self):
        p,y,d=self.fixture();m=fit_challengers(p,y,d);r=apply_challengers(p,m)
        self.assertEqual(set(r),{"BETA","ISOTONIC"})
        for v in r.values():
            self.assertTrue(np.all(np.diff(v)>=-1e-12));self.assertTrue(np.all((v>=0)&(v<=1)))
        self.assertFalse(m["evaluationLabelsUsed"])
    def test_refuses_later_labels_and_insufficient_support(self):
        p,y,d=self.fixture();d[0]="2025-07-01"
        with self.assertRaises(ValueError):fit_challengers(p,y,d)
        with self.assertRaises(ValueError):fit_challengers(p[:20],y[:20],np.array(["2025-05-15"]*20))
    def test_refuses_corrupt_map(self):
        p,y,d=self.fixture();m=fit_challengers(p,y,d)
        with self.assertRaises(ValueError):apply_challengers(p,{**m,"beta":[-1,1,0]})
        with self.assertRaises(ValueError):apply_challengers(p,{**m,"isotonicX":[0,1],"isotonicY":[1,0]})
        with self.assertRaises(ValueError):apply_challengers(p,{**m,"evaluationLabelsUsed":True})
if __name__=="__main__":unittest.main()
