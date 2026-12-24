import unittest,tempfile
from pathlib import Path
from datetime import datetime,timezone
import numpy as np,pandas as pd
from pilot_origin_taf_models import read_source,taf_features,vectors,run_target,TAF_NAMES,FAA,FIELDS,NAMES
from test_iem_taf_asof_candidates import data,row

class OriginTafTests(unittest.TestCase):
 def test_cutoff_expired_overlay_and_observation(self):
    issue='2026-02-01 15:00';end='2026-02-02 02:00'
    dep=datetime(2026,2,1,22,tzinfo=timezone.utc)
    good=row(issue,issue,end=end)
    future=row('2026-02-01 20:00','2026-02-01 20:00',end=end,wind='100')
    g,idx,_=read_source(data(good+future),'STL')
    v,s=taf_features(g,idx,'STL',dep)
    self.assertEqual(s,'BOUNDED_FORECAST_PROXY_ONLY');self.assertEqual(v[0],6)
    for bad in (row(issue,issue,'Observation',end=end),
                row(issue,issue,end='2026-02-01 22:00'),
                good+row(issue,'2026-02-01 21:00','Temporary',end=end)):
        g,i,_=read_source(data(bad),'STL')
        self.assertTrue(np.isnan(taf_features(g,i,'STL',dep)[0]).all())
    g,i,audit=read_source(data(row(issue,issue,end='bogus')),'STL')
    self.assertEqual(audit['invalid'],{'INVALID_SEGMENT_END':1})
    self.assertEqual(taf_features(g,i,'STL',dep)[1],'LATEST_ARCHIVE_ISSUE_QUARANTINED')
    with self.assertRaises(ValueError):read_source(data(good),'ORD')
 def test_bad_newer_issue_never_rescues_old_forecast(self):
    old=row('2026-02-01 12:00','2026-02-01 12:00',end='2026-02-02 02:00')
    new=row('2026-02-01 15:00','2026-02-01 15:00',end='2026-02-02 02:00')
    bad=row('2026-02-01 15:00','2026-02-01 17:00',end='bogus')
    g,i,r=read_source(data(old+new+bad),'STL')
    self.assertEqual(r['quarantinedIssueMinutes'],1);self.assertEqual(r['admittedRows'],1)
    self.assertEqual(taf_features(g,i,'STL',datetime(2026,2,1,16,tzinfo=timezone.utc))[1],
        'BOUNDED_FORECAST_PROXY_ONLY')
    self.assertEqual(taf_features(g,i,'STL',datetime(2026,2,1,22,tzinfo=timezone.utc))[1],
        'LATEST_ARCHIVE_ISSUE_QUARANTINED')
    g,i,r=read_source(data(old+new.replace('2026-02-01 15:00','malformed',1)),'STL')
    self.assertTrue(r['stationMonthQuarantined']);self.assertEqual(r['admittedRows'],0)
    self.assertTrue(np.isnan(taf_features(g,i,'STL',datetime(2026,2,1,22,tzinfo=timezone.utc))[0]).all())
 def test_schedule_only_roles(self):
    issue='2026-02-01 15:00';g,i,_=read_source(data(row(issue,issue,end='2026-02-02 02:00')),'STL')
    d=pd.DataFrame({'date':['2026-02-01','2026-04-01'],'origin':['STL','STL'],'localMinute':[960,960]})
    v,s=vectors(d,{('2026-02','STL'):(g,i)})
    self.assertEqual(v[0,0],6);self.assertTrue(np.isnan(v[1]).all())
    self.assertEqual(s['UNUSED_Q2_SOURCE_ROWS'],1)
    with self.assertRaises(ValueError):vectors(d.assign(cancellation=1),{})
 def test_four_actual_miniature_fits(self):
    dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03') for day in range(1,9)],16)
    n=len(dates);rng=np.random.default_rng(42)
    d=pd.DataFrame({'date':dates,'identity':[f'{i+1:064x}' for i in range(n)],
        'origin':'STL','carrier':'WN','cancellation':np.arange(n,dtype=float)%2})
    base=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},
        **{k:rng.normal(size=n) for k in (*FAA,*NAMES)}})
    taf=rng.normal(size=(n,len(TAF_NAMES)));taf[::2,:]=np.nan
    with tempfile.TemporaryDirectory() as tmp:
        r=run_target(d,base,taf,'cancellation',Path(tmp)/'target')
        self.assertEqual(r['actualModelFitCount'],4)
        self.assertEqual(r['tafCoverageByRole']['development']['boundedForecast'],128)
        self.assertEqual(sorted(len(m['inputFeatures']) for m in r['models'].values()),[33,33,39,39])
        self.assertFalse(r['customerReady'])
if __name__=='__main__':unittest.main()
