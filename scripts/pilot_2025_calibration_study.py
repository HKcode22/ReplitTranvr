#!/usr/bin/env python3
"""E07: independent 2025-only schedule calibration study. No protected labels.
Four native LightGBM fits, two fixed weights per target. Map selection on
late January only; February-March results descriptive, not model selection.
"""
import argparse,gc,hashlib,json,subprocess,tempfile,time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np,pandas as pd
from lightgbm import LGBMClassifier,Booster
from scipy.optimize import minimize
from scipy.special import expit,logit
from pilot_bts_scale_learning_curve import (FIELDS,KEYS,TARGETS,CAP,PARAMS,choose,quotas,
    load_months,categorical_views,write,iso)
from compare_family_catboost import binary_labels,metrics,calibrate,paired_day_ci,probability_vector
from priority_calibration import fit_slope,apply_slope
from review_budget import evaluate_all_scheduled_review_budget
from download_bts import fetch,validate_cached_source,cached_csv_matches,sha_file

FIT_MONTHS=tuple(f'2025-{m:02d}' for m in range(1,13))
MONTHS=FIT_MONTHS+('2026-01','2026-02','2026-03')
METHODS=('raw','intercept','platt','beta','isotonic')
WEIGHTS=(1,3)
EPS=1e-6

def role(month):
    if month not in MONTHS:raise ValueError('E07 protected or unapproved month')
    return 'train' if month in FIT_MONTHS else 'calibration' if month=='2026-01' else 'development'

def build_month(month,out,local):
    kind=role(month) # refuse before any fetch or label read
    y,m=map(int,month.split('-'))
    with tempfile.TemporaryDirectory(prefix='pilot-e07-original-') as directory:
        tmp=Path(directory);entry=fetch(y,m,tmp);validate_cached_source(entry,y,m)
        if not cached_csv_matches(entry,tmp):raise ValueError('Original BTS bytes mismatch')
        dest=tmp/'normalized.csv';report=tmp/'normalization.json'
        subprocess.run(['node','--max-old-space-size=4096','scripts/export-pilot-scale-month.mjs',
            month,str(tmp/entry['csv_file']),entry['csv_sha256'],str(dest),str(report)],check=True)
        rec=json.loads(report.read_text())
        if rec['month']!=month or rec['role']!=kind or rec['sourceSha256']!=entry['csv_sha256'] or rec['sourceSelectionUsesLabels'] is not False:
            raise ValueError('E07 source/role receipt mismatch')
        d=pd.read_csv(dest,dtype={k:'string' for k in ('date','identity',*FIELDS)},keep_default_na=False,na_values={k:[''] for k in TARGETS})
        if tuple(d.columns)!=KEYS or len(d)!=rec['sampledSchedules'] or not 100000<=len(d)<=CAP or d[list(FIELDS)].isna().any().any():
            raise ValueError('Monthly source support/schema failure')
        for t in TARGETS:
            if not d[t].dropna().isin([0,1]).all():raise ValueError('Invalid target')
            d[t]=d[t].astype('float32')
        d=choose(d,month,len(d));path=local/(month+'.parquet');d.to_parquet(path,index=False)
        return {**entry,**rec,'normalizedPrivateSha256':sha_file(path)}

def split_january(dates):
    d=np.asarray(dates,dtype=str)
    if d.ndim!=1 or not len(d) or not np.all((d>='2026-01-01')&(d<='2026-01-31')):
        raise ValueError('Only January calibration dates accepted')
    early=d<='2026-01-15';late=~early
    if not early.any() or not late.any():raise ValueError('Both January roles required')
    return early,late

def fit_map(method,p,y):
    p=probability_vector(p);y=binary_labels(y)
    if p.shape!=y.shape or min(int(y.sum()),len(y)-int(y.sum()))<100:
        raise ValueError('Calibration support or alignment failure')
    if method=='raw':return {'method':method}
    if method=='intercept':
        _,shift=calibrate(p,y,p);return {'method':method,'shift':shift}
    if method=='platt':return {'method':method,'params':fit_slope(p,y)}
    if method=='isotonic':
        z=iso(p,y);return {'method':method,'x':z.X_thresholds_.tolist(),'y':z.y_thresholds_.tolist()}
    if method=='beta':
        q=np.clip(p,EPS,1-EPS);x=np.column_stack((np.ones(len(p)),np.log(q),-np.log1p(-q)))
        def obj(theta):
            z=x@theta
            penalty=.001*((theta[1]-1)**2+(theta[2]-1)**2)
            grad=x.T@(expit(z)-y)/len(y)+np.array([0,.002*(theta[1]-1),.002*(theta[2]-1)])
            return float(np.mean(np.logaddexp(0,z)-y*z)+penalty),grad
        opt=minimize(obj,[0.,1.,1.],jac=True,method='L-BFGS-B',bounds=[(-20,20),(.05,5),(.05,5)],
            options={'maxiter':500,'ftol':1e-12,'gtol':1e-8})
        if not opt.success or not np.isfinite(opt.x).all():raise ValueError('Beta optimizer failed')
        return {'method':method,'coefficients':opt.x.tolist(),'epsilon':EPS}
    raise ValueError('Unknown calibration method')

def apply_map(p,m):
    p=probability_vector(p);method=m['method']
    q=np.clip(p,EPS,1-EPS)
    if method=='raw':return p
    if method=='intercept':return expit(logit(q)+m['shift'])
    if method=='platt':return apply_slope(p,m['params'])
    if method=='isotonic':return np.interp(p,m['x'],m['y'])
    if method=='beta':
        a,b,c=m['coefficients']
        if not np.isfinite([a,b,c]).all() or not .05<=b<=5 or not .05<=c<=5:raise ValueError('Nonmonotone beta map')
        return expit(a+b*np.log(q)-c*np.log1p(-q))
    raise ValueError('Unknown calibration method')

def choose_maps(p,y,dates):
    p=probability_vector(p);y=binary_labels(y);early,late=split_january(dates)
    if p.shape!=y.shape or p.shape!=early.shape:raise ValueError('Calibration roles misaligned')
    if min(int(y[late].sum()),int(late.sum())-int(y[late].sum()))<100:raise ValueError('Selection class support too small')
    early_maps={m:fit_map(m,p[early],y[early]) for m in METHODS}
    scores={m:metrics(y[late],apply_map(p[late],v)) for m,v in early_maps.items()}
    best=min(METHODS,key=lambda m:(scores[m]['brier'],METHODS.index(m)))
    full={m:fit_map(m,p,y) for m in METHODS}
    return {'selectionRule':'MIN_LATE_JANUARY_BRIER_FIXED_TIE_ORDER','selected':best,
        'earlyRows':int(early.sum()),'earlyEvents':int(y[early].sum()),
        'lateRows':int(late.sum()),'lateEvents':int(y[late].sum()),'lateJanuaryMetrics':scores,
        'fullJanuaryMaps':full,'developmentLabelsUsedForSelection':False}

def error_slices(dev,target,pred):
    yy=dev[target].to_numpy(dtype=float);result={}
    for family,s in [('month',dev.date.str[:7]),('origin',dev.origin),('carrier',dev.carrier)]:
        group={}
        for key in sorted(s.unique()):
            mask=(s==key).to_numpy()&np.isfinite(yy);y=binary_labels(yy[mask]) if mask.any() else np.array([],dtype=np.int8)
            count=int(y.sum());n=len(y)
            group[str(key)]={'known':n,'events':count,'status':'DESCRIPTIVE' if min(count,n-count)>=20 else 'SPARSE',
                'metrics':{k:{z:v[z] for z in ('brier','logLoss','averagePrecision','rocAuc','ece')} for k,p in pred.items() for v in [metrics(y,p[mask])]} if min(count,n-count)>=20 else None}
        result[family]=group
    return result

def fit_target(target,train,cal,dev,tx,cx,dx,cats,out):
    out.mkdir();a=train[target].notna().to_numpy();b=cal[target].notna().to_numpy();c=dev[target].notna().to_numpy()
    yt=binary_labels(train.loc[a,target].to_numpy());yc=binary_labels(cal.loc[b,target].to_numpy());yd=binary_labels(dev.loc[c,target].to_numpy())
    receipts=[];pred={};all_metrics={}
    for weight in WEIGHTS:
        params={**PARAMS,'scale_pos_weight':weight};model=LGBMClassifier(**params)
        started=time.perf_counter();model.fit(tx.loc[a],yt,categorical_feature=list(FIELDS));elapsed=time.perf_counter()-started
        path=out/f'weight-{weight}.txt';model.booster_.save_model(str(path))
        reload=Booster(model_file=str(path));pc=model.predict_proba(cx.loc[b])[:,1];pd_=model.predict_proba(dx)[:,1]
        if not np.allclose(pc,reload.predict(cx.loc[b]),rtol=0,atol=1e-10) or not np.allclose(pd_,reload.predict(dx),rtol=0,atol=1e-10):raise ValueError('Native reload mismatch')
        rec={'target':target,'positiveWeight':weight,'actualFitRows':len(yt),'fitEvents':int(yt.sum()),'scheduledFitRows':len(train),
            'fitSeconds':elapsed,'modelSha256':sha_file(path),'modelFile':path.name,'nativeReloadParity':True,'parameters':params,
            'features':list(FIELDS),'trainCategories':cats}
        receipts.append(rec);write(out/'partial-fit-receipts.json',{'actualModelFitCount':len(receipts),'fits':receipts})
        print('ACTUAL_E07_FIT',target,weight,len(yt),elapsed,flush=True)
        selected=choose_maps(pc,yc,cal.loc[b,'date'].to_numpy())
        name=f'W{weight}';maps=selected['fullJanuaryMaps']
        scores={m:apply_map(pd_,v) for m,v in maps.items()}
        pred[name+'_RAW']=scores['raw'];pred[name+'_JAN_SELECTED']=scores[selected['selected']]
        all_metrics[name]={'calibrationSelection':selected,'febMarchDiagnosticMetrics':{k:metrics(yd,v[c]) for k,v in scores.items()}}
        write(out/f'weight-{weight}-calibration.json',all_metrics[name])
    pred['TRAIN_PREVALENCE']=np.full(len(dev),float(yt.mean()))
    labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    report={'target':target,'actualModelFitCount':len(receipts),'fits':receipts,
        'knownRows':{'train':len(yt),'calibration':len(yc),'development':len(yd)},
        'developmentMetrics':{k:metrics(yd,p[c]) for k,p in pred.items()},
        'capacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred),
        'pairedBrierMinusUnweightedRaw':{k:paired_day_ci(dev.date.to_numpy()[c],yd,pred['W1_RAW'][c],p[c]) for k,p in pred.items() if k!='W1_RAW'},
        'errorSlices':error_slices(dev,target,pred),'candidateWeightSelected':False,'customerReady':False,'promotionAllowed':False}
    write(out/'report.json',report);return report

def run(out):
    out.mkdir();started=time.perf_counter()
    with tempfile.TemporaryDirectory(prefix='pilot-e07-shards-') as directory:
        local=Path(directory);receipts=[]
        for month in MONTHS:
            receipts.append(build_month(month,out,local))
            write(out/'source-receipts.json',{'expected':len(MONTHS),'completed':len(receipts),'records':receipts,'allowedMonths':list(MONTHS)})
            gc.collect()
        if len({x['csv_sha256'] for x in receipts})!=len(MONTHS):raise ValueError('Duplicate source bytes')
        train=load_months(local,quotas(FIT_MONTHS,1000000));cal=load_months(local,{'2026-01':100000});dev=load_months(local,{'2026-02':100000,'2026-03':100000})
        if len(train)!=1000000 or not train.date.str[:7].isin(FIT_MONTHS).all() or not cal.date.str[:7].eq('2026-01').all() or not dev.date.str[:7].isin(('2026-02','2026-03')).all():raise ValueError('Role drift')
        ids=pd.concat([train.identity,cal.identity,dev.identity],ignore_index=True)
        if ids.duplicated().any():raise ValueError('Overlapping or duplicate flight identity')
        tx,cx,dx,cats=categorical_views(train,cal,dev);source_seconds=time.perf_counter()-started
        with ThreadPoolExecutor(max_workers=2) as pool:
            jobs={t:pool.submit(fit_target,t,train,cal,dev,tx,cx,dx,cats,out/t) for t in TARGETS}
            results={t:j.result() for t,j in jobs.items()}
        report={'schema':'travnr-pilot-e07-2025-calibration-v1','status':'MATCHED_HISTORICAL_RESEARCH',
            'sourceMonths':list(MONTHS),'originalSourceRowsScanned':sum(x['rawRows'] for x in receipts),'sourceAndFeatureSeconds':source_seconds,
            'actualModelFitCount':sum(x['actualModelFitCount'] for x in results.values()),'scheduledTrainingRows':len(train),
            'calibrationSchedules':len(cal),'developmentSchedules':len(dev),'developmentIdentitySha256':hashlib.sha256('\n'.join(dev.identity).encode()).hexdigest(),
            'protectedMonthsOpened':False,'independentHoldoutEvaluated':False,'historicalScheduleAsOfVerified':False,
            'developmentLabelsUsedForSelection':False,'customerReady':False,'promotionAllowed':False,'totalSeconds':time.perf_counter()-started,'targets':results}
        write(out/'report.json',report)
        print('E07_COMPLETE',json.dumps({'fits':report['actualModelFitCount'],'rawRows':report['originalSourceRowsScanned'],
          'results':{t:{k:{z:v[z] for z in ('brier','rocAuc','averagePrecision','ece','logLoss')} for k,v in r['developmentMetrics'].items()} for t,r in results.items()}},allow_nan=False),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('out',type=Path);run(p.parse_args().out)
