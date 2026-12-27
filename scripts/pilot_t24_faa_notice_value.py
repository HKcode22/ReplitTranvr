#!/usr/bin/env python3
"""Distinct day-ahead FAA retained-notice value study, static comparator.
No SPC, no paid source, no prospective receipt, no independent holdout.
"""
import argparse,time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import pandas as pd
from pilot_t24_separate_horizon_models import (
    build_t24, FAA, NAMES, FIELDS, HEADS, HUBS, EXPECTED_COHORT,
    cohort, sha, verify, original_faa_index, plan_conflicts, roles, fit_candidate,
    fixed_mean, ALGORITHMS, write_json, binary_labels, metrics, paired_day_ci,
    evaluate_all_scheduled_review_budget)
BASE='STATIC'
CHALLENGER='T1440_FAA'
VARIANTS={BASE:len(FIELDS),CHALLENGER:len(FIELDS)+len(FAA)+len(NAMES)}
MIN_POSITIVE=100

def source_gate(origin,network,masks):
    if origin.ndim!=2 or network.ndim!=2 or origin.shape[1]!=len(FAA) or network.shape[1]!=len(NAMES) or len(origin)!=len(network):
        raise ValueError('Aligned FAA arrays required')
    if np.isinf(origin).any() or np.isinf(network).any():
        raise ValueError('Infinite FAA feature')
    if set(masks)!={'train','calibration','development'}:
        raise ValueError('Exact roles required')
    # Positive retained origin/peer notices, not mere zero counts or missingness.
    positive=(origin[:,0]>0)|(network[:,0]>0)
    combined=np.column_stack([origin,network])
    census={}
    for k,m in masks.items():
        if m.dtype!=bool or m.shape!=(len(origin),):raise ValueError('Invalid source role mask')
        rows=combined[m&positive]
        # Distinct vectors among actual positive notice rows; NaNs are a single missing token.
        unique=len({tuple(None if np.isnan(v) else float(v) for v in row) for row in rows})
        census[k]={'scheduledRows':int(m.sum()),'positiveNoticeRows':int((m&positive).sum()),'distinctPositiveVectors':unique}
    if np.any(sum(m.astype(int) for m in masks.values())>1):raise ValueError('Overlapping source roles')
    return census,all(x['positiveNoticeRows']>=MIN_POSITIVE and x['distinctPositiveVectors']>=2 for x in census.values())

def run_target(d,sets,target,out):
    out.mkdir()
    masks,known=roles(d,target)
    expected={BASE:list(FIELDS),CHALLENGER:list(FIELDS)+list(FAA)+list(NAMES)}
    if list(sets)!=list(VARIANTS) or any(list(x.columns)!=expected[v] or not x.index.equals(d.index) for v,x in sets.items()):
        raise ValueError('Exact matched static and day-ahead FAA columns required')
    dev=d.loc[masks['development']];good=dev[target].notna().to_numpy()
    y=binary_labels(dev.loc[good,target].to_numpy());days=dev.date.to_numpy()[good]
    labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    models={};pred={};receipts=[]
    for alg in ALGORITHMS:
        for v,x in sets.items():
            key=alg+'_'+v
            r,p=fit_candidate(x,d,target,alg,masks,known,out)
            models[key]=r;pred[key]=p
            receipts.append({'target':target,'candidate':key,'fitRows':r['fitRows'],'fitSeconds':r['fitSeconds'],'modelSha256RunnerOnly':r['modelSha256RunnerOnly']})
            write_json(out/'partial-fit-receipts.json',{'actualCompletedFitCount':len(receipts),'fits':receipts,'customerReady':False})
            print('ACTUAL_ML_FIT',target,key,r['fitRows'],r['fitSeconds'],flush=True)
    ensembles={}
    for v in VARIANTS:
        key='MEAN_'+v
        pred[key]=fixed_mean(pred['LightGBM_'+v],pred['CatBoost_'+v])
        ensembles[key]={'weights':[.5,.5],'developmentCalibrated':metrics(y,pred[key][good])}
    paired={a:paired_day_ci(days,y,pred[a+'_'+BASE][good],pred[a+'_'+CHALLENGER][good]) for a in (*ALGORITHMS,'MEAN')}
    pred['TRAIN_PREVALENCE']=np.full(len(dev),float(d.loc[known['train'],target].mean()))
    capacity=evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred)
    report={'target':target,'actualModelFitCount':len(receipts),'models':models,'fixedEnsembles':ensembles,
        'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
        'scheduledRowsByRole':{k:int(v.sum()) for k,v in masks.items()},
        'pairedChallengerMinusStaticBrier':paired,'allScheduledAdvisorCapacity':capacity,'customerReady':False}
    write_json(out/'target-report.json',report)
    return report

def run(a):
    source=verify()
    for k,path in [('events',a.events),('plans',a.plans)]:
        if sha(path)!=source[k]['sha256']:raise ValueError('Original FAA SHA mismatch')
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:raise ValueError('Original cohort changed')
    plans=pd.read_parquet(a.plans)
    index,_=original_faa_index(pd.read_parquet(a.events),plans)
    a.out.mkdir()
    # Empty SPC indices are never used as predictors. Existing T24 kernels retain
    # strict buffered cutoff and conflict quarantine; no previous study edited.
    origin,network,_=build_t24(d[['date','origin','localMinute']],index,{h:([],[]) for h in HUBS},plan_conflicts(plans))
    masks,_=roles(d,'cancellation')
    census,admitted=source_gate(origin,network,masks)
    vector=a.out/'runner-private-faa.npz'
    np.savez_compressed(vector,origin=origin,network=network)
    audit={'cohortSha256':EXPECTED_COHORT,'faaSourceSha256':{k:source[k]['sha256'] for k in ('events','plans')},
        'vectorSha256':sha(vector),'coverageByRole':census,'sourceSelectionUsesOutcomes':False,
        'predictionHorizonMinutes':1440,'assumedPublicationBufferMinutes':30,'minimumPositiveRowsEachRole':MIN_POSITIVE,
        'minimumDistinctPositiveVectorsEachRole':2,'admitted':admitted,'spcUsed':False,'customerReady':False}
    write_json(a.out/'source-audit.json',audit)
    print('T24_FAA_SOURCE_CENSUS',audit,flush=True)
    report={'schema':'travnr-pilot-t24-faa-notice-value-v1','actualModelFitCount':0,'variants':VARIANTS,
        'sourceAudit':audit,'status':'SOURCE_COVERAGE_HOLD_NO_FIT','q2OutcomesUsedForFitOrEvaluation':False,
        'independentHoldoutEvaluated':False,'historicalReceiverReceiptVerified':False,'promotionAllowed':False,'customerReady':False}
    if not admitted:
        write_json(a.out/'report.json',report);return
    static=d[list(FIELDS)]
    sets={BASE:static,CHALLENGER:pd.concat([static,pd.DataFrame(np.column_stack([origin,network]),index=d.index,columns=list(FAA)+list(NAMES))],axis=1)}
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks={t:pool.submit(run_target,d,sets,t,a.out/t) for t in HEADS}
        targets={t:v.result() for t,v in tasks.items()}
    report.update(targets=targets,actualModelFitCount=sum(v['actualModelFitCount'] for v in targets.values()),
        fitEvaluationWallSeconds=time.perf_counter()-start,status='MATCHED_T24_FAA_STATIC_COMPARISON')
    if report['actualModelFitCount']!=8:raise ValueError('Incomplete full fit receipts')
    write_json(a.out/'report.json',report)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','events','plans','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
