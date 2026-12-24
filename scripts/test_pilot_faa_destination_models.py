import unittest,tempfile
from pathlib import Path
from datetime import datetime,timezone
import numpy as np,pandas as pd
from pilot_faa_destination_models import destination_features,destination_vectors,run_target,DEST_NAMES,FAA,FIELDS,NAMES
from pilot_six_hub_faa import original_faa_index

class DestinationFaaTests(unittest.TestCase):
 def test_route_cutoff_conflict_and_unknown(self):
    def ev(apt,clock,kind='on'):
        return dict(apt=apt,fam='GS',kind=kind,sig=clock,start='2026-02-01T10:00:00Z',
          end='2026-02-02T03:00:00Z',avg=20,mx=30,staff=0,wx=1,vol=0)
    rows=[ev('ORD','2026-02-01T19:30:00Z'),ev('ORD','2026-02-01T19:30:00Z'),
      ev('ORD','2026-02-01T19:31:00Z'),ev('STL','2026-02-01T18:00:00Z'),
      ev('DEN','2026-02-01T18:00:00Z'),ev('DEN','2026-02-01T18:00:00Z','cnx')]
    pl=pd.DataFrame([dict(apt='STL',sig='2026-02-01T17:00:00Z',lvl=2,after=0)])
    idx,_=original_faa_index(pd.DataFrame(rows),pl)
    t=datetime(2026,2,1,22,tzinfo=timezone.utc)
    x,s=destination_features(idx,'STL','ORD',t)
    self.assertEqual(x,[1,1,0,0,1,0,0,1])
    self.assertEqual(s,'RETAINED_DESTINATION_NOTICE_PROXY_ONLY')
    for apt in ('DEN','BOS','STL','ATL'):
        self.assertTrue(np.isnan(destination_features(idx,'STL',apt,t)[0]).all())
    d=pd.DataFrame({'date':['2026-02-01','2026-04-01'],'origin':['STL','STL'],'dest':['ORD','ORD'],'localMinute':[960,960]})
    v,states=destination_vectors(d,idx)
    self.assertEqual(v[0,0],1);self.assertTrue(np.isnan(v[1]).all())
    self.assertEqual(states['UNUSED_Q2_SOURCE_ROWS'],1)
    with self.assertRaises(ValueError):destination_vectors(d.assign(cancellation=0),idx)
 def test_four_actual_miniature_fits(self):
    dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03') for day in range(1,9)],16)
    n=len(dates);rng=np.random.default_rng(42)
    d=pd.DataFrame({'date':dates,'identity':[f'{i+1:064x}' for i in range(n)],
        'origin':'STL','carrier':'WN','cancellation':np.arange(n,dtype=float)%2})
    base=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},
        **{k:rng.normal(size=n) for k in (*FAA,*NAMES)}})
    dest=rng.normal(size=(n,len(DEST_NAMES)));dest[::2,:]=np.nan
    with tempfile.TemporaryDirectory() as tmp:
        r=run_target(d,base,dest,'cancellation',Path(tmp)/'target')
        self.assertEqual(r['actualModelFitCount'],4)
        self.assertEqual(r['destinationCoverageByRole']['development']['retainedDestinationNotice'],128)
        self.assertEqual(sorted(len(m['inputFeatures']) for m in r['models'].values()),[33,33,41,41])
        self.assertEqual(sum(x['scheduledRows'] for x in r['destinationCoverageSubgroups'].values()),256)
        self.assertFalse(r['customerReady'])
if __name__=='__main__':unittest.main()
