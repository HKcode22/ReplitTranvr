#!/usr/bin/env python3
"""Source ambiguity indicator ablation: never restore quarantined FAA levels."""
import argparse,json,time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
import numpy as np,pandas as pd
from pilot_faa_plan_conflict_models import (HUBS,FAA,HEADS,NAMES,EXPECTED_COHORT,cohort,source_local_to_utc,
 original_faa_index,build_vectors,sha,verify,roles,fit_candidate,fixed_mean,ALGORITHMS,write_json,FIELDS,
 binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget,PLAN_FIELDS,plan_conflicts,
 latest_plan_conflicted,ACTIVE_MONTHS)
from pilot_corrected_joint_state_models import qualify_corrected,CORRECTED_SHA
from pilot_faa_destination_models import PREVIOUS_NETWORK_SHA
VARIANTS=('CORRECTED_33','CORRECTED_WITH_CONFLICT_FLAG_34')

def indicator_vector(d,idx,conflicts):
    if list(d.columns)!=['date','origin','localMinute']:raise ValueError('Outcome-free schedule fields required')
    result=np.full(len(d),np.nan,dtype=np.float32)
    @lru_cache(maxsize=65536)
    def flag(day,apt,minute):
        scheduled=source_local_to_utc(day,f'{minute//60:02d}{minute%60:02d}',apt)
        if scheduled is None:return np.nan
        return float(latest_plan_conflicted(idx,conflicts,apt,scheduled))
    for i,r in enumerate(d.itertuples(index=False)):
        if r.date[:7] in ACTIVE_MONTHS:result[i]=flag(r.date,r.origin,int(r.localMinute))
    return result

def run_target(d,base,indicator,target,out):
    out.mkdir()
    masks,known=roles(d,target)
    for m in known.values():binary_labels(d.loc[m,target].to_numpy())
    if list(base.columns)!=list(FIELDS)+list(FAA)+list(NAMES) or not base.index.equals(d.index) or indicator.shape!=(len(d),) or not np.isin(indicator[~np.isnan(indicator)],[0,1]).all():
        raise ValueError('Aligned original FAA and network features required')
    flagged=indicator==1
    if not base.loc[flagged,PLAN_FIELDS].isna().all().all():raise ValueError('Quarantined values must remain missing')
    sets={VARIANTS[0]:base,VARIANTS[1]:base.assign(faa_latest_plan_conflict_indicator=indicator)}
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
    changed=flagged
    present=changed[masks['development']]
    sub={}
    for name,sel in [('flagged_plan_ambiguity',present),('unflagged_plan_ambiguity',~present)]:
        k=sel&good
        sub[name]={'scheduledRows':int(sel.sum()),'knownRows':int(k.sum()),
          'metrics':{a:metrics(binary_labels(dev.loc[k,target].to_numpy()),p[k]) for a,p in pred.items()} if k.any() else {}}
    report={'target':target,'actualModelFitCount':len(receipts),'models':models,'fixedEnsembles':ensembles,
      'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
      'scheduledRowsByRole':{k:int(v.sum()) for k,v in masks.items()},
      'flaggedRowsByRole':{k:int((v&changed).sum()) for k,v in masks.items()},
      'pairedIndicatorMinusCorrectedBrier':paired,'planChangeSubgroups':sub,
      'allScheduledAdvisorCapacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred),
      'customerReady':False}
    write_json(out/'target-report.json',report)
    return report


def run(a):
    source=verify()
    for k,path in [('events',a.events),('plans',a.plans)]:
        if sha(path)!=source[k]['sha256']:raise ValueError('Original FAA SHA mismatch')
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:raise ValueError('Original cohort changed')
    plans=pd.read_parquet(a.plans);idx,_=original_faa_index(pd.read_parquet(a.events),plans)
    schedule=d[['date','origin','localMinute']]
    a.out.mkdir()
    origin,network,states=build_vectors(schedule,idx)
    vp=a.out/'old-private.npz';np.savez_compressed(vp,origin=origin,network=network)
    if sha(vp)!=PREVIOUS_NETWORK_SHA:raise ValueError('Original comparator fingerprint changed')
    fixed,counts=qualify_corrected(schedule,origin,network,idx,plans,a.out)
    indicator=indicator_vector(schedule,idx,plan_conflicts(plans))
    base=pd.concat([d[list(FIELDS)],pd.DataFrame(fixed,index=d.index,columns=FAA),pd.DataFrame(network,index=d.index,columns=NAMES)],axis=1)
    mask,_=roles(d,'cancellation')
    flagged={k:int((v&(indicator==1)).sum()) for k,v in mask.items()}
    if not all(flagged.values()):raise ValueError('No observed source ambiguity in required roles')
    if np.any((~np.isclose(origin,fixed,equal_nan=True).all(axis=1))&(indicator!=1)):raise ValueError('Correction and flag disagree')
    ip=a.out/'indicator-private.npy';np.save(ip,indicator,allow_pickle=False)
    audit={'cohortSha256':EXPECTED_COHORT,'correctedVectorSha256':CORRECTED_SHA,
      'indicatorSha256':sha(ip),'changedRowsByRole':counts,'flaggedRowsByRole':flagged,
      'sourceSelectionUsesOutcomes':False,'historicalReceiverReceiptVerified':False,'customerReady':False}
    write_json(a.out/'source-audit.json',audit)
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks={t:pool.submit(run_target,d,base,indicator,t,a.out/t) for t in HEADS}
        targets={t:v.result() for t,v in tasks.items()}
    report={'schema':'travnr-pilot-plan-quality-indicator-ablation-v1','actualModelFitCount':sum(v['actualModelFitCount'] for v in targets.values()),
      'variants':dict(zip(VARIANTS,(33,34))),'sourceAudit':audit,'targets':targets,
      'fitEvaluationWallSeconds':time.perf_counter()-start,'parallelTargetWorkers':2,
      'q2OutcomesUsedForFitOrEvaluation':False,'independentHoldoutEvaluated':False,
      'historicalReceiverReceiptVerified':False,'customerReady':False,'promotionAllowed':False}
    if report['actualModelFitCount']!=8:raise ValueError('Expected eight actual fits')
    write_json(a.out/'report.json',report)
    print('PLAN_QUALITY_INDICATOR_EIGHT_FITS',json.dumps({'fits':8,'customerReady':False}),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','events','plans','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
