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
    if not np.all(first|later) or not set(d[first]).isdisjoint(set(d[later])):
        raise ValueError('E07_SUBFOLD_HOLD: invalid chronology or overlapping time roles')
    fit_rows=int(first.sum());validation_rows=int(later.sum())
    fit_events=int(y[first].sum());validation_events=int(y[later].sum())
    validation_days=len(set(d[later]))
    support={
        'trainStart':'2026-01-01','trainEnd':TRAIN_END,
        'validationStart':VALID_START,'validationEnd':'2026-01-31',
        'trainRows':fit_rows,'trainEvents':fit_events,
        'trainNonEvents':fit_rows-fit_events,
        'validationRows':validation_rows,'validationEvents':validation_events,
        'validationNonEvents':validation_rows-validation_events,
        'validationDayCount':validation_days,
        'fittingIsHistoricalOnly':True,'labelPublicationClocksQualified':False,
        'independentBlindValidation':False,
        'developmentLabelsUsedForFitting':False,'modelPromotionAllowed':False,
    }
    # A retrospective subfold can be unfit for rare-event calibration when
    # January's events cluster after the fixed split. Preserve the original
    # protocol and thresholds: emit a documented NO-FIT support result, never
    # lower support minima or move the split after seeing the real labels.
    holds=[]
    if min(fit_events,fit_rows-fit_events)<100:
        holds.append('EARLY_JANUARY_MIN_CLASS_100_NOT_MET')
    if min(validation_events,validation_rows-validation_events)<20:
        holds.append('LATE_JANUARY_MIN_CLASS_20_NOT_MET')
    if validation_days<7:
        holds.append('LATE_JANUARY_FEWER_THAN_SEVEN_DATES')
    if holds:
        return {
            **support,'status':'RETROSPECTIVE_JANUARY_SUBFOLD_SUPPORT_HOLD',
            'holdReasons':holds,'newCalibrationOptimizerFits':0,
            'baselineShift':None,'calibrationFits':{},
            'metrics':None,'pairedCandidateMinusEarlyGlobal':{},
            'disposition':'NO_FIT_NO_SELECTION_SUPPORT_HOLD',
        }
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
        **support,
        'newCalibrationOptimizerFits':len(FAMILIES),
        'holdReasons':[],
        'baselineShift':shift,'calibrationFits':fits,
        'metrics':scores,'pairedCandidateMinusEarlyGlobal':paired,
        'disposition':'RESEARCH_DIAGNOSTIC_ONLY_DO_NOT_SELECT_SERVING_MODEL'
    }
