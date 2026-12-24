#!/usr/bin/env python3
"""Source-free integrity audit of original BTS recency aggregate JSON.

No source download, fitting, customer data, protected outcomes or model promotion.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

MODE_ORDER_6_FIT = ('UNIFORM', 'HALF_LIFE_90D', 'HALF_LIFE_180D')
MODE_ORDER_8_FIT = ('UNIFORM', 'HALF_LIFE_45D', 'HALF_LIFE_90D', 'HALF_LIFE_180D')
MODE_ORDERS = {frozenset(MODE_ORDER_6_FIT): MODE_ORDER_6_FIT,
               frozenset(MODE_ORDER_8_FIT): MODE_ORDER_8_FIT}
MODE_VALUES = {'UNIFORM': None, 'HALF_LIFE_45D': 45,
               'HALF_LIFE_90D': 90, 'HALF_LIFE_180D': 180}
HEADS = ('cancellation', 'material_60')
SPLITS = ('history', 'train', 'calibration', 'comparison')


def require(ok, message):
    if not ok:
        raise ValueError('PILOT_RECENCY_AUDIT_REFUSED: ' + message)


def same(a, b, name):
    require(a == b, name + ' mismatch')


def sha_bytes(data):
    return hashlib.sha256(data).hexdigest()


def number_between(n, lo, hi, name):
    require(isinstance(n, (int, float)) and not isinstance(n, bool)
            and math.isfinite(n) and lo <= n <= hi, name)


def policy_order(report):
    policies = report.get('policies')
    require(isinstance(policies, dict), 'fixed weighting policy map')
    names = frozenset(policies)
    require(names in MODE_ORDERS, 'unsupported fixed weighting policy set')
    modes = MODE_ORDERS[names]
    for mode in modes:
        same(policies[mode], MODE_VALUES[mode], mode + ' half-life definition')
    return modes


def audit(report, census, report_sha, census_sha, code_sha):
    same(census['reportSha256'], report_sha, 'report SHA256 binding')
    same(census['sourceManifestSha256'], report['sourceManifestSha256'], 'source manifest SHA256')
    same(report['source']['codeSha'], code_sha, 'run code SHA')
    same(report['schema'], 'travnr-pilot-21month-fixed-recency-weighting-v1', 'schema')
    same(census['schema'], 'travnr-recency-independent-label-census-v1', 'census schema')
    modes = policy_order(report)
    same(report['fitCount'], len(HEADS) * len(modes), 'actual fits')
    same(set(report['heads']), set(HEADS), 'target heads')
    same(set(census['partitions']), set(HEADS), 'census target heads')
    same(len(report['source']['months']), 21, 'source month count')
    for key in ('customerReady', 'modelPromotionAllowed', 'holdoutOutcomesRead',
                'evaluationUsedForSelection', 'candidateWeightsUploaded',
                'originalAsOfReceiptsVerified'):
        require(report[key] is False, 'unexpected promotion or source claim: ' + key)
    require(report['source']['holdoutExported'] is False, 'protected holdout accessed')
    require(census['customerReady'] is False and census['modelPromotionAllowed'] is False,
            'census claims customer/model promotion')
    answer = {'runCodeSha': code_sha, 'reportSha256': report_sha,
              'labelCensusSha256': census_sha, 'status': 'PINNED_AGGREGATE_CONSISTENT_NOT_LIVE',
              'heads': {}}
    for head in HEADS:
        r, cp = report['heads'][head], census['partitions'][head]
        same(set(r['models']), set(modes), head + ' model policies')
        for split in SPLITS:
            p = cp[split]
            require(p['scheduled'] > 0 and p['known'] >= 0 and p['unknown'] >= 0
                    and 0 <= p['events'] <= p['known'], head + '/' + split + ' census validity')
            same(p['known'] + p['unknown'], p['scheduled'], head + '/' + split + ' unknown accounting')
            if split != 'history':
                same(p['known'], r['knownRows'][split], head + '/' + split + ' fit/metric rows')
                same(p['events'], r['events'][split], head + '/' + split + ' events')
        same(r['frozenReferenceRows'], cp['history']['known'], head + ' history count')
        same(r['allComparisonSchedules'], cp['comparison']['scheduled'], head + ' schedules')
        same(r['unknownComparisonLabels'], cp['comparison']['unknown'], head + ' missing labels')
        same(len(r['featureColumns']), 23, head + ' fixed feature count')
        monthly = {month: v for month, v in census['monthly'][head].items()
                   if month in ('2026-04', '2026-05', '2026-06')}
        same(len(monthly), 3, head + ' comparison months')
        for k in ('scheduled', 'known', 'unknown', 'events'):
            same(sum(v[k] for v in monthly.values()), cp['comparison'][k],
                 head + ' monthly ' + k + ' reconciliation')
        cap = r['allScheduledDailyReview']['capacities']
        for key, fraction in (('0.05', .05), ('0.1', .1), ('0.2', .2)):
            q = cap[key]
            same(q['scheduledFlights'], cp['comparison']['scheduled'], head + ' scheduled review slots')
            same(q['knownPositiveEvents'], cp['comparison']['events'], head + ' review events')
            same(q['unknownOutcomes'], cp['comparison']['unknown'], head + ' review unknowns')
            number_between(q['reviewSlots'], 1, cp['comparison']['scheduled'], head + ' review slot size')
            same(q['fraction'], fraction, head + ' frozen review rate')
            for mode in modes:
                a = q['models'][mode]
                same(a['caughtKnownEvents'] + a['knownFalseReviews'] + a['unknownOutcomeReviews'],
                     q['reviewSlots'], head + '/' + mode + ' filled review slots')
                same(a['caughtKnownEvents'] + a['missedKnownEvents'],
                     cp['comparison']['events'], head + '/' + mode + ' caught/missed events')
                require(0 <= a['unknownOutcomeReviews'] <= cp['comparison']['unknown'],
                        head + '/' + mode + ' unknown reviews')
        for mode in modes:
            m = r['models'][mode]
            w = m['weightAudit']
            same(w['uniqueFitRows'], cp['train']['known'], head + '/' + mode + ' fit rows')
            same(w['fitEvents'], cp['train']['events'], head + '/' + mode + ' fit events')
            number_between(w['effectiveSampleSizeKish'], 1, cp['train']['known'] + 1e-6,
                           head + '/' + mode + ' effective sample size')
            require(math.isclose(w['weightMean'], 1, rel_tol=1e-9), head + '/' + mode + ' weight normalization')
            require(len(w['monthlyWeightShares']) == 12 and
                    math.isclose(sum(w['monthlyWeightShares'].values()), 1, abs_tol=1e-9),
                    head + '/' + mode + ' weight months')
            require(m['fitSecondsMeasured'] > 0, head + '/' + mode + ' actual fit duration')
            for field, split in (('validationRawBeforeIntercept', 'calibration'),
                                 ('comparisonRaw', 'comparison'),
                                 ('comparisonCalibrated', 'comparison')):
                metrics = m[field]
                same(metrics['rows'], cp[split]['known'], head + '/' + mode + ' ' + field + ' rows')
                same(metrics['positives'], cp[split]['events'], head + '/' + mode + ' ' + field + ' labels')
                for k in ('brier', 'rocAuc', 'averagePrecision', 'ece'):
                    number_between(metrics[k], 0, 1, head + '/' + mode + ' metric ' + k)
            for month, metrics in m['comparisonMonthlyCalibrated'].items():
                same(metrics['rows'], monthly[month]['known'], head + '/' + month + ' rows')
                same(metrics['positives'], monthly[month]['events'], head + '/' + month + ' events')
            same(sum(v['rows'] for v in m['comparisonMonthlyCalibrated'].values()),
                 cp['comparison']['known'], head + '/' + mode + ' monthly metric rows')
        b = r['models']['UNIFORM']['comparisonCalibrated']['brier']
        for mode in modes[1:]:
            ci = r['weightedMinusUniformPairedDayBootstrap'][mode]
            delta = r['models'][mode]['comparisonCalibrated']['brier'] - b
            # Legacy shared helper uses this generic key; the actual comparison
            # is recency-weighted LightGBM minus uniform-weight LightGBM.
            require(math.isclose(delta, ci['catboostMinusNodeBrierPoint'], abs_tol=1e-12),
                    head + '/' + mode + ' paired-day delta misreported')
            require(ci['notProspective'] is True and ci['noPromotion'] is True,
                    head + '/' + mode + ' misleading confidence interval scope')
        answer['heads'][head] = {'knownTrainingRows': cp['train']['known'],
                                 'trainingEvents': cp['train']['events'],
                                 'knownComparisonRows': cp['comparison']['known'],
                                 'comparisonEvents': cp['comparison']['events'],
                                 'unknownComparisonOutcomes': cp['comparison']['unknown'],
                                 'fits': {mode: {'calibratedBrier': r['models'][mode]['comparisonCalibrated']['brier'],
                                                  'rocAuc': r['models'][mode]['comparisonCalibrated']['rocAuc'],
                                                  'daily10pctCatches': cap['0.1']['models'][mode]['caughtKnownEvents']}
                                          for mode in modes}}
    return answer


def main():
    p = argparse.ArgumentParser()
    p.add_argument('report_json', type=Path)
    p.add_argument('census_json', type=Path)
    p.add_argument('--code-sha', required=True)
    p.add_argument('--report-sha', required=True)
    p.add_argument('--census-sha', required=True)
    a = p.parse_args()
    rb = a.report_json.read_bytes()
    cb = a.census_json.read_bytes()
    same(sha_bytes(rb), a.report_sha, 'pinned report bytes')
    same(sha_bytes(cb), a.census_sha, 'pinned census bytes')
    answer = audit(json.loads(rb), json.loads(cb), a.report_sha, a.census_sha, a.code_sha)
    print(json.dumps(answer, indent=2, sort_keys=True))


if __name__ == '__main__':
    main()
