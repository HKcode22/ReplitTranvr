import unittest,json,datetime as dt,tempfile
from pathlib import Path
import numpy as np
import pandas as pd
from pilot_spc_issue_delay_models import (decode,value,delayed_value,delayed_vectors,compare_coverage,admitted,run_target,BASE,STRICT,FAA,FIELDS,NAMES)
class DelayTests(unittest.TestCase):
 def test_real_clock_cutoff_and_retained_older_valid_issue(self):
    row={'utc_product_issue':'2026-02-01T18:30:00Z','utc_issue':'2026-02-01T20:00:00Z','utc_expire':'2026-02-02T00:00:00Z','threshold':'SLGT'}
    idx=decode(json.dumps({'outlooks':[row,{**row,'utc_product_issue':'2026-02-01T18:30:01Z','threshold':'HIGH'}]}).encode())[0]
    t=dt.datetime(2026,2,1,22,tzinfo=dt.timezone.utc)
    self.assertEqual(delayed_value(idx,t),[3,1.,1])
    self.assertEqual(value(idx,t)[0],6)
    self.assertTrue(np.isnan(delayed_value(idx,t+dt.timedelta(hours=2))).all())
    self.assertTrue(np.isnan(delayed_value(idx,None)).all())
    self.assertTrue(np.isnan(delayed_value(decode(json.dumps({'outlooks':[{**row,'utc_product_issue':'2026-02-01T18:30:01Z'}]}).encode())[0],t)).all())
    with self.assertRaises(ValueError):delayed_vectors(pd.DataFrame({'date':[],'origin':[],'localMinute':[],'label':[]}),{})
 def test_coverage_subset_and_no_weakening_floor(self):
    masks={k:np.ones(100,dtype=bool) for k in ('train','calibration','development')}
    a=np.tile([3.,1.,2.],(100,1));b=a.copy();b[0]=np.nan
    coverage,changed=compare_coverage(masks,{BASE:a,STRICT:b})
    self.assertEqual(changed['train'],{'changed':1,'lostPositive':1});self.assertEqual(admitted(coverage),[])
    b[0]=[2.,2.,1.];coverage,changed=compare_coverage(masks,{BASE:a,STRICT:b});self.assertEqual(admitted(coverage),[BASE,STRICT])
    a[0]=np.nan
    with self.assertRaises(ValueError):compare_coverage(masks,{BASE:a,STRICT:b})
 def test_native_miniature_four_real_learners(self):
    dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03') for day in range(1,9)],16)
    n=len(dates);rng=np.random.default_rng(42)
    d=pd.DataFrame({'date':dates,'identity':[f'{i+1:064x}' for i in range(n)],'origin':'STL','carrier':'WN','cancellation':np.arange(n,dtype=float)%2})
    base=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},**{k:rng.normal(size=n) for k in (*FAA,*NAMES)}})
    a=np.full((n,3),np.nan);a[::2]=[3,1,2];b=a.copy();b[::4]=[2,2,1]
    with tempfile.TemporaryDirectory() as tmp:
        r=run_target(d,base,{BASE:a,STRICT:b},[BASE,STRICT],'cancellation',Path(tmp)/'target')
        self.assertEqual(r['actualModelFitCount'],4);self.assertEqual({len(v['inputFeatures']) for v in r['models'].values()},{36})
        self.assertFalse(r['originalComparatorReproduced']);self.assertFalse(r['customerReady'])
if __name__=='__main__':unittest.main()
