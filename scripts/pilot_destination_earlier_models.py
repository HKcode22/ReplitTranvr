#!/usr/bin/env python3
"""Two predeclared feature hypotheses: destination weather and full earlier
source context, same original BTS/FAA/IEM cohort, two targets in parallel.
Exposed development only; no protected holdout, release or paid data."""
import argparse,json,platform,time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
import pandas as pd
from pilot_six_hub_joint_faa_metar import qualify,check_arrays,frame,sha,HEADS,FAA,WX
from pilot_six_hub_methistory import cohort
from pilot_source_evolution_models import roles,fit_candidate,fixed_mean,ALGORITHMS
from compare_family_catboost import FIELDS,metrics,binary_labels,paired_day_ci
from review_budget import evaluate_all_scheduled_review_budget

VARIANTS=('JOINT_T2','JOINT_T2_DEST_METAR','JOINT_T2_FULL_T6')
COUNTS=(39,57,69)

def feature_sets(base,earlier,destination):
    expected=list(FIELDS)+list(FAA)+list(WX)
    if list(base.columns)!=expected or list(earlier.columns)!=expected or not base.index.equals(earlier.index):
        raise ValueError('Same ordered original T2/T6 schema required')
    v=np.asarray(destination)
    if v.shape!=(len(base),len(WX)) or v.dtype.kind!='f' or np.isinf(v).any():
        raise ValueError('Invalid destination weather matrix')
    previous=earlier[list(FAA)+list(WX)].add_prefix('t6_')
    dest=pd.DataFrame(v,index=base.index,columns=['dest_'+k for k in WX])
    out=(base,pd.concat([base,dest],axis=1),pd.concat([base,previous],axis=1))
    if tuple(len(x.columns) for x in out)!=COUNTS or any(not x.columns.is_unique for x in out):
        raise ValueError('Feature schema drift')
    return dict(zip(VARIANTS,out))

def write_json(path,obj):
    tmp=path.with_suffix('.tmp')
    tmp.write_text(json.dumps(obj,indent=2,allow_nan=False)+'\n')
    tmp.replace(path)

def run_target(d,sets,target,out):
    out.mkdir()
    mask,known=roles(d,target)
    dev=d.loc[mask['development']]
    for m in known.values(): binary_labels(d.loc[m,target].to_numpy())
    labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    good=dev[target].notna().to_numpy()
    y=binary_labels(dev.loc[good,target].to_numpy())
    days=dev.date.to_numpy()[good]
    results={};pred={};receipts=[]
    for alg in ALGORITHMS:
        for variant,x in sets.items():
            key=alg+'_'+variant
            results[key],pred[key]=fit_candidate(x,d,target,alg,mask,known,out)
            r=results[key]
            receipts.append({'target':target,'candidate':key,'fitRows':r['fitRows'],
             'fitSeconds':r['fitSeconds'],'modelSha256RunnerOnly':r['modelSha256RunnerOnly']})
            write_json(out/'partial-fit-receipts.json',{'actualCompletedFitCount':len(receipts),'fits':receipts,'customerReady':False})
            print('ACTUAL_ML_FIT',target,key,r['fitRows'],r['fitSeconds'],flush=True)
    ensembles={}
    for variant in VARIANTS:
        key='MEAN_'+variant
        pred[key]=fixed_mean(pred['LightGBM_'+variant],pred['CatBoost_'+variant])
        ensembles[key]={'weights':[.5,.5],'developmentCalibrated':metrics(y,pred[key][good])}
    prev=float(d.loc[known['train'],target].mean())
    pred['TRAIN_PREVALENCE']=np.full(len(dev),prev)
    paired={}
    for alg in (*ALGORITHMS,'MEAN'):
        base=pred[alg+'_'+VARIANTS[0]]
        for v in VARIANTS[1:]:
            key=alg+'_'+v
            paired[key]=paired_day_ci(days,y,base[good],pred[key][good])
    # Explicitly evaluate supported destination flights separately, alongside
    # full-population all-scheduled capacity; never hide unsupported flights.
    supported=sets[VARIANTS[1]].loc[mask['development'],['dest_'+k for k in WX]].notna().any(axis=1).to_numpy()
    subset={}
    for label,sel in [('destination_weather_present',supported),('destination_weather_missing',~supported)]:
        sub=sel&good
        subset[label]={'scheduledRows':int(sel.sum()),'knownRows':int(sub.sum()),
         'metrics':{k:metrics(binary_labels(dev.loc[sub,target].to_numpy()),v[sub]) for k,v in pred.items()} if sub.any() else {}}
    report={'target':target,'actualModelFitCount':len(receipts),
      'scheduledRowsByRole':{k:int(v.sum()) for k,v in mask.items()},
      'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
      'models':results,'fixedEnsembles':ensembles,'pairedBrierVsSameAlgorithmBaseline':paired,
      'destinationCoverageSubgroups':subset,
      'allScheduledAdvisorCapacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred),
      'customerReady':False}
    write_json(out/'target-report.json',report)
    return report

def run(a):
    d,m=cohort(a.cohort)
    fa=json.loads((a.faa/'faa-feature-audit.json').read_text())
    wx=json.loads((a.metar/'source-feature-audit.json').read_text())
    original=qualify(m,fa,wx)
    fp=a.faa/'faa-original-bts-source-private.npz'
    wp=a.metar/'source-weather-private.npz'
    dp=a.metar/'destination-weather-private.npz'
    dest=wx['destinationT2']
    if sha(fp)!=fa['sourcePrivateVectorSha256'] or sha(wp)!=wx['privateInRunnerWeatherVectorsSha256'] or sha(dp)!=dest['privateVectorSha256']:
        raise ValueError('Original source vector fingerprint mismatch')
    if dest['columns']!=['dest_'+k for k in WX] or dest['sameOriginalStationMonthSources'] is not True or dest['cutoffRelativeToOriginScheduledDeparture'] is not True or dest['additionalSourceRequests']!=0:
        raise ValueError('Destination source contract mismatch')
    for role,n in m['parts'].items():
        if sum(dest['coverageByOriginalRole'][role].values())!=n:
            raise ValueError('Destination source population mismatch')
    with np.load(fp,allow_pickle=False) as f,np.load(wp,allow_pickle=False) as w,np.load(dp,allow_pickle=False) as z:
        ff={k:f[k] for k in f.files};ww={k:w[k] for k in w.files}
        if set(z.files)!={'120'}:raise ValueError('Only T2 destination vector permitted')
        dv=z['120']
    check_arrays(ff,ww,len(d))
    base=frame(d[list(FIELDS)],ff['120'],ww['120'],'JOINT')
    earlier=frame(d[list(FIELDS)],ff['360'],ww['360'],'JOINT')
    sets=feature_sets(base,earlier,dv)
    a.out.mkdir()
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks={t:pool.submit(run_target,d,sets,t,a.out/t) for t in HEADS}
        targets={t:task.result() for t,task in tasks.items()}
    report={'schema':'travnr-pilot-destination-and-earlier-source-v1',
      'sourceCohortSha256':original,'sourceFaaVectorSha256':sha(fp),'sourceMetarVectorSha256':sha(wp),
      'destinationVectorSha256':sha(dp),'sourceRows':len(d),'sourceDestinationCoverage':dest,
      'variants':dict(zip(VARIANTS,COUNTS)),'actualModelFitCount':sum(r['actualModelFitCount'] for r in targets.values()),
      'parallelTargetWorkers':2,'wallSeconds':time.perf_counter()-start,
      'trainingMonths':['2025-01','2025-04','2025-07','2025-10'],'calibrationMonths':['2026-01'],
      'developmentMonths':['2026-02','2026-03'],'q2OutcomesUsedForFitOrEvaluation':False,
      'independentHoldoutEvaluated':False,'selectionOnDevelopment':False,'historicalReceiverReceiptVerified':False,
      'customerReady':False,'promotionAllowed':False,'environment':{'python':platform.python_version()},'targets':targets}
    if report['actualModelFitCount']!=12:raise ValueError('Expected twelve actual fits')
    write_json(a.out/'report.json',report)
    lines=['# BTS + FAA + METAR: destination weather and earlier full source context','',
       'Exposed development only. No live receipt, independent holdout or model promotion.','',
       '| Target | Candidate | Fit rows | Seconds | Features | Brier | AUC | AP | ECE |',
       '|---|---|---:|---:|---:|---:|---:|---:|---:|']
    for t,r in targets.items():
        for k,m in r['models'].items():
            z=m['developmentCalibrated']
            lines.append(f"| {t} | {k} | {m['fitRows']} | {m['fitSeconds']:.2f} | {len(m['inputFeatures'])} | {z['brier']:.6f} | {z['rocAuc']:.5f} | {z['averagePrecision']:.5f} | {z['ece']:.5f} |")
    (a.out/'report.md').write_text('\n'.join(lines)+'\n')
if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','faa','metar','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
