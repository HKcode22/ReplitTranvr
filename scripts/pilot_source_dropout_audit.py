#!/usr/bin/env python3
"""Independently reconcile the 16 fixed dropout comparisons using aggregate-only evidence.

Do not refit, select on exposed evaluation, or certify commercial/as-of accuracy.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

from pilot_64_validation_review_objective_audit import check_review

SHA = '50bf8ae63d146d9429528f99c92df5b2a9c1f14ee7cec7425be9ce086753b7f6'
SOURCE_RUN = 51077165484
HORIZONS = ('120', '360')
HEADS = ('cancel', 'material')
MODES = ('ORIGINAL', 'FAA_UNAVAILABLE', 'TAF_UNAVAILABLE', 'BOTH_UNAVAILABLE')


def need(ok, why):
    if not ok:
        raise ValueError('PILOT_DROPOUT_AUDIT_REFUSED: ' + why)


def metrics(m, n, events):
    need(m['rows'] == n and m['events'] == events and
         math.isclose(m['prevalence'], events / n, abs_tol=1e-12),
         'same known labels and event denominator')
    for key in ('brier', 'rocAuc', 'averagePrecision'):
        need(type(m[key]) in (int, float) and math.isfinite(m[key]) and
             0 <= m[key] <= 1, 'bounded metric ' + key)
    need(type(m['logLoss']) in (int, float) and math.isfinite(m['logLoss'])
         and m['logLoss'] >= 0, 'finite log loss')


def audit(r):
    need(r.get('schema') == 'travnr-pilot-seven-day-alternative-model-and-source-ablation-v1'
         and r.get('sourceOriginalPopulation') == 14764
         and r.get('fitDates') == [f'2026-04-0{i}' for i in range(1, 5)]
         and r.get('calibrationDate') == '2026-04-05'
         and r.get('evaluationDates') == ['2026-04-06', '2026-04-07']
         and r.get('originalBtsSha256') == '71b1ac148bb7a344161b5eeb846aa662fae8d986b37025f8d8d92383b8c13ee7'
         and r.get('originalPrivateJoinedSourceSha256') == '7f68bc193e1ade5f71190a4eb8b402322d1b6f5db997c1e4beddeece64f3f57a'
         and r.get('evaluationAlreadySeenDuringPriorDevelopment') is True
         and r.get('customerReady') is False
         and r.get('automaticModelPromotion') is False
         and r.get('sourceOriginalReceiptTimeQualified') is False
         and r.get('finalPublishedScheduleIssueTimeQualified') is False,
         'original source, chronology and research-only boundary')
    need(set(r['experiments']) == set(HORIZONS), 'both fixed horizons')
    results = []
    total_fit_seconds = 0
    shared_masks = None
    for h in HORIZONS:
        need(set(r['experiments'][h]) == set(HEADS), 'both fixed targets')
        for head in HEADS:
            e = r['experiments'][h][head]
            original = e['candidates']
            need(len(original) == e['candidateCount'] == 16, 'original 16 candidates retained')
            matches = [c for c in original if c['algorithm'] == 'LGBM_REGULARIZED'
                       and c['featureGroup'] == 'FAA_TAF']
            need(len(matches) == 1, 'unique predeclared joint baseline')
            b = matches[0]
            d = e['trainingSourceDropoutResearchOnly']
            c = d['candidate']
            need(d['sameUniqueFitFlightCount'] is True
                 and d['evaluationUsedForSelection'] is False
                 and d['evaluationAlreadyExposed'] is True
                 and d['customerReady'] is False
                 and d['policy'] == 'FIXED_SHA256_ORDINAL_TRAINING_ONLY_SOURCE_DROPOUT'
                 and d['referenceAlgorithm'] == c['algorithm'] == b['algorithm']
                 and d['referenceFeatureGroup'] == c['featureGroup'] == b['featureGroup']
                 and c['commerciallyDeployable'] is False and b['commerciallyDeployable'] is False
                 and b['trainingSourceDropoutCounts'] is None,
                 'matched training-only experiment, not a new selection')
            masks = c['trainingSourceDropoutCounts']
            need(set(masks) == set(MODES) and all(type(v) is int and v > 0 for v in masks.values())
                 and sum(masks.values()) == 8325, 'exact unique train-mask accounting')
            if shared_masks is None:
                shared_masks = masks
            need(masks == shared_masks, 'same label-blind assignments across heads/horizons')
            for fit in (b, c):
                need(fit['fittedTrainRows'] == 8325 and fit['validationRows'] == 2173
                     and fit['evaluationKnownRows'] == fit['evaluationAllScheduledRows'] == 4266,
                     'identical cohort sizes, not duplicated fitting rows')
                need(type(fit['fitSecondsMeasured']) in (int, float)
                     and math.isfinite(fit['fitSecondsMeasured']) and fit['fitSecondsMeasured'] >= 0,
                     'measured fit duration')
            total_fit_seconds += c['fitSecondsMeasured']
            # This artifact has no unknown labels. Derive train prevalence from
            # original seven-day class counts, less exactly matched val/test.
            events = 52 if head == 'cancel' else 256
            val_events = b['validationRaw']['events']
            for fit in (b, c):
                metrics(fit['validationRaw'], 2173, val_events)
                metrics(fit['testRaw'], 4266, events)
            labels = e['labelCounts']
            need(set(labels) == {'EVENT', 'NONEVENT'} and sum(labels.values()) == 14764,
                 'complete original label count for constant comparator')
            train_events = labels['EVENT'] - events - val_events
            need(0 < train_events < 8325, 'valid fitted-population prevalence')
            p = train_events / 8325
            test_rate = events / 4266
            constant = test_rate * (1 - p)**2 + (1 - test_rate) * p**2
            need(set(d['comparisons']) == set(MODES), 'all four conditions, no selective reporting')
            for mode in MODES:
                pair = d['comparisons'][mode]
                for fit, key in ((b, 'reference'), (c, 'dropout')):
                    if mode == 'ORIGINAL':
                        m = fit['testRaw']
                        review = fit['reviewCapacityOnAllScheduled']['10pct']
                    else:
                        outage = fit['sameFrozenModelPostFitSourceOutages'][mode]
                        need(outage['fitOrCalibrationRepeatedForOutage'] is False,
                             'outage applied to frozen weights only')
                        m = outage['outageTestRaw']
                        review = outage['outageTop10pctAllScheduled']
                    need(pair[key] == m and pair[key+'Review'] == review,
                         'comparison must exactly reproduce original measured fit')
                    metrics(m, 4266, events)
                    check_review(review, mode, events=events, slots=428)
                    need(review['unknownOutcomeReviews'] == 0, 'original known outcome cohort')
                ref, new = pair['reference'], pair['dropout']
                rr, nr = pair['referenceReview'], pair['dropoutReview']
                delta = new['brier'] - ref['brier']
                hits = nr['knownDisruptionsCaught'] - rr['knownDisruptionsCaught']
                need(math.isclose(pair['deltaBrier'], delta, abs_tol=1e-12)
                     and pair['deltaKnownCaught'] == hits, 'recompute published paired differences')
                results.append({
                    'horizonMinutes': int(h), 'target': head, 'sourceState': mode,
                    'knownEvents': events, 'reviewSlots': 428, 'trainEvents': train_events,
                    'trainPrevalence': p, 'constantTrainingRateBrier': constant,
                    'referenceMetrics': ref, 'dropoutMetrics': new,
                    'referenceCaught': rr['knownDisruptionsCaught'],
                    'dropoutCaught': nr['knownDisruptionsCaught'],
                    'referenceFalseReviews': rr['knownFalseReviews'],
                    'dropoutFalseReviews': nr['knownFalseReviews'],
                    'referenceMissedEvents': events - rr['knownDisruptionsCaught'],
                    'dropoutMissedEvents': events - nr['knownDisruptionsCaught'],
                    'uniformDailyExpectedCaught': rr['uniformRandomExpectedKnownCapture'],
                    'deltaBrier': delta, 'deltaCaught': hits,
                    'validationReferenceBrier': b['validationRaw']['brier'],
                    'validationDropoutBrier': c['validationRaw']['brier'],
                })
    return {
        'schema': 'travnr-pilot-fixed-dropout-independent-aggregate-audit-v1',
        'sourceRun': SOURCE_RUN, 'sourceReportSha256': SHA,
        'originalFlights': 14764, 'uniqueFitFlightsPerModel': 8325,
        'validationFlightsPerModel': 2173, 'exposedEvaluationFlightsPerModel': 4266,
        'originalMaskCounts': shared_masks, 'additionalMeasuredFits': 4,
        'additionalFitSecondsMeasured': round(total_fit_seconds, 4),
        'pairedComparisons': len(results),
        'brierImproved': sum(x['deltaBrier'] < -1e-12 for x in results),
        'brierWorsened': sum(x['deltaBrier'] > 1e-12 for x in results),
        'caughtImproved': sum(x['deltaCaught'] > 0 for x in results),
        'caughtWorsened': sum(x['deltaCaught'] < 0 for x in results),
        'caughtTied': sum(x['deltaCaught'] == 0 for x in results),
        'rows': results, 'evaluationAlreadyExposed': True,
        'calibrationErrorEceNotAvailableFromOriginalAggregates': True,
        'customerReady': False, 'automaticModelPromotion': False,
    }


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--original', type=Path, required=True)
    p.add_argument('--out', type=Path, required=True)
    a = p.parse_args()
    raw = a.original.read_bytes()
    need(hashlib.sha256(raw).hexdigest() == SHA, 'pinned authentic aggregate bytes')
    need(not a.out.exists(), 'do not overwrite existing report')
    a.out.write_text(json.dumps(audit(json.loads(raw)), indent=2, sort_keys=True,
                                allow_nan=False) + '\n')
    print('PILOT_FIXED_TRAINING_SOURCE_DROPOUT_16_MATCHED_OUTCOMES_VERIFIED_NO_PROMOTION')


if __name__ == '__main__':
    main()
