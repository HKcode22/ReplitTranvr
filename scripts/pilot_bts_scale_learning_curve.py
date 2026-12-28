#!/usr/bin/env python3
"""S1a/S1b: historical fixed schedule-only national learning curves.
The original experiment included the disputed April 2024 month. Its historical
execution is now held; independent role-safe studies may import pure helpers.
Monthly source construction uses existing JS normalizer and duplicate audit.
No model promotion or dynamic T-minus claims. No raw rows exported by CI.
"""
import argparse,gc,hashlib,json,os,subprocess,tempfile,time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np,pandas as pd
from lightgbm import LGBMClassifier,Booster
from sklearn.isotonic import IsotonicRegression
from compare_family_catboost import FIELDS,binary_labels,metrics,paired_day_ci
from review_budget import evaluate_all_scheduled_review_budget
from download_bts import fetch,validate_cached_source,cached_csv_matches,sha_file
MONTHS=tuple(f'{y}-{m:02d}' for y in (2023,2024,2025) for m in range(1,13))+('2026-01','2026-02','2026-03')
TARGETS=('cancellation','material_60')
CAP=150000
CONFIGS=(('SIZE_100K',2024,100000),('SIZE_500K',2024,500000),('SIZE_1M',2024,1000000),
         ('SIZE_3M',2024,3000000),('AGE_2025_1M',2025,1000000),('AGE_2023_1M',2023,1000000))
KEYS=('date','identity',*FIELDS,*TARGETS)
PARAMS=dict(n_estimators=300,learning_rate=.035,num_leaves=31,min_child_samples=60,reg_lambda=6,
 n_jobs=2,random_state=20261227,verbosity=-1,deterministic=True,force_col_wise=True)
def write(path,o):
    tmp=path.with_suffix('.tmp');tmp.write_text(json.dumps(o,indent=2,allow_nan=False)+'\n');tmp.replace(path)
def quotas(months,n):
    if not months or len(set(months))!=len(months) or n<len(months) or any(m not in MONTHS for m in months):
        raise ValueError('Invalid source allocation')
    q,rem=divmod(n,len(months));return {m:q+int(i<rem) for i,m in enumerate(months)}
def choose(d,month,n):
    if tuple(d.columns)!=KEYS or month not in MONTHS or len(d)<n or n<1 or not d.date.str[:7].eq(month).all():
        raise ValueError('Incomplete monthly population or source schema')
    if not d.identity.str.fullmatch('[0-9a-f]{64}').all() or d.identity.duplicated().any():
        raise ValueError('Duplicate or invalid original identity')
    # Stable nested selection; independent of labels and input row order.
    return d.sort_values('identity',kind='stable').iloc[:n].copy()
def require_legacy_scope():
    if '2024-04' in MONTHS:
        raise ValueError('HOLD: historical scale experiment includes disputed April 2024; independent role reconciliation required before any original source access')

def build(out,local):
    require_legacy_scope() # reject entire old experiment before first download
    receipts=[]
    for month in MONTHS:
        y,m=map(int,month.split('-'))
        # Only temporary runner copies, not repository or owner files.
        with tempfile.TemporaryDirectory(prefix='pilot-scale-original-') as directory:
            tmp=Path(directory)
            entry=fetch(y,m,tmp);validate_cached_source(entry,y,m)
            if not cached_csv_matches(entry,tmp):raise ValueError('Original BTS bytes mismatch')
            dest=tmp/'normalized.csv';report=tmp/'normalization.json'
            subprocess.run(['node','--max-old-space-size=4096','scripts/export-pilot-scale-month.mjs',
                month,str(tmp/entry['csv_file']),entry['csv_sha256'],str(dest),str(report)],check=True)
            rec=json.loads(report.read_text())
            if rec['month']!=month or rec['sourceSha256']!=entry['csv_sha256'] or rec['sourceSelectionUsesLabels'] is not False:
                raise ValueError('Normalization receipt mismatch')
            d=pd.read_csv(dest,dtype={k:'string' for k in ('date','identity',*FIELDS)},keep_default_na=False,na_values={k:[''] for k in TARGETS})
            if len(d)!=rec['sampledSchedules'] or len(d)>CAP or len(d)<125000 or d[list(FIELDS)].isna().any().any():
                raise ValueError('Monthly source support too small or invalid')
            for t in TARGETS:
                if not d[t].dropna().isin([0,1]).all():raise ValueError('Invalid label')
                d[t]=d[t].astype('float32')
            d=choose(d,month,len(d))
            path=local/(month+'.parquet');d.to_parquet(path,index=False)
            receipts.append({**entry,**rec,'normalizedPrivateSha256':sha_file(path)})
            write(out/'source-receipts.json',{'expected':len(MONTHS),'completed':len(receipts),'records':receipts,
                'protectedMonthsOpened':False,'sourcePopulationIsSampled':True})
            del d;gc.collect()
    if len({r['csv_sha256'] for r in receipts})!=len(MONTHS):raise ValueError('Duplicate source bytes')
    return receipts
def load_months(local,allocation):
    parts=[]
    for month,n in allocation.items():
        d=pd.read_parquet(local/(month+'.parquet'))
        if len(d)<n:raise ValueError('Insufficient actual monthly support')
        # Source shards are already validated and sorted; verify order and role.
        if not d.identity.is_monotonic_increasing or not d.date.str[:7].eq(month).all():raise ValueError('Shard drift')
        parts.append(d.iloc[:n])
    return pd.concat(parts,ignore_index=True)
def categorical_views(train,cal,dev):
    tx=pd.DataFrame(index=train.index);cx=pd.DataFrame(index=cal.index);dx=pd.DataFrame(index=dev.index)
    dictionaries={}
    for k in FIELDS:
        cats=sorted(train[k].unique().tolist());dictionaries[k]=cats
        for out,s in [(tx,train),(cx,cal),(dx,dev)]:
            out[k]=pd.Categorical(s[k],categories=cats)
    return tx,cx,dx,dictionaries
def iso(p,y):
    if min(int(y.sum()),len(y)-int(y.sum()))<100:raise ValueError('Calibration class support')
    return IsotonicRegression(out_of_bounds='clip',y_min=1e-4,y_max=1-1e-4).fit(p,y)
def fit_one(target,name,train,cal,dev,tx,cx,dx,out,dictionaries):
    a=train[target].notna().to_numpy();b=cal[target].notna().to_numpy();c=dev[target].notna().to_numpy()
    yt=binary_labels(train.loc[a,target].to_numpy());yc=binary_labels(cal.loc[b,target].to_numpy());yd=binary_labels(dev.loc[c,target].to_numpy())
    if len(np.unique(yt))!=2:raise ValueError('Training classes missing')
    model=LGBMClassifier(**PARAMS)
    start=time.perf_counter();model.fit(tx.loc[a],yt,categorical_feature=list(FIELDS));elapsed=time.perf_counter()-start
    stem=target+'_'+name;p=out/(stem+'.txt');model.booster_.save_model(str(p))
    loaded=Booster(model_file=str(p));pc=model.predict_proba(cx.loc[b])[:,1];pd_=model.predict_proba(dx)[:,1]
    if not np.allclose(pc,loaded.predict(cx.loc[b]),rtol=0,atol=1e-10) or not np.allclose(pd_,loaded.predict(dx),rtol=0,atol=1e-10):
        raise ValueError('Native probability replay mismatch')
    mapper=iso(pc,yc);pred=mapper.predict(pd_);prior=np.full(len(dev),float(yt.mean()))
    rec={'name':name,'target':target,'scheduledTrainingRows':len(train),'actualFitRows':len(yt),'fitEvents':int(yt.sum()),
         'calibrationRows':len(yc),'calibrationEvents':int(yc.sum()),'developmentRows':len(yd),'developmentEvents':int(yd.sum()),
         'fitSeconds':elapsed,'nativeReloadParity':True,'artifact':p.name,'artifactSha256':sha_file(p),
         'features':list(FIELDS),'parameters':PARAMS,'trainCategories':dictionaries,
         'isotonic':{'x':mapper.X_thresholds_.tolist(),'y':mapper.y_thresholds_.tolist()},
         'metrics':{'raw':metrics(yd,pd_[c]),'calibrated':metrics(yd,pred[c]),'trainPrevalence':metrics(yd,prior[c])}}
    print('ACTUAL_SCALE_FIT',target,name,len(yt),elapsed,flush=True)
    write(out/(stem+'.json'),rec)
    return rec,pred
def run(out):
    require_legacy_scope()
    out.mkdir()
    with tempfile.TemporaryDirectory(prefix='pilot-scale-shards-') as directory:
        local=Path(directory);receipts=build(out,local)
        cal=load_months(local,{'2026-01':100000});dev=load_months(local,{'2026-02':100000,'2026-03':100000})
        if cal.identity.duplicated().any() or dev.identity.duplicated().any() or set(cal.identity).intersection(dev.identity):
            raise ValueError('Duplicate or overlapping evaluation identities')
        pred={t:{} for t in TARGETS};records={t:[] for t in TARGETS};allocations={}
        for name,first,n in CONFIGS:
            months=[m for m in MONTHS if str(first)<=m[:4]<='2025']
            allocation=quotas(months,n);allocations[name]=allocation
            train=load_months(local,allocation)
            if len(train)!=n or train.date.max()>='2026-01-01':raise ValueError('Training role drift')
            tx,cx,dx,cats=categorical_views(train,cal,dev)
            with ThreadPoolExecutor(max_workers=2) as pool:
                jobs={t:pool.submit(fit_one,t,name,train,cal,dev,tx,cx,dx,out,cats) for t in TARGETS}
                for t,j in jobs.items():
                    rec,p=j.result();records[t].append(rec);pred[t][name]=p
            write(out/'partial-fit-receipts.json',{'actualModelFitCount':sum(map(len,records.values())),'fits':records})
            del train,tx,cx,dx,cats;gc.collect()
        results={}
        for t in TARGETS:
            known=dev[t].notna().to_numpy();y=binary_labels(dev.loc[known,t].to_numpy())
            labels=[None if pd.isna(v) else int(v) for v in dev[t]]
            results[t]={'fits':records[t],'capacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred[t]),
              'pairedBrierMinusSize1M':{k:paired_day_ci(dev.date.to_numpy()[known],y,pred[t]['SIZE_1M'][known],p[known]) for k,p in pred[t].items() if k!='SIZE_1M'}}
        r={'schema':'travnr-pilot-bts-scale-v1','status':'MATCHED_HISTORICAL_SCALE_RESEARCH','sourceMonths':list(MONTHS),
          'originalSourceRowsScanned':sum(x['rawRows'] for x in receipts),'sampledSchedules':sum(x['sampledSchedules'] for x in receipts),
          'allocations':allocations,'sourceMonthCount':len(receipts),'actualModelFitCount':sum(map(len,records.values())),
          'calibrationSchedules':len(cal),'developmentSchedules':len(dev),'developmentIdentitySha256':hashlib.sha256('\n'.join(dev.identity).encode()).hexdigest(),
          'scope':'NINE_STATIC_SCHEDULE_FEATURES_NOT_ORIGINAL_COMBINED_V3','outcomeBlindSampling':True,
          'fullPopulationDeduplicated':False,'allEligibleRowsFit':False,'protectedMonthsOpened':False,'independentHoldoutEvaluated':False,
          'historicalScheduleAsOfVerified':False,'customerReady':False,'promotionAllowed':False,'targets':results}
        write(out/'report.json',r)
        print('SCALE_RESEARCH_COMPLETE',json.dumps({'fits':r['actualModelFitCount'],'rawRows':r['originalSourceRowsScanned'],
            'results':{t:{v['name']:{'fitRows':v['actualFitRows'],'brier':v['metrics']['calibrated']['brier'],'auc':v['metrics']['calibrated']['rocAuc'],'ap':v['metrics']['calibrated']['averagePrecision'],'ece':v['metrics']['calibrated']['ece'],'catches':results[t]['capacity']['capacities']['0.1']['models'][v['name']]['caughtKnownEvents']} for v in records[t]} for t in TARGETS}},allow_nan=False),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('out',type=Path);run(p.parse_args().out)
