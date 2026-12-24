import unittest,tempfile
from pathlib import Path
from datetime import datetime,timezone,timedelta
import numpy as np,pandas as pd
from pilot_faa_network_models import network_features,build_vectors,run_target,NAMES,FAA,FIELDS,HUBS
from pilot_six_hub_faa import original_faa_index

class FaaNetworkTests(unittest.TestCase):
 def fixture(self):
    def ev(apt,fam,clock,kind='on'):
        return dict(apt=apt,fam=fam,kind=kind,sig=clock,start='2026-02-01T10:00:00Z',
          end='2026-02-02T03:00:00Z',avg=20,mx=30,staff=0,wx=1,vol=0)
    rows=[ev('STL','GS','2026-02-01T18:00:00Z'),
      ev('ORD','GS','2026-02-01T19:30:00Z'),ev('ORD','GS','2026-02-01T19:30:00Z'),
      ev('ATL','GDP','2026-02-01T19:31:00Z'),
      ev('DEN','GDP','2026-02-01T18:00:00Z'),ev('DEN','GDP','2026-02-01T18:00:00Z','cnx')]
    pl=pd.DataFrame([dict(apt='STL',sig='2026-02-01T17:00:00Z',lvl=2,after=0)])
    return original_faa_index(pd.DataFrame(rows),pl)[0]
 def test_exact_cutoff_origin_exclusion_deduplication_and_conflict(self):
    idx=self.fixture();clock=datetime(2026,2,1,22,tzinfo=timezone.utc)
    v,status=network_features(idx,'STL',clock)
    x=dict(zip(NAMES,v))
    self.assertEqual(status,'RETAINED_PEER_NOTICE_PROXY_ONLY')
    self.assertEqual(x['net_faa_peer_hubs_with_retained_notice24'],1)
    self.assertEqual(x['net_faa_peer_hubs_quarantined24'],1)
    self.assertEqual(x['net_faa_retained_notices24'],1)
    self.assertEqual(x['net_faa_retained_gs24'],1)
    self.assertEqual(x['net_faa_retained_gdp24'],0)
    self.assertEqual(x['net_faa_latest_notice_age_hours'],0)
    later,_=network_features(idx,'STL',clock+timedelta(minutes=1))
    self.assertEqual(later[NAMES.index('net_faa_retained_gdp24')],1)
 def test_missing_is_unknown_and_q2_not_joined(self):
    idx=self.fixture();v,s=network_features(idx,'STL',datetime(2026,1,1,22,tzinfo=timezone.utc))
    self.assertEqual(v[:2],[0.,0.]);self.assertTrue(np.isnan(v[2:]).all())
    self.assertTrue(np.isnan(network_features(idx,'STL',None)[0]).all())
    d=pd.DataFrame({'date':['2026-02-01','2026-04-01'],'origin':['STL','STL'],'localMinute':[960,960]})
    a,b,status=build_vectors(d,idx)
    self.assertEqual(b[0,0],1);self.assertTrue(np.isnan(b[1]).all())
    self.assertEqual(status['UNUSED_Q2_SOURCE_ROWS'],1)
    with self.assertRaises(ValueError):build_vectors(d.assign(cancellation=0),idx)
 def test_actual_four_fit_fixture_and_matched_denominators(self):
    dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03') for day in range(1,9)],16)
    n=len(dates);rng=np.random.default_rng(42)
    d=pd.DataFrame({'date':dates,'identity':[f'{i+1:064x}' for i in range(n)],
        'origin':'STL','carrier':'WN','cancellation':np.arange(n,dtype=float)%2})
    base=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},
        **{k:rng.normal(size=n) for k in FAA}})
    network=rng.normal(size=(n,len(NAMES)));network[:,0]=1;network[:,1]=0
    network[::2,0]=0;network[::2,2:]=np.nan
    with tempfile.TemporaryDirectory() as tmp:
        r=run_target(d,base,network,'cancellation',Path(tmp)/'target')
        self.assertEqual(r['actualModelFitCount'],4)
        self.assertEqual(r['peerCoverageByRole']['development']['anyRetainedPeerNotice'],128)
        self.assertEqual(sum(x['scheduledRows'] for x in r['peerCoverageSubgroups'].values()),256)
        self.assertEqual(len(r['fixedEnsembles']),2)
        self.assertFalse(r['customerReady'])
if __name__=='__main__':unittest.main()
