import unittest,tempfile,json
from datetime import datetime,timezone
from pathlib import Path
import numpy as np,pandas as pd
from pilot_destination_coverage_models import (choose_destinations,expand_vectors,run_target,
    COLUMNS,FIELDS,FAA,WX,VARIANTS,coverage_by_role)
from metar_history_study import parse_observations

class DestinationCoverageTests(unittest.TestCase):
 def test_station_selection_uses_train_schedules_only_and_stable_ties(self):
    d=pd.DataFrame({'date':['2025-01-01']*5+['2026-02-01']*100,
        'dest':['BOS','SEA','BOS','ATL','JFK']+['MIA']*100})
    self.assertEqual(list(choose_destinations(d)),['BOS','JFK','SEA'])
    with self.assertRaises(ValueError):choose_destinations(d.assign(cancellation=0))
 def test_expansion_keeps_original_rows_and_never_uses_future_weather(self):
    d=pd.DataFrame({'date':['2026-02-01']*3,'origin':['STL']*3,
        'dest':['BOS','ORD','ZZZ'],'localMinute':[960]*3})
    raw=b'station,valid,tmpf,dwpf,sknt,vsby,gust\nBOS,2026-02-01 19:00,52,41,12,5,20\nBOS,2026-02-01 21:45,90,60,99,0.2,70\n'
    idx,_=parse_observations(raw,'BOS')
    original=np.full((3,len(COLUMNS)),np.nan,dtype=np.float32);original[1,0]=7
    x,c=expand_vectors(d,original,{('2026-02','BOS'):idx})
    self.assertEqual(x[0,list(COLUMNS).index('wx_sknt')],12)
    self.assertEqual(x[1,0],7);self.assertTrue(np.isnan(x[2]).all())
    self.assertEqual(sum(c.values()),1);self.assertTrue(np.isnan(original[0]).all())
 def test_actual_four_fit_target_contract_and_coverage_before_download(self):
    dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03') for day in range(1,9)],16)
    n=len(dates);rng=np.random.default_rng(42)
    d=pd.DataFrame({'date':dates,'identity':[f'{i+1:064x}' for i in range(n)],
        'origin':'STL','carrier':'WN','cancellation':np.arange(n,dtype=float)%2})
    base=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},
        **{k:rng.normal(size=n) for k in (*FAA,*WX)}})
    old=rng.normal(size=(n,len(COLUMNS)));old[::2]=np.nan
    new=old.copy();new[::4]=rng.normal(size=(len(new[::4]),len(COLUMNS)))
    with tempfile.TemporaryDirectory() as tmp:
        r=run_target(d,base,old,new,'cancellation',Path(tmp)/'target')
        self.assertEqual(r['actualModelFitCount'],4)
        self.assertEqual(r['coverage']['development']['newlyCovered'],64)
        self.assertEqual(sum(x['scheduledRows'] for x in r['destinationSubgroups'].values()),256)
        self.assertEqual(len(r['fixedEnsembles']),2);self.assertFalse(r['customerReady'])
        self.assertEqual(json.loads((Path(tmp)/'target'/'partial-fit-receipts.json').read_text())['actualCompletedFitCount'],4)
if __name__=='__main__':unittest.main()
