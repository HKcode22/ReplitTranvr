#!/usr/bin/env python3
"""E05 full-year FAA outage robustness and source-compatible specialists.
Fixed 2025 fit / Jan26 calibration / Feb-Mar exposed diagnostic. No METAR
reacquisition, paid source, real outage observation, or production promotion.
"""
import argparse,hashlib,json,time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
import numpy as np,pandas as pd
from lightgbm import LGBMClassifier,Booster
from pilot_e04_full_year_rich import (MONTHS,role,source_month,partition,origin_faa,FAA,NET_FAA,
    FIELDS,TARGETS,PARAMS,write,sha_file,verify,original_faa_index,network_features,source_local_to_utc,
    binary_labels,metrics,calibrate,paired_day_ci,evaluate_all_scheduled_review_budget)
from pilot_six_hub_methistory import HUBS
SCENARIOS=('NOMINAL','ORIGIN_UNAVAILABLE','PEER_UNAVAILABLE','ALL_FAA_UNAVAILABLE')
GROUPS=dict(zip(SCENARIOS,((),FAA,NET_FAA,FAA+NET_FAA)))
CANDIDATES={'CLEAN_FULL':FAA+NET_FAA,'DROPOUT_FULL':FAA+NET_FAA,'ORIGIN_SPECIALIST':FAA,
    'PEER_SPECIALIST':NET_FAA,'STATIC':(),'STRESS_DROPOUT_FULL':FAA+NET_FAA}
# Prespecified training-side correlated FAA outage mix, not a measured real feed rate.
# Standard E05 dropout: 25% each scenario. This challenger has 25% nominal,
# 12.5% origin-only, 12.5% peer-only, and 50% all-FAA unavailable by bucket.
STRESS_BUCKETS=('NOMINAL','NOMINAL','ORIGIN_UNAVAILABLE','PEER_UNAVAILABLE',
    'ALL_FAA_UNAVAILABLE','ALL_FAA_UNAVAILABLE','ALL_FAA_UNAVAILABLE','ALL_FAA_UNAVAILABLE')
COMPATIBLE={'NOMINAL':'CLEAN_FULL','ORIGIN_UNAVAILABLE':'PEER_SPECIALIST',
    'PEER_UNAVAILABLE':'ORIGIN_SPECIALIST','ALL_FAA_UNAVAILABLE':'STATIC'}

def source_vectors(s,index,month):
    role(month)
    if list(s.columns)!=['date','origin','localMinute'] or not s.date.str[:7].eq(month).all() or not s.origin.isin(HUBS).all():
        raise ValueError('Only matched outcome-free six-hub schedule inputs')
    states=Counter();rows=[]
    @lru_cache(maxsize=65536)
    def at(day,airport,minute):
        clock=source_local_to_utc(day,f'{minute//60:02d}{minute%60:02d}',airport)
        a,ast=origin_faa(index,airport,clock);b,bst=network_features(index,airport,clock)
        return a+b,ast,bst
    for r in s.itertuples(index=False):
        if not 0<=int(r.localMinute)<1440 or int(r.localMinute)!=r.localMinute:raise ValueError('Invalid local minute')
        values,ast,bst=at(r.date,r.origin,int(r.localMinute));rows.append(values);states['ORIGIN:'+ast]+=1;states['PEER:'+bst]+=1
    x=pd.DataFrame(rows,columns=FAA+NET_FAA)
    if np.isinf(x.to_numpy()).any():raise ValueError('Invalid source value')
    return x,dict(states)

def outage_assignment(s):
    if list(s.columns)!=['date','origin'] or not s.index.is_unique or not s.date.str[:7].isin(MONTHS).all() or not s.origin.isin(HUBS).all():
        raise ValueError('Only role-safe outcome-free date/hub inventory')
    # Equal-weight stress assignment, not estimated real outage frequency.
    return np.array([int(hashlib.sha256(('travnr-e05-v1|'+day+'|'+apt).encode()).hexdigest()[:8],16)%4
        for day,apt in s.itertuples(index=False,name=None)])

def stress_outage_assignment(s):
    """Fixed date+origin training-only scenario; never consult outcomes or source states."""
    if (list(s.columns)!=['date','origin'] or not s.index.is_unique or
        not s.date.str[:7].isin(MONTHS).all() or not s.origin.isin(HUBS).all()):
        raise ValueError('E05 stress assignment requires original outcome-free role-safe dates/hubs')
    return np.array([SCENARIOS.index(STRESS_BUCKETS[int(hashlib.sha256(
        ('travnr-e05-stress-v1|'+day+'|'+apt).encode()).hexdigest()[:8],16)%8])
        for day,apt in s.itertuples(index=False,name=None)],dtype=int)

def validate_frame(x):
    if list(x.columns)!=list(FIELDS)+list(FAA)+list(NET_FAA) or not x.index.is_unique:
        raise ValueError('Exact E05 feature schema')
def mask(x,scenario):
    validate_frame(x)
    if scenario not in GROUPS:raise ValueError('Unknown scenario')
    out=x.copy()
    if GROUPS[scenario]:out.loc[:,list(GROUPS[scenario])]=np.nan
    return out

def training_view(x,s,train,mode):
    validate_frame(x)
    if mode not in CANDIDATES or not x.index.equals(s.index) or np.asarray(train).shape!=(len(x),):
        raise ValueError('Aligned train scope')
    train=np.asarray(train,dtype=bool);out=x.copy()
    dropout=mode in ('DROPOUT_FULL','STRESS_DROPOUT_FULL')
    assignment=(stress_outage_assignment(s) if mode=='STRESS_DROPOUT_FULL'
                else outage_assignment(s) if dropout else None)
    census={}
    for i,scenario in enumerate(SCENARIOS):
        sel=train&(assignment==i) if dropout else np.zeros(len(x),dtype=bool)
        census[scenario]=int(sel.sum()) if dropout else int(train.sum()) if i==0 else 0
        if dropout and GROUPS[scenario]:out.loc[sel,list(GROUPS[scenario])]=np.nan
    if sum(census.values())!=int(train.sum()):raise ValueError('E05 dropout population not conserved')
    return out.loc[:,list(FIELDS)+list(CANDIDATES[mode])],census

def fit_target(d,x,target,out):
    out.mkdir();m=partition(d);known={k:v&d[target].notna().to_numpy() for k,v in m.items()}
    y={k:binary_labels(d.loc[v,target].to_numpy()) for k,v in known.items()}
    if any(min(int(v.sum()),len(v)-int(v.sum()))<100 for v in y.values()):raise ValueError('Sparse target role')
    cats={k:sorted(d.loc[m['train'],k].unique().tolist()) for k in FIELDS}
    def encode(v):
        v=v.copy()
        for k in FIELDS:v[k]=pd.Categorical(v[k],categories=cats[k])
        return v
    dev=d.loc[m['development']];good=dev[target].notna().to_numpy();labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    predictions={};receipts=[]
    for name in CANDIDATES:
        view,census=training_view(x,d[['date','origin']],known['train'],name);view=encode(view)
        model=LGBMClassifier(**PARAMS);start=time.perf_counter()
        model.fit(view.loc[known['train']],y['train'],categorical_feature=list(FIELDS));elapsed=time.perf_counter()-start
        path=out/(name+'.txt');model.booster_.save_model(str(path));loaded=Booster(model_file=str(path))
        features=list(view.columns);raw={}
        for scenario in SCENARIOS:
            test=encode(mask(x,scenario)[features])
            pc=model.predict_proba(test.loc[known['calibration']])[:,1];pd_=model.predict_proba(test.loc[m['development']])[:,1]
            if not np.allclose(pc,loaded.predict(test.loc[known['calibration']]),rtol=0,atol=1e-10) or not np.allclose(pd_,loaded.predict(test.loc[m['development']]),rtol=0,atol=1e-10):
                raise ValueError('Native replay mismatch')
            raw[scenario]=(pc,pd_)
        nominal=raw['NOMINAL'][0];predictions[name]={};maps={}
        for scenario,(pc,pd_) in raw.items():
            pglob,shift=calibrate(nominal,y['calibration'],pd_)
            pcond,cond=calibrate(pc,y['calibration'],pd_)
            predictions[name][scenario]={'GLOBAL':pglob,'CONDITION':pcond}
            maps[scenario]={'globalJanuaryIntercept':shift,'conditionJanuaryIntercept':cond}
        rec={'candidate':name,'target':target,'fitRows':len(y['train']),'fitEvents':int(y['train'].sum()),'fitSeconds':elapsed,
            'trainOutageCensus':census,'features':features,'modelSha256':sha_file(path),'nativeReloadParity':True,
            'parameters':PARAMS,'trainCategories':cats,'calibrationMaps':maps}
        receipts.append(rec);write(out/'partial-fit-receipts.json',{'actualModelFitCount':len(receipts),'fits':receipts})
        print('ACTUAL_E05_FIT',target,name,len(y['train']),elapsed,flush=True)
    reports={}
    for scenario in SCENARIOS:
        pred={name+'_'+mode:predictions[name][scenario][mode]
              for name in ('CLEAN_FULL','DROPOUT_FULL','STRESS_DROPOUT_FULL')
              for mode in ('GLOBAL','CONDITION')}
        specialist=COMPATIBLE[scenario]
        pred['FIXED_SOURCE_COMPATIBLE']=predictions[specialist][scenario]['GLOBAL']
        # A specialist that never consumes the removed family must be invariant
        # to that stress. Detect accidental dependency or view drift.
        if not np.allclose(pred['FIXED_SOURCE_COMPATIBLE'],predictions[specialist]['NOMINAL']['GLOBAL'],rtol=0,atol=1e-12):
            raise ValueError('Compatible specialist is not invariant')
        pred['STATIC']=predictions['STATIC'][scenario]['GLOBAL']
        if not np.allclose(pred['STATIC'],predictions['STATIC']['NOMINAL']['GLOBAL'],rtol=0,atol=1e-12):raise ValueError('Static drift')
        pred['TRAIN_PREVALENCE']=np.full(len(dev),float(y['train'].mean()))
        ref=pred['CLEAN_FULL_GLOBAL']
        reports[scenario]={'compatibleCandidate':specialist,'metrics':{k:metrics(y['development'],v[good]) for k,v in pred.items()},
            'pairedStrongMinusStandardGlobalBrier':paired_day_ci(dev.date.to_numpy()[good],y['development'],
                pred['DROPOUT_FULL_GLOBAL'][good],pred['STRESS_DROPOUT_FULL_GLOBAL'][good]),
            'pairedMinusCleanGlobalBrier':{k:paired_day_ci(dev.date.to_numpy()[good],y['development'],ref[good],v[good]) for k,v in pred.items() if k!='CLEAN_FULL_GLOBAL'},
            'allScheduledCapacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred)}
    r={'target':target,'actualModelFitCount':len(receipts),'fits':receipts,'knownRowsByRole':{k:len(v) for k,v in y.items()},
        'scenarios':reports,'customerReady':False,'promotionAllowed':False};write(out/'report.json',r);return r

def run(out):
    out.mkdir();start=time.perf_counter();source=verify()
    idx,census=original_faa_index(pd.read_parquet(source['events']['path']),pd.read_parquet(source['plans']['path']))
    ds=[];xs=[];receipts=[];states={}
    for month in MONTHS:
        d,rec=source_month(month);receipts.append(rec);write(out/'bts-receipts.json',{'expected':15,'completed':len(receipts),'records':receipts})
        x,states[month]=source_vectors(d[['date','origin','localMinute']],idx,month)
        ds.append(d);xs.append(x);print('E05_SOURCE_MONTH',month,len(d),json.dumps(states[month]),flush=True)
    d=pd.concat(ds,ignore_index=True);f=pd.concat(xs,ignore_index=True);m=partition(d)
    coverage={k:{'scheduled':int(v.sum()),'originKnown':int(f.loc[v,list(FAA)].notna().any(axis=1).sum()),
        'peerKnown':int(f.loc[v,list(NET_FAA)[2:]].notna().any(axis=1).sum())} for k,v in m.items()}
    report={'schema':'travnr-pilot-e05-full-year-faa-robustness-v2','status':'PREFIT','sourceMonths':list(MONTHS),
        'originalBtsRowsScanned':sum(r['rawRows'] for r in receipts),'sourceCoverage':coverage,'sourceStatusByMonth':states,
        'originalFaa':source,'faaCensus':census,'cohortIdentitySha256':hashlib.sha256('\n'.join(d.identity).encode()).hexdigest(),
        'actualModelFitCount':0,'sourceAndFeatureSeconds':time.perf_counter()-start,'minimumSourceRowsPerRoleAndFamily':100,
        'outageAssignmentUsesLabels':False,'simulatedSourceOutages':True,'faaPlansUsedAsFeatures':False,
        'strongDropoutTrainOnly':True,'strongOutageBucketWeights':{n:STRESS_BUCKETS.count(n)/len(STRESS_BUCKETS) for n in SCENARIOS},
        'stressDropoutRealOutageFrequencyMeasured':False,'stressDropoutDevelopmentUsedForModelSelection':False,
        'historicalReceiverReceiptVerified':False,'protectedMonthsOpened':False,'independentHoldoutEvaluated':False,
        'developmentUsedForSelection':False,'customerReady':False,'promotionAllowed':False}
    write(out/'report.json',report)
    if not all(v['originKnown']>=100 and v['peerKnown']>=100 for v in coverage.values()):
        report['status']='SOURCE_SUPPORT_HOLD_NO_FIT';write(out/'report.json',report);return
    x=pd.concat([d[list(FIELDS)],f],axis=1);validate_frame(x)
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={t:pool.submit(fit_target,d,x,t,out/t) for t in TARGETS};results={t:j.result() for t,j in jobs.items()}
    report.update(status='MATCHED_HISTORICAL_RESEARCH',actualModelFitCount=sum(r['actualModelFitCount'] for r in results.values()),
        targets=results,totalSeconds=time.perf_counter()-start);write(out/'report.json',report)
    print('E05_COMPLETE_STRONG_DROPOUT',json.dumps({'fits':report['actualModelFitCount'],'coverage':coverage,'brier':{t:{s:{k:v['brier'] for k,v in r['metrics'].items()} for s,r in v['scenarios'].items()} for t,v in results.items()}},allow_nan=False),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('out',type=Path);run(p.parse_args().out)
