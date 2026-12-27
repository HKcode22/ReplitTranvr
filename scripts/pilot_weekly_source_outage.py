#!/usr/bin/env python3
"""FROZEN postfit source-family outage operator: no new training/labels or customer scoring.

For previously explored 2026-04-06/07 source-proxy evaluation ONLY, simulate
what the EXACT same fitted model does if the as-of archived FAA or IEM TAF
feature family is unavailable. Missing values are NULL + existing missingness
indicators, never false 'no restriction' or 'clear weather'. This operator is
not evidence that these sources were actually received at a flight cutoff.
"""
from collections import Counter

OUTAGES=('FAA_UNAVAILABLE','TAF_UNAVAILABLE','BOTH_UNAVAILABLE')
FAMILIES={'FAA_UNAVAILABLE':('faa_',),
          'TAF_UNAVAILABLE':('taf_',),
          'BOTH_UNAVAILABLE':('faa_','taf_')}

def require(ok,reason):
    if not ok: raise ValueError('PILOT_SOURCE_OUTAGE_REFUSED_'+reason)


def mask_original_source_families(row,outage):
    require(outage in OUTAGES,'ONLY_PREDECLARED_FAA_TAF_OUTAGES')
    require(type(row) is dict and
        type(row.get('schedule')) is dict and
        type(row.get('source')) is dict and
        type(row['source'].get('scheduleStatic')) is dict and
        type(row['source'].get('sourceFeatures')) is dict,
        'FROZEN_MATCHED_ORIGINAL_SOURCE_RECORD')
    src=row['source']
    old=src['sourceFeatures']
    require(len(old)==26 and
            all(type(k) is str and k.startswith(('faa_','taf_'))
                for k in old) and
            any(k.startswith('faa_') for k in old) and
            any(k.startswith('taf_') for k in old),
            'EXACT_REAL_26_SOURCE_FEATURE_COLUMNS')
    # Never overwrite the input or train/cal/test source chronology.
    # Do not examine or edit the postflight outcomes to choose the outage.
    selected=FAMILIES[outage]
    changed={k:(None if k.startswith(selected) else v) for k,v in old.items()}
    masked=dict(row,source=dict(src,sourceFeatures=changed))
    require(masked['schedule']==row['schedule'] and
        masked['source']['scheduleStatic']==src['scheduleStatic'] and
        masked.get('labels')==row.get('labels') and
        all(masked['source'][k]==src[k] for k in src if k!='sourceFeatures'),
        'OUTAGE_MAY_ONLY_CHANGE_SOURCE_INPUT_FIELDS')
    return masked


def source_outage_census(rows):
    require(type(rows) is list and len(rows)>0,'NO_REAL_TEST_SOURCE_ROWS')
    baseline=rows[0]['source']['sourceFeatures']
    keys=tuple(sorted(baseline))
    require(len(keys)==26,'ORIGINAL_26_COLUMNS')
    counts=Counter()
    for row in rows:
        v=row['source']['sourceFeatures']
        require(tuple(sorted(v))==keys,'MISMATCHED_TEST_SOURCE_FIELDS')
        for k,x in v.items():
            if x is not None:counts[k.split('_',1)[0]]+=1
    return {'originalSourceNonNullFeatureCellsByFamily':
        {name:int(counts.get(name,0)) for name in ('faa','taf')},
       'originalTestScheduleRows':len(rows),'originalFeatureColumns':len(keys),
       'didNotInterpretSourceAbsenceAsZero':True,'sourceAvailabilityAtActualCutoffVerified':False}

# Validation-only choice among already-fitted historical source-compatible models.
# Research-only: April 6-7 evaluation was exposed. No per-flight rows leave CI.
import math

AVAILABLE_AFTER_OUTAGE = {
    'FAA_UNAVAILABLE': frozenset(('STATIC', 'TAF_ONLY')),
    'TAF_UNAVAILABLE': frozenset(('STATIC', 'FAA_ONLY')),
    'BOTH_UNAVAILABLE': frozenset(('STATIC',)),
}


def validation_only_source_fallback_audit(candidates):
    """Select using Apr 5 validation only; compare on exposed Apr 6-7 later."""
    if not isinstance(candidates, list) or not candidates:
        raise ValueError('PILOT_FALLBACK_REFUSED_EMPTY_CANDIDATES')
    identities = set()
    for candidate in candidates:
        pair = (candidate.get('algorithm'), candidate.get('featureGroup'))
        if (not all(isinstance(x, str) and x for x in pair)
                or pair in identities
                or candidate.get('commerciallyDeployable') is not False):
            raise ValueError('PILOT_FALLBACK_REFUSED_DUPLICATE_OR_DEPLOYABLE_CANDIDATE')
        identities.add(pair)
        val = candidate.get('validationRaw', {}).get('brier')
        if (type(val) not in (int, float) or not math.isfinite(val)
                or not 0 <= val <= 1):
            raise ValueError('PILOT_FALLBACK_REFUSED_INVALID_VALIDATION_BRIER')
    selector = lambda c: (c['validationRaw']['brier'], c['algorithm'], c['featureGroup'])
    champion = min(candidates, key=selector)
    scenarios = {}
    for outage, allowed in AVAILABLE_AFTER_OUTAGE.items():
        eligible = [c for c in candidates if c['featureGroup'] in allowed]
        if not eligible:
            raise ValueError('PILOT_FALLBACK_REFUSED_NO_SOURCE_COMPATIBLE_FIT_'+outage)
        chosen = min(eligible, key=selector)
        # Reuse only genuine original frozen, independently proven no-op scores.
        grade = chosen.get('sameFrozenModelPostFitSourceOutages', {}).get(outage, {})
        masked = champion.get('sameFrozenModelPostFitSourceOutages', {}).get(outage, {})
        if (grade.get('originalFeatureFamilyWasNotUsed') is not True
                or grade.get('fitOrCalibrationRepeatedForOutage') is not False
                or masked.get('fitOrCalibrationRepeatedForOutage') is not False):
            raise ValueError('PILOT_FALLBACK_REFUSED_UNPROVED_FROZEN_SOURCE_INVARIANCE')
        original = chosen['testRaw']['brier']
        outage_brier = grade['outageTestRaw']['brier']
        if not math.isclose(original, outage_brier, rel_tol=0, abs_tol=1e-12):
            raise ValueError('PILOT_FALLBACK_REFUSED_SOURCE_COMPATIBLE_MODEL_CHANGED')
        fallback_review = chosen['reviewCapacityOnAllScheduled']['10pct']
        masked_review = masked['outageTop10pctAllScheduled']
        if (grade['outageTop10pctAllScheduled'] != fallback_review
                or fallback_review['nominalSlots'] != masked_review['nominalSlots']
                or fallback_review['reviewed'] != masked_review['reviewed']):
            raise ValueError('PILOT_FALLBACK_REFUSED_UNMATCHED_ADVISOR_REVIEW_CAPACITY')
        scenarios[outage] = {
            'chosenAlgorithm': chosen['algorithm'],
            'chosenFeatureGroup': chosen['featureGroup'],
            'chosenValidationRawBrier': chosen['validationRaw']['brier'],
            'matchedHistoricalAllScheduledReviewSlots': fallback_review['nominalSlots'],
            'fallbackTestRawBrier': original,
            'frozenChampionOutageTestRawBrier': masked['outageTestRaw']['brier'],
            'fallbackMinusChampionOutageRawBrier': original - masked['outageTestRaw']['brier'],
            'fallbackKnownCaught': fallback_review['knownDisruptionsCaught'],
            'championOutageKnownCaught': masked_review['knownDisruptionsCaught'],
            'fallbackKnownFalseReviews': fallback_review['knownFalseReviews'],
            'championOutageKnownFalseReviews': masked_review['knownFalseReviews'],
            'fallbackUnknownOutcomeReviews': fallback_review['unknownOutcomeReviews'],
            'championOutageUnknownOutcomeReviews': masked_review['unknownOutcomeReviews'],
            'refittedForSourceOutage': False,
            'originalReceiverAvailabilityVerified': False,
            'customerReady': False,
        }
    return {
        'policy': 'EXPOSED_RETROSPECTIVE_VALIDATION_ONLY_SOURCE_COMPATIBLE_RESEARCH',
        'selectionCriterion': 'APRIL_5_VALIDATION_RAW_BRIER_THEN_FIXED_ALGORITHM_AND_GROUP',
        'fullSourceValidationChampion': {'algorithm': champion['algorithm'],
                                         'featureGroup': champion['featureGroup']},
        'selectionUsedApril6To7Outcomes': False,
        'originalSourceReceiptAndRightsVerified': False,
        'evaluationAlreadyExposed': True,
        'automaticModelPromotion': False,
        'customerReady': False,
        'scenarios': scenarios,
    }
