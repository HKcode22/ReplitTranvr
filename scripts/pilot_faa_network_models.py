#!/usr/bin/env python3
"""Six-hub archived FAA network advisory context; historical research only."""
import argparse,bisect,json,math,time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
import numpy as np
import pandas as pd
from pilot_six_hub_methistory import HUBS,cohort,source_local_to_utc
from pilot_six_hub_faa import FEATURES as FAA,original_faa_index,signed_airport_features,epoch
from pilot_six_hub_joint_faa_metar import HEADS,sha
from pilot_faa_source_preflight import verify
from pilot_source_evolution_models import roles,fit_candidate,fixed_mean,ALGORITHMS
from pilot_destination_earlier_models import write_json
from compare_family_catboost import FIELDS,binary_labels,metrics,paired_day_ci
from review_budget import evaluate_all_scheduled_review_budget

NAMES=tuple('net_faa_'+s for s in (
 'peer_hubs_with_retained_notice24','peer_hubs_quarantined24',
 'retained_notices24','retained_gs24','retained_gdp24',
 'retained_weather24','retained_staff24','peer_hubs_with_gs24',
 'peer_hubs_with_gdp24','peer_hubs_with_weather24',
 'latest_notice_age_hours','max_peer_notices24'))
VARIANTS=('ORIGIN_FAA','ORIGIN_FAA_NETWORK')
EXPECTED_COHORT='0da6160aa1bcbd1bb7902236c5b8091fb231c8a882de0ce351321a352b7e9cac'

def network_features(index,origin,scheduled):
    if origin not in HUBS:raise ValueError('Unknown origin')
    if scheduled is None:return [math.nan]*len(NAMES),'INVALID_SCHEDULE_CLOCK'
    cutoff=epoch(scheduled)-150*60
    lower=cutoff-24*3600
    groups=[];quarantined=0
    for airport in HUBS:
        if airport==origin:continue
        src=index[airport];conflicts=src['ambiguousSourceMinutes']
        if bisect.bisect_right(conflicts,cutoff)>bisect.bisect_left(conflicts,lower):
            quarantined+=1;continue
        ticks=src['issueTimes'];lo=bisect.bisect_left(ticks,lower);hi=bisect.bisect_right(ticks,cutoff)
        if lo==hi:continue
        rows=src['events'][lo:hi]
        # Counts describe retained notices only, not absence/presence of active restrictions.
        groups.append((len(rows),sum(r['family']=='GS' for r in rows),
            sum(r['family']=='GDP' for r in rows),
            sum(math.isfinite(r['wx']) and r['wx']>=.5 for r in rows),
            sum(math.isfinite(r['staff']) and r['staff']>=.5 for r in rows),ticks[hi-1]))
    if not groups:return [0.,float(quarantined)]+[math.nan]*10,'NO_UNAMBIGUOUS_PEER_NOTICE_UNKNOWN'
    result=[float(len(groups)),float(quarantined)]
    result.extend(float(sum(g[i] for g in groups)) for i in range(5))
    result.extend(float(sum(g[i]>0 for g in groups)) for i in (1,2,3))
    result.extend([(cutoff-max(g[5] for g in groups))/3600,float(max(g[0] for g in groups))])
    if len(result)!=len(NAMES) or not all(math.isfinite(v) for v in result):
        raise ValueError('Network feature contract')
    return result,'RETAINED_PEER_NOTICE_PROXY_ONLY'

def build_vectors(d,index):
    if list(d.columns)!=['date','origin','localMinute']:
        raise ValueError('Only outcome-free schedule columns permitted')
    origin=np.full((len(d),len(FAA)),np.nan,dtype=np.float32)
    network=np.full((len(d),len(NAMES)),np.nan,dtype=np.float32)
    statuses=Counter()
    @lru_cache(maxsize=65536)
    def context(day,apt,minute):
        scheduled=source_local_to_utc(day,f'{minute//60:02d}{minute%60:02d}',apt)
        a,ast=signed_airport_features(index,apt,scheduled,120)
        b,bst=network_features(index,apt,scheduled)
        return a,b,ast,bst
    for i,r in enumerate(d.itertuples(index=False)):
        if r.date[:7] not in ('2025-01','2025-04','2025-07','2025-10','2026-01','2026-02','2026-03'):
            statuses['UNUSED_Q2_SOURCE_ROWS']+=1;continue
        a,b,ast,bst=context(r.date,r.origin,int(r.localMinute))
        origin[i]=a;network[i]=b;statuses[bst]+=1
    return origin,network,dict(statuses)

def run_target(d,base,network,target,out):
    out.mkdir()
    masks,known=roles(d,target)
    for m in known.values():binary_labels(d.loc[m,target].to_numpy())
    if list(base.columns)!=list(FIELDS)+list(FAA) or not base.index.equals(d.index) or network.shape!=(len(d),len(NAMES)) or np.isinf(network).any():
        raise ValueError('Aligned original FAA and network features required')
    sets={VARIANTS[0]:base,VARIANTS[1]:pd.concat([base,pd.DataFrame(network,index=base.index,columns=NAMES)],axis=1)}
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
    present=network[masks['development'],0]>0
    sub={}
    for name,sel in [('retained_peer_notice',present),('no_qualified_peer_notice',~present)]:
        k=sel&good
        sub[name]={'scheduledRows':int(sel.sum()),'knownRows':int(k.sum()),
          'metrics':{a:metrics(binary_labels(dev.loc[k,target].to_numpy()),p[k]) for a,p in pred.items()} if k.any() else {}}
    report={'target':target,'actualModelFitCount':len(receipts),'models':models,'fixedEnsembles':ensembles,
      'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
      'scheduledRowsByRole':{k:int(v.sum()) for k,v in masks.items()},
      'peerCoverageByRole':{k:{'scheduledRows':int(v.sum()),'anyRetainedPeerNotice':int((v&(network[:,0]>0)).sum()),
         'anyQuarantinedPeer':int((v&(network[:,1]>0)).sum())} for k,v in masks.items()},
      'pairedNetworkMinusOriginBrier':paired,'peerCoverageSubgroups':sub,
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
    origin,network,status=build_vectors(d[['date','origin','localMinute']],index)
    if not (network[:,0]>0).any():raise ValueError('No original peer network notices')
    source_seconds=time.perf_counter()-start
    vp=a.out/'private-source-vectors.npz';np.savez_compressed(vp,origin=origin,network=network)
    write_json(a.out/'source-audit.json',{'cohortSha256':EXPECTED_COHORT,'originalFAA':source,
      'census':census,'vectorSha256':sha(vp),'statusCounts':status,'sourceSeconds':source_seconds,
      'networkFeatureNames':list(NAMES),'sourceCutoffBufferMinutes':30,'lookbackHours':24,
      'originExcludedFromNetwork':True,'historicalReceiverReceiptVerified':False,'customerReady':False})
    base=pd.concat([d[list(FIELDS)],pd.DataFrame(origin,index=d.index,columns=FAA)],axis=1)
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks={t:pool.submit(run_target,d,base,network,t,a.out/t) for t in HEADS}
        results={t:v.result() for t,v in tasks.items()}
    report={'schema':'travnr-pilot-faa-peer-network-ablation-v1','sourceCohortSha256':EXPECTED_COHORT,
      'originalSourceRows':len(d),'actualModelFitCount':sum(v['actualModelFitCount'] for v in results.values()),
      'variants':dict(zip(VARIANTS,(21,33))),'networkFeatureNames':list(NAMES),
      'parallelTargetWorkers':2,'sourceVectorSha256':sha(vp),'sourceSeconds':source_seconds,
      'fitEvaluationWallSeconds':time.perf_counter()-start,'originExcludedFromNetwork':True,
      'q2OutcomesUsedForFitOrEvaluation':False,'independentHoldoutEvaluated':False,
      'historicalReceiverReceiptVerified':False,'customerReady':False,'promotionAllowed':False,'targets':results}
    if report['actualModelFitCount']!=8:raise ValueError('Expected eight actual fits')
    write_json(a.out/'report.json',report)
    print('FAA_PEER_NETWORK_EIGHT_FITS',json.dumps({'fits':8,'sourceStatusCounts':status,'customerReady':False}),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','events','plans','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
