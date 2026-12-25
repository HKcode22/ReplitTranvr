#!/usr/bin/env python3
"""Fixed conservative SPC issue-delay sensitivity; historical proxy only."""
import argparse,bisect,json,time
from pathlib import Path
from functools import lru_cache
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import pandas as pd
from pilot_spc_outlook_models import (COORDS,SPC_FIELDS,decode,value,vectors,ACTIVE_MONTHS,
    source_local_to_utc,FAA,FIELDS,NAMES,HEADS,EXPECTED_COHORT,cohort,sha,verify,
    original_faa_index,build_vectors,qualify_corrected,CORRECTED_SHA,PREVIOUS_NETWORK_SHA,
    roles,fit_candidate,fixed_mean,ALGORITHMS,write_json,binary_labels,metrics,paired_day_ci,
    evaluate_all_scheduled_review_budget)

from pilot_spc_context_models import (load_archive,feature_presence,source_coverage,
    ARCHIVE_MANIFEST_SHA,ORIGINAL_SPC_VECTOR_SHA,ARCHIVE_SHA)
BASE='BUFFER30'
STRICT='BUFFER90'
VARIANTS=(BASE,STRICT)
MIN_POSITIVE_ROWS=100
EXPECTED_BASELINE={'cancellation':(.022094978422857826,325),'material_60':(.08291300686469855,1347)}

def delayed_value(index,scheduled):
    if scheduled is None:return [np.nan]*3
    t=scheduled.timestamp()
    reference=t-150*60
    # Keep the original age reference and 24h lookback. Only tighten issue
    # admission by an additional hour. No future issue, no negative clearing.
    cutoff=t-210*60
    times,rows=index
    a=bisect.bisect_left(times,reference-24*3600)
    b=bisect.bisect_right(times,cutoff)
    candidates=[r for r in rows[a:b] if r[1]<=t<r[2]]
    if not candidates:return [np.nan]*3
    latest=max(r[0] for r in candidates)
    return [max(r[3] for r in candidates if r[0]==latest),
            (reference-latest)/3600,len(set(r[0] for r in candidates))]

def delayed_vectors(schedule,index):
    if list(schedule.columns)!=['date','origin','localMinute']:
        raise ValueError('Outcome-free schedule only')
    result=np.full((len(schedule),3),np.nan,dtype=np.float32)
    @lru_cache(maxsize=65536)
    def compute(day,apt,minute):
        return delayed_value(index[apt],source_local_to_utc(day,f'{minute//60:02d}{minute%60:02d}',apt))
    for i,r in enumerate(schedule.itertuples(index=False)):
        if r.date[:7] in ACTIVE_MONTHS:result[i]=compute(r.date,r.origin,int(r.localMinute))
    return result

def compare_coverage(masks,features):
    if set(features)!=set(VARIANTS):raise ValueError('Both fixed policies required')
    n=len(next(iter(masks.values())))
    p,q=[feature_presence(features[v],n) for v in VARIANTS]
    if (q&~p).any():raise ValueError('Stricter cutoff manufactured positive coverage')
    both=p&q
    if (features[STRICT][both,1]<features[BASE][both,1]).any() or (features[STRICT][both,2]>features[BASE][both,2]).any():
        raise ValueError('Stricter cutoff manufactured newer or additional issue')
    coverage=source_coverage(masks,features)
    changed=~np.all((features[BASE]==features[STRICT])|(np.isnan(features[BASE])&np.isnan(features[STRICT])),axis=1)
    return coverage,{k:{'changed':int((m&changed).sum()),'lostPositive':int((m&p&~q).sum())} for k,m in masks.items()}

def admitted(coverage):
    if set(coverage)!=set(VARIANTS) or any(set(v)!={'train','calibration','development'} for v in coverage.values()):
        raise ValueError('Incomplete source coverage roles')
    return list(VARIANTS) if all(n>=MIN_POSITIVE_ROWS for v in coverage.values() for n in v.values()) else []

def run_target(d,base,features,variants,target,out,expected=None):
    out.mkdir()
    masks,known=roles(d,target)
    if list(base.columns)!=list(FIELDS)+list(FAA)+list(NAMES) or not base.index.equals(d.index):
        raise ValueError('Aligned corrected 33-feature comparator required')
    if set(features)!=set(VARIANTS) or list(variants)!=list(VARIANTS):
        raise ValueError('Both predeclared variants required')
    presence={k:feature_presence(x,len(d)) for k,x in features.items()}
    sets={v:pd.concat([base,pd.DataFrame(features[v],index=d.index,columns=SPC_FIELDS)],axis=1) for v in variants}
    dev=d.loc[masks['development']];good=dev[target].notna().to_numpy()
    y=binary_labels(dev.loc[good,target].to_numpy());days=dev.date.to_numpy()[good]
    labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    models={};pred={};receipts=[]
    for alg in ALGORITHMS:
        for v,x in sets.items():
            key=alg+'_'+v
            r,p=fit_candidate(x,d,target,alg,masks,known,out)
            models[key]=r;pred[key]=p
            receipts.append({'target':target,'candidate':key,'fitRows':r['fitRows'],
                'fitSeconds':r['fitSeconds'],'modelSha256RunnerOnly':r['modelSha256RunnerOnly']})
            write_json(out/'partial-fit-receipts.json',{'actualCompletedFitCount':len(receipts),'fits':receipts,'customerReady':False})
            print('ACTUAL_ML_FIT',target,key,r['fitRows'],r['fitSeconds'],flush=True)
    ensembles={}
    for v in variants:
        key='MEAN_'+v
        pred[key]=fixed_mean(pred['LightGBM_'+v],pred['CatBoost_'+v])
        ensembles[key]={'weights':[.5,.5],'developmentCalibrated':metrics(y,pred[key][good])}
    paired={v:{a:paired_day_ci(days,y,pred[a+'_'+BASE][good],pred[a+'_'+v][good])
               for a in (*ALGORITHMS,'MEAN')} for v in variants[1:]}
    pred['TRAIN_PREVALENCE']=np.full(len(dev),float(d.loc[known['train'],target].mean()))
    sub={}
    for v in VARIANTS:
        present=presence[v][masks['development']]
        sub[v]={}
        for label,sel in [('positive_archive_candidate',present),('missing_positive_archive_candidate',~present)]:
            k=sel&good
            sub[v][label]={'scheduledRows':int(sel.sum()),'knownRows':int(k.sum()),
               'metrics':{a:metrics(binary_labels(dev.loc[k,target].to_numpy()),p[k]) for a,p in pred.items()} if k.any() else {}}
    capacity=evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred)
    if expected is not None:
        actual=ensembles['MEAN_'+BASE]['developmentCalibrated']['brier']
        captured=capacity['capacities']['0.1']['models']['MEAN_'+BASE]['caughtKnownEvents']
        if abs(actual-expected[0])>1e-8 or captured!=expected[1]:
            raise ValueError('Exact original comparator did not reproduce')
    report={'target':target,'actualModelFitCount':len(receipts),'models':models,'fixedEnsembles':ensembles,
        'originalComparatorReproduced':expected is not None,
        'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},'scheduledRowsByRole':{k:int(v.sum()) for k,v in masks.items()},
        'pairedChallengerMinusOriginBrier':paired,'coverageSubgroups':sub,
        'allScheduledAdvisorCapacity':capacity,
        'customerReady':False}
    write_json(out/'target-report.json',report)
    return report

def run(a):
    idx=load_archive(a.archive)
    source=verify()
    for k,path in [('events',a.events),('plans',a.plans)]:
        if sha(path)!=source[k]['sha256']:raise ValueError('Original FAA SHA mismatch')
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:raise ValueError('Original cohort changed')
    plans=pd.read_parquet(a.plans)
    faa_index,_=original_faa_index(pd.read_parquet(a.events),plans)
    schedule=d[['date','origin','localMinute']]
    a.out.mkdir()
    origin,network,_=build_vectors(schedule,faa_index)
    vp=a.out/'old-private.npz';np.savez_compressed(vp,origin=origin,network=network)
    if sha(vp)!=PREVIOUS_NETWORK_SHA:raise ValueError('Original comparator fingerprint changed')
    fixed,_=qualify_corrected(schedule,origin,network,faa_index,plans,a.out)
    original=vectors(schedule,idx)
    p=a.out/'spc-origin-private.npy';np.save(p,original,allow_pickle=False)
    if sha(p)!=ORIGINAL_SPC_VECTOR_SHA:raise ValueError('Original origin SPC comparator changed')
    strict=delayed_vectors(schedule,idx)
    features={BASE:original,STRICT:strict}
    mask,_=roles(d,'cancellation')
    covered,changes=compare_coverage(mask,features)
    variants=admitted(covered)
    p=a.out/'spc-delayed-private.npy';np.save(p,strict,allow_pickle=False)
    audit={'cohortSha256':EXPECTED_COHORT,'correctedVectorSha256':CORRECTED_SHA,
        'spcOriginVectorSha256':ORIGINAL_SPC_VECTOR_SHA,'spcDelayedVectorSha256':sha(p),
        'sourceArtifactId':17832680408,'sourceManifestSha256':ARCHIVE_MANIFEST_SHA,
        'originalArchiveSha256ByAirport':ARCHIVE_SHA,'positiveArchiveRowsByRole':covered,
        'changedRowsByRole':changes,'sourceSelectionUsesOutcomes':False,
        'sourceCutoffBufferMinutes':[30,90],'ageReferenceBufferMinutes':30,
        'noAdditionalSpcSourceRequests':True,'customerReady':False}
    write_json(a.out/'source-audit.json',audit)
    report={'schema':'travnr-pilot-spc-issue-delay-sensitivity-v1','actualModelFitCount':0,
        'variants':{v:36 for v in variants},'sourceAudit':audit,
        'q2OutcomesUsedForFitOrEvaluation':False,'independentHoldoutEvaluated':False,
        'historicalReceiverReceiptVerified':False,'customerReady':False,'promotionAllowed':False}
    if not variants or not any(x['changed'] for x in changes.values()):
        report['status']='SOURCE_COVERAGE_OR_VARIATION_HOLD_NO_FIT'
        write_json(a.out/'report.json',report);return
    base=pd.concat([d[list(FIELDS)],pd.DataFrame(fixed,index=d.index,columns=FAA),pd.DataFrame(network,index=d.index,columns=NAMES)],axis=1)
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks={t:pool.submit(run_target,d,base,features,variants,t,a.out/t,EXPECTED_BASELINE[t]) for t in HEADS}
        targets={t:v.result() for t,v in tasks.items()}
    report.update(actualModelFitCount=sum(v['actualModelFitCount'] for v in targets.values()),targets=targets,
        fitEvaluationWallSeconds=time.perf_counter()-start,status='MATCHED_SPC_ISSUE_DELAY_SENSITIVITY')
    if report['actualModelFitCount']!=8:raise ValueError('Incomplete actual fits')
    write_json(a.out/'report.json',report)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','events','plans','archive','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
