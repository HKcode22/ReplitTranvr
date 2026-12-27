#!/usr/bin/env python3
"""Unified team early/late fusion, using preserved original FAA and public BTS.

Compare a frozen 21-column schedule model, a corrected 33-column FAA model,
their early 45-column feature fusion, and a predeclared equal-weight late
fusion. Not a refit or direct score comparison of the saved V2/V3 weights.
No new FAA/IEM/ADB requests, no exposed-outcome optimization or promotion.
"""
import argparse,json,time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np,pandas as pd
from pilot_corrected_joint_state_models import (
    verify,sha,cohort,EXPECTED_COHORT,original_faa_index,build_vectors,
    PREVIOUS_NETWORK_SHA,qualify_corrected,CORRECTED_SHA,COUNTS,FAA,NAMES,FIELDS)
from pilot_train_reference_features import (
    ACTIVE,SCHEDULE_COLS,SCHEDULE_NAMES,schedule_features,roles,fit_candidate,
    fixed_mean,ALGORITHMS,write_json,binary_labels,metrics,paired_day_ci,
    evaluate_all_scheduled_review_budget,HEADS)

VARIANTS={'SCHEDULE':21,'FAA':33,'EARLY':45}
LATE='MEAN_LATE'
def make_sets(d,fixed,network):
    if not d.index.is_unique or not d.date.str[:7].isin(ACTIVE).all() or fixed.shape!=(len(d),len(FAA)) or network.shape!=(len(d),len(NAMES)):
        raise ValueError('Exact active schedule and aligned FAA arrays required')
    if np.isinf(fixed).any() or np.isinf(network).any():
        raise ValueError('Invalid infinite source values')
    static=d[list(FIELDS)].copy()
    ref=schedule_features(d[list(SCHEDULE_COLS)])
    faa=pd.DataFrame(fixed,index=d.index,columns=FAA)
    peer=pd.DataFrame(network,index=d.index,columns=NAMES)
    sets={'SCHEDULE':pd.concat([static,ref],axis=1),'FAA':pd.concat([static,faa,peer],axis=1),
          'EARLY':pd.concat([static,faa,peer,ref],axis=1)}
    if {k:len(v.columns) for k,v in sets.items()}!=VARIANTS or any(not v.columns.is_unique or not v.index.equals(d.index) for v in sets.values()):
        raise ValueError('Fusion columns or ordering changed')
    return sets

def ensembles_from(pred):
    means={f'MEAN_{v}':fixed_mean(pred[f'LightGBM_{v}'],pred[f'CatBoost_{v}']) for v in VARIANTS}
    means[LATE]=fixed_mean(means['MEAN_SCHEDULE'],means['MEAN_FAA'])
    return means

def fit_target(d,sets,target,out):
    out.mkdir()
    masks,known=roles(d,target)
    dev=d.loc[masks['development']]
    good=dev[target].notna().to_numpy()
    y=binary_labels(dev.loc[good,target].to_numpy());days=dev.date.to_numpy()[good]
    labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    results={};pred={};receipts=[]
    for alg in ALGORITHMS:
        for variant,x in sets.items():
            k=alg+'_'+variant
            result,p=fit_candidate(x,d,target,alg,masks,known,out)
            results[k]=result;pred[k]=p
            receipts.append({'target':target,'candidate':k,'fitRows':result['fitRows'],
                'fitSeconds':result['fitSeconds'],'modelSha256RunnerOnly':result['modelSha256RunnerOnly']})
            write_json(out/'partial-fit-receipts.json',{'actualCompletedFitCount':len(receipts),'fits':receipts,'customerReady':False})
            print('ACTUAL_ML_FIT',target,k,result['fitRows'],result['fitSeconds'],flush=True)
    means=ensembles_from(pred)
    pred.update(means)
    paired={k:paired_day_ci(days,y,means['MEAN_FAA'][good],v[good]) for k,v in means.items() if k!='MEAN_FAA'}
    pred['TRAIN_PREVALENCE']=np.full(len(dev),float(d.loc[known['train'],target].mean()))
    report={'target':target,'actualModelFitCount':len(receipts),'models':results,
        'fixedEnsembles':{k:metrics(y,p[good]) for k,p in means.items()},
        'pairedMinusCorrectedFaaBrier':paired,'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
        'scheduledRowsByRole':{k:int(v.sum()) for k,v in masks.items()},
        'allScheduledAdvisorCapacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred),
        'customerReady':False}
    write_json(out/'target-report.json',report)
    return report

def run(a):
    source=verify()
    for role,path in [('events',a.events),('plans',a.plans)]:
        if sha(path)!=source[role]['sha256']:raise ValueError('Preserved FAA blob mismatch')
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:raise ValueError('Original cohort drift')
    plans=pd.read_parquet(a.plans)
    idx,_=original_faa_index(pd.read_parquet(a.events),plans)
    a.out.mkdir()
    origin,net,states=build_vectors(d[['date','origin','localMinute']],idx)
    vp=a.out/'runner-private-original.npz';np.savez_compressed(vp,origin=origin,network=net)
    if sha(vp)!=PREVIOUS_NETWORK_SHA:raise ValueError('Original FAA network vector changed')
    fixed,counts=qualify_corrected(d[['date','origin','localMinute']],origin,net,idx,plans,a.out)
    if counts!=COUNTS:raise ValueError('Corrected census drift')
    active=d.date.str[:7].isin(ACTIVE).to_numpy()
    d=d.loc[active].copy()
    sets=make_sets(d,fixed[active],net[active])
    report={'schema':'travnr-pilot-unified-faa-schedule-fusion-v1','status':'PREFIT',
        'cohortSha256':EXPECTED_COHORT,'sourceVectorSha256':CORRECTED_SHA,
        'originalSourceVectorSha256':PREVIOUS_NETWORK_SHA,'originalFAA':source,
        'changedRowsByRole':counts,'sourceStatusCounts':states,'variants':VARIANTS,
        'sourceRequestsBeyondBts':0,'actualModelFitCount':0,'parallelTargetWorkers':2,
        'withinFamilyLearnerWeights':[.5,.5],'lateFusionFamilyWeights':[.5,.5],
        'sourceReceiptIndependentlyVerified':False,'originalScheduleAsOfVerified':False,
        'q2OutcomesUsedForFitOrEvaluation':False,'independentHoldoutEvaluated':False,
        'customerReady':False,'promotionAllowed':False,'refitOfSavedV2V3':False}
    write_json(a.out/'report.json',report)
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={t:pool.submit(fit_target,d,sets,t,a.out/t) for t in HEADS}
        targets={t:f.result() for t,f in jobs.items()}
    report.update(targets=targets,actualModelFitCount=sum(t['actualModelFitCount'] for t in targets.values()),
                  wallSeconds=time.perf_counter()-start,status='MATCHED_UNIFIED_RESEARCH_ONLY')
    if report['actualModelFitCount']!=12:raise ValueError('Expected twelve actual fits')
    write_json(a.out/'report.json',report)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','events','plans','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
