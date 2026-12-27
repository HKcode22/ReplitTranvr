import unittest,tempfile,json
from pathlib import Path
from datetime import datetime,timezone
from unittest.mock import patch
import numpy as np
import pandas as pd
from pilot_destination_earlier_models import feature_sets,run_target,VARIANTS,COUNTS,FIELDS,FAA,WX
from pilot_six_hub_methistory import destination_weather,COLUMNS
from metar_history_study import parse_observations

class DestinationEarlierTests(unittest.TestCase):
 def test_destination_cutoff_and_unsupported(self):
  raw=b'station,valid,tmpf,dwpf,sknt,vsby,gust\nLAX,2026-04-01 18:00,52,41,12,5,20\nLAX,2026-04-01 19:45,90,60,99,0.2,70\n'
  idx,_=parse_observations(raw,'LAX')
  dep=datetime(2026,4,1,22,tzinfo=timezone.utc)
  v,reason=destination_weather({('2026-04','LAX'):idx},'2026-04','LAX',dep,120)
  self.assertEqual(v[list(COLUMNS).index('wx_sknt')],12)
  v,reason=destination_weather({},'2026-04','LAX',dep,120)
  self.assertTrue(np.isnan(v).all())
  self.assertEqual(reason,'DESTINATION_SOURCE_UNAVAILABLE')
 def test_exact_columns_unknowns_and_reordered_rows(self):
  base=pd.DataFrame({**{k:['A','B'] for k in FIELDS},**{k:[1.,np.nan] for k in (*FAA,*WX)}})
  earlier=base.copy();earlier.loc[0,FAA[0]]=2.
  dest=np.full((2,18),np.nan);dest[0,0]=3
  sets=feature_sets(base,earlier,dest)
  self.assertEqual(tuple(x.shape[1] for x in sets.values()),COUNTS)
  self.assertEqual(sets[VARIANTS[1]].loc[0,'dest_'+WX[0]],3.)
  self.assertEqual(sets[VARIANTS[2]].loc[0,'t6_'+FAA[0]],2.)
  self.assertTrue(np.isnan(sets[VARIANTS[1]].loc[1,'dest_'+WX[0]]))
  with self.assertRaises(ValueError):feature_sets(base,earlier.iloc[::-1],dest)
  dest[1,0]=np.inf
  with self.assertRaises(ValueError):feature_sets(base,earlier,dest)
 def test_actual_six_fit_target_contract_before_source_download(self):
  dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03') for day in range(1,9)],16)
  n=len(dates);rng=np.random.default_rng(42)
  d=pd.DataFrame({'date':dates,'identity':[f'{i+1:064x}' for i in range(n)],'origin':'STL','carrier':'WN','cancellation':np.arange(n,dtype=float)%2})
  base=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},**{k:rng.normal(size=n) for k in (*FAA,*WX)}})
  dest=rng.normal(size=(n,len(WX)));dest[::3,:]=np.nan
  sets=feature_sets(base,base.copy(),dest)
  with tempfile.TemporaryDirectory() as tmp:
   r=run_target(d,sets,'cancellation',Path(tmp)/'target')
   self.assertEqual(r['actualModelFitCount'],6)
   self.assertEqual(len(r['fixedEnsembles']),3)
   self.assertEqual(sum(x['scheduledRows'] for x in r['destinationCoverageSubgroups'].values()),r['scheduledRowsByRole']['development'])
   self.assertEqual(json.loads((Path(tmp)/'target'/'partial-fit-receipts.json').read_text())['actualCompletedFitCount'],6)
   self.assertFalse(r['customerReady'])
if __name__=='__main__':unittest.main()
