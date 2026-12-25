import unittest,tempfile
from pathlib import Path
import numpy as np
import pandas as pd
from pilot_t24_faa_group_ablation import source_gate,run_target,BASE,CHALLENGER,FIELDS,FAA,NAMES

class T24FaaGroupTests(unittest.TestCase):
 def test_independent_group_gate(self):
    n=360
    a=np.zeros((n,len(FAA)));b=np.zeros((n,len(NAMES)))
    masks={k:(np.arange(n)//120==i) for i,k in enumerate(('train','calibration','development'))}
    a[:,0]=1;a[::2,0]=2
    census,ok=source_gate(a,b,masks)
    self.assertFalse(ok);self.assertEqual(census['origin']['train']['positiveNoticeRows'],120)
    self.assertEqual(census['peer']['train']['positiveNoticeRows'],0)
    b[:,0]=1;b[::2,0]=3
    self.assertTrue(source_gate(a,b,masks)[1])
    b[240:,0]=0
    self.assertFalse(source_gate(a,b,masks)[1])
 def test_native_miniature_group_fits(self):
    dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03') for day in range(1,9)],16)
    n=len(dates);rng=np.random.default_rng(42)
    d=pd.DataFrame({'date':dates,'identity':[f'{i+1:064x}' for i in range(n)],'origin':'STL','carrier':'WN','cancellation':np.arange(n,dtype=float)%2})
    static=pd.DataFrame({k:['A','B']*(n//2) for k in FIELDS})
    a=pd.concat([static,pd.DataFrame({k:rng.normal(size=n) for k in FAA})],axis=1)
    b=pd.concat([static,pd.DataFrame({k:rng.normal(size=n) for k in NAMES})],axis=1)
    with tempfile.TemporaryDirectory() as tmp:
        r=run_target(d,{BASE:a,CHALLENGER:b},'cancellation',Path(tmp)/'target')
        self.assertEqual(r['actualModelFitCount'],4)
        self.assertEqual({len(v['inputFeatures']) for v in r['models'].values()},{len(FIELDS)+len(FAA),len(FIELDS)+len(NAMES)})
        self.assertFalse(r['customerReady'])
if __name__=='__main__':unittest.main()
