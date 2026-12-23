#!/usr/bin/env python3
"""Target-correct comparison of already frozen team prediction exports.

New evaluator, NOT a rewrite of archived combined-history/evaluate.py.
Inputs are an authorized, identity-normalized schedule/outcome CSV and frozen
prediction CSVs with manifests. No source acquisition or live model promotion.
"""
import argparse,csv,hashlib,json,math
from collections import Counter
from datetime import date
from pathlib import Path
import numpy as np
from sklearn.metrics import roc_auc_score,average_precision_score,log_loss
from review_budget import evaluate_all_scheduled_review_budget

TARGETS=('cancellation','material_60','dot','departure_15')
def number(s):
    try:
        v=float(s)
        return v if math.isfinite(v) else None
    except (TypeError,ValueError):return None

def binary(s):
    v=number(s)
    return int(v) if v in (0,1) else None

def labels(row):
    c=binary(row.get('Cancelled'));v=binary(row.get('Diverted'))
    a=binary(row.get('ArrDel15'));d=number(row.get('DepDelay'))
    return {'cancellation':c,
        'material_60':1 if c==1 else int(d>=60) if c==0 and d is not None else None,
        'departure_15':1 if c==1 else int(d>=15) if c==0 and d is not None else None,
        'dot':1 if 1 in (c,v,a) else 0 if (c,v,a)==(0,0,0) else None}

def day(s):
    if not isinstance(s,str) or date.fromisoformat(s).isoformat()!=s:
        raise ValueError('Explicit ISO service date required')
    return s

def digest(p):
    h=hashlib.sha256()
    with p.open('rb') as f:
        for b in iter(lambda:f.read(1048576),b''):h.update(b)
    return h.hexdigest()

def rows(p,fields):
    with p.open(newline='',encoding='utf-8-sig') as f:
        r=csv.DictReader(f)
        if r.fieldnames is None or len(set(r.fieldnames))!=len(r.fieldnames) or not set(fields)<=set(r.fieldnames):
            raise ValueError('Missing or duplicate input columns')
        yield from r

def unique_records(records):
    out={};dupes=set();n=0
    for k,v in records:
        n+=1
        if not isinstance(k,str) or not k.strip():raise ValueError('Missing flight identity')
        if k in out or k in dupes:
            out.pop(k,None);dupes.add(k)
        else:out[k]=v
    return out,{'inputRows':n,'uniqueEligibleKeys':len(out),'duplicateKeysQuarantined':len(dupes),
        'quarantinedRows':n-len(out)}

def load_outcomes(path,start,end):
    if day(start)>day(end):raise ValueError('Inverted evaluation dates')
    def gen():
        for r in rows(path,('key','date','Cancelled','Diverted','ArrDel15','DepDelay')):
            d=day(r['date'])
            if not start<=d<=end:raise ValueError('Outcome file contains dates outside declared cohort')
            yield r['key'],(d,labels(r))
    return unique_records(gen())

def load_candidate(path,manifest,target,horizon,start,allow_rank_only):
    required={'target','horizonMinutes','fitThrough','calibrationThrough','predictionSha256','trainingPrevalence'}
    if not required<=set(manifest) or manifest['target'] not in TARGETS:
        raise ValueError('Explicit trained target and model lineage required')
    if type(manifest['horizonMinutes']) is not int or manifest['horizonMinutes']!=horizon:
        raise ValueError('Different prediction horizon')
    fit=day(manifest['fitThrough']);cal=day(manifest['calibrationThrough'])
    if not fit<=cal<start:raise ValueError('Fit or calibration overlaps evaluation')
    if digest(path)!=manifest['predictionSha256']:raise ValueError('Frozen prediction hash mismatch')
    same=manifest['target']==target
    if not same and not allow_rank_only:raise ValueError('Cross-target probabilities cannot be graded as target probabilities')
    prior=manifest['trainingPrevalence']
    if same and (type(prior) not in (int,float) or not math.isfinite(prior) or not 0<prior<1):
        raise ValueError('Training-only prevalence required; never substitute evaluation prevalence')
    def gen():
        for r in rows(path,('key','p')):
            p=number(r['p'])
            if p is None or not 0<=p<=1:raise ValueError('Invalid probability')
            yield r['key'],p
    p,census=unique_records(gen())
    return p,census,same,prior

def grade(y,p,probability,prior):
    y=np.asarray(y,dtype=int);p=np.asarray(p,dtype=float)
    n=len(y);events=int(y.sum())
    if not n:return {'knownRows':0,'events':0,'auc':None,'averagePrecision':None,'probabilityMetrics':None}
    r={'knownRows':n,'events':events,'prevalence':events/n,
       'auc':float(roc_auc_score(y,p)) if 0<events<n else None,
       'averagePrecision':float(average_precision_score(y,p)) if events else None,
       'probabilityMetrics':None}
    if probability:
        brier=float(np.mean((p-y)**2));base=float(np.mean((prior-y)**2))
        bins=[]
        for k in range(10):
            ix=(p>=k/10)&(p<(k+1)/10) if k<9 else p>=.9
            if ix.any():bins.append({'bin':k,'rows':int(ix.sum()),'meanProbability':float(p[ix].mean()),'eventRate':float(y[ix].mean())})
        r['probabilityMetrics']={'brier':brier,'trainPrevalenceBaselineBrier':base,
            'brierSkill':1-brier/base,'logLoss':float(log_loss(y,p,labels=[0,1])),
            'ece':sum(b['rows']/n*abs(b['meanProbability']-b['eventRate']) for b in bins),'reliabilityBins':bins}
    return r

def roster_review_capacity(outcomes, loaded, target, rates=(.05,.1,.2)):
    """Fixed daily budget over the full eligible roster, with explicit abstention.

    Each candidate can rank only its own scored flights; no fabricated fallback
    scores. This complements, rather than replaces, matched common-support grades.
    """
    from collections import defaultdict
    groups=defaultdict(list)
    for key,(d,y) in outcomes.items():
        groups[d].append(key)
    events=sum(y[target]==1 for _,y in outcomes.values())
    unknown=sum(y[target] is None for _,y in outcomes.values())
    order={}
    for name,(pred,*_) in loaded.items():
        order[name]=[
            sorted((k for k in keys if k in pred),
                   key=lambda k:(-pred[k],hashlib.sha256(k.encode()).hexdigest()))
            for keys in groups.values()]
    result={}
    for rate in rates:
        slots=[math.ceil(len(keys)*rate) for keys in groups.values()]
        budget=sum(slots);models={}
        for name,ranked in order.items():
            selected=[key for keys,k in zip(ranked,slots) for key in keys[:k]]
            labels_selected=[outcomes[key][1][target] for key in selected]
            caught=labels_selected.count(1)
            missing=labels_selected.count(None)
            false=labels_selected.count(0)
            models[name]={'actualReviews':len(selected),'unusedReviewSlots':budget-len(selected),
                          'caughtKnownEvents':caught,'knownFalseReviews':false,
                          'unknownOutcomeReviews':missing,'missedKnownEvents':events-caught,
                          'knownEventRecall':caught/events if events else None,
                          'precisionAcrossActualReviewsBounds':{
                              'lower':caught/len(selected),'upper':(caught+missing)/len(selected)}
                              if selected else None}
        result[str(rate)]={'eligibleSchedules':len(outcomes),'knownPositiveEvents':events,
                           'unknownOutcomes':unknown,'dailyCapacitySlots':budget,'models':models}
    return {'denominator':'FULL_ELIGIBLE_ROSTER_INCLUDING_UNSCORED_AND_UNKNOWN_LABELS',
            'cohort':'INDEPENDENCE_NOT_ESTABLISHED_BY_THIS_EVALUATOR',
            'policy':'rank available scores only; abstain without filling missing scores',
            'capacities':result}


def evaluate(outcomes,candidates,target,horizon,start,end,allow_rank_only=False):
    if target not in TARGETS or horizon not in (90,120,360,1440):raise ValueError('Explicit target and horizon required')
    o,oc=load_outcomes(outcomes,start,end)
    if not o or not candidates:raise ValueError('No eligible comparison population')
    common=set(o);loaded={}
    for name,(path,manifest) in candidates.items():
        p,c,same,prior=load_candidate(path,manifest,target,horizon,start,allow_rank_only)
        common &= set(p);loaded[name]=(p,c,same,prior,manifest)
    keys=sorted(common)
    if not keys:raise ValueError('No common scored identities')
    all_labels=[o[k][1][target] for k in sorted(o)]
    yy=[o[k][1][target] for k in keys];known=np.array([v is not None for v in yy])
    y=[v for v in yy if v is not None]
    preds={name:np.array([p[k] for k in keys]) for name,(p,*_) in loaded.items()}
    result={'schema':'travnr-combined-target-correct-evaluation-v1','target':target,'horizonMinutes':horizon,
       'outcomeSha256':digest(outcomes),'evaluationStart':start,'evaluationEnd':end,'outcomeCensus':oc,
       'eligibleSchedules':len(o),'eligibleKnownEvents':sum(v==1 for v in all_labels),
       'eligibleUnknownOutcomes':sum(v is None for v in all_labels),'commonScoredSchedules':len(keys),
       'notCommonScoredSchedules':len(o)-len(keys),'knownEventsOutsideCommonSupport':sum(v==1 for v in all_labels)-sum(v==1 for v in yy),
       'commonUnknownOutcomes':sum(v is None for v in yy),'models':{},
       'sourceReceiptAndCommercialRightsEstablishedByThisEvaluator':False,'customerReady':False}
    for name,(p,c,same,prior,manifest) in loaded.items():
        result['models'][name]={'trainedTarget':manifest['target'],'predictionSha256':manifest['predictionSha256'],
            'fitThrough':manifest['fitThrough'],'calibrationThrough':manifest['calibrationThrough'],
            'gradeMode':'TARGET_PROBABILITY' if same else 'CROSS_TARGET_RANK_ONLY',
            'predictionCensus':c,'eligibleScored':len(set(o)&set(p)),
            'eligibleUnscored':len(set(o)-set(p)),'predictionKeysOutsideEligibleCohort':len(set(p)-set(o)),
            'matchedKnownGrade':grade(y,preds[name][known],same,prior)}
    # Matched all-scheduled *common scored* workload, not the full original roster.
    result['commonScoredAdvisorCapacity']=evaluate_all_scheduled_review_budget(
        [o[k][0] for k in keys],[hashlib.sha256(k.encode()).hexdigest() for k in keys],yy,preds)
    # The shared helper's default cohort label is too strong for an arbitrary export.
    result['commonScoredAdvisorCapacity']['cohort']='INDEPENDENCE_NOT_ESTABLISHED_BY_THIS_EVALUATOR'
    result['commonScoredAdvisorCapacity']['denominator']='COMMON_SCORED_SCHEDULES_INCLUDING_UNKNOWN_LABELS'
    result['fullRosterAdvisorCapacity']=roster_review_capacity(o,loaded,target)
    return result

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--outcomes',required=True,type=Path);p.add_argument('--candidate',action='append',required=True,nargs=3,metavar=('NAME','PREDICTIONS_CSV','MANIFEST_JSON'))
    p.add_argument('--target',required=True,choices=TARGETS);p.add_argument('--horizon',required=True,type=int)
    p.add_argument('--start',required=True);p.add_argument('--end',required=True)
    p.add_argument('--allow-cross-target-rank-only',action='store_true');p.add_argument('--out',required=True,type=Path)
    a=p.parse_args();c={}
    for name,pred,manifest in a.candidate:
        if name in c:raise ValueError('Duplicate candidate name')
        c[name]=(Path(pred),json.loads(Path(manifest).read_text()))
    r=evaluate(a.outcomes,c,a.target,a.horizon,a.start,a.end,a.allow_cross_target_rank_only)
    with a.out.open('x') as f:json.dump(r,f,indent=2,allow_nan=False)
if __name__=='__main__':main()
