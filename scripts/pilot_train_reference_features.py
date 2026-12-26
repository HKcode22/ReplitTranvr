#!/usr/bin/env python3
"""Matched retrospective BTS schedule-support / FAA+METAR airport-relative features.

The unsupervised reference uses ALL and ONLY the four 2025 training months.
No outcome labels, future flight timetable, later source row, or held-out
weather distribution is used to construct a reference. Flight-weighted
weather percentiles are not climatology or independently certified as-of data.
"""
import argparse, json, time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import pandas as pd
from pilot_six_hub_joint_faa_metar import qualify, check_arrays, frame, sha, FAA, WX
from pilot_six_hub_methistory import cohort
from pilot_t24_faa_group_ablation import (
    FIELDS, HEADS, EXPECTED_COHORT, roles, fit_candidate, fixed_mean,
    ALGORITHMS, write_json, binary_labels, metrics, paired_day_ci,
    evaluate_all_scheduled_review_budget)

TRAIN=('2025-01','2025-04','2025-07','2025-10')
CAL=('2026-01',)
DEV=('2026-02','2026-03')
ACTIVE=TRAIN+CAL+DEV
SCHEDULE_COLS=('date','carrier','origin','dest','route','dow','hourbin')
GROUPS={
 'origin':('origin',),
 'route':('route',),
 'carrier_origin':('carrier','origin'),
 'carrier_route':('carrier','route'),
 'origin_hourbin':('origin','hourbin'),
 'carrier_origin_hourbin':('carrier','origin','hourbin'),
 'route_dow':('route','dow'),
 'carrier_route_hourbin':('carrier','route','hourbin'),
}
RATIOS={
 'carrier_route_share':('carrier_route','route'),
 'route_origin_share':('route','origin'),
 'origin_bank_share':('origin_hourbin','origin'),
 'carrier_bank_share':('carrier_origin_hourbin','origin_hourbin'),
}
SCHEDULE_NAMES=tuple('ref_log_count_'+k for k in GROUPS)+tuple('ref_'+k for k in RATIOS)
WEATHER_COLS=('wx_tmpf','wx_dwpf','wx_sknt','wx_gust','wx_vsby','wx_temp_dew_spread')
WEATHER_NAMES=tuple('ref_origin_percentile_'+k for k in WEATHER_COLS)
MIN_WEATHER_REFERENCE=100
BASE='BASE'
MODES={'schedule':(BASE,'SUPPORT'), 'joint':(BASE,'SUPPORT','RELATIVE_WX','BOTH')}

def training_mask(s):
    if not s.index.is_unique or not s.date.astype(str).str.fullmatch(r'\d{4}-\d{2}-\d{2}').all():
        raise ValueError('Canonical active service dates and unique index required')
    dates=pd.to_datetime(s.date,format='%Y-%m-%d',errors='raise')
    if not dates.dt.strftime('%Y-%m-%d').eq(s.date).all() or not s.date.str[:7].isin(ACTIVE).all():
        raise ValueError('Noncanonical or forbidden service month')
    mask=s.date.str[:7].isin(TRAIN).to_numpy()
    if not mask.any():
        raise ValueError('Empty training schedule reference')
    return mask

def schedule_features(s):
    if list(s.columns)!=list(SCHEDULE_COLS):
        raise ValueError('Exact outcome-free schedule reference columns required')
    train=training_mask(s)
    for k in SCHEDULE_COLS[1:]:
        if not s[k].map(lambda v:isinstance(v,str) and bool(v.strip())).all():
            raise ValueError('Invalid schedule category')
    counts={}
    for key,cols in GROUPS.items():
        cols=list(cols)
        ref=s.loc[train,cols].value_counts(sort=False)
        query=pd.MultiIndex.from_frame(s[cols]) if len(cols)>1 else pd.Index(s[cols[0]])
        # MultiIndex value_counts uses a one-level MultiIndex for a single column.
        if len(cols)==1 and isinstance(ref.index,pd.MultiIndex):
            ref.index=ref.index.get_level_values(0)
        counts[key]=ref.reindex(query,fill_value=0).to_numpy(dtype=float)
    out={'ref_log_count_'+k:np.log1p(v) for k,v in counts.items()}
    for key,(num,den) in RATIOS.items():
        out['ref_'+key]=np.divide(counts[num],counts[den],
            out=np.full(len(s),np.nan),where=counts[den]>0)
    return pd.DataFrame(out,index=s.index,columns=SCHEDULE_NAMES)

def weather_features(s,minimum=MIN_WEATHER_REFERENCE):
    if list(s.columns)!=['date','origin',*WEATHER_COLS] or type(minimum) is not int or minimum<2:
        raise ValueError('Exact weather reference columns and valid support floor required')
    train=training_mask(s)
    if not s.origin.map(lambda v:isinstance(v,str) and bool(v.strip())).all():
        raise ValueError('Invalid airport category')
    out={}
    origin=s.origin.to_numpy()
    for col in WEATHER_COLS:
        values=pd.to_numeric(s[col],errors='raise').to_numpy(dtype=float)
        if np.isinf(values).any():
            raise ValueError('Nonfinite weather source')
        result=np.full(len(s),np.nan)
        for apt in sorted(set(origin)):
            scope=origin==apt
            ref=np.sort(values[scope&train&np.isfinite(values)])
            if len(ref)<minimum:
                continue
            observed=scope&np.isfinite(values)
            v=values[observed]
            # Midrank handles equal observations and zero-variance references;
            # it is bounded [0,1] even outside the observed reference range.
            result[observed]=(np.searchsorted(ref,v,'left')+np.searchsorted(ref,v,'right'))/(2*len(ref))
        out['ref_origin_percentile_'+col]=result
    return pd.DataFrame(out,index=s.index,columns=WEATHER_NAMES)

def make_sets(d,base,mode):
    expected=list(FIELDS)+(list(FAA)+list(WX) if mode=='joint' else [])
    if list(base.columns)!=expected or not base.index.equals(d.index):
        raise ValueError('Exact aligned original feature inventory required')
    support=schedule_features(d[list(SCHEDULE_COLS)])
    sets={BASE:base,'SUPPORT':pd.concat([base,support],axis=1)}
    if mode=='joint':
        weather=weather_features(pd.concat([d[['date','origin']],base[list(WEATHER_COLS)]],axis=1))
        sets['RELATIVE_WX']=pd.concat([base,weather],axis=1)
        sets['BOTH']=pd.concat([base,support,weather],axis=1)
    if tuple(sets)!=MODES[mode] or any(not x.columns.is_unique or not x.index.equals(d.index) for x in sets.values()):
        raise ValueError('Matched variant or row alignment failed')
    return sets

def run_target(d,sets,target,out):
    out.mkdir()
    masks,known=roles(d,target)
    dev=d.loc[masks['development']]
    good=dev[target].notna().to_numpy()
    y=binary_labels(dev.loc[good,target].to_numpy())
    days=dev.date.to_numpy()[good]
    labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    models={};pred={};receipts=[]
    for alg in ALGORITHMS:
        for variant,x in sets.items():
            key=alg+'_'+variant
            result,prob=fit_candidate(x,d,target,alg,masks,known,out)
            models[key]=result;pred[key]=prob
            receipts.append({'target':target,'candidate':key,'fitRows':result['fitRows'],
                'fitSeconds':result['fitSeconds'],'modelSha256RunnerOnly':result['modelSha256RunnerOnly']})
            write_json(out/'partial-fit-receipts.json',{'actualCompletedFitCount':len(receipts),
                'fits':receipts,'customerReady':False})
            print('ACTUAL_ML_FIT',target,key,result['fitRows'],result['fitSeconds'],flush=True)
    ensembles={}
    for variant in sets:
        key='MEAN_'+variant
        pred[key]=fixed_mean(pred['LightGBM_'+variant],pred['CatBoost_'+variant])
        ensembles[key]={'weights':[.5,.5],'developmentCalibrated':metrics(y,pred[key][good])}
    paired={a+'_'+v:paired_day_ci(days,y,pred[a+'_'+BASE][good],pred[a+'_'+v][good])
        for a in (*ALGORITHMS,'MEAN') for v in sets if v!=BASE}
    pred['TRAIN_PREVALENCE']=np.full(len(dev),float(d.loc[known['train'],target].mean()))
    result={'target':target,'actualModelFitCount':len(receipts),'models':models,
      'fixedEnsembles':ensembles,'pairedChallengerMinusBaseBrier':paired,
      'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
      'scheduledRowsByRole':{k:int(v.sum()) for k,v in masks.items()},
      'allScheduledAdvisorCapacity':evaluate_all_scheduled_review_budget(
          dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred),'customerReady':False}
    write_json(out/'target-report.json',result)
    return result

def run(a):
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:
        raise ValueError('Pinned BTS cohort changed')
    src={}
    if a.mode=='joint':
        fa=json.loads((a.faa/'faa-feature-audit.json').read_text())
        wx=json.loads((a.metar/'source-feature-audit.json').read_text())
        if qualify(m,fa,wx)!=EXPECTED_COHORT:
            raise ValueError('Source cohort mismatch')
        fp=a.faa/'faa-original-bts-source-private.npz'
        wp=a.metar/'source-weather-private.npz'
        if sha(fp)!=fa['sourcePrivateVectorSha256'] or sha(wp)!=wx['privateInRunnerWeatherVectorsSha256']:
            raise ValueError('Source vector hash mismatch')
        with np.load(fp,allow_pickle=False) as f,np.load(wp,allow_pickle=False) as w:
            ff={k:f[k] for k in f.files};ww={k:w[k] for k in w.files}
        check_arrays(ff,ww,len(d))
        base=frame(d[list(FIELDS)],ff['120'],ww['120'],'JOINT')
        src={'sourceFaaVectorSha256':sha(fp),'sourceMetarVectorSha256':sha(wp)}
    else:
        base=d[list(FIELDS)].copy()
    active=d.date.str[:7].isin(ACTIVE)
    d=d.loc[active].copy()
    base=base.loc[active].copy()
    sets=make_sets(d,base,a.mode)
    census={}
    train=training_mask(d[['date']])
    for v,x in sets.items():
        added=[k for k in x if k not in base]
        census[v]={k:{'trainKnown':int(x.loc[train,k].notna().sum()),
                       'calibrationKnown':int(x.loc[d.date.str[:7].isin(CAL),k].notna().sum()),
                       'developmentKnown':int(x.loc[d.date.str[:7].isin(DEV),k].notna().sum())}
                   for k in added}
        if any(c['trainKnown']==0 or c['developmentKnown']==0 for c in census[v].values()):
            raise ValueError('New feature has zero train or development support')
    a.out.mkdir()
    report={'schema':'travnr-pilot-training-reference-ablation-v1','status':'PREFIT_MATCHED_COHORT',
      'study':a.mode,'cohortSha256':EXPECTED_COHORT,**src,
      'variants':{k:len(v.columns) for k,v in sets.items()},'featureCensus':census,
      'actualModelFitCount':0,'parallelTargetWorkers':2,'referenceUsesTrainingScheduleOnly':True,
      'referenceUsesOutcomeLabels':False,'referenceUsesCalibrationOrDevelopmentRows':False,
      'weatherReferenceIsFlightWeightedNotClimatology':True,
      'trainingMonths':list(TRAIN),'calibrationMonths':list(CAL),'developmentMonths':list(DEV),
      'q2OutcomesUsedForFitOrEvaluation':False,'independentHoldoutEvaluated':False,
      'historicalScheduleAsOfTMinusVerified':False,'historicalReceiverReceiptVerified':False,
      'modelSelectionPerformed':False,'promotionAllowed':False,'customerReady':False}
    write_json(a.out/'report.json',report)
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={t:pool.submit(run_target,d,sets,t,a.out/t) for t in HEADS}
        targets={t:f.result() for t,f in jobs.items()}
    report.update(targets=targets,actualModelFitCount=sum(v['actualModelFitCount'] for v in targets.values()),
        wallSeconds=time.perf_counter()-start,status='MATCHED_TRAIN_REFERENCE_RESEARCH')
    if report['actualModelFitCount']!=2*len(HEADS)*len(sets):
        raise ValueError('Incomplete fit receipts')
    write_json(a.out/'report.json',report)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('mode',choices=tuple(MODES))
    p.add_argument('cohort',type=Path)
    p.add_argument('out',type=Path)
    p.add_argument('--faa',type=Path)
    p.add_argument('--metar',type=Path)
    a=p.parse_args()
    if a.mode=='joint' and (a.faa is None or a.metar is None):
        p.error('joint needs original FAA and METAR directories')
    run(a)
