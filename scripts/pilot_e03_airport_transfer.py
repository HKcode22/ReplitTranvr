#!/usr/bin/env python3
"""E03 equal-size geographic transfer on historical BTS schedules.
Six-hub vs broader non-held-origin fit; six predeclared external origins
excluded from both fit and January calibration. No protected temporal labels.
"""
import argparse,hashlib,json,tempfile,time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np,pandas as pd
from pilot_2025_calibration_study import MONTHS,role,build_month,error_slices
from pilot_e06_bounded_tuning import fit_native,FIELDS,TARGETS,write,binary_labels,metrics,calibrate,paired_day_ci,evaluate_all_scheduled_review_budget
HUBS=('STL','ORD','ATL','DEN','DFW','LAX')
HELD=('JFK','EWR','SFO','SEA','BOS','MIA')
FIT_PER_MONTH=20000
CAL_PER_MONTH=20000
DEV_PER_GROUP=8000

def take(d,n):
    if n<1 or len(d)<n or not d.identity.is_unique:raise ValueError('Insufficient unique schedule support')
    return d.sort_values('identity',kind='stable').iloc[:n].copy()
def select_month(d,month,fit_n=FIT_PER_MONTH,cal_n=CAL_PER_MONTH,dev_n=DEV_PER_GROUP):
    r=role(month)
    if not d.date.str[:7].eq(month).all() or not d.identity.is_unique:raise ValueError('Monthly scope or identity mismatch')
    d=d.copy();d['split']=r
    hubs=d.origin.isin(HUBS);held=d.origin.isin(HELD)
    if r=='train':
        a=take(d.loc[hubs],fit_n)
        # Broader sample may include six-hub schedules but no held origin.
        b=take(d.loc[~held],fit_n)
        if not (~b.origin.isin(HUBS)).any():raise ValueError('No broader origin support')
        return {'SIX_HUB':a,'BROAD':b}
    if r=='calibration':return {'CAL':take(d.loc[hubs],cal_n)}
    return {'DEV_HUB':take(d.loc[hubs],dev_n),'DEV_HELD':take(d.loc[held],dev_n)}
def validate_roles(train,cal,dev):
    if set(train)!= {'SIX_HUB','BROAD'}:raise ValueError('Training variants')
    if len(train['SIX_HUB'])!=len(train['BROAD']):raise ValueError('Unequal fit schedules')
    if not train['SIX_HUB'].origin.isin(HUBS).all() or not cal.origin.isin(HUBS).all():raise ValueError('Hub scope')
    if not dev.origin.isin(HUBS+HELD).all() or not dev.origin.isin(HELD).any():raise ValueError('Development scope')
    for a in train.values():
        if a.origin.isin(HELD).any() or not a.date.str[:7].map(role).eq('train').all():raise ValueError('Held-origin or time leakage')
        if pd.concat([a.identity,cal.identity,dev.identity]).duplicated().any():raise ValueError('Overlapping identities')
    if not cal.date.str[:7].map(role).eq('calibration').all() or not dev.date.str[:7].map(role).eq('development').all():raise ValueError('Time roles')
def fit_target(target,train,cal,dev,out):
    out.mkdir();pred={};raw={};receipts=[]
    yc=binary_labels(cal.loc[cal[target].notna(),target].to_numpy())
    good=dev[target].notna().to_numpy();yd=binary_labels(dev.loc[good,target].to_numpy())
    if any(min(int(v.sum()),len(v)-int(v.sum()))<100 for v in (yc,yd)):raise ValueError('Sparse labels')
    for name,a in train.items():
        d=pd.concat([a,cal,dev],ignore_index=True);x=d[list(FIELDS)]
        tr=d.split.eq('train').to_numpy()&d[target].notna().to_numpy()
        ca=d.split.eq('calibration').to_numpy()&d[target].notna().to_numpy()
        dv=d.split.eq('development').to_numpy()
        rec,p=fit_native(x,d,target,tr,{'calibration':ca,'development':dv},'COMPACT',out/(name+'.txt'))
        rec.update(variant=name,scheduledFitRows=len(a),trainingOriginCount=int(a.origin.nunique()),
            trainingIdentitySha256=hashlib.sha256('\n'.join(a.identity).encode()).hexdigest())
        receipts.append(rec);q,shift=calibrate(p['calibration'],yc,p['development']);pred[name]=q
        raw[name]={'raw':p['development'],'shift':shift}
        write(out/'partial-fit-receipts.json',{'actualModelFitCount':len(receipts),'fits':receipts})
        print('ACTUAL_E03_TRANSFER_FIT',target,name,rec['fitRows'],rec['fitSeconds'],flush=True)
    groups={}
    for name,mask in [('HUB',dev.origin.isin(HUBS).to_numpy()),('HELD_ORIGIN',dev.origin.isin(HELD).to_numpy()),('ALL',np.ones(len(dev),dtype=bool))]:
        k=mask&good;y=binary_labels(dev.loc[k,target].to_numpy())
        if min(int(y.sum()),len(y)-int(y.sum()))<20:raise ValueError('Insufficient transfer group label support')
        subset=dev.loc[mask]
        groups[name]={'scheduled':int(mask.sum()),'known':len(y),'events':int(y.sum()),
          'metrics':{n:{'raw':metrics(y,raw[n]['raw'][k]),'calibrated':metrics(y,p[k]),'januaryIntercept':raw[n]['shift']} for n,p in pred.items()},
          'pairedBroadMinusSixHub':paired_day_ci(dev.date.to_numpy()[k],y,pred['SIX_HUB'][k],pred['BROAD'][k]),
          'capacity':evaluate_all_scheduled_review_budget(subset.date.to_numpy(),subset.identity.to_numpy(),
            [None if pd.isna(v) else int(v) for v in subset[target]],{n:p[mask] for n,p in pred.items()})}
    r={'target':target,'actualModelFitCount':len(receipts),'fits':receipts,'groups':groups,'errorSlices':error_slices(dev,target,pred),'promotionAllowed':False}
    write(out/'report.json',r);return r
def run(out):
    out.mkdir();start=time.perf_counter();parts={};receipts=[];census={}
    with tempfile.TemporaryDirectory(prefix='e03-transfer-') as tmp:
        local=Path(tmp)
        for m in MONTHS:
            receipts.append(build_month(m,out,local));write(out/'source-receipts.json',{'records':receipts})
            path=local/(m+'.parquet');d=pd.read_parquet(path);path.unlink()
            census[m]={k:int(v) for k,v in d.origin.value_counts().items()}
            for k,v in select_month(d,m).items():parts.setdefault(k,[]).append(v)
            print('E03_TRANSFER_MONTH',m,len(d),flush=True)
    train={k:pd.concat(parts[k],ignore_index=True) for k in ('SIX_HUB','BROAD')}
    cal=pd.concat(parts['CAL'],ignore_index=True);dev=pd.concat(parts['DEV_HUB']+parts['DEV_HELD'],ignore_index=True)
    validate_roles(train,cal,dev)
    if len(train['SIX_HUB'])!=240000 or len(cal)!=20000 or len(dev)!=32000:raise ValueError('Exact sample census')
    report={'schema':'travnr-e03-equal-size-airport-transfer-v1','status':'PREFIT','sourceMonths':list(MONTHS),
        'trainingSchedulesPerVariant':len(train['SIX_HUB']),'calibrationSchedules':len(cal),'developmentSchedules':len(dev),
        'heldOrigins':list(HELD),'hubOrigins':list(HUBS),'heldOriginsExcludedFromFitAndCalibration':True,
        'monthlyOriginCensusSample':census,'sourceAndFeatureSeconds':time.perf_counter()-start,
        'developmentIdentitySha256':hashlib.sha256('\n'.join(dev.identity).encode()).hexdigest(),
        'protectedMonthsOpened':False,'independentHoldoutEvaluated':False,'developmentUsedForSelection':False,'scheduleAsOfVerified':False,
        'nationalPopulationCensus':False,'customerReady':False,'promotionAllowed':False,'actualModelFitCount':0}
    write(out/'report.json',report)
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={t:pool.submit(fit_target,t,train,cal,dev,out/t) for t in TARGETS};results={t:j.result() for t,j in jobs.items()}
    report.update(status='MATCHED_HISTORICAL_RESEARCH',actualModelFitCount=sum(v['actualModelFitCount'] for v in results.values()),targets=results,totalSeconds=time.perf_counter()-start)
    write(out/'report.json',report)
    print('E03_TRANSFER_COMPLETE',json.dumps({'fits':report['actualModelFitCount'],'targets':{t:{g:{'metrics':v['metrics'],'paired':v['pairedBroadMinusSixHub'],'scheduled':v['scheduled']} for g,v in r['groups'].items()} for t,r in results.items()}},allow_nan=False),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('out',type=Path);run(p.parse_args().out)
