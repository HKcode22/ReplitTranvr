import unittest,json,tempfile,io
from unittest.mock import patch
from contextlib import redirect_stdout
from types import SimpleNamespace
from pathlib import Path
import numpy as np
import pandas as pd
from pilot_joint_event_weighting import run,sha,FIELDS,FAA,WX,POSITIVE_WEIGHTS,INCUMBENTS,january_temporal_calibration_guard,JANUARY_GUARD_MARGIN
class TestJointEventWeighting(unittest.TestCase):
 def test_full_parallel_eight_fit_report_contract_before_expensive_sources(self):
    # Generated source-free fixture only. Both real learners fit; no real
    # flight outcomes, source coverage or accuracy claim is represented.
    dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03','2026-04') for day in range(1,9)],16)
    n=len(dates); rng=np.random.default_rng(42)
    d=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},'date':dates,
       'identity':[f'{i+1:064x}' for i in range(n)],
       'cancellation':np.arange(n,dtype=float)%2,
       'material_60':np.arange(n,dtype=float)%3!=0})
    d['material_60']=d['material_60'].astype(float)
    d.loc[d.date.eq('2026-02-01').idxmax(),'material_60']=np.nan
    d['origin']='STL';d['carrier']='WN'
    with tempfile.TemporaryDirectory() as tmp:
        p=Path(tmp); faa=p/'faa'; metar=p/'metar';faa.mkdir();metar.mkdir()
        fp=faa/'faa-original-bts-source-private.npz';wp=metar/'source-weather-private.npz'
        for path,k in ((fp,len(FAA)),(wp,len(WX))):
            a=rng.normal(size=(n,k)).astype(np.float32)
            b=rng.normal(size=(n,k)).astype(np.float32)
            a[0,0]=np.nan;b[0,0]=np.nan
            np.savez(path,**{'120':a,'360':b})
        (faa/'faa-feature-audit.json').write_text(json.dumps({'sourcePrivateVectorSha256':sha(fp)}))
        (metar/'source-feature-audit.json').write_text(json.dumps({'privateInRunnerWeatherVectorsSha256':sha(wp)}))
        args=SimpleNamespace(cohort=p/'unused-fixture',faa=faa,metar=metar,out=p/'results')
        with patch('pilot_joint_event_weighting.cohort',return_value=(d,{})),patch('pilot_joint_event_weighting.qualify',return_value='fixture-only'),redirect_stdout(io.StringIO()):
            run(args)
        r=json.loads((args.out/'report.json').read_text())
        self.assertEqual(r['actualModelFitCount'],8)
        self.assertEqual(r['sourceCohortSha256'],'fixture-only')
        self.assertFalse(r['q2OutcomesUsedForFitOrEvaluation'])
        self.assertEqual(r['parallelTargetProcesses'],2)
        self.assertEqual(r['fixedPositiveWeights'],{'cancellation':4.0,'material_60':2.0})
        self.assertFalse(r['selectionOnDevelopment'])
        for target in ('cancellation','material_60'):
            self.assertEqual(json.loads((args.out/target/'partial-fit-receipts.json').read_text())['actualCompletedFitCount'],4)
        for name,q in r['targets'].items():
            self.assertEqual(q['scheduledRowsByRole'],{'train':128,'calibration':128,'development':256})
            self.assertEqual(len(q['models']),4);self.assertEqual(len(q['fixedEnsembles']),2)
            for key,item in q['models'].items():
                self.assertEqual(item['fitRows'],128)
                self.assertEqual(item['positiveWeight'],POSITIVE_WEIGHTS[name] if key.endswith('EVENT_WEIGHTED') else 1.0)
                self.assertTrue(item['weightAppliedToTrainingOnly'])
                self.assertEqual(len(item['inputFeatures']),39)
                g=item['januaryTemporalGuard'];self.assertIn(g['selectedMethod'],('RAW','EARLY_JAN_INTERCEPT'))
                self.assertFalse(g['developmentOutcomesUsedForSelection'])
                self.assertEqual(g['marginFixedBeforeDevelopment'],JANUARY_GUARD_MARGIN)
                self.assertEqual(item['developmentEarlyGuarded']['rows'],256 if name=='cancellation' else 255)
            self.assertEqual(q['predeclaredIncumbent'],INCUMBENTS[name])
            self.assertEqual(len(q['weightedVsIncumbent']),3)
            self.assertEqual(len(q['januaryGuardDevelopmentComparison']),6)
            for cap in q['januaryGuardAllScheduledAdvisorCapacity']['capacities'].values():
                self.assertEqual(cap['scheduledFlights'],256);self.assertEqual(len(cap['models']),13)
                for m in cap['models'].values():
                    self.assertEqual(m['caughtKnownEvents']+m['knownFalseReviews']+m['unknownOutcomeReviews'],cap['reviewSlots'])
            for cap in q['allScheduledAdvisorCapacity']['capacities'].values():
                self.assertEqual(cap['scheduledFlights'],256)
                self.assertEqual(len(cap['models']),7)
                for m in cap['models'].values():
                    self.assertEqual(m['caughtKnownEvents']+m['knownFalseReviews']+m['unknownOutcomeReviews'],cap['reviewSlots'])
        self.assertEqual(r['targets']['material_60']['knownRowsByRole']['development'],255)
        self.assertTrue((args.out/'report.md').is_file())

 def test_january_guard_uses_later_january_not_development_labels(self):
    dates=np.repeat([f'2026-01-{day:02d}' for day in range(1,9)],16)
    y=np.tile([0,1],64)
    raw=np.r_[np.full(64,.02),np.full(64,.5)]
    scores,g=january_temporal_calibration_guard(raw,y,dates,np.array([.01,.2,.6]))
    self.assertEqual(g['selectedMethod'],'RAW')
    self.assertTrue(np.array_equal(scores,[.01,.2,.6]))
    self.assertFalse(g['developmentOutcomesUsedForSelection'])
    self.assertEqual((g['earlyJanEvents'],g['lateJanEvents']),(32,32))
    _,other=january_temporal_calibration_guard(raw,y,dates,np.array([.8,.9]))
    self.assertEqual(other['selectedMethod'],'RAW')
 def test_january_guard_selects_useful_intercept_on_only_later_january(self):
    dates=np.repeat([f'2026-01-{day:02d}' for day in range(1,9)],16)
    y=np.tile([0,1],64)
    scores,g=january_temporal_calibration_guard(np.full(128,.02),y,dates,np.array([.02,.1]))
    self.assertEqual(g['selectedMethod'],'EARLY_JAN_INTERCEPT')
    self.assertGreater(scores[0],.3)
    self.assertLess(g['lateJanInterceptBrier'],g['lateJanRawBrier']-JANUARY_GUARD_MARGIN)
 def test_january_guard_refuses_invalid_clock_labels_probs(self):
    dates=np.repeat([f'2026-01-{day:02d}' for day in range(1,9)],16)
    y=np.tile([0,1],64);p=np.full(128,.2)
    for args in [(p,y,dates[:-1],[.2]),(p,np.r_[y[:-1],[.9]],dates,[.2]),
      (p,np.r_[y[:-1],[256]],dates,[.2]),(np.r_[p[:-1],[float('nan')]],y,dates,[.2]),
      (p,y,np.repeat('2026-01-01',128),[.2]),(p,y,np.repeat('2026-02-01',128),[.2]),
      (p,y,dates,[float('nan')])]:
        with self.assertRaises(ValueError):january_temporal_calibration_guard(*args)
if __name__=='__main__':unittest.main()
