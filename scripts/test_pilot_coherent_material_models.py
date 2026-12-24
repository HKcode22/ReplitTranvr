import unittest,tempfile
from pathlib import Path
import numpy as np,pandas as pd
from pilot_coherent_material_models import prepare,compose,evaluate,CONDITIONAL,FAA,FIELDS,NAMES

class CoherentTests(unittest.TestCase):
 def test_conditional_and_unknown(self):
    d=pd.DataFrame({'date':['2025-01-01']*4+['2026-04-01'],
        'cancellation':[1,0,0,np.nan,1],'material_60':[1,1,np.nan,np.nan,0]})
    x=prepare(d)[CONDITIONAL].to_numpy()
    self.assertTrue(np.isnan(x[[0,2,3,4]]).all());self.assertEqual(x[1],1)
    with self.assertRaises(ValueError):prepare(d.assign(material_60=[0,1,np.nan,np.nan,0]))
    with self.assertRaises(ValueError):prepare(d.assign(material_60=[1,1,np.nan,0,0]))
 def test_coherent_bounds_and_malformed(self):
    np.testing.assert_allclose(compose([0,.2,1],[.5,.5,0]),[.5,.6,1])
    for c,p in [([.1],[np.nan]),([.1],[1.1]),([.1,.2],[.3]),([[.1]],[[.2]])]:
        with self.assertRaises(ValueError):compose(c,p)
 def test_six_actual_miniature_fits(self):
    dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03') for day in range(1,9)],32)
    n=len(dates);rng=np.random.default_rng(42);k=np.arange(n)%4
    d=pd.DataFrame({'date':dates,'identity':[f'{i+1:064x}' for i in range(n)],
        'origin':'STL','carrier':'WN','cancellation':(k==0).astype(float),
        'material_60':(k<=1).astype(float)})
    x=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},
        **{k:rng.normal(size=n) for k in (*FAA,*NAMES)}})
    with tempfile.TemporaryDirectory() as tmp:
        r=evaluate(d,x,Path(tmp))
        self.assertEqual(r['actualModelFitCount'],6)
        self.assertEqual(r['knownRowsByTargetRole'][CONDITIONAL]['train'],192)
        self.assertTrue(all(v['composedBelowCancelCount']==0 for v in r['comparisons'].values()))
        self.assertFalse(r['customerReady'])
if __name__=='__main__':unittest.main()
