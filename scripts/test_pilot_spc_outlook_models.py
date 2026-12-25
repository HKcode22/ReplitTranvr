import unittest,tempfile,json,datetime as dt
from pathlib import Path
import numpy as np,pandas as pd
from pilot_spc_outlook_models import decode,value,vectors,run_target,FAA,FIELDS,NAMES,SPC_FIELDS
class SpcTests(unittest.TestCase):
 def test_original_issue_clock_exclusive_expiry_and_no_false_clear(self):
    row={'utc_product_issue':'2026-02-01T17:00:00Z','utc_issue':'2026-02-01T18:00:00Z','utc_expire':'2026-02-02T00:00:00Z','threshold':'SLGT'}
    data=[row,{**row,'threshold':'TSTM'},{**row,'utc_product_issue':'2026-02-01T19:31:00Z','threshold':'HIGH'},
        {**row,'utc_product_issue':'2026-02-01 16:00:00','threshold':'HIGH'}]
    idx,c=decode(json.dumps({'outlooks':data}).encode())
    self.assertEqual(c['retainedDistinctPositiveRows'],3)
    t=dt.datetime(2026,2,1,22,tzinfo=dt.timezone.utc)
    self.assertEqual(value(idx,t),[3,2.5,1])
    self.assertTrue(np.isnan(value(idx,dt.datetime(2026,2,2,0,tzinfo=dt.timezone.utc))).all())
    self.assertTrue(np.isnan(value(idx,None)).all())
    with self.assertRaises(ValueError):vectors(pd.DataFrame({'date':[],'origin':[],'localMinute':[],'outcome':[]}),{})
 def test_actual_miniature_fits(self):
    dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03') for day in range(1,9)],16)
    n=len(dates);rng=np.random.default_rng(42)
    d=pd.DataFrame({'date':dates,'identity':[f'{i+1:064x}' for i in range(n)],'origin':'STL','carrier':'WN','cancellation':np.arange(n,dtype=float)%2})
    x=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},**{k:rng.normal(size=n) for k in (*FAA,*NAMES)}})
    features=np.full((n,3),np.nan);features[::3]=[2,3,1]
    with tempfile.TemporaryDirectory() as tmp:
        r=run_target(d,x,features,'cancellation',Path(tmp)/'target')
        self.assertEqual(r['actualModelFitCount'],4)
        self.assertEqual({len(m['inputFeatures']) for m in r['models'].values()},{33,36})
        self.assertFalse(r['customerReady'])
if __name__=='__main__':unittest.main()
