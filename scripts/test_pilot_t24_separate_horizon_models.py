import unittest,datetime as dt,tempfile,json
from pathlib import Path
import numpy as np
import pandas as pd
from pilot_t24_separate_horizon_models import (t24_spc_value,t24_airport_features,t24_network_features,
    t24_plan_conflicted,build_t24,run_target,BASE,CHALLENGER,FAA,FIELDS,NAMES,SPC_FIELDS,HUBS)
from pilot_spc_outlook_models import value,decode

class T1440Tests(unittest.TestCase):
 def test_distinct_clock_same_departure_validity(self):
    row={'utc_product_issue':'2026-01-31T21:30:00Z','utc_issue':'2026-02-01T21:30:00Z','utc_expire':'2026-02-01T22:30:00Z','threshold':'SLGT'}
    idx=decode(json.dumps({'outlooks':[row,{**row,'utc_product_issue':'2026-01-31T21:30:01Z','threshold':'HIGH'}]}).encode())[0]
    t=dt.datetime(2026,2,1,22,tzinfo=dt.timezone.utc)
    self.assertGreater(value(idx,t)[0],t24_spc_value(idx,t)[0])
    self.assertEqual(t24_spc_value(idx,t),[3,0.,1])
    self.assertTrue(np.isnan(t24_spc_value(idx,t-dt.timedelta(seconds=1))).all())
    self.assertTrue(np.isnan(t24_spc_value(idx,t+dt.timedelta(hours=2))).all())
    self.assertTrue(np.isnan(t24_spc_value(idx,None)).all())
 def test_faa_cutoff_and_same_service_validity(self):
    t=dt.datetime(2026,2,1,22,tzinfo=dt.timezone.utc);cut=t.timestamp()-88200
    e={'family':'GS','kind':'on','issue':cut,'start':t.timestamp()-60,'end':t.timestamp()+60,'avg':12.,'wx':1.,'staff':0.}
    index={a:{'events':[],'issueTimes':[],'plans':[],'planTimes':[],'ambiguousSourceMinutes':[]} for a in HUBS}
    index['STL'].update(events=[e],issueTimes=[cut],plans=[{'issue':cut,'level':2.}],planTimes=[cut])
    index['ORD'].update(events=[e,{**e,'issue':cut+1}],issueTimes=[cut,cut+1])
    origin,_=t24_airport_features(index,'STL',t)
    self.assertEqual(origin[0],1);self.assertEqual(origin[7],1);self.assertEqual(origin[10],2)
    net,_=t24_network_features(index,'STL',t);self.assertEqual(net[2],1)
    self.assertTrue(t24_plan_conflicted(index,{a:[cut] for a in HUBS},'STL',t))
    index['STL']['ambiguousSourceMinutes']=[cut]
    self.assertTrue(np.isnan(t24_airport_features(index,'STL',t)[0]).all())
    with self.assertRaises(ValueError):build_t24(pd.DataFrame({'date':[],'origin':[],'localMinute':[],'label':[]}),{}, {}, {})
 def test_native_miniature_separate_horizon_fits(self):
    dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03') for day in range(1,9)],16)
    n=len(dates);rng=np.random.default_rng(42)
    d=pd.DataFrame({'date':dates,'identity':[f'{i+1:064x}' for i in range(n)],'origin':'STL','carrier':'WN','cancellation':np.arange(n,dtype=float)%2})
    base=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},**{k:rng.normal(size=n) for k in (*FAA,*NAMES)},**{k:np.ones(n) for k in SPC_FIELDS}})
    newer=base.copy();newer[SPC_FIELDS[0]]=2.
    with tempfile.TemporaryDirectory() as tmp:
        r=run_target(d,{BASE:base,CHALLENGER:newer},'cancellation',Path(tmp)/'target')
        self.assertEqual(r['actualModelFitCount'],4);self.assertEqual({len(v['inputFeatures']) for v in r['models'].values()},{36})
        self.assertFalse(r['originalComparatorReproduced']);self.assertFalse(r['customerReady'])
if __name__=='__main__':unittest.main()
