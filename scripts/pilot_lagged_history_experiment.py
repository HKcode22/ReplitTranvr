#!/usr/bin/env python3
"""Four real LightGBM fits testing strictly lagged airline/airport history.

Same 21-month public BTS schedule-first cohort and 23-column incumbent,
with 11 separately labeled prior-outcome features. Source labels for each
target month are ONLY 2024-Q1 reference and older 2025 TRAIN observations
whose entire calendar month ended at least 120 days before target month.
Neither 2026 calibration nor comparison outcomes enter features. This is a
retrospective publication-lag PROXY, never proof of original receiver clocks.
"""
import argparse
import hashlib
import json
import os
import time
from pathlib import Path

import numpy as np
import pandas as pd

from compare_large_priority import HEADS, FIELDS, load, rate_features
from compare_family_catboost import metrics, calibrate, paired_day_ci
from pilot_large_priority_lgbm import fit_categories, encoded, new_model
from review_budget import evaluate_all_scheduled_review_budget

LAG_DAYS = 120
GROUPS = {
    'carrier': ('carrier',),
    'origin': ('origin',),
    'dest': ('dest',),
    'route': ('route',),
    'carrier_route': ('carrier', 'route'),
}
PSEUDOCOUNT = 100
EXPECTED = {
    'cancellation': {'train': 1142856, 'calibration': 285714, 'comparison': 285714},
    'material_60': {'train': 1142855, 'calibration': 285713, 'comparison': 285713},
}


def need(ok, why):
    if not ok:
        raise ValueError('PILOT_LAGGED_HISTORY_REFUSED: ' + why)


def _month_end(month):
    return pd.Timestamp(month + '-01') + pd.offsets.MonthEnd(0)


def lagged_history_features(history, dev, head):
    """One source-month buffer per month; no same/future month label joins."""
    need(head in HEADS, 'unknown independent binary target')
    needed = {'date', 'split', head, *FIELDS}
    need(needed.issubset(history.columns) and needed.issubset(dev.columns),
         'missing original source fields')
    need(history['split'].eq('history').all() and
         history['date'].str.fullmatch(r'2024-0[123]-\d{2}').all(),
         'frozen 2024-Q1 reference only')
    need(dev['split'].isin(['train', 'calibration', 'comparison']).all(),
         'forbidden development partition')
    need(dev.loc[dev.split == 'train', 'date'].str.fullmatch(r'2025-\d{2}-\d{2}').all() and
         dev.loc[dev.split == 'calibration', 'date'].str.fullmatch(r'2026-0[123]-\d{2}').all() and
         dev.loc[dev.split == 'comparison', 'date'].str.fullmatch(r'2026-0[456]-\d{2}').all(),
         'original chronological source calendar')
    src = pd.concat([
        history.loc[history[head].notna(), ['date', *FIELDS, head]],
        dev.loc[dev.split.eq('train') & dev[head].notna(),
                ['date', *FIELDS, head]],
    ], ignore_index=True)
    need(len(src) > 0 and src[head].isin([0, 1]).all(),
         'known historical labels only')
    need(pd.to_datetime(src.date, format='%Y-%m-%d', errors='coerce').notna().all() and
         pd.to_datetime(dev.date, format='%Y-%m-%d', errors='coerce').notna().all(),
         'strict source and target dates')
    src['src_month'] = src.date.str.slice(0, 7)
    source_months = sorted(src.src_month.unique())
    global_stats = src.groupby('src_month', sort=False)[head].agg(['size', 'sum'])
    grouped = {
        name: src.groupby(['src_month', *keys], sort=False)[head]
                 .agg(['size', 'sum']).reset_index()
        for name, keys in GROUPS.items()
    }
    feature_names = ['lag_global_prior']
    for name in GROUPS:
        feature_names.extend([f'lag_{name}_log_n', f'lag_{name}_risk'])
    out = pd.DataFrame(index=dev.index, columns=feature_names, dtype=np.float32)
    dates = dev.date.str.slice(0, 7)
    audits = []
    for month in sorted(dates.unique()):
        start = pd.Timestamp(month + '-01')
        cutoff = start - pd.Timedelta(days=LAG_DAYS)
        eligible = [m for m in source_months if _month_end(m) < cutoff]
        need(bool(eligible), 'no strictly previous released-month proxy')
        globals_ = global_stats.loc[eligible]
        total_n = int(globals_['size'].sum())
        total_events = int(globals_['sum'].sum())
        need(total_n > 0 and 0 < total_events < total_n,
             'historical two-class support absent')
        prior = total_events / total_n
        mask = dates.eq(month)
        n_target = int(mask.sum())
        out.loc[mask, 'lag_global_prior'] = prior
        for name, keys in GROUPS.items():
            prior_counts = grouped[name]
            aggregates = (prior_counts.loc[
                prior_counts.src_month.isin(eligible), [*keys, 'size', 'sum']]
                .groupby(list(keys), sort=False, as_index=False)[['size', 'sum']].sum())
            matched = dev.loc[mask, list(keys)].merge(
                aggregates, how='left', on=list(keys), sort=False,
                validate='many_to_one')
            need(len(matched) == n_target, 'source join multiplied a target row')
            count = matched['size'].fillna(0).to_numpy(dtype=np.float64)
            event = matched['sum'].fillna(0).to_numpy(dtype=np.float64)
            need(((count >= event) & (event >= 0)).all(),
                 'invalid prior-source event counts')
            out.loc[mask, f'lag_{name}_log_n'] = np.log1p(count).astype(np.float32)
            out.loc[mask, f'lag_{name}_risk'] = (
                (event + PSEUDOCOUNT * prior) / (count + PSEUDOCOUNT)
            ).astype(np.float32)
        audits.append({
            'targetMonth': month,
            'sourceReleaseLagDaysProxy': LAG_DAYS,
            'latestEligibleSourceMonth': eligible[-1],
            'knownPriorRows': total_n,
            'knownPriorEvents': total_events,
            'targetSchedules': n_target,
            'excludedCalibrationAndComparisonLabels': True,
        })
    need(list(out.columns) == feature_names and
         len(out) == len(dev) and out.index.equals(dev.index) and
         np.isfinite(out.to_numpy(dtype=np.float32)).all(),
         'feature output shape, order or finite values')
    return out.astype(np.float32), audits


def experiment(cohort):
    frame, manifest = load(cohort)
    need(not manifest['holdoutExported'] and not manifest['customerReady'] and
         manifest['codeSha'] == os.environ['GITHUB_SHA'] and
         len(manifest['months']) == 21, 'exact source commit, no protected dates')
    old = frame.loc[frame.split.eq('history')].reset_index(drop=True)
    dev = frame.loc[frame.split.ne('history')].reset_index(drop=True)
    report = {
        'schema': 'travnr-pilot-lagged-120-day-operating-history-four-fits-v1',
        'status': 'HISTORICAL_DEVELOPMENT_ONLY_NOT_CUSTOMER_READY',
        'source': manifest,
        'sourceManifestSha256': hashlib.sha256(
            (cohort / 'manifest.json').read_bytes()).hexdigest(),
        'featureHypothesis': 'Older airline/airport/route outcome history adds useful signal beyond the frozen Q1-2024 reference',
        'lagDaysProxyNotOriginalPublicationOrReceiverProof': LAG_DAYS,
        'sourceAllowed': '2024-01..03 reference and 2025-01..12 train ONLY',
        'calibrationMonths': '2026-01..03',
        'comparisonMonths': '2026-04..06 ALREADY EXPOSED',
        'sourceModelWeightsUploaded': False,
        '2026LabelsReadForLaggedFeatureConstruction': False,
        'protectedApril2024OrLater2026HoldoutRead': False,
        'evaluationUsedForModelSelection': False,
        'sourceReceiptsAndOriginalScheduleIssueClocksQualified': False,
        'customerReady': False, 'promotionAllowed': False,
        'fitCount': 0, 'heads': {},
    }
    for head in HEADS:
        base, _ = rate_features(old, dev, head)
        lag, lag_audit = lagged_history_features(old, dev, head)
        full = pd.concat([base, lag], axis=1)
        need(len(base.columns) == 23 and len(lag.columns) == 11 and
             len(full.columns) == 34 and full.columns.is_unique,
             'matched 23-feature reference + 11 lagged columns')
        known = dev[head].notna().to_numpy()
        masks = {role: dev.split.eq(role).to_numpy() & known
                 for role in ('train', 'calibration', 'comparison')}
        all_eval = dev.split.eq('comparison').to_numpy()
        y = {role: dev.loc[mask, head].to_numpy(dtype=np.int8)
             for role, mask in masks.items()}
        need({role: len(v) for role, v in y.items()} == EXPECTED[head] and
             all(0 < int(v.sum()) < len(v) for v in y.values()),
             'previously verified independent 21-month labeled population')
        categories = fit_categories(full, masks['train'])
        dates = dev.loc[all_eval, 'date'].to_numpy(dtype=str)
        ids = dev.loc[all_eval, 'identity'].to_numpy(dtype=str)
        known_eval = known[all_eval]
        labels = [None if pd.isna(v) else int(v)
                  for v in dev.loc[all_eval, head]]
        models, forecasts = {}, {}
        for name, columns in {
            'FROZEN_Q1_2024_23': list(base.columns),
            'LAG120_TRAIN_HISTORY_34': list(full.columns),
        }.items():
            mdl = new_model('LGBM_REGULARIZED')
            x_train = encoded(full, masks['train'], columns, categories)
            x_cal = encoded(full, masks['calibration'], columns, categories)
            x_eval = encoded(full, all_eval, columns, categories)
            start = time.perf_counter()
            mdl.fit(x_train, y['train'], categorical_feature=list(FIELDS))
            fit_seconds = time.perf_counter() - start
            cal_prob = mdl.predict_proba(x_cal)[:, 1]
            dev_prob = mdl.predict_proba(x_eval)[:, 1]
            adjusted, shift = calibrate(cal_prob, y['calibration'], dev_prob)
            gain = mdl.booster_.feature_importance(importance_type='gain')
            top = [{
                'feature': columns[int(i)],
                'relativeFitGain': round(float(gain[i] / max(float(gain.sum()), 1)), 6)}
                for i in np.argsort(-gain)[:12] if gain[i] > 0
            ]
            models[name] = {
                'model': 'LightGBM LGBM_REGULARIZED fixed 200-tree config',
                'featureColumns': columns, 'featureCount': len(columns),
                'knownTrainRows': len(y['train']),
                'knownCalibrationRows': len(y['calibration']),
                'knownComparisonRows': len(y['comparison']),
                'modelFitSecondsMeasured': round(fit_seconds, 4),
                'modelStringSha256Ephemeral': hashlib.sha256(
                    mdl.booster_.model_to_string().encode()).hexdigest(),
                'topTrainOnlyFeatureGain': top,
                'q1CalibrationRaw': metrics(y['calibration'], cal_prob),
                'q2Raw': metrics(y['comparison'], dev_prob[known_eval]),
                'q2InterceptCalibrated': metrics(
                    y['comparison'], adjusted[known_eval]),
                'calibrationInterceptFitOnQ1Only': shift,
                'customerReady': False,
            }
            forecasts[name + '_RAW'] = dev_prob
            forecasts[name + '_Q1_INTERCEPT'] = adjusted
            report['fitCount'] += 1
            print('PILOT_LAGGED_HISTORY_ACTUAL_BTS_FIT', head, name,
                  json.dumps({
                      'rows': len(y['train']),
                      'features': len(columns),
                      'fitSeconds': models[name]['modelFitSecondsMeasured'],
                      'rawBrier': models[name]['q2Raw']['brier'],
                      'rawAUC': models[name]['q2Raw']['rocAuc'],
                  }), flush=True)
            del mdl, x_train, x_cal, x_eval
        review = evaluate_all_scheduled_review_budget(
            dates, ids, labels, forecasts)
        paired = {}
        for variant in ('RAW', 'Q1_INTERCEPT'):
            paired[variant] = paired_day_ci(
                dates[known_eval], y['comparison'],
                forecasts['FROZEN_Q1_2024_23_' + variant][known_eval],
                forecasts['LAG120_TRAIN_HISTORY_34_' + variant][known_eval])
        report['heads'][head] = {
            'knownRows': {k: len(v) for k, v in y.items()},
            'events': {k: int(v.sum()) for k, v in y.items()},
            'allComparisonSchedules': int(all_eval.sum()),
            'unknownComparisonLabels': int((~known_eval).sum()),
            'sourceLagAuditByTargetMonth': lag_audit,
            'addedFeatureNames': list(lag.columns),
            'models': models,
            'allScheduledDailyAdvisorReviews': review,
            'laggedMinusFrozenPairedDayBootstrap': paired,
            'modelWinnerSelectedFromExposedQ2': False,
        }
        del full, base, lag
    need(report['fitCount'] == 4 and set(report['heads']) == set(HEADS),
         'four real model fits absent')
    return report


def main():
    p = argparse.ArgumentParser()
    p.add_argument('cohort', type=Path)
    p.add_argument('outdir', type=Path)
    args = p.parse_args()
    need(not args.outdir.exists(), 'aggregate destination must be new')
    args.outdir.mkdir(parents=True)
    result = experiment(args.cohort)
    (args.outdir / 'report.json').write_text(
        json.dumps(result, indent=2, sort_keys=True, allow_nan=False) + '\n')
    print('PILOT_LAGGED_120D_ACTUAL_FOUR_FITS_COMPLETED_RESEARCH_ONLY',
          result['fitCount'], flush=True)


if __name__ == '__main__':
    main()
