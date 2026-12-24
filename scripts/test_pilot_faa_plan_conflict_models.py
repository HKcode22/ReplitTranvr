import unittest,tempfile
from datetime import datetime,timezone
from pathlib import Path
import numpy as np,pandas as pd
from pilot_faa_plan_conflict_models import plan_conflicts,latest_plan_conflicted,corrected_origin,run_target,FAA,FIELDS,NAMES,PLAN_FIELDS
from pilot_six_hub_faa import original_faa_index
class PlanConflictTests(unittest.TestCase):
 def test_same_minute_conflicts_and_future_cutoff(self):
    rows=[dict(apt='STL',sig=s,lvl=l,after=0) for s,l in [
        ('2026-02-01T14:00:00Z',2),('2026-02-01T14:00:00Z',2),
        ('2026-02-01T19:30:00Z',1),('2026-02-01T19:30:00Z',3),
        ('2026-02-01T19:31:00Z',4)]]
    events=pd.DataFrame([dict(apt='STL',fam='GS',kind='on',sig='2026-02-01T14:00:00Z',
        start='2026-02-01T14:00:00Z',end='2026-02-02T00:00:00Z',avg=20,mx=30,staff=0,wx=1,vol=0)])
    p=pd.DataFrame(rows)
    for data in (p,p.iloc[::-1]):
        idx,_=original_faa_index(events,data);c=plan_conflicts(data)
        self.assertEqual(len(c['STL']),1)
        for hour,minute,expected in [(21,59,False),(22,0,True),(22,1,False)]:
            t=datetime(2026,2,1,hour,minute,tzinfo=timezone.utc)
            self.assertEqual(latest_plan_conflicted(idx,c,'STL',t),expected)
        d=pd.DataFrame({'date':['2026-02-01','2026-04-01'],'origin':['STL','STL'],'localMinute':[960,960]})
        source=np.ones((2,len(FAA)));fixed=corrected_origin(d,source,idx,c)
        self.assertTrue(np.isnan(fixed[0,-2:]).all());self.assertEqual(fixed[0,0],1)
        self.assertTrue((fixed[1]==source[1]).all())
        with self.assertRaises(ValueError):corrected_origin(d.assign(cancellation=1),source,idx,c)
 def test_four_actual_miniature_fits(self):
    dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03') for day in range(1,9)],16)
    n=len(dates);rng=np.random.default_rng(42)
    d=pd.DataFrame({'date':dates,'identity':[f'{i+1:064x}' for i in range(n)],'origin':'STL',
        'carrier':'WN','cancellation':np.arange(n,dtype=float)%2})
    x=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},**{k:rng.normal(size=n) for k in (*FAA,*NAMES)}})
    y=x.copy();y.loc[y.index[::2],PLAN_FIELDS]=np.nan
    with tempfile.TemporaryDirectory() as tmp:
        r=run_target(d,x,y,'cancellation',Path(tmp)/'target')
        self.assertEqual(r['actualModelFitCount'],4);self.assertEqual(r['changedRowsByRole']['development'],128)
        self.assertFalse(r['customerReady'])
if __name__=='__main__':unittest.main()
