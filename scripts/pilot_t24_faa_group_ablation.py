#!/usr/bin/env python3
"""Post-development explanatory T24 FAA origin-versus-peer group ablation.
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
BASE='ORIGIN_ONLY'
CHALLENGER='PEER_ONLY'
VARIANTS={BASE:len(FIELDS)+len(FAA),CHALLENGER:len(FIELDS)+len(NAMES)}
MIN_POSITIVE=100

def source_gate(origin,network,masks):
    from pilot_t24_faa_notice_value import source_gate as original_gate
    # Each group must independently have positive notice support; neither may
    # borrow the other group's coverage. Existing positive-count gate unchanged.
    origin_census,origin_ok=original_gate(origin,np.full_like(network,np.nan),masks)
    peer_census,peer_ok=original_gate(np.full_like(origin,np.nan),network,masks)
    return {'origin':origin_census,'peer':peer_census},origin_ok and peer_ok

def run_target(d,sets,target,out):
    out.mkdir()
    masks,known=roles(d,target)
    expected={BASE:list(FIELDS)+list(FAA),CHALLENGER:list(FIELDS)+list(NAMES)}
    if list(sets)!=list(VARIANTS) or any(list(x.columns)!=expected[v] or not x.index.equals(d.index) for v,x in sets.items()):
        raise ValueError('Exact matched origin and peer FAA columns required')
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
        'pairedPeerMinusOriginBrier':paired,'allScheduledAdvisorCapacity':capacity,'customerReady':False}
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
    print('T24_FAA_GROUP_SOURCE_CENSUS',audit,flush=True)
    report={'schema':'travnr-pilot-t24-faa-group-ablation-v1','actualModelFitCount':0,'variants':VARIANTS,
        'sourceAudit':audit,'postDevelopmentExplanatoryStudy':True,'status':'SOURCE_COVERAGE_HOLD_NO_FIT','q2OutcomesUsedForFitOrEvaluation':False,
        'independentHoldoutEvaluated':False,'historicalReceiverReceiptVerified':False,'promotionAllowed':False,'customerReady':False}
    if not admitted:
        write_json(a.out/'report.json',report);return
    static=d[list(FIELDS)]
    sets={BASE:pd.concat([static,pd.DataFrame(origin,index=d.index,columns=list(FAA))],axis=1),
          CHALLENGER:pd.concat([static,pd.DataFrame(network,index=d.index,columns=list(NAMES))],axis=1)}
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks={t:pool.submit(run_target,d,sets,t,a.out/t) for t in HEADS}
        targets={t:v.result() for t,v in tasks.items()}
    report.update(targets=targets,actualModelFitCount=sum(v['actualModelFitCount'] for v in targets.values()),
        fitEvaluationWallSeconds=time.perf_counter()-start,status='MATCHED_T24_FAA_GROUP_ABLATION')
    if report['actualModelFitCount']!=8:raise ValueError('Incomplete full fit receipts')
    write_json(a.out/'report.json',report)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','events','plans','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
