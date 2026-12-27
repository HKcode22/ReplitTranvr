#!/usr/bin/env python3
"""Outcome-blind postfit nested-probability *diagnostic* for genuine BTS models.

Predeclared equal L2 projection of P(cancel), P(cancel OR 60min delay).
This is NOT a calibrated replacement, model refit, source T-2/T-6 claim,
or authority to score partner customers. All original weights stay immutable.
"""
import math
import numpy as np
from compare_family_catboost import metrics
from pilot_static_bundle_inference import FAMILIES, HEADS

SCHEMA='travnr-pilot-original-q2-nested-probability-projection-audit-v1'
TARGETS=('cancellation','material_60')
FIELDS=('brier','rocAuc','averagePrecision','ece','logLoss')
SEED=20261222

def require(ok,reason):
    if not ok: raise ValueError('PILOT_NESTED_PROJECTION_REFUSED_'+reason)

def project_pair(cancel,material):
    """Unique Euclidean-minimum adjustment onto 0<=cancel<=material<=1."""
    c=np.asarray(cancel,dtype=np.float64)
    m=np.asarray(material,dtype=np.float64)
    require(c.ndim==1 and m.shape==c.shape and c.size>0 and
        np.isfinite(c).all() and np.isfinite(m).all() and
        ((c>=0)&(c<=1)).all() and ((m>=0)&(m<=1)).all(),
        'MATCHED_TWO_HEAD_FINITE_PROBABILITIES')
    crossed=c>m
    avg=(c+m)/2.0
    projected_c=np.where(crossed,avg,c)
    projected_m=np.where(crossed,avg,m)
    require(np.all(projected_c<=projected_m) and
        np.all((projected_c>=0)&(projected_c<=1)) and
        np.all((projected_m>=0)&(projected_m<=1)),
        'PROJECTION_MUST_NEST')
    return projected_c,projected_m,crossed


def daily_reviewer_audit(dates,ids,labels,original,projected,major_supported):
    """Same all-scheduled daily 10% slots, both arms use identical support.

    No target labels influence the rank or capacity; missing labels remain
    None, distinct from 0. This is NOT a deployable risk-selection policy.
    """
    dates=np.asarray(dates,dtype=str)
    ids=np.asarray(ids,dtype=str)
    ok=np.asarray(major_supported)
    p=np.asarray(original,dtype=float)
    q=np.asarray(projected,dtype=float)
    n=len(dates)
    require(n>0 and dates.shape==ids.shape==ok.shape==p.shape==q.shape and
        ok.dtype==np.dtype('bool') and len(set(ids.tolist()))==n and
        np.isfinite(p).all() and np.isfinite(q).all() and
        ((p>=0)&(p<=1)).all() and ((q>=0)&(q<=1)).all(),
        'SAME_ALL_SCHEDULED_POPULATION_AND_SOURCE_SUPPORT')
    y=list(labels)
    require(len(y)==n and all((v is None or type(v) is int and v in (0,1)) for v in y),
        'OUTCOMES_MUST_BE_ZERO_ONE_OR_UNKNOWN')
    byday=[np.flatnonzero(dates==date) for date in sorted(set(dates.tolist()))]
    picked={'original':[],'projected':[]}
    budget=0
    for day in byday:
        k=math.ceil(len(day)*.10)
        budget+=k
        eligible=day[ok[day]]
        for name,score in (('original',p),('projected',q)):
            order=np.lexsort((ids[eligible],-score[eligible]))
            picked[name].extend(eligible[order[:k]].tolist())
    totalPositive=sum(v==1 for v in y)
    result={}
    for name,chosen in picked.items():
        positives=sum(y[i]==1 for i in chosen)
        unknown=sum(y[i] is None for i in chosen)
        knownFalse=len(chosen)-positives-unknown
        result[name]={'reviewSlotsFilled':len(chosen),
          'caughtKnownEvents':positives,'knownFalseReviews':knownFalse,
          'unknownOutcomeReviews':unknown,'missedKnownEvents':totalPositive-positives,
          'knownEventRecall':positives/totalPositive if totalPositive else None,
          'knownReviewPrecision':positives/(len(chosen)-unknown) if len(chosen)>unknown else None}
    return {'scheduledFlights':n,'calendarDays':len(byday),
        'potentialDailyReviewSlots':budget,'supportedBeforeRanking':int(ok.sum()),
        'knownPositiveEvents':totalPositive,'unknownOutcomeLabels':sum(x is None for x in y),
        'matchedSupportAndAllScheduledBudget':True,
        'selectedUsingOutcomes':False,'arms':result,
        'deltaProjectedMinusOriginal':{
            'caughtKnownEvents':result['projected']['caughtKnownEvents']-
                result['original']['caughtKnownEvents'],
            'knownFalseReviews':result['projected']['knownFalseReviews']-
                result['original']['knownFalseReviews'],
            'missedKnownEvents':result['projected']['missedKnownEvents']-
                result['original']['missedKnownEvents']}}


def _scores(y,p):
    checked=metrics(y,p)
    return {k:checked[k] for k in ('rows','positives','prevalence',*FIELDS)}


def _paired_day_brier(dates,labels,mask,baseline,projected,replicates=320):
    """Descriptive day-block bootstrap, not independent future inference."""
    d=np.asarray(dates,dtype=str)
    y=np.asarray(labels,dtype=float)
    a=np.asarray(baseline,dtype=float)
    b=np.asarray(projected,dtype=float)
    require(d.shape==mask.shape==y.shape==a.shape==b.shape and
        int(mask.sum())>0,'PAIRED_BRIER_DIMENSIONS')
    delta=(b[mask]-y[mask])**2-(a[mask]-y[mask])**2
    unique,inv=np.unique(d[mask],return_inverse=True)
    counts=np.bincount(inv)
    summed=np.bincount(inv,weights=delta)
    require(len(unique)>=2 and replicates==320,'DAILY_RESAMPLING_PRECOMMITTED')
    rng=np.random.default_rng(SEED)
    draws=rng.integers(0,len(unique),size=(replicates,len(unique)))
    dist=summed[draws].sum(axis=1)/counts[draws].sum(axis=1)
    return {'pairedDailyBootstrap320Seed':SEED,'days':len(unique),
      'observedProjectedMinusOriginalBrier':float(delta.mean()),
      'descriptiveDayResample95PercentRange':[float(x) for x in np.quantile(dist,[.025,.975])],
      'notIndependentProspectiveConfidenceInterval':True}


def audit_nested_projection(vectors,frame,critical_unknown,original_contradictions):
    """Outcome blind rule, then descriptive previously-viewed 2026Q2 labels."""
    require(type(vectors) is dict and set(vectors)==set(HEADS) and
        all(type(vectors[k]) is dict and set(FAMILIES).issubset(vectors[k])
            for k in HEADS),'ORIGINAL_TWO_HEAD_FOUR_FAMILY_LINEAGE')
    n=len(frame)
    require(n>0 and all(k in frame.columns for k in
      ('date','identity',*TARGETS)),'ORIGINAL_SOURCE_FIELDS_REQUIRED')
    major=np.asarray(critical_unknown)
    bad_before=np.asarray(original_contradictions)
    require(major.shape==(n,) and bad_before.shape==(n,) and
        major.dtype==np.dtype('bool') and bad_before.dtype==np.dtype('bool'),
        'ORIGINAL_ABSTENTION_MASK_REQUIRED')
    dates=frame['date'].to_numpy(dtype=str)
    ids=frame['identity'].to_numpy(dtype=str)
    observed={
      name:[None if np.isnan(v) else int(v) for v in frame[name].to_numpy(dtype=float)]
      for name in TARGETS}
    mask={name:np.array([v is not None for v in observed[name]]) for name in TARGETS}
    require(all(all((v is None or v in (0,1) and type(v) is int)
                    for v in observed[name]) for name in TARGETS),
            'ORIGINAL_TRISTATE_LABELS_REQUIRED')
    union=np.zeros(n,dtype=bool)
    per={}
    supported=~major
    for name in FAMILIES:
        original_c=np.asarray(vectors['cancellation'][name],dtype=float)
        original_m=np.asarray(vectors['material_60'][name],dtype=float)
        c,m,crossed=project_pair(original_c,original_m)
        union|=crossed
        head_results={}
        for target,original,adjusted in (
          ('cancellation',original_c,c),
          ('material_60',original_m,m)):
            known=mask[target]
            y=np.array([0 if x is None else x for x in observed[target]],dtype=float)
            actual=y[known].astype(np.int8)
            a=_scores(actual,original[known]);b=_scores(actual,adjusted[known])
            head_results[target]={
              'original':a,'labelBlindProjection':b,
              'projectedMinusOriginal':{k:(None if a[k] is None or b[k] is None
                 else float(b[k]-a[k])) for k in FIELDS},
              'pairedDayBrier':_paired_day_brier(dates,y,known,original,adjusted),
              'allScheduledDailyTenPercentReview':
                daily_reviewer_audit(dates,ids,observed[target],original,adjusted,supported),
              'unknownOutcomeCount':int((~known).sum()),
              'noModelFitAndNoOutcomeBasedProjection':True}
        per[name]={'crossedBefore':int(crossed.sum()),'crossedAfter':int((c>m+1e-12).sum()),
          'changedRows':int((np.abs(c-original_c)+np.abs(m-original_m)>1e-12).sum()),
          'meanAbsolutePerHeadAdjustmentAllRows':
            float(np.mean((np.abs(c-original_c)+np.abs(m-original_m))/2)),
          'maxAbsolutePerHeadAdjustment':float(max(
            np.max(np.abs(c-original_c)),np.max(np.abs(m-original_m)))),
          'totalSquaredProjectionAdjustment':
            float(np.sum((c-original_c)**2+(m-original_m)**2)),
          'heads':head_results,
          'calibrationAndModelWeightsUnchanged':True}
    require(np.array_equal(union,bad_before),
            'ORIGINAL_CROSSING_MASK_MUST_REPRODUCE')
    return {'schema':SCHEMA,'status':'EXPOSED_ORIGINAL_Q2_NESTED_L2_HYPOTHESIS_NOT_DEPLOYABLE',
      'originalModelFamilies':list(FAMILIES),'scheduledPopulation':n,
      'originalContradictionUnion':int(union.sum()),
      'majorTrainCategoryUnsupported':int(major.sum()),
      'supportedForCounterfactualReview':int(supported.sum()),
      'noOutcomesUsedToFitOrChooseProjection':True,
      'operator':'FIXED_EQUAL_L2_PROJECTION_ONTO_P_CANCEL_LE_P_MATERIAL',
      'operatorWasPrespecifiedNotChosenFromQ2Labels':True,
      'inputOriginalProbabilitiesPreserved':True,
      'modelNewWeightsTrained':False,'independentFutureLabelsOpened':False,
      'customerReady':False,'actualT2T6OriginalSourceQualified':False,
      'commercialPromotionAllowed':False,
      'families':per,
      'interpretation':'Projection repairs simple probability nesting, NOT marginal calibration or conditional flight mechanism. Any performance deltas are already-viewed retrospective descriptions; original review policy abstains from contradictory heads.'}
