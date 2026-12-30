#!/usr/bin/env python3
"""E07 retrospective chronological *within-January* calibration stability.

Uses only 2026-01-01..20 known historical outcomes to fit two calibrator
families, and only 2026-01-21..31 to evaluate them. All observations are
retrospectively assembled, NOT certified live label-publication clocks.
Never reads Feb/Mar labels for model/calibrator selection or opens sealed months.
"""
import numpy as np
from compare_family_catboost import (
    binary_labels, probability_vector, calibrate, metrics, paired_day_ci
)
from pilot_e07_calibrator_challenge import (
    fit_january_calibrators, apply_calibrator, JANUARY_DATES, FAMILIES
)

TRAIN_END='2026-01-20'
VALID_START='2026-01-21'

def january_chronological_diagnostic(scores, labels, dates):
    p=probability_vector(scores)
    y=binary_labels(labels)
    d=np.asarray(dates,dtype=str)
    if (p.ndim!=1 or p.shape!=y.shape or d.shape!=y.shape or
        not np.isin(d,tuple(JANUARY_DATES)).all()):
        raise ValueError('E07_SUBFOLD_HOLD: only matching January historical scores and labels')
    first=d<=TRAIN_END
    later=d>=VALID_START
    if (not np.all(first|later) or not first.any() or not later.any()
        or not set(d[first]).isdisjoint(set(d[later]))
        or len(set(d[later]))<7
        or min(int(y[first].sum()),int(first.sum()-y[first].sum()))<100
        or min(int(y[later].sum()),int(later.sum()-y[later].sum()))<20):
        raise ValueError('E07_SUBFOLD_HOLD: chronological January split or class support')
    # These four optimizer fits across both target heads are separate from
    # the pre-existing four full-January challenger calibrations.
    fits=fit_january_calibrators(p[first],y[first],d[first])
    ref,shift=calibrate(p[first],y[first],p[later])
    preds={'EARLY_GLOBAL':ref}
    for family in FAMILIES:
        preds[family]=apply_calibrator(p[later],fits[family])
    scores={name:metrics(y[later],v) for name,v in preds.items()}
    paired={
        family:paired_day_ci(d[later],y[later],ref,preds[family])
        for family in FAMILIES
    }
    return {
        'status':'RETROSPECTIVE_JANUARY_WITHIN_MONTH_STABILITY_ONLY',
        'trainStart':'2026-01-01','trainEnd':TRAIN_END,
        'validationStart':VALID_START,'validationEnd':'2026-01-31',
        'fittingIsHistoricalOnly':True,
        'labelPublicationClocksQualified':False,
        'independentBlindValidation':False,
        'developmentLabelsUsedForFitting':False,
        'modelPromotionAllowed':False,
        'newCalibrationOptimizerFits':len(FAMILIES),
        'trainRows':int(first.sum()),'trainEvents':int(y[first].sum()),
        'validationRows':int(later.sum()),'validationEvents':int(y[later].sum()),
        'validationDayCount':len(set(d[later])),
        'baselineShift':shift,'calibrationFits':fits,
        'metrics':scores,'pairedCandidateMinusEarlyGlobal':paired,
        'disposition':'RESEARCH_DIAGNOSTIC_ONLY_DO_NOT_SELECT_SERVING_MODEL'
    }
