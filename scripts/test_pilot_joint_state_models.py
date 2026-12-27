import unittest,tempfile
from pathlib import Path
import numpy as np,pandas as pd
from pilot_joint_state_models import joint_labels,joint_calibrator,apply_joint,heads,evaluate,JOINT,FAA,FIELDS,NAMES

class JointTests(unittest.TestCase):
 def test_unknown_nested_and_unused_q2(self):
    d=pd.DataFrame({'date':['2025-01-01']*4+['2026-04-01'],
        'cancellation':[1,0,0,0,1],'material_60':[1,1,0,np.nan,0]})
    q=joint_labels(d)
    np.testing.assert_equal(q[JOINT].to_numpy(),[2,1,0,np.nan,np.nan])
    self.assertTrue(np.isnan(q.cancellation.iloc[3]))
    with self.assertRaises(ValueError):joint_labels(d.assign(material_60=[0,1,0,np.nan,0]))
 def test_joint_calibration_and_coherence(self):
    y=np.tile([0,1,2],40);p=np.tile([.5,.3,.2],(len(y),1))
    c=joint_calibrator(p,y);q=apply_joint(p,c)
    np.testing.assert_allclose(q.sum(axis=1),1)
    self.assertTrue(np.all(heads(q)['material_60']>=heads(q)['cancellation']))
    self.assertFalse(c['developmentLabelsUsed'])
    with self.assertRaises(ValueError):joint_calibrator(p,np.zeros(len(y)))
    with self.assertRaises(ValueError):apply_joint([[.5,.4,.2]],c)
 def test_six_actual_miniature_fits(self):
    dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03') for day in range(1,9)],32)
    n=len(dates);rng=np.random.default_rng(42);k=np.arange(n)%4
    d=pd.DataFrame({'date':dates,'identity':[f'{i+1:064x}' for i in range(n)],
        'origin':'STL','carrier':'WN','cancellation':(k==0).astype(float),'material_60':(k<=1).astype(float)})
    x=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},
        **{k:rng.normal(size=n) for k in (*FAA,*NAMES)}})
    with tempfile.TemporaryDirectory() as tmp:
        r=evaluate(d,x,Path(tmp));self.assertEqual(r['actualModelFitCount'],6)
        self.assertTrue(all(v['JOINT_CALIBRATED']==v['JOINT_RAW']==0 for v in r['nestedProbabilityViolations'].values()))
        self.assertEqual(r['knownRowsByRole']['train'],256);self.assertFalse(r['customerReady'])
if __name__=='__main__':unittest.main()
