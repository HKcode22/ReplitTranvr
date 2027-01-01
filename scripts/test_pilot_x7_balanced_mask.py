import unittest
import numpy as np,pandas as pd
from pilot_x7_balanced_mask import augment,FIELDS,FAA,NET_FAA,SCENARIOS
class AugmentTests(unittest.TestCase):
    def test_views_and_weights(self):
        x=pd.DataFrame({**{k:["a","b","c"] for k in FIELDS},**{k:[1.,2.,3.] for k in list(FAA)+list(NET_FAA)}})
        q,y,w=augment(x,np.array([True,False,True]),np.array([0,1]))
        self.assertEqual(len(q),8);self.assertEqual(y.tolist(),[0,1]*4);self.assertEqual(w.sum(),2)
        self.assertEqual(q[list(FAA)].notna().any(axis=1).tolist(),[True,True,False,False,True,True,False,False])
        self.assertEqual(q[list(NET_FAA)].notna().any(axis=1).tolist(),[True,True,True,True,False,False,False,False])
        self.assertEqual(q[FIELDS[0]].tolist(),["a","c"]*4)
        with self.assertRaises(ValueError):augment(x,np.ones(3,dtype=bool),np.array([0,1]))
if __name__=="__main__":unittest.main()
