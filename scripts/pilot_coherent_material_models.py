#!/usr/bin/env python3
"""Matched historical FAA/BTS experiment: direct versus conditional Material60.
Only original known operated rows train conditional delay; no cancellation-as-zero,
no Q2 labels for fit or evaluation, no customer claims.
"""
import argparse,json,time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np,pandas as pd
from pilot_faa_network_models import (FAA,NAMES,FIELDS,EXPECTED_COHORT,cohort,
    original_faa_index,build_vectors,verify,sha,roles,fit_candidate,fixed_mean,
    ALGORITHMS,write_json,binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget)
from pilot_faa_destination_models import PREVIOUS_NETWORK_SHA
CONDITIONAL='operated_60_conditional'
HEADS=('cancellation','material_60',CONDITIONAL)

def prepare(d):
    if not d.index.is_unique:raise ValueError('Unique original row order required')
    masks,_=roles(d,'cancellation')
    active=np.logical_or.reduce(list(masks.values()))
    c=d.cancellation.to_numpy();m=d.material_60.to_numpy()
    for label in (c,m):
        binary_labels(label[active&pd.notna(label)])
    if np.any(active&((pd.notna(m)&pd.isna(c))|((c==1)&(m!=1)))):
        raise ValueError('Original nested outcome contract disagreement')
    out=d.copy()
    out[CONDITIONAL]=np.where(active&(c==0)&pd.notna(m),m,np.nan)
    # conditional label undefined for cancellations and unknown operated delay
    return out

def compose(cancel,delay):
    c=np.asarray(cancel,dtype=float);p=np.asarray(delay,dtype=float)
    if c.ndim!=1 or c.shape!=p.shape or not np.isfinite(c).all() or not np.isfinite(p).all() or ((c<0)|(c>1)|(p<0)|(p>1)).any():
        raise ValueError('Aligned finite component probabilities required')
    return c+(1-c)*p

def fit_algorithm(d,x,algorithm,out):
    out.mkdir()
    records={};pred={};receipts=[]
    for target in HEADS:
        mask,known=roles(d,target)
        r,p=fit_candidate(x,d,target,algorithm,mask,known,out)
        records[target]=r;pred[target]=p
        receipts.append({'target':target,'algorithm':algorithm,'fitRows':r['fitRows'],
            'fitSeconds':r['fitSeconds'],'modelSha256RunnerOnly':r['modelSha256RunnerOnly']})
        write_json(out/'partial-fit-receipts.json',{'actualCompletedFitCount':len(receipts),'fits':receipts,'customerReady':False})
        print('ACTUAL_COHERENT_ML_FIT',algorithm,target,r['fitRows'],r['fitSeconds'],flush=True)
    return records,pred

def evaluate(d,x,out):
    if list(x.columns)!=list(FIELDS)+list(FAA)+list(NAMES) or not x.index.equals(d.index):
        raise ValueError('Identical 33-column original source baseline required')
    d=prepare(d)
    masks,known=roles(d,'material_60')
    dev=d.loc[masks['development']]
    good=dev.material_60.notna().to_numpy()
    y=binary_labels(dev.loc[good,'material_60'].to_numpy())
    days=dev.date.to_numpy()[good]
    labels=[None if pd.isna(v) else int(v) for v in dev.material_60]
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={a:pool.submit(fit_algorithm,d,x,a,out/a) for a in ALGORITHMS}
        fits={a:j.result() for a,j in jobs.items()}
    models={a:v[0] for a,v in fits.items()};probs={a:v[1] for a,v in fits.items()}
    probs['MEAN']={h:fixed_mean(probs['LightGBM'][h],probs['CatBoost'][h]) for h in HEADS}
    candidates={};comparisons={}
    for a,p in probs.items():
        direct=p['material_60'];composed=compose(p['cancellation'],p[CONDITIONAL])
        candidates[a+'_DIRECT']=direct;candidates[a+'_COMPOSED']=composed
        comparisons[a]={'direct':metrics(y,direct[good]),'composed':metrics(y,composed[good]),
            'directBelowCancelCount':int((direct+1e-12<p['cancellation']).sum()),
            'composedBelowCancelCount':int((composed+1e-12<p['cancellation']).sum()),
            'pairedComposedMinusDirectBrier':paired_day_ci(days,y,direct[good],composed[good])}
    candidates['TRAIN_PREVALENCE']=np.full(len(dev),float(d.loc[known['train'],'material_60'].mean()))
    report={'schema':'travnr-pilot-six-hub-coherent-material-v1',
        'actualModelFitCount':sum(len(v) for v in models.values()),'parallelAlgorithmWorkers':2,
        'featureCount':33,'models':models,'comparisons':comparisons,
        'knownRowsByTargetRole':{h:{k:int(v.sum()) for k,v in roles(d,h)[1].items()} for h in HEADS},
        'allScheduledAdvisorCapacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,candidates),
        'conditionalFitExcludesCancelledAndUnknown':True,'fixedEnsembleWeights':[.5,.5],
        'q2OutcomesUsedForFitOrEvaluation':False,'independentHoldoutEvaluated':False,
        'historicalReceiverReceiptVerified':False,'customerReady':False,'promotionAllowed':False}
    if report['actualModelFitCount']!=6 or any(v['composedBelowCancelCount'] for v in comparisons.values()):
        raise ValueError('Composition/fit contract')
    return report

def run(a):
    source=verify()
    for k,path in [('events',a.events),('plans',a.plans)]:
        if sha(path)!=source[k]['sha256']:raise ValueError('Original FAA SHA mismatch')
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:raise ValueError('Original cohort changed')
    idx,census=original_faa_index(pd.read_parquet(a.events),pd.read_parquet(a.plans))
    a.out.mkdir()
    origin,network,states=build_vectors(d[['date','origin','localMinute']],idx)
    vp=a.out/'private-source.npz';np.savez_compressed(vp,origin=origin,network=network)
    if sha(vp)!=PREVIOUS_NETWORK_SHA:raise ValueError('Previous exact network source fingerprint changed')
    audit={'cohortSha256':EXPECTED_COHORT,'currentVectorSha256':sha(vp),'originalFAA':source,
        'sourceStatusCounts':states,'customerReady':False}
    write_json(a.out/'source-audit.json',audit)
    x=pd.concat([d[list(FIELDS)],pd.DataFrame(origin,index=d.index,columns=FAA),
        pd.DataFrame(network,index=d.index,columns=NAMES)],axis=1)
    start=time.perf_counter()
    r=evaluate(d,x,a.out)
    r.update(sourceCohortSha256=EXPECTED_COHORT,sourceVectorSha256=sha(vp),
        fitEvaluationWallSeconds=time.perf_counter()-start)
    write_json(a.out/'report.json',r)
    print('COHERENT_MATERIAL_SIX_FITS',json.dumps({'fits':6,'customerReady':False}),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','events','plans','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
