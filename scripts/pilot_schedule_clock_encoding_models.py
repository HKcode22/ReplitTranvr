#!/usr/bin/env python3
"""Matched schedule-clock encoding ablation on official six-hub BTS.
Post-development explanatory research; no source receipt, promotion or new holdout.
"""
import argparse, time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import pandas as pd
from pilot_t24_faa_group_ablation import (
    FIELDS, HEADS, EXPECTED_COHORT, cohort, roles, fit_candidate, fixed_mean,
    ALGORITHMS, write_json, binary_labels, metrics, paired_day_ci,
    evaluate_all_scheduled_review_budget)
BASE='STATIC_9'
CHALLENGER='CLOCK_14'
NEW=('scheduled_local_minute','departure_clock_sin','departure_clock_cos',
     'service_year_phase_sin','service_year_phase_cos')
VARIANTS={BASE:len(FIELDS),CHALLENGER:len(FIELDS)+len(NEW)}

def clock_features(s):
    if list(s.columns)!=['date','localMinute']:
        raise ValueError('Only date and scheduled local minute allowed')
    mins=pd.to_numeric(s.localMinute,errors='raise').to_numpy(dtype=float)
    if not np.isfinite(mins).all() or ((mins<0)|(mins>=1440)|(mins!=np.floor(mins))).any():
        raise ValueError('Invalid scheduled minute')
    if not s.date.astype(str).str.fullmatch(r'\d{4}-\d{2}-\d{2}').all():
        raise ValueError('Invalid service date')
    dates=pd.to_datetime(s.date,format='%Y-%m-%d',errors='raise')
    if not dates.dt.strftime('%Y-%m-%d').eq(s.date).all():
        raise ValueError('Noncanonical service date')
    phase=2*np.pi*(dates.dt.dayofyear.to_numpy()-1)/np.where(dates.dt.is_leap_year,366,365)
    angle=2*np.pi*mins/1440
    return pd.DataFrame(dict(zip(NEW,(mins,np.sin(angle),np.cos(angle),np.sin(phase),np.cos(phase)))),index=s.index)

def run_target(d,sets,target,out):
    out.mkdir()
    masks,known=roles(d,target)
    if list(sets)!=list(VARIANTS) or any(not x.index.equals(d.index) for x in sets.values()):
        raise ValueError('Unmatched input variants')
    dev=d.loc[masks['development']]
    good=dev[target].notna().to_numpy()
    y=binary_labels(dev.loc[good,target].to_numpy())
    days=dev.date.to_numpy()[good]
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
    for v in VARIANTS:
        k='MEAN_'+v
        pred[k]=fixed_mean(pred['LightGBM_'+v],pred['CatBoost_'+v])
        ensembles[k]={'weights':[.5,.5],'developmentCalibrated':metrics(y,pred[k][good])}
    paired={a:paired_day_ci(days,y,pred[a+'_'+BASE][good],pred[a+'_'+CHALLENGER][good])
        for a in (*ALGORITHMS,'MEAN')}
    pred['TRAIN_PREVALENCE']=np.full(len(dev),float(d.loc[known['train'],target].mean()))
    capacity=evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred)
    result={'target':target,'actualModelFitCount':len(receipts),'models':models,
        'fixedEnsembles':ensembles,'pairedClockMinusStaticBrier':paired,
        'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
        'scheduledRowsByRole':{k:int(v.sum()) for k,v in masks.items()},
        'allScheduledAdvisorCapacity':capacity,'customerReady':False}
    write_json(out/'target-report.json',result)
    return result

def run(a):
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:
        raise ValueError('Exact original BTS cohort changed')
    # Explicitly discard previously exposed Q2 rows before feature construction.
    d=d.loc[d.date.str.startswith('2025-')|d.date.str[:7].isin(['2026-01','2026-02','2026-03'])].copy()
    if not len(d) or d.date.str[:7].isin(['2026-04','2026-05','2026-06']).any():
        raise ValueError('Study role scope')
    static=d[list(FIELDS)].copy()
    clock=clock_features(d[['date','localMinute']])
    sets={BASE:static,CHALLENGER:pd.concat([static,clock],axis=1)}
    if list(sets[CHALLENGER].columns)!=list(FIELDS)+list(NEW):
        raise ValueError('Exact feature inventory')
    a.out.mkdir()
    report={'schema':'travnr-pilot-schedule-clock-encoding-v1','status':'PREFIT_MATCHED_COHORT',
      'cohortSha256':EXPECTED_COHORT,'variants':VARIANTS,'newFeatures':list(NEW),
      'studyRows':len(d),'actualModelFitCount':0,'postDevelopmentExplanatoryStudy':True,
      'trainingMonths':['2025-01','2025-04','2025-07','2025-10'],
      'calibrationMonths':['2026-01'],'developmentMonths':['2026-02','2026-03'],
      'q2OutcomesUsedForFitOrEvaluation':False,'independentHoldoutEvaluated':False,
      'historicalScheduleAsOfTMinusVerified':False,'historicalReceiverReceiptVerified':False,
      'faaOrWeatherFeaturesUsed':False,'modelSelectionPerformed':False,
      'promotionAllowed':False,'customerReady':False}
    write_json(a.out/'report.json',report)
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={t:pool.submit(run_target,d,sets,t,a.out/t) for t in HEADS}
        targets={t:f.result() for t,f in jobs.items()}
    report.update(targets=targets,actualModelFitCount=sum(v['actualModelFitCount'] for v in targets.values()),
        fitEvaluationWallSeconds=time.perf_counter()-start,status='MATCHED_SCHEDULE_CLOCK_ENCODING_RESEARCH')
    if report['actualModelFitCount']!=8:raise ValueError('Incomplete fit receipts')
    write_json(a.out/'report.json',report)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
