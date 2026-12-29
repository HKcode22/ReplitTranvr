"""Paired review-slot audit, retrospective exposed data only."""
from math import ceil
import numpy as np
from review_budget import evaluate_all_scheduled_review_budget

def paired_review_displacement(dates,identities,outcomes,baseline,challenger,groups,rates=(.05,.1,.2)):
    budget=evaluate_all_scheduled_review_budget(dates,identities,outcomes,
        {'BASELINE':baseline,'CHALLENGER':challenger},rates=rates)
    d=np.asarray(dates,dtype=str);ids=np.asarray(identities,dtype=str)
    a=np.asarray(baseline,dtype=float);b=np.asarray(challenger,dtype=float)
    y=np.asarray(outcomes,dtype=object);n=len(y)
    if not isinstance(groups,dict) or not groups:raise ValueError('Missing group definitions')
    for k,v in groups.items():
        if not isinstance(k,str) or not k or np.asarray(v).shape!=(n,) or any(not isinstance(x,str) or not x for x in v):
            raise ValueError('Invalid group labels')
    days=[np.flatnonzero(d==day) for day in sorted(set(d.tolist()))]
    result={}
    for rate in rates:
        old=np.zeros(n,dtype=bool);new=np.zeros(n,dtype=bool)
        for idx in days:
            k=ceil(len(idx)*rate)
            old[idx[np.lexsort((ids[idx],-a[idx]))[:k]]]=True
            new[idx[np.lexsort((ids[idx],-b[idx]))[:k]]]=True
        masks={'both':old&new,'baselineOnly':old&~new,'challengerOnly':new&~old,'neither':~(old|new)}
        def count(mask):
            return {'scheduled':int(mask.sum()),'knownEvents':int((mask&(y==1)).sum()),
                'knownNonEvents':int((mask&(y==0)).sum()),'unknownOutcomes':int(sum(v is None for v in y[mask]))}
        def summarize(mask):
            counts={k:count(mask&m) for k,m in masks.items()}
            if sum(v['scheduled'] for v in counts.values())!=int(mask.sum()) or any(
                v['knownEvents']+v['knownNonEvents']+v['unknownOutcomes']!=v['scheduled'] for v in counts.values()):
                raise ValueError('Paired partition conservation failure')
            return {'partitions':counts,'netKnownEventsCaptured':counts['challengerOnly']['knownEvents']-counts['baselineOnly']['knownEvents'],
                'netKnownFalseReviews':counts['challengerOnly']['knownNonEvents']-counts['baselineOnly']['knownNonEvents'],
                'netUnknownReviews':counts['challengerOnly']['unknownOutcomes']-counts['baselineOnly']['unknownOutcomes']}
        total=summarize(np.ones(n,dtype=bool));p=total['partitions'];ref=budget['capacities'][str(rate)]
        if int(old.sum())!=int(new.sum()) or int(old.sum())!=ref['reviewSlots'] or any(
            p['both'][key]+p['baselineOnly'][key]!=ref['models']['BASELINE'][field] or
            p['both'][key]+p['challengerOnly'][key]!=ref['models']['CHALLENGER'][field]
            for key,field in [('knownEvents','caughtKnownEvents'),('knownNonEvents','knownFalseReviews'),('unknownOutcomes','unknownOutcomeReviews')]):
            raise ValueError('Original review budget parity failure')
        slices={}
        for family,values in groups.items():
            v=np.asarray(values,dtype=str)
            slices[family]={str(k):summarize(v==k) for k in sorted(set(v.tolist()))}
        result[str(rate)]={'reviewSlotsEach':int(old.sum()),'reviewOverlap':p['both']['scheduled'],
            'replacedSlotsEach':p['baselineOnly']['scheduled'],'total':total,'slices':slices}
    return {'schema':'travnr-paired-review-displacement-v1','capacities':result,
        'rankedAllSchedules':True,'unknownIsNotNegative':True,'groupSlicesUseGlobalDailyRanking':True,
        'postHocExposedDiagnostic':True,'independentHoldoutEvaluated':False,'customerReady':False,'promotionAllowed':False}
