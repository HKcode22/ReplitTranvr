import unittest,json,datetime as dt,tempfile
from pathlib import Path
import numpy as np
import pandas as pd
from pilot_spc_context_models import (decode,context_at,context_vectors,feature_presence,select_variants,
    run_target,BASE,DEST,PEER,FAA,FIELDS,NAMES)
class ContextTests(unittest.TestCase):
 def test_cutoff_route_and_origin_exclusion(self):
    row={'utc_product_issue':'2026-02-01T17:00:00Z','utc_issue':'2026-02-01T18:00:00Z','utc_expire':'2026-02-02T00:00:00Z','threshold':'SLGT'}
    index=lambda rows:decode(json.dumps({'outlooks':rows}).encode())[0]
    idx={'STL':index([{**row,'threshold':'HIGH'}]),'ORD':index([row,{**row,'threshold':'HIGH','utc_product_issue':'2026-02-01T19:31:00Z'}]),
      'DFW':index([{**row,'threshold':'MRGL','utc_product_issue':'2026-02-01T18:00:00Z'}]),'LAX':index([])}
    t=dt.datetime(2026,2,1,22,tzinfo=dt.timezone.utc)
    route,peer=context_at(idx,'STL','ORD',t)
    self.assertEqual(route,[3,2.5,1]);self.assertEqual(peer,[2.,3,1.5])
    route,peer=context_at(idx,'STL','BOS',t)
    self.assertTrue(np.isnan(route).all());self.assertEqual(peer,[2.,3,1.5])
    self.assertTrue(all(np.isnan(v).all() for v in context_at(idx,'STL','ORD',None)))
    self.assertTrue(all(np.isnan(v).all() for v in context_at(idx,'STL','ORD',dt.datetime(2026,2,2,0,tzinfo=dt.timezone.utc))))
    with self.assertRaises(ValueError):context_at(idx,'STL','STL',t)
    with self.assertRaises(ValueError):context_vectors(pd.DataFrame({'date':[],'origin':[],'dest':[],'localMinute':[],'outcome':[]}),idx)
 def test_role_coverage_is_independent_and_never_imputes_missing(self):
    yes={'train':100,'calibration':100,'development':100}
    no={**yes,'calibration':99}
    self.assertEqual(select_variants({BASE:yes,DEST:no,PEER:yes}),[BASE,PEER])
    self.assertEqual(select_variants({BASE:no,DEST:yes,PEER:yes}),[])
    self.assertEqual(select_variants({BASE:yes,DEST:no,PEER:no}),[BASE])
    self.assertEqual(feature_presence(np.array([[np.nan]*3,[1.,2.,3.]]),2).tolist(),[False,True])
    with self.assertRaises(ValueError):feature_presence(np.array([[1.,np.nan,3.]]),1)
 def test_actual_miniature_six_model_fits_and_artifact_receipts(self):
    dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03') for day in range(1,9)],16)
    n=len(dates);rng=np.random.default_rng(42)
    d=pd.DataFrame({'date':dates,'identity':[f'{i+1:064x}' for i in range(n)],'origin':'STL','carrier':'WN','cancellation':np.arange(n,dtype=float)%2})
    base=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},**{k:rng.normal(size=n) for k in (*FAA,*NAMES)}})
    features={k:np.full((n,3),np.nan) for k in (BASE,DEST,PEER)}
    features[BASE][::3]=[2,3,1];features[DEST][::4]=[3,1,1];features[PEER][::2]=[2,3,2]
    with tempfile.TemporaryDirectory() as tmp:
        r=run_target(d,base,features,[BASE,DEST,PEER],'cancellation',Path(tmp)/'target')
        self.assertEqual(r['actualModelFitCount'],6)
        self.assertEqual({len(m['inputFeatures']) for m in r['models'].values()},{36,39})
        self.assertFalse(r['customerReady'])
if __name__=='__main__':unittest.main()
