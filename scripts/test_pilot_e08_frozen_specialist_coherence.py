import unittest
import numpy as np
from pilot_e08_frozen_specialist_coherence import pair,nested,CORRECTIONS,ROUTE
class PairTests(unittest.TestCase):
    def test_fixed_corrections(self):
        c=np.array([0.,.8,.3,1.]);m=np.array([.2,.2,.3,0.])
        self.assertEqual(nested(c,m)["violations"],2)
        for method in CORRECTIONS[1:]:
            a,b=pair(c,m,method)
            self.assertTrue(np.all(a<=b));self.assertEqual(nested(a,b)["violations"],0)
            np.testing.assert_array_equal(a[[0,2]],c[[0,2]])
            np.testing.assert_array_equal(b[[0,2]],m[[0,2]])
        a,b=pair(c,m,"MIDPOINT");np.testing.assert_allclose(a,[0,.5,.3,.5]);np.testing.assert_allclose(b,[.2,.5,.3,.5])
        a,b=pair(c,m,"CAP_CANCEL");np.testing.assert_array_equal(b,m)
        a,b=pair(c,m,"FLOOR_MATERIAL");np.testing.assert_array_equal(a,c)
        self.assertEqual(ROUTE,{"ORIGIN_UNAVAILABLE":"PEER_SPECIALIST","ALL_FAA_UNAVAILABLE":"DROPOUT_FULL"})
    def test_reject_bad_probabilities(self):
        for c,m,k in [([.1],[.2,.3],"MIDPOINT"),([float("nan")],[.1],"MIDPOINT"),([1.1],[.1],"MIDPOINT"),([.1],[.2],"SELECT")]:
            with self.assertRaises(ValueError):pair(c,m,k)
if __name__=="__main__":unittest.main()
