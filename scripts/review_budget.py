"""Same-day fixed-budget retrospective ranking, not a production queue."""
import numpy as np

def evaluate_review_budget(dates, observed, candidates, rates=(.05,.1,.2)):
    dates=np.asarray(dates); y=np.asarray(observed)
    if len(y)==0 or dates.shape!=y.shape or not np.isin(y,[0,1]).all():
        raise ValueError("Invalid material outcomes")
    scores={k:np.asarray(v,dtype=float) for k,v in candidates.items()}
    if any(p.shape!=y.shape or not np.isfinite(p).all() or ((p<0)|(p>1)).any() for p in scores.values()):
        raise ValueError("Invalid probability/ranking vector")
    groups=[np.flatnonzero(dates==d) for d in np.unique(dates)]
    total=int(y.sum())
    results={}
    for rate in rates:
        if not 0<rate<=1:raise ValueError("Invalid budget")
        counts={k:0 for k in scores}; review=0; expected=0.0
        for idx in groups:
            n=int(np.floor(len(idx)*rate))
            review+=n
            expected+=n*float(y[idx].mean())
            for key,p in scores.items():
                order=np.argsort(-p[idx],kind="stable")
                counts[key]+=int(y[idx[order[:n]]].sum())
        results[str(rate)]={"reviews":review,"eligible_rows":len(y),"material_outcomes":total,
             "random_expected_captured":expected,"rankers":{
               k:{"captured":tp,"missed":total-tp,"false_reviews":review-tp,
                 "precision":tp/review if review else None,"recall":tp/total if total else None}
               for k,tp in counts.items()}}
    return {"status":"RETROSPECTIVE_MATERIAL_EVENT_PROXY_NOT_ADVISOR_UTILITY",
       "days":len(groups),"budget_rule":"floor(daily eligible rows * budget fraction); stable ties by deterministic cohort row order",
       "same_population":True,"rates":results}


def evaluate_all_scheduled_review_budget(dates, identities, outcomes, candidates,
                                        rates=(.05,.1,.2)):
    """Ranks ALL scheduled flights, not just records with observed BTS labels.

    Labels are independently 0, 1 or None. Missing outcomes occupy real
    reviewer slots, never count as negative nor disappear from the denominator.
    This is retrospective development, not an adviser intervention result.
    """
    from datetime import date
    from math import ceil
    d=np.asarray(dates,dtype=str)
    ids=np.asarray(identities,dtype=str)
    y=list(outcomes)
    n=len(y)
    if (not n or len(d)!=n or len(ids)!=n or len(set(ids.tolist()))!=n or
        any(type(z) is not int and z is not None or
            type(z) is int and z not in (0,1) for z in y) or
        any(len(x)!=64 or any(ch not in '0123456789abcdef' for ch in x) for x in ids) or
        any(len(x)!=10 or date.fromisoformat(x).isoformat()!=x for x in d)):
        raise ValueError('PILOT_ALL_SCHEDULED_REVIEW_INVALID_COHORT')
    if not isinstance(candidates,dict) or not candidates:
        raise ValueError('PILOT_ALL_SCHEDULED_REVIEW_NO_CANDIDATES')
    predictions={}
    for name,p in candidates.items():
        if not isinstance(name,str) or not name:
            raise ValueError('PILOT_ALL_SCHEDULED_REVIEW_BAD_MODEL')
        a=np.asarray(p,dtype=float)
        if a.shape!=(n,) or not np.isfinite(a).all() or ((a<0)|(a>1)).any():
            raise ValueError('PILOT_ALL_SCHEDULED_REVIEW_INVALID_SCORE')
        predictions[name]=a
    days=[np.flatnonzero(d==day) for day in sorted(set(d.tolist()))]
    known_positives=sum(v==1 for v in y)
    unknown_count=sum(v is None for v in y)
    result={}
    for fraction in rates:
        if not isinstance(fraction,(int,float)) or not 0<fraction<=1:
            raise ValueError('PILOT_ALL_SCHEDULED_REVIEW_BAD_CAPACITY')
        review_slots=0
        random_expected=0.
        per_model={name:{'caughtKnownEvents':0,'knownFalseReviews':0,
                         'unknownOutcomeReviews':0} for name in predictions}
        for indices in days:
            k=ceil(len(indices)*fraction)
            review_slots+=k
            random_expected+=k*sum(y[int(i)]==1 for i in indices)/len(indices)
            for name,prob in predictions.items():
                # Stable by anonymous original flight identity, independent of
                # file ordering or label availability.
                ordered=np.lexsort((ids[indices],-prob[indices]))
                selected=indices[ordered[:k]]
                counts=per_model[name]
                counts['caughtKnownEvents']+=sum(y[int(i)]==1 for i in selected)
                counts['knownFalseReviews']+=sum(y[int(i)]==0 for i in selected)
                counts['unknownOutcomeReviews']+=sum(y[int(i)] is None for i in selected)
        for model in per_model.values():
            caught=model['caughtKnownEvents'];unknown_review=model['unknownOutcomeReviews']
            model['missedKnownEvents']=known_positives-caught
            model['knownEventRecall']=caught/known_positives if known_positives else None
            model['precisionAcrossAllReviewsBounds']={
                'lower':caught/review_slots,
                'upper':(caught+unknown_review)/review_slots,
                'notStatisticalConfidenceInterval':True}
            model['knownFalseReviewsAreNotAllFalseReviews']=True
            if caught+model['knownFalseReviews']+unknown_review!=review_slots:
                raise ValueError('PILOT_ALL_SCHEDULED_REVIEW_ACCOUNTING_DRIFT')
        result[str(fraction)]={'scheduledFlights':n,'dailyDates':len(days),
            'fraction':fraction,'reviewSlots':review_slots,
            'knownPositiveEvents':known_positives,'unknownOutcomes':unknown_count,
            'expectedUniformRandomKnownCaptures':random_expected,
            'models':per_model,'dailySlotsFromAllSchedules':True}
    return {'status':'RETROSPECTIVE_ALL_SCHEDULED_REVIEW_NOT_CUSTOMER_READY',
        'cohort':'UNSEEN_LATER_OUTCOMES_NOT_EVALUATED',
        'denominator':'ALL_SCHEDULED_INCLUDING_UNKNOWN_LABELS',
        'selectedUsingLabels':False,'unverifiedSourceClocks':True,
        'noAutomaticModelPromotion':True,'capacities':result}
