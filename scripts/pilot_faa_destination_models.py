#!/usr/bin/env python3
"""Route-specific destination FAA notices at origin T2, not arrival validity."""
import argparse,bisect,json,math,time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
import numpy as np,pandas as pd
from pilot_faa_network_models import (
    HUBS,FAA,HEADS,NAMES,EXPECTED_COHORT,cohort,source_local_to_utc,
    original_faa_index,build_vectors,sha,verify,roles,fit_candidate,fixed_mean,
    ALGORITHMS,write_json,FIELDS,binary_labels,metrics,paired_day_ci,
    evaluate_all_scheduled_review_budget)
from pilot_six_hub_faa import epoch
from pilot_destination_coverage_models import ACTIVE_MONTHS

DEST_NAMES=tuple('destination_faa_'+k for k in (
    'retained_notices24','retained_gs24','retained_gdp24','retained_arr_sch24',
    'retained_weather24','retained_staff24','latest_notice_age_hours',
    'retained_notices6'))
VARIANTS=('CURRENT_NETWORK','CURRENT_NETWORK_DESTINATION')
PREVIOUS_NETWORK_SHA='9c124d22e102e9d0d05fab3d1ade4ae0a325b8f13718a8893305d08dc15c7b78'

def destination_features(index,origin,destination,scheduled):
    missing=[math.nan]*len(DEST_NAMES)
    if scheduled is None:return missing,'INVALID_SCHEDULE_CLOCK'
    if destination not in HUBS or destination==origin:return missing,'UNSUPPORTED_DESTINATION'
    cutoff=epoch(scheduled)-150*60
    lower=cutoff-24*3600
    src=index[destination]
    conflicts=src['ambiguousSourceMinutes']
    if bisect.bisect_right(conflicts,cutoff)>bisect.bisect_left(conflicts,lower):
        return missing,'DESTINATION_CONFLICT_QUARANTINED'
    ticks=src['issueTimes'];lo=bisect.bisect_left(ticks,lower);hi=bisect.bisect_right(ticks,cutoff)
    if lo==hi:return missing,'NO_RETAINED_DESTINATION_NOTICE_UNKNOWN'
    rows=src['events'][lo:hi]
    # These are counts of retained signed notices, not current restrictions.
    return ([float(len(rows)),float(sum(r['family']=='GS' for r in rows)),
      float(sum(r['family']=='GDP' for r in rows)),
      float(sum(r['family'] in ('ARR','SCH') for r in rows)),
      float(sum(math.isfinite(r['wx']) and r['wx']>=.5 for r in rows)),
      float(sum(math.isfinite(r['staff']) and r['staff']>=.5 for r in rows)),
      (cutoff-ticks[hi-1])/3600,float(hi-bisect.bisect_left(ticks,cutoff-6*3600))],
      'RETAINED_DESTINATION_NOTICE_PROXY_ONLY')

def destination_vectors(schedules,index):
    if list(schedules.columns)!=['date','origin','dest','localMinute']:
        raise ValueError('Only outcome-free schedule columns permitted')
    v=np.full((len(schedules),len(DEST_NAMES)),np.nan,dtype=np.float32)
    statuses=Counter()
    @lru_cache(maxsize=65536)
    def context(day,origin,dest,minute):
        scheduled=source_local_to_utc(day,f'{minute//60:02d}{minute%60:02d}',origin)
        return destination_features(index,origin,dest,scheduled)
    for i,r in enumerate(schedules.itertuples(index=False)):
        if r.date[:7] not in ACTIVE_MONTHS:
            statuses['UNUSED_Q2_SOURCE_ROWS']+=1;continue
        row,status=context(r.date,r.origin,r.dest,int(r.localMinute))
        v[i]=row;statuses[status]+=1
    return v,dict(statuses)

def run_target(d,base,network,target,out):
    out.mkdir()
    masks,known=roles(d,target)
    for m in known.values():binary_labels(d.loc[m,target].to_numpy())
    if list(base.columns)!=list(FIELDS)+list(FAA)+list(NAMES) or not base.index.equals(d.index) or network.shape!=(len(d),len(DEST_NAMES)) or np.isinf(network).any():
        raise ValueError('Aligned original FAA and network features required')
    sets={VARIANTS[0]:base,VARIANTS[1]:pd.concat([base,pd.DataFrame(network,index=base.index,columns=DEST_NAMES)],axis=1)}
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
    present=np.isfinite(network[masks['development'],0])
    sub={}
    for name,sel in [('retained_destination_notice',present),('unknown_or_unavailable_destination_notice',~present)]:
        k=sel&good
        sub[name]={'scheduledRows':int(sel.sum()),'knownRows':int(k.sum()),
          'metrics':{a:metrics(binary_labels(dev.loc[k,target].to_numpy()),p[k]) for a,p in pred.items()} if k.any() else {}}
    report={'target':target,'actualModelFitCount':len(receipts),'models':models,'fixedEnsembles':ensembles,
      'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
      'scheduledRowsByRole':{k:int(v.sum()) for k,v in masks.items()},
      'destinationCoverageByRole':{k:{'scheduledRows':int(v.sum()),'retainedDestinationNotice':int((v&np.isfinite(network[:,0])).sum()),
         'anyFiniteDestinationField':int((v&np.isfinite(network).any(axis=1)).sum())} for k,v in masks.items()},
      'pairedDestinationMinusCurrentBrier':paired,'destinationCoverageSubgroups':sub,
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
    origin,current,status=build_vectors(d[['date','origin','localMinute']],index)
    vp=a.out/'current-private.npz';np.savez_compressed(vp,origin=origin,network=current)
    if sha(vp)!=PREVIOUS_NETWORK_SHA:raise ValueError('Previous exact network source fingerprint changed')
    dest,ds=destination_vectors(d[['date','origin','dest','localMinute']],index)
    if not np.isfinite(dest[:,0]).any():raise ValueError('No retained destination notices')
    dp=a.out/'destination-private.npz';np.savez_compressed(dp,destination=dest)
    source_seconds=time.perf_counter()-start
    write_json(a.out/'source-audit.json',{'cohortSha256':EXPECTED_COHORT,'originalFAA':source,
      'census':census,'currentVectorSha256':sha(vp),'destinationVectorSha256':sha(dp),
      'networkStatusCounts':status,'destinationStatusCounts':ds,'sourceSeconds':source_seconds,
      'destinationFeatureNames':list(DEST_NAMES),'sourceCutoffBufferMinutes':30,
      'sourceCutoffRelativeToOriginScheduledDeparture':True,'actualArrivalTimeUsed':False,
      'historicalReceiverReceiptVerified':False,'customerReady':False})
    base=pd.concat([d[list(FIELDS)],pd.DataFrame(origin,index=d.index,columns=FAA),
        pd.DataFrame(current,index=d.index,columns=NAMES)],axis=1)
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks={t:pool.submit(run_target,d,base,dest,t,a.out/t) for t in HEADS}
        results={t:v.result() for t,v in tasks.items()}
    report={'schema':'travnr-pilot-route-specific-faa-destination-v1','sourceCohortSha256':EXPECTED_COHORT,
      'originalSourceRows':len(d),'actualModelFitCount':sum(v['actualModelFitCount'] for v in results.values()),
      'variants':dict(zip(VARIANTS,(33,41))),'destinationFeatureNames':list(DEST_NAMES),
      'parallelTargetWorkers':2,'currentVectorSha256':sha(vp),'destinationVectorSha256':sha(dp),
      'sourceSeconds':source_seconds,'fitEvaluationWallSeconds':time.perf_counter()-start,
      'originExcludedFromNetwork':True,'sourceCutoffRelativeToOriginScheduledDeparture':True,
      'actualArrivalTimeUsed':False,'q2OutcomesUsedForFitOrEvaluation':False,
      'independentHoldoutEvaluated':False,'historicalReceiverReceiptVerified':False,
      'customerReady':False,'promotionAllowed':False,'targets':results}
    if report['actualModelFitCount']!=8:raise ValueError('Expected eight actual fits')
    write_json(a.out/'report.json',report)
    print('FAA_DESTINATION_EIGHT_FITS',json.dumps({'fits':8,'customerReady':False}),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','events','plans','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
