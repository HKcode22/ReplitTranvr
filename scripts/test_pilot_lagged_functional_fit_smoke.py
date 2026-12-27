#!/usr/bin/env python3
"""Complete LightGBM feature/model/calibration/operational review smoke.

This creates deliberately SYNTHETIC rows only. The source-first 21-month
original BTS four-fit study is a separate GitHub job and is never replaced
by this smoke. The purpose is to prove model.fit, categorical encoders,
intercept calibration, daily 5/10/20% review and paired-day comparison
actually execute BEFORE spending 20+ minutes downloading real archives.
"""
from __future__ import annotations

import hashlib
import unittest

import numpy as np
import pandas as pd

from compare_large_priority import HEADS, FIELDS, rate_features
from compare_family_catboost import metrics, calibrate, paired_day_ci
from pilot_large_priority_lgbm import fit_categories, encoded, new_model
from pilot_lagged_history_experiment import lagged_history_features
from review_budget import evaluate_all_scheduled_review_budget

SCHEDULED_PER_MONTH=240
SOURCE_MONTHS=(
    [f'2024-{m:02}' for m in range(1,4)]
    + [f'2025-{m:02}' for m in range(1,13)]
    + [f'2026-{m:02}' for m in range(1,7)]
)


def schedule_rows():
    rows=[]
    for month in SOURCE_MONTHS:
        role=('history' if month[:4]=='2024' else 'train' if month[:4]=='2025'
              else 'calibration' if month<='2026-03' else 'comparison')
        for i in range(SCHEDULED_PER_MONTH):
            day=1+(i%20)
            d=f'{month}-{day:02}'
            carrier=['WN','AA','DL','UA','B6'][i%5]
            origin=['STL','DEN','SFO','DFW','LAX','ATL'][i%6]
            dest=['LAX','DFW','STL','SFO','DEN','JFK'][i%6]
            # Keep all categorical vocabulary in the train-only period.
            data={
              'date':d,'split':role,
              'identity':hashlib.sha256(f'SYNTHETIC|{month}|{i}'.encode()).hexdigest(),
              'carrier':carrier,'origin':origin,'dest':dest,
              'route':origin+'-'+dest,'month':month[5:7],
              'dow':str(i%7),'hour':str(5+(i%15)),
              'hourbin':str(i%5),'distancebin':str(i%6),
            }
            cancel=int(i%29==0 or (i%47==0 and i%5==0))
            material=int(cancel or i%7==0)
            data.update(cancellation=float(cancel),material_60=float(material))
            rows.append(data)
    df=pd.DataFrame(rows)
    assert list(df.columns)==['date','split','identity',*FIELDS,*HEADS]
    assert len(df)==21*SCHEDULED_PER_MONTH
    return df


class SyntheticActualModelFitPipelineSmoke(unittest.TestCase):
    def test_genuinely_fit_four_small_synthetic_lightgbms_end_to_end(self):
        frame=schedule_rows()
        history=frame.loc[frame.split.eq('history')].reset_index(drop=True)
        dev=frame.loc[frame.split.ne('history')].reset_index(drop=True)
        self.assertEqual(len(history),720)
        self.assertEqual(len(dev),4320)
        fits=0
        for head in HEADS:
            base,_=rate_features(history,dev,head)
            lag,audits=lagged_history_features(history,dev,head)
            self.assertEqual((base.shape,lag.shape),((4320,23),(4320,11)))
            self.assertEqual(len(audits),18)
            self.assertEqual(audits[-1]['latestEligibleSourceMonth'],'2025-12')
            full=pd.concat([base,lag],axis=1)
            self.assertEqual(len(full.columns),34)
            masks={role:dev.split.eq(role).to_numpy()
                   for role in ('train','calibration','comparison')}
            known={role:dev.loc[mask,head].to_numpy(dtype=np.int8)
                   for role,mask in masks.items()}
            self.assertEqual([len(known[p]) for p in masks],[2880,720,720])
            cats=fit_categories(full,masks['train'])
            forecasts={}
            models={}
            for name,cols in {
                'BASE_23':list(base.columns),
                'LAG_34':list(full.columns),
            }.items():
                train=encoded(full,masks['train'],cols,cats)
                cal=encoded(full,masks['calibration'],cols,cats)
                eval_=encoded(full,masks['comparison'],cols,cats)
                clf=new_model('LGBM_REGULARIZED')
                clf.fit(train,known['train'],categorical_feature=list(FIELDS))
                pred_cal=clf.predict_proba(cal)[:,1]
                pred_eval=clf.predict_proba(eval_)[:,1]
                corr,shift=calibrate(pred_cal,known['calibration'],pred_eval)
                raw=metrics(known['comparison'],pred_eval)
                corrected=metrics(known['comparison'],corr)
                self.assertEqual(raw['rows'],720)
                self.assertTrue(np.isfinite(shift))
                self.assertGreater(raw['rocAuc'],0)
                self.assertTrue(0<=corrected['brier']<=1)
                self.assertEqual(len(clf.booster_.feature_importance()),len(cols))
                models[name]={'raw':raw,'corrected':corrected}
                forecasts[name+'_RAW']=pred_eval
                forecasts[name+'_Q1_INTERCEPT']=corr
                fits+=1
            compare=dev.loc[masks['comparison']]
            review=evaluate_all_scheduled_review_budget(
                compare['date'].to_numpy(dtype=str),
                compare['identity'].to_numpy(dtype=str),
                compare[head].astype(int).tolist(),
                forecasts)
            self.assertEqual(set(review['capacities']),{'0.05','0.1','0.2'})
            ten=review['capacities']['0.1']
            self.assertEqual(ten['scheduledFlights'],720)
            for card in ten['models'].values():
                self.assertEqual(card['caughtKnownEvents']+
                                 card['knownFalseReviews']+
                                 card['unknownOutcomeReviews'],
                                 ten['reviewSlots'])
            paired=paired_day_ci(
                compare['date'].to_numpy(dtype=str),
                known['comparison'],
                forecasts['BASE_23_RAW'],forecasts['LAG_34_RAW'])
            self.assertGreaterEqual(paired['dateBlocks'],18)
            self.assertEqual(paired['replicates'],320)
            self.assertAlmostEqual(
                paired['catboostMinusNodeBrierPoint'],
                models['LAG_34']['raw']['brier']-
                models['BASE_23']['raw']['brier'],places=12)
            print('PILOT_SYNTHETIC_INTEGRATION_FIT_NOT_REAL_BTS_METRIC',
                  head,models,flush=True)
        self.assertEqual(fits,4)
        print('PILOT_SMALL_SYNTHETIC_4_LIGHTGBM_FITS_SMOKE_ONLY',fits,flush=True)


if __name__=='__main__':
    unittest.main()
