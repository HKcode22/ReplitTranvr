#!/usr/bin/env python3
"""Original FAA peer network T6-to-T2 change ablation; historical only."""
import argparse,json,time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from functools import lru_cache
from pathlib import Path
import numpy as np,pandas as pd
from pilot_faa_network_models import (
    HUBS,FAA,HEADS,NAMES,EXPECTED_COHORT,cohort,source_local_to_utc,
    original_faa_index,network_features,build_vectors,sha,verify,
    roles,fit_candidate,fixed_mean,ALGORITHMS,write_json,FIELDS,binary_labels,
    metrics,paired_day_ci,evaluate_all_scheduled_review_budget)
from pilot_destination_coverage_models import ACTIVE_MONTHS

CHANGE_NAMES=tuple('change_T6_to_T2_'+k for k in NAMES)
VARIANTS=('CURRENT_NETWORK','CURRENT_NETWORK_CHANGE')
PREVIOUS_NETWORK_SHA='9c124d22e102e9d0d05fab3d1ade4ae0a325b8f13718a8893305d08dc15c7b78'

def change_vectors(current,earlier):
    # Both clocks use the same retained-notice semantics; a missing count
    # cannot become a zero difference. Coverage counts describe the archive.
    a,b=np.asarray(current),np.asarray(earlier)
    if a.shape!=b.shape or a.ndim!=2 or a.shape[1]!=len(NAMES) or np.isinf(a).any() or np.isinf(b).any():
        raise ValueError('Aligned finite-or-missing network vectors required')
    out=np.full(a.shape,np.nan,dtype=np.float32)
    known=np.isfinite(a)&np.isfinite(b)
    out[known]=a[known]-b[known]
    return out

def earlier_network_vectors(schedules,index):
    if list(schedules.columns)!=['date','origin','localMinute']:
        raise ValueError('Only outcome-free schedule columns permitted')
    earlier=np.full((len(schedules),len(NAMES)),np.nan,dtype=np.float32)
    statuses=Counter()
    @lru_cache(maxsize=65536)
    def context(day,apt,minute):
        scheduled=source_local_to_utc(day,f'{minute//60:02d}{minute%60:02d}',apt)
        # network_features only evaluates 24h trailing issuance, not service
        # validity. Shift its reference by exactly 4h: T2+30m becomes T6+30m.
        return network_features(index,apt,None if scheduled is None else scheduled-timedelta(hours=4))
    for i,r in enumerate(schedules.itertuples(index=False)):
        if r.date[:7] not in ACTIVE_MONTHS:
            statuses['UNUSED_Q2_SOURCE_ROWS']+=1;continue
        values,status=context(r.date,r.origin,int(r.localMinute))
        earlier[i]=values;statuses[status]+=1
    return earlier,dict(statuses)

def run_target(d,base,network,target,out):
    out.mkdir()
    masks,known=roles(d,target)
    for m in known.values():binary_labels(d.loc[m,target].to_numpy())
    if list(base.columns)!=list(FIELDS)+list(FAA)+list(NAMES) or not base.index.equals(d.index) or network.shape!=(len(d),len(CHANGE_NAMES)) or np.isinf(network).any():
        raise ValueError('Aligned original FAA and network features required')
    sets={VARIANTS[0]:base,VARIANTS[1]:pd.concat([base,pd.DataFrame(network,index=base.index,columns=CHANGE_NAMES)],axis=1)}
    dev=d.loc[masks['development']];good=dev[target].notna().to_numpy()
    y=binary_labels(dev.loc[good,target].to_numpy());days=dev.date.to_numpy()[good]
    labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    models={};pred={};receipts=[]
    for alg in ALGORITHMS:
        for v,x in sets.items():
            k=alg+'_'+v;r,p=fit_candidate(x,d,target,alg,masks,known,out)
            models[k]=r;pred[k]=p
            receipts.append({'target':target,'candidate':k,'fitRows':r['fitRows'],
              'fitSeconds':r['fitSeconds'],'modelSha256RunnerOnly':r['modelSha256RunnerOnly']})
            write_json(out/'partial-fit-receipts.json',{'actualCompletedFitCount':len(receipts),'fits':receipts,'customerReady':False})
            print('ACTUAL_ML_FIT',target,k,r['fitRows'],r['fitSeconds'],flush=True)
    ensembles={}
    for v in VARIANTS:
        k='MEAN_'+v;pred[k]=fixed_mean(pred['LightGBM_'+v],pred['CatBoost_'+v])
        ensembles[k]={'weights':[.5,.5],'developmentCalibrated':metrics(y,pred[k][good])}
    paired={a:paired_day_ci(days,y,pred[a+'_'+VARIANTS[0]][good],pred[a+'_'+VARIANTS[1]][good]) for a in (*ALGORITHMS,'MEAN')}
    pred['TRAIN_PREVALENCE']=np.full(len(dev),float(d.loc[known['train'],target].mean()))
    present=np.isfinite(network[masks['development'],2])
    sub={}
    for name,sel in [('paired_retained_notice_counts',present),('unknown_or_unpaired_notice_counts',~present)]:
        k=sel&good
        sub[name]={'scheduledRows':int(sel.sum()),'knownRows':int(k.sum()),
          'metrics':{a:metrics(binary_labels(dev.loc[k,target].to_numpy()),p[k]) for a,p in pred.items()} if k.any() else {}}
    report={'target':target,'actualModelFitCount':len(receipts),'models':models,'fixedEnsembles':ensembles,
      'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
      'scheduledRowsByRole':{k:int(v.sum()) for k,v in masks.items()},
      'evolutionCoverageByRole':{k:{'scheduledRows':int(v.sum()),'pairedNoticeCounts':int((v&np.isfinite(network[:,2])).sum()),
         'anyFiniteChange':int((v&np.isfinite(network).any(axis=1)).sum())} for k,v in masks.items()},
      'pairedEvolutionMinusCurrentBrier':paired,'evolutionCoverageSubgroups':sub,
      'allScheduledAdvisorCapacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred),
      'customerReady':False}
    write_json(out/'target-report.json',report)
    return report

def run(a):
    source=verify()
    for k,path in [('events',a.events),('plans',a.plans)]:
        if sha(path)!=source[k]['sha256']:raise ValueError('Original peer FAA SHA mismatch')
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:raise ValueError('Original matched cohort changed')
    index,census=original_faa_index(pd.read_parquet(a.events),pd.read_parquet(a.plans))
    a.out.mkdir()
    start=time.perf_counter()
    schedules=d[['date','origin','localMinute']]
    origin,current,status=build_vectors(schedules,index)
    vp=a.out/'current-private.npz';np.savez_compressed(vp,origin=origin,network=current)
    if sha(vp)!=PREVIOUS_NETWORK_SHA:raise ValueError('Previous exact network source fingerprint changed')
    earlier,prior_status=earlier_network_vectors(schedules,index)
    changes=change_vectors(current,earlier)
    if not np.isfinite(changes[:,2]).any():raise ValueError('No paired original retained notice counts')
    delta=a.out/'change-private.npz';np.savez_compressed(delta,earlier=earlier,changes=changes)
    source_seconds=time.perf_counter()-start
    write_json(a.out/'source-audit.json',{'cohortSha256':EXPECTED_COHORT,'originalFAA':source,
      'census':census,'currentVectorSha256':sha(vp),'earlierChangeVectorSha256':sha(delta),
      'currentStatusCounts':status,'earlierStatusCounts':prior_status,'sourceSeconds':source_seconds,
      'networkFeatureNames':list(NAMES),'changeFeatureNames':list(CHANGE_NAMES),
      'sourceCutoffBufferMinutes':30,'lookbackHours':24,'sourceHorizonMinutes':[360,120],
      'originExcludedFromNetwork':True,'historicalReceiverReceiptVerified':False,'customerReady':False})
    base=pd.concat([d[list(FIELDS)],pd.DataFrame(origin,index=d.index,columns=FAA),
       pd.DataFrame(current,index=d.index,columns=NAMES)],axis=1)
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks={t:pool.submit(run_target,d,base,changes,t,a.out/t) for t in HEADS}
        results={t:v.result() for t,v in tasks.items()}
    report={'schema':'travnr-pilot-faa-peer-network-evolution-v1','sourceCohortSha256':EXPECTED_COHORT,
      'originalSourceRows':len(d),'actualModelFitCount':sum(v['actualModelFitCount'] for v in results.values()),
      'variants':dict(zip(VARIANTS,(33,45))),'networkFeatureNames':list(CHANGE_NAMES),
      'parallelTargetWorkers':2,'currentVectorSha256':sha(vp),'changeVectorSha256':sha(delta),
      'sourceSeconds':source_seconds,'fitEvaluationWallSeconds':time.perf_counter()-start,
      'originExcludedFromNetwork':True,'sourceHorizonMinutes':[360,120],
      'q2OutcomesUsedForFitOrEvaluation':False,'independentHoldoutEvaluated':False,
      'historicalReceiverReceiptVerified':False,'customerReady':False,'promotionAllowed':False,'targets':results}
    if report['actualModelFitCount']!=8:raise ValueError('Expected eight actual fits')
    write_json(a.out/'report.json',report)
    print('FAA_NETWORK_EVOLUTION_EIGHT_FITS',json.dumps({'fits':8,'customerReady':False}),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','events','plans','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
