#!/usr/bin/env python3
"""Matched temporal weighting on the original 21-month BTS development cohort.

Fixed uniform / 90d / 180d half-life LightGBM fits; one row per schedule.
No protected outcomes, test-based choices, original model replacement or live data.
"""
import argparse
import hashlib
import json
import math
import time
from pathlib import Path

import numpy as np
import pandas as pd

from compare_family_catboost import metrics, calibrate, paired_day_ci
from compare_large_priority import load, rate_features, HEADS, FIELDS
from pilot_large_priority_lgbm import fit_categories, encoded, new_model
from review_budget import evaluate_all_scheduled_review_budget

MODES = {'UNIFORM': None, 'HALF_LIFE_45D': 45, 'HALF_LIFE_90D': 90, 'HALF_LIFE_180D': 180}
ANCHOR = pd.Timestamp('2025-12-31')


def need(ok, why):
    if not ok:
        raise ValueError('PILOT_RECENCY_REFUSED: ' + why)


def training_weights(dates, mode):
    """Only fixed training dates, never a validation label or a future schedule."""
    need(mode in MODES, 'predeclared weighting policy')
    d = pd.Series(dates).reset_index(drop=True)
    need(len(d) > 0 and d.astype(str).str.fullmatch(r'2025-\d{2}-\d{2}').all(),
         '2025 fitting dates only')
    ts = pd.to_datetime(d, format='%Y-%m-%d', errors='raise')
    need(ts.notna().all() and (ts >= pd.Timestamp('2025-01-01')).all()
         and (ts <= ANCHOR).all(), 'fixed training calendar')
    age = (ANCHOR - ts).dt.days.to_numpy(dtype=float)
    half = MODES[mode]
    w = np.ones(len(age)) if half is None else np.exp2(-age / half)
    # Same total weight across alternatives: do not change regularization
    # merely by shrinking the overall training mass.
    w /= w.mean()
    need(np.isfinite(w).all() and (w > 0).all(), 'finite positive weights')
    return w


def weight_card(dates, y, weights):
    d = pd.Series(dates).reset_index(drop=True)
    y = np.asarray(y, dtype=int)
    w = np.asarray(weights, dtype=float)
    need(len(d) == len(y) == len(w) and np.isin(y, [0, 1]).all()
         and np.isfinite(w).all() and (w > 0).all(), 'matched weight/label census')
    return {
        'uniqueFitRows': len(y), 'fitEvents': int(y.sum()),
        'weightSum': float(w.sum()), 'weightMean': float(w.mean()),
        'effectiveSampleSizeKish': float(w.sum()**2 / np.square(w).sum()),
        'weightedTrainingPrevalence': float(np.dot(w, y) / w.sum()),
        'unweightedTrainingPrevalence': float(y.mean()),
        'monthlyWeightShares': {
            m: float(w[d.str.slice(0, 7).eq(m).to_numpy()].sum()/w.sum())
            for m in sorted(d.str.slice(0, 7).unique())},
    }


def evaluate(cohort):
    frame, manifest = load(cohort)
    need(manifest.get('holdoutExported') is False and manifest.get('customerReady') is False,
         'historical source only')
    history = frame.loc[frame.split == 'history']
    dev = frame.loc[frame.split != 'history'].reset_index(drop=True)
    report = {
        'schema': 'travnr-pilot-21month-fixed-recency-weighting-v1',
        'source': manifest, 'sourceManifestSha256': hashlib.sha256(
            (cohort/'manifest.json').read_bytes()).hexdigest(),
        'trainingDates': '2025-01 through 2025-12',
        'historyDates': '2024-01 through 2024-03',
        'calibrationDates': '2026-01 through 2026-03',
        'comparisonDates': '2026-04 through 2026-06 (ALREADY EXPOSED)',
        'policies': MODES, 'fitCount': 0, 'heads': {},
        'candidateWeightsUploaded': False, 'holdoutOutcomesRead': False,
        'evaluationUsedForSelection': False, 'customerReady': False,
        'originalAsOfReceiptsVerified': False, 'modelPromotionAllowed': False,
    }
    for head in HEADS:
        prepared, ref_prior = rate_features(history, dev, head)
        known = dev[head].notna().to_numpy()
        masks = {p: dev.split.eq(p).to_numpy() & known
                 for p in ('train', 'calibration', 'comparison')}
        all_eval = dev.split.eq('comparison').to_numpy()
        y = {p: dev.loc[m, head].to_numpy(dtype=np.int8) for p, m in masks.items()}
        need(all(len(a) > 100 and set(np.unique(a)) == {0, 1} for a in y.values()),
             'real two-class chronological population')
        cols = list(prepared.columns)
        need(len(cols) == 23 and set(FIELDS).issubset(cols), 'same frozen 23 input columns')
        categories = fit_categories(prepared, masks['train'])
        train_x = encoded(prepared, masks['train'], cols, categories)
        cal_x = encoded(prepared, masks['calibration'], cols, categories)
        eval_x = encoded(prepared, all_eval, cols, categories)
        # Masks are in original cohort order. An unknown outcome is ranked
        # with every schedule, but excluded from proper probability metrics.
        eval_known = known[all_eval]
        eval_y = [None if pd.isna(v) else int(v) for v in dev.loc[all_eval, head]]
        dates = dev.loc[all_eval, 'date'].to_numpy(dtype=str)
        ids = dev.loc[all_eval, 'identity'].to_numpy(dtype=str)
        trdates = dev.loc[masks['train'], 'date'].reset_index(drop=True)
        models, predictions = {}, {}
        prior = float(y['train'].mean())
        predictions['TRAIN_PREVALENCE_CONSTANT'] = np.full(len(dates), prior)
        predictions['FROZEN_2024_CARRIER_ROUTE_RATE'] = prepared.loc[
            all_eval, 'hist_carrier_route_risk'].to_numpy(dtype=float)
        for mode in MODES:
            w = training_weights(trdates, mode)
            model = new_model('LGBM_REGULARIZED')
            start = time.perf_counter()
            model.fit(train_x, y['train'], sample_weight=w, categorical_feature=list(FIELDS))
            elapsed = time.perf_counter() - start
            raw_cal = model.predict_proba(cal_x)[:, 1]
            raw_eval = model.predict_proba(eval_x)[:, 1]
            cal_eval, shift = calibrate(raw_cal, y['calibration'], raw_eval)
            predictions[mode] = cal_eval
            monthly = {}
            for month in ('2026-04', '2026-05', '2026-06'):
                ix = np.char.startswith(dates, month) & eval_known
                yy = np.asarray([v for v, use in zip(eval_y, ix) if use], dtype=np.int8)
                monthly[month] = metrics(yy, cal_eval[ix])
            models[mode] = {
                'weightAudit': weight_card(trdates, y['train'], w),
                'fitSecondsMeasured': round(elapsed, 4),
                'weightSha256EphemeralOnly': hashlib.sha256(
                    model.booster_.model_to_string().encode()).hexdigest(),
                'validationRawBeforeIntercept': metrics(y['calibration'], raw_cal),
                'calibrationInterceptFrom2026Q1': shift,
                'comparisonRaw': metrics(y['comparison'], raw_eval[eval_known]),
                'comparisonCalibrated': metrics(y['comparison'], cal_eval[eval_known]),
                'comparisonMonthlyCalibrated': monthly, 'customerReady': False,
            }
            report['fitCount'] += 1
            del model
        review = evaluate_all_scheduled_review_budget(dates, ids, eval_y, predictions)
        paired = {
            mode: paired_day_ci(dates[eval_known], y['comparison'],
                                predictions['UNIFORM'][eval_known],
                                predictions[mode][eval_known])
            for mode in MODES if mode != 'UNIFORM'}
        report['heads'][head] = {
            'knownRows': {p: int(m.sum()) for p, m in masks.items()},
            'events': {p: int(v.sum()) for p, v in y.items()},
            'allComparisonSchedules': int(all_eval.sum()),
            'unknownComparisonLabels': int((~eval_known).sum()),
            'frozenReferenceRows': int(history[head].notna().sum()),
            'frozenReferencePrior': ref_prior, 'featureColumns': cols,
            'baselines': {k: metrics(y['comparison'], predictions[k][eval_known])
                          for k in ('TRAIN_PREVALENCE_CONSTANT', 'FROZEN_2024_CARRIER_ROUTE_RATE')},
            'models': models, 'allScheduledDailyReview': review,
            'weightedMinusUniformPairedDayBootstrap': paired,
        }
        print('PILOT_RECENCY_HEAD', head, json.dumps({
            k: {'brier': v['comparisonCalibrated']['brier'],
                'auc': v['comparisonCalibrated']['rocAuc'],
                'fitSeconds': v['fitSecondsMeasured']}
            for k, v in models.items()}), flush=True)
    return report


def main():
    p = argparse.ArgumentParser()
    p.add_argument('cohort', type=Path)
    p.add_argument('out', type=Path)
    a = p.parse_args()
    a.out.mkdir()
    report = evaluate(a.cohort)
    (a.out/'report.json').write_text(json.dumps(report, indent=2, sort_keys=True,
                                              allow_nan=False) + '\n')
    print('PILOT_FIXED_RECENCY_SIX_REAL_FITS_NO_PROMOTION', report['fitCount'])


if __name__ == '__main__':
    main()
