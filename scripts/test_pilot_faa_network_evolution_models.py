import unittest,tempfile
from pathlib import Path
from datetime import datetime,timezone
import numpy as np,pandas as pd
from pilot_faa_network_evolution_models import change_vectors,earlier_network_vectors,run_target,NAMES,CHANGE_NAMES,FAA,FIELDS
from pilot_faa_network_models import build_vectors
from pilot_six_hub_faa import original_faa_index

class NetworkEvolutionTests(unittest.TestCase):
 def test_actual_earlier_cutoff_and_missing_deltas(self):
    def ev(apt,clock):
        return dict(apt=apt,fam='GS',kind='on',sig=clock,start='2026-02-01T10:00:00Z',
            end='2026-02-02T03:00:00Z',avg=20,mx=30,staff=0,wx=1,vol=0)
    rows=[ev('ORD','2026-02-01T15:30:00Z'),ev('ORD','2026-02-01T15:31:00Z'),
          ev('ORD','2026-02-01T19:31:00Z'),ev('STL','2026-02-01T15:00:00Z')]
    plans=pd.DataFrame([dict(apt='STL',sig='2026-02-01T14:00:00Z',lvl=2,after=0)])
    index,_=original_faa_index(pd.DataFrame(rows),plans)
    d=pd.DataFrame({'date':['2026-02-01','2026-04-01'],'origin':['STL','STL'],'localMinute':[960,960]})
    _,now,_=build_vectors(d,index)
    old,status=earlier_network_vectors(d,index)
    delta=change_vectors(now,old)
    i=NAMES.index('net_faa_retained_notices24')
    self.assertEqual(now[0,i],2);self.assertEqual(old[0,i],1);self.assertEqual(delta[0,i],1)
    self.assertTrue(np.isnan(delta[1]).all());self.assertEqual(status['UNUSED_Q2_SOURCE_ROWS'],1)
    missing=old.copy();missing[0,i]=np.nan
    self.assertTrue(np.isnan(change_vectors(now,missing)[0,i]))
    with self.assertRaises(ValueError):earlier_network_vectors(d.assign(cancellation=0),index)
    with self.assertRaises(ValueError):change_vectors(now,old[:1])
 def test_actual_four_fit_fixture_preserves_matched_populations(self):
    dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03') for day in range(1,9)],16)
    n=len(dates);rng=np.random.default_rng(42)
    d=pd.DataFrame({'date':dates,'identity':[f'{i+1:064x}' for i in range(n)],
        'origin':'STL','carrier':'WN','cancellation':np.arange(n,dtype=float)%2})
    base=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},
        **{k:rng.normal(size=n) for k in (*FAA,*NAMES)}})
    delta=rng.normal(size=(n,len(CHANGE_NAMES)));delta[::2,2:]=np.nan
    with tempfile.TemporaryDirectory() as tmp:
        r=run_target(d,base,delta,'cancellation',Path(tmp)/'target')
        self.assertEqual(r['actualModelFitCount'],4)
        self.assertEqual(r['evolutionCoverageByRole']['development']['pairedNoticeCounts'],128)
        self.assertEqual(sum(x['scheduledRows'] for x in r['evolutionCoverageSubgroups'].values()),256)
        self.assertEqual(len(r['fixedEnsembles']),2)
        self.assertEqual(sorted(len(m['inputFeatures']) for m in r['models'].values()),[33,33,45,45])
        self.assertFalse(r['customerReady'])
if __name__=='__main__':unittest.main()
