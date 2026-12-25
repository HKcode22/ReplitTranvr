import unittest,tempfile
from pathlib import Path
import numpy as np,pandas as pd
from pilot_plan_quality_indicator_models import indicator_vector,run_target,FAA,FIELDS,NAMES,PLAN_FIELDS
from pilot_faa_plan_conflict_models import plan_conflicts
from pilot_six_hub_faa import original_faa_index
class QualityIndicatorTests(unittest.TestCase):
 def test_cutoff_and_unused_rows(self):
    p=pd.DataFrame([dict(apt='STL',sig='2026-02-01T19:30:00Z',lvl=l,after=0) for l in (1,3)])
    e=pd.DataFrame([dict(apt='STL',fam='GS',kind='on',sig='2026-02-01T14:00:00Z',start='2026-02-01T14:00:00Z',end='2026-02-02T00:00:00Z',avg=20,mx=30,staff=0,wx=1,vol=0)])
    idx,_=original_faa_index(e,p)
    d=pd.DataFrame({'date':['2026-02-01','2026-02-01','2026-04-01'],'origin':'STL','localMinute':[959,960,960]})
    np.testing.assert_equal(indicator_vector(d,idx,plan_conflicts(p)),[0,1,np.nan])
    with self.assertRaises(ValueError):indicator_vector(d.assign(cancellation=1),idx,plan_conflicts(p))
 def test_four_actual_miniature_fits(self):
    dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03') for day in range(1,9)],16)
    n=len(dates);rng=np.random.default_rng(42)
    d=pd.DataFrame({'date':dates,'identity':[f'{i+1:064x}' for i in range(n)],'origin':'STL','carrier':'WN','cancellation':np.arange(n,dtype=float)%2})
    x=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},**{k:rng.normal(size=n) for k in (*FAA,*NAMES)}})
    flag=(np.arange(n)%3==0).astype(float)
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp)
        with self.assertRaises(ValueError):run_target(d,x,flag,'cancellation',root/'bad')
        x.loc[flag==1,PLAN_FIELDS]=np.nan
        r=run_target(d,x,flag,'cancellation',root/'good')
        self.assertEqual(r['actualModelFitCount'],4)
        self.assertEqual({len(m['inputFeatures']) for m in r['models'].values()},{33,34})
        self.assertFalse(r['customerReady'])
if __name__=='__main__':unittest.main()
