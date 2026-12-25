import unittest
import numpy as np,pandas as pd
from pilot_corrected_joint_state_models import corrected_counts
class CorrectedJointTests(unittest.TestCase):
 def test_only_declared_roles_count(self):
    d=pd.DataFrame({'date':['2025-01-01','2026-01-01','2026-02-01','2026-04-01'],'origin':'STL','localMinute':60})
    old=np.ones((4,2));fixed=old.copy();fixed[:3,0]=np.nan
    self.assertEqual(corrected_counts(d,old,fixed),{'train':1,'calibration':1,'development':1})
    with self.assertRaises(ValueError):corrected_counts(d.assign(cancellation=0),old,fixed)
    fixed[3,0]=np.nan
    with self.assertRaises(ValueError):corrected_counts(d,old,fixed)
if __name__=='__main__':unittest.main()
