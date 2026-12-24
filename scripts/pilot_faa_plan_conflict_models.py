#!/usr/bin/env python3
"""Correct arbitrary same-signature planning-level selection, preserving old vector.
Historical signature proxies only. No new source calls or protected evaluation.
"""
import argparse,bisect,json,math,time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
import numpy as np,pandas as pd
from pilot_faa_network_models import (HUBS,FAA,HEADS,NAMES,EXPECTED_COHORT,cohort,
    source_local_to_utc,original_faa_index,build_vectors,sha,verify,roles,
    fit_candidate,fixed_mean,ALGORITHMS,write_json,FIELDS,binary_labels,metrics,
    paired_day_ci,evaluate_all_scheduled_review_budget)
from pilot_faa_destination_models import PREVIOUS_NETWORK_SHA
from pilot_original_faa_census import audit_frame
from pilot_six_hub_faa import epoch
from pilot_destination_coverage_models import ACTIVE_MONTHS
PLAN_FIELDS=['faa_latest_signed_plan_level','faa_latest_signed_plan_age_hours']
VARIANTS=('CURRENT_NETWORK','CONFLICT_AWARE_PLAN')

def plan_conflicts(plans):
    valid,_=audit_frame(plans,'plans')
    out={a:[] for a in HUBS}
    for (apt,sig),group in valid.loc[valid.apt.isin(HUBS)].groupby(['apt','sig']):
        values={None if pd.isna(x) else float(x) for x in group.lvl}
        if len(values)>1 or any(x is not None and not math.isfinite(x) for x in values):
            out[apt].append(epoch(sig))
    return {a:sorted(v) for a,v in out.items()}

def latest_plan_conflicted(idx,conflicts,airport,scheduled):
    if scheduled is None:return False
    cutoff=epoch(scheduled)-150*60
    ticks=idx[airport]['planTimes'];pos=bisect.bisect_right(ticks,cutoff)-1
    if pos<0 or cutoff-ticks[pos]>18*3600:return False
    latest=ticks[pos];c=conflicts[airport];i=bisect.bisect_left(c,latest)
    return i<len(c) and c[i]==latest

def corrected_origin(d,origin,idx,conflicts):
    if list(d.columns)!=['date','origin','localMinute'] or origin.shape!=(len(d),len(FAA)):
        raise ValueError('Matched outcome-free schedule rows only')
    result=origin.copy();positions=[list(FAA).index(k) for k in PLAN_FIELDS]
    @lru_cache(maxsize=65536)
    def check(day,apt,minute):
        scheduled=source_local_to_utc(day,f'{minute//60:02d}{minute%60:02d}',apt)
        return latest_plan_conflicted(idx,conflicts,apt,scheduled)
    for i,r in enumerate(d.itertuples(index=False)):
        if r.date[:7] in ACTIVE_MONTHS and check(r.date,r.origin,int(r.localMinute)):
            result[i,positions]=np.nan
    return result

def source_preflight(plans_path,out):
    source=verify()
    if sha(plans_path)!=source['plans']['sha256']:raise ValueError('Original plan source fingerprint changed')
    conflicts=plan_conflicts(pd.read_parquet(plans_path))
    # Source-only census includes archived timestamps, not later flight labels.
    counts={a:len(v) for a,v in conflicts.items()}
    out.mkdir(exist_ok=False)
    report={'conflictingSignatureMinutesByHub':counts,'totalConflictMinutes':sum(counts.values()),
        'sourceSha256':source['plans']['sha256'],'customerReady':False,'modelTrained':False}
    write_json(out/'source-preflight.json',report)
    print('FAA_PLAN_CONFLICT_SOURCE_CENSUS',json.dumps(report),flush=True)
    return report

def run_target(d,base,corrected,target,out):
    out.mkdir()
    masks,known=roles(d,target)
    for m in known.values():binary_labels(d.loc[m,target].to_numpy())
    if list(base.columns)!=list(FIELDS)+list(FAA)+list(NAMES) or not base.index.equals(d.index) or list(corrected.columns)!=list(base.columns) or not corrected.index.equals(base.index):
        raise ValueError('Aligned original FAA and network features required')
    sets={VARIANTS[0]:base,VARIANTS[1]:corrected}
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
    changed=~np.isclose(base[PLAN_FIELDS].to_numpy(),corrected[PLAN_FIELDS].to_numpy(),equal_nan=True).all(axis=1)
    present=changed[masks['development']]
    sub={}
    for name,sel in [('changed_plan_fields',present),('unchanged_plan_fields',~present)]:
        k=sel&good
        sub[name]={'scheduledRows':int(sel.sum()),'knownRows':int(k.sum()),
          'metrics':{a:metrics(binary_labels(dev.loc[k,target].to_numpy()),p[k]) for a,p in pred.items()} if k.any() else {}}
    report={'target':target,'actualModelFitCount':len(receipts),'models':models,'fixedEnsembles':ensembles,
      'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
      'scheduledRowsByRole':{k:int(v.sum()) for k,v in masks.items()},
      'changedRowsByRole':{k:int((v&changed).sum()) for k,v in masks.items()},
      'pairedCorrectedMinusCurrentBrier':paired,'planChangeSubgroups':sub,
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
    conflicts=plan_conflicts(plans)
    a.out.mkdir()
    origin,network,states=build_vectors(d[['date','origin','localMinute']],idx)
    vp=a.out/'old-private.npz';np.savez_compressed(vp,origin=origin,network=network)
    if sha(vp)!=PREVIOUS_NETWORK_SHA:raise ValueError('Original comparator fingerprint changed')
    corrected=corrected_origin(d[['date','origin','localMinute']],origin,idx,conflicts)
    changed=~np.isclose(origin,corrected,equal_nan=True).all(axis=1)
    masks,_=roles(d,'cancellation')
    counts={k:int((v&changed).sum()) for k,v in masks.items()}
    cp=a.out/'corrected-private.npz';np.savez_compressed(cp,origin=corrected,network=network)
    audit={'cohortSha256':EXPECTED_COHORT,'originalFAA':source,'oldVectorSha256':sha(vp),
        'correctedVectorSha256':sha(cp),'changedRowsByRole':counts,
        'conflictingSignatureMinutesByHub':{a:len(v) for a,v in conflicts.items()},
        'changedFields':PLAN_FIELDS,'customerReady':False}
    write_json(a.out/'source-audit.json',audit)
    report={'schema':'travnr-pilot-faa-plan-conflict-ablation-v1','actualModelFitCount':0,
        'sourceAudit':audit,'variants':dict(zip(VARIANTS,(33,33))),
        'q2OutcomesUsedForFitOrEvaluation':False,'independentHoldoutEvaluated':False,
        'historicalReceiverReceiptVerified':False,'customerReady':False,'promotionAllowed':False}
    if not counts['train'] or not counts['development']:
        report['status']='NO_MATERIAL_MATCHED_PLAN_CHANGE_NO_REDUNDANT_FITS'
        write_json(a.out/'report.json',report);print(report['status'],flush=True);return
    def frame(v):
        return pd.concat([d[list(FIELDS)],pd.DataFrame(v,index=d.index,columns=FAA),
            pd.DataFrame(network,index=d.index,columns=NAMES)],axis=1)
    base=frame(origin);fixed=frame(corrected)
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={t:pool.submit(run_target,d,base,fixed,t,a.out/t) for t in HEADS}
        results={t:j.result() for t,j in jobs.items()}
    report.update(status='MATCHED_CORRECTED_PLAN_COMPARISON',targets=results,
        actualModelFitCount=sum(v['actualModelFitCount'] for v in results.values()),
        parallelTargetWorkers=2,fitEvaluationWallSeconds=time.perf_counter()-start)
    if report['actualModelFitCount']!=8:raise ValueError('Expected eight actual fits')
    write_json(a.out/'report.json',report)

if __name__=='__main__':
    p=argparse.ArgumentParser();sub=p.add_subparsers(dest='mode',required=True)
    s=sub.add_parser('source');s.add_argument('plans',type=Path);s.add_argument('out',type=Path)
    s=sub.add_parser('fit')
    for k in ('cohort','events','plans','out'):s.add_argument(k,type=Path)
    a=p.parse_args()
    if a.mode=='source':source_preflight(a.plans,a.out)
    else:run(a)
