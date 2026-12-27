#!/usr/bin/env python3
"""Retrospective origin+destination/peer SPC context; no historical receipt or promotion."""
import argparse,json,time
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

ARCHIVE_MANIFEST_SHA='3403e65f0818df51cdd9b9f272c9a37f1654ac5dba7be6a9252c4994caba3427'
ORIGINAL_SPC_VECTOR_SHA='8f02ae91046db92f07642b9fe1645ccc1d1ae51f9550da7df2bc051bf9dda288'
ARCHIVE_SHA={
 'ATL':'8f74f21faa13b32aeabd687c47953af359dc8b36e10cc392faff0da1f42b22b8',
 'DEN':'08ab5843fe58eee4534f5fbc1cf3c012395cd9d83a3877a8246d730c060ab694',
 'DFW':'1699b0a3874e09c43534f5c96786af9c3c2126a4c642cb98ee2c9931a8a349d8',
 'LAX':'e4925ab2b3e191a5f9dbdae6042fcf36a901f1329f39117e1e4d711067757ec4',
 'ORD':'c62edf5be3b3dbfc172e40fae69ec6bd37fab146f6c3b9560e364dd2a9481d1a',
 'STL':'e07ed1d443fbb6611ed90bb22c7600fa1dc85aa94fc45eee9c3ba0c2801463eb'}
DEST_FIELDS=tuple('dest_'+k for k in SPC_FIELDS)
PEER_FIELDS=('spc_peer_hubs_positive_count','spc_peer_max_retained_category','spc_peer_min_issue_age_hours')
BASE='ORIGIN_SPC_36'
DEST='DEST_SPC_39'
PEER='PEER_SPC_39'
VARIANT_FIELDS={BASE:(),DEST:DEST_FIELDS,PEER:PEER_FIELDS}
MIN_POSITIVE_ROWS=100

def load_archive(root):
    p=root/'source-preflight.json'
    if p.stat().st_size>128*1024 or sha(p)!=ARCHIVE_MANIFEST_SHA:
        raise ValueError('Pinned original archive manifest mismatch')
    m=json.loads(p.read_text())
    if m.get('readyForBoundedMatchedResearch') is not True or set(m['perAirport'])!=set(ARCHIVE_SHA):
        raise ValueError('Incomplete pinned original source')
    idx={}
    for apt,digest in ARCHIVE_SHA.items():
        entry=m['perAirport'][apt];path=root/(apt+'.json')
        if (entry['status']!='ORIGINAL_ARCHIVE_RETAINED' or entry['sha256']!=digest or
            path.stat().st_size!=entry['bytes'] or path.stat().st_size>8*1024*1024 or sha(path)!=digest):
            raise ValueError('Pinned original source changed: '+apt)
        idx[apt],census=decode(path.read_bytes())
        if census['retainedDistinctPositiveRows']!=entry['retainedDistinctPositiveRows']:
            raise ValueError('Original archive census changed')
    return idx

def context_at(index,origin,dest,scheduled):
    if origin not in index or origin==dest:
        raise ValueError('Invalid origin/destination schedule identity')
    unknown=[np.nan]*3
    if scheduled is None:
        return unknown.copy(),unknown.copy()
    # Destination outlook at origin scheduled departure (not arrival). Same
    # origin T-2 minus 30 min issue cutoff for every airport, no future weather.
    route=value(index[dest],scheduled) if dest in index else unknown.copy()
    positives=[value(index[apt],scheduled) for apt in sorted(index) if apt!=origin]
    positives=[r for r in positives if np.isfinite(r).all()]
    peer=[float(len(positives)),max(r[0] for r in positives),min(r[1] for r in positives)] if positives else unknown.copy()
    return route,peer

def context_vectors(schedule,index):
    if list(schedule.columns)!=['date','origin','dest','localMinute']:
        raise ValueError('Outcome-free four-column schedule required')
    dest=np.full((len(schedule),3),np.nan,dtype=np.float32)
    peer=np.full((len(schedule),3),np.nan,dtype=np.float32)
    @lru_cache(maxsize=65536)
    def compute(day,origin,destination,minute):
        scheduled=source_local_to_utc(day,f'{minute//60:02d}{minute%60:02d}',origin)
        return context_at(index,origin,destination,scheduled)
    for i,r in enumerate(schedule.itertuples(index=False)):
        if r.date[:7] in ACTIVE_MONTHS:
            dest[i],peer[i]=compute(r.date,r.origin,r.dest,int(r.localMinute))
    return dest,peer

def feature_presence(x,n):
    if x.shape!=(n,3) or np.isinf(x).any():
        raise ValueError('Invalid source feature matrix')
    present=np.isfinite(x[:,0])
    if not np.array_equal(np.isfinite(x),np.repeat(present[:,None],3,axis=1)):
        raise ValueError('Partially qualified source row')
    return present

def source_coverage(masks,features):
    n=len(next(iter(masks.values())))
    return {v:{k:int((mask&feature_presence(x,n)).sum()) for k,mask in masks.items()}
        for v,x in features.items()}

def select_variants(coverage):
    # Coverage admission is determined without labels, separately per hypothesis.
    if set(coverage)!={BASE,DEST,PEER} or any(set(v)!={'train','calibration','development'} for v in coverage.values()):
        raise ValueError('Incomplete predeclared coverage roles')
    enough=lambda v:all(n>=MIN_POSITIVE_ROWS for n in coverage[v].values())
    return [BASE]+[v for v in (DEST,PEER) if enough(v)] if enough(BASE) else []

def run_target(d,base,features,variants,target,out):
    out.mkdir()
    masks,known=roles(d,target)
    if list(base.columns)!=list(FIELDS)+list(FAA)+list(NAMES) or not base.index.equals(d.index):
        raise ValueError('Aligned corrected 33-feature comparator required')
    if set(features)!={BASE,DEST,PEER} or not variants or variants[0]!=BASE or len(set(variants))!=len(variants) or any(v not in VARIANT_FIELDS for v in variants):
        raise ValueError('Unknown or duplicate comparison variant')
    presence={k:feature_presence(x,len(d)) for k,x in features.items()}
    origin=pd.concat([base,pd.DataFrame(features[BASE],index=d.index,columns=SPC_FIELDS)],axis=1)
    sets={BASE:origin}
    for v in variants[1:]:
        sets[v]=pd.concat([origin,pd.DataFrame(features[v],index=d.index,columns=VARIANT_FIELDS[v])],axis=1)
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
    for v in (DEST,PEER):
        present=presence[v][masks['development']]
        sub[v]={}
        for label,sel in [('positive_archive_candidate',present),('missing_positive_archive_candidate',~present)]:
            k=sel&good
            sub[v][label]={'scheduledRows':int(sel.sum()),'knownRows':int(k.sum()),
               'metrics':{a:metrics(binary_labels(dev.loc[k,target].to_numpy()),p[k]) for a,p in pred.items()} if k.any() else {}}
    report={'target':target,'actualModelFitCount':len(receipts),'models':models,'fixedEnsembles':ensembles,
        'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},'scheduledRowsByRole':{k:int(v.sum()) for k,v in masks.items()},
        'pairedChallengerMinusOriginBrier':paired,'coverageSubgroups':sub,
        'allScheduledAdvisorCapacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred),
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
    dest,peer=context_vectors(d[['date','origin','dest','localMinute']],idx)
    features={BASE:original,DEST:dest,PEER:peer}
    mask,_=roles(d,'cancellation')
    covered=source_coverage(mask,features)
    admitted=select_variants(covered)
    p=a.out/'spc-context-private.npz';np.savez_compressed(p,dest=dest,peer=peer)
    audit={'cohortSha256':EXPECTED_COHORT,'correctedVectorSha256':CORRECTED_SHA,
        'spcOriginVectorSha256':ORIGINAL_SPC_VECTOR_SHA,'spcContextVectorSha256':sha(p),
        'sourceArtifactId':17832680408,'sourceManifestSha256':ARCHIVE_MANIFEST_SHA,
        'originalArchiveSha256ByAirport':ARCHIVE_SHA,'positiveArchiveRowsByRole':covered,
        'sourceSelectionUsesOutcomes':False,'sourceCutoffBufferMinutes':30,
        'destinationAtOriginScheduledDepartureNotArrival':True,'peerExcludesOrigin':True,
        'noAdditionalSpcSourceRequests':True,'customerReady':False}
    write_json(a.out/'source-audit.json',audit)
    report={'schema':'travnr-pilot-spc-context-ablation-v1','actualModelFitCount':0,
        'variants':{v:36+len(VARIANT_FIELDS[v]) for v in admitted},
        'hypothesesHeldForCoverage':[v for v in (DEST,PEER) if v not in admitted],
        'sourceAudit':audit,'q2OutcomesUsedForFitOrEvaluation':False,'independentHoldoutEvaluated':False,
        'historicalReceiverReceiptVerified':False,'customerReady':False,'promotionAllowed':False}
    if len(admitted)<2:
        report['status']='INSUFFICIENT_ADDITIONAL_POSITIVE_ARCHIVE_COVERAGE_NO_FIT'
        write_json(a.out/'report.json',report);return
    base=pd.concat([d[list(FIELDS)],pd.DataFrame(fixed,index=d.index,columns=FAA),pd.DataFrame(network,index=d.index,columns=NAMES)],axis=1)
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks={t:pool.submit(run_target,d,base,features,admitted,t,a.out/t) for t in HEADS}
        targets={t:v.result() for t,v in tasks.items()}
    report.update(actualModelFitCount=sum(v['actualModelFitCount'] for v in targets.values()),targets=targets,
        fitEvaluationWallSeconds=time.perf_counter()-start,status='MATCHED_SPC_CONTEXT_COMPARISON')
    if report['actualModelFitCount']!=4*len(admitted):raise ValueError('Incomplete actual fits')
    write_json(a.out/'report.json',report)

if __name__=='__main__':
    p=argparse.ArgumentParser();sub=p.add_subparsers(dest='mode',required=True)
    q=sub.add_parser('verify-archive');q.add_argument('archive',type=Path)
    q=sub.add_parser('fit')
    for k in ('cohort','events','plans','archive','out'):q.add_argument(k,type=Path)
    a=p.parse_args()
    if a.mode=='verify-archive':
        index=load_archive(a.archive)
        print('PINNED_SPC_ARCHIVE_VERIFIED',len(index),ARCHIVE_MANIFEST_SHA,flush=True)
    else:run(a)
