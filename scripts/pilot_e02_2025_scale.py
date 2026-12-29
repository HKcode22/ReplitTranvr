#!/usr/bin/env python3
"""Unaffected 2025-only nested learning curve. Four new fits; two pinned E07 1M references.
No affected E01 source access, development-driven selection or production claims."""
import argparse,gc,hashlib,json,tempfile,time,zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path,PurePosixPath
import numpy as np,pandas as pd
from lightgbm import LGBMClassifier,Booster
from pilot_2025_calibration_study import MONTHS,FIT_MONTHS,role,build_month
from pilot_bts_scale_learning_curve import FIELDS,TARGETS,PARAMS,quotas,load_months,categorical_views,write
from compare_family_catboost import binary_labels,metrics,calibrate,paired_day_ci
from review_budget import evaluate_all_scheduled_review_budget
from pilot_e09_artifact_diagnostics import PINS,read_report,require,sha
SIZES=(100000,500000,1000000)

def allocation(n):
    if n not in SIZES:raise ValueError('Unapproved size')
    a=quotas(FIT_MONTHS,n)
    if any(role(m)!='train' for m in a):raise ValueError('Unapproved fit month')
    return a

def verify_month_receipt(month,receipt,expected):
    role(month)
    require(receipt['month']==month and receipt['role']==role(month) and
        receipt['sourceSelectionUsesLabels'] is False and
        receipt['csv_sha256']==expected[month] and receipt['sourceSha256']==expected[month],
        'Pinned official source or role drift')

def identity_hash(d):
    return hashlib.sha256('\n'.join(d.identity).encode()).hexdigest()

def verify_nested(smaller,larger):
    require(smaller.identity.is_unique and larger.identity.is_unique and
        len(smaller)<len(larger) and smaller.identity.isin(larger.identity).all() and
        smaller.date.str[:7].isin(FIT_MONTHS).all() and larger.date.str[:7].isin(FIT_MONTHS).all(),
        'Not nested unique 2025 training populations')

def reference(zip_path):
    _,aid,digest,count,schema=PINS['E07']
    require(zip_path.stat().st_size<=30_000_000 and sha(zip_path.read_bytes())==digest,'E07 ZIP digest mismatch')
    with zipfile.ZipFile(zip_path) as z:
        name,r=read_report(z,schema);parent=PurePosixPath(name).parent
        require(r['sourceMonths']==list(MONTHS) and r['actualModelFitCount']==count and
            r['scheduledTrainingRows']==SIZES[-1] and r['calibrationSchedules']==100000 and
            r['developmentSchedules']==200000 and all(r[k] is False for k in
            ('protectedMonthsOpened','independentHoldoutEvaluated','developmentLabelsUsedForSelection','promotionAllowed','customerReady')),
            'Pinned E07 scope drift')
        records=json.loads(z.read(str(parent/'source-receipts.json')))['records']
        expected={v['month']:v['csv_sha256'] for v in records}
        require(len(records)==len(expected)==15 and set(expected)==set(MONTHS),'Pinned receipt census drift')
        weights={}
        for t in TARGETS:
            tr=r['targets'][t];fs=[f for f in tr['fits'] if f['positiveWeight']==1]
            require(len(fs)==1,'Pinned unweighted reference missing')
            f=fs[0];filename=f['modelFile']
            require(PurePosixPath(filename).name==filename and f['nativeReloadParity'] is True and
                f['features']==list(FIELDS) and f['parameters']=={**PARAMS,'scale_pos_weight':1},'Reference model contract drift')
            data=z.read(str(parent/t/filename))
            require(sha(data)==f['modelSha256'],'Reference native weight digest drift')
            weights[t]=(data,f,tr['developmentMetrics']['W1_RAW'])
    return aid,digest,r,expected,weights

def fit_target(target,trains,cal,dev,reference_weight,out):
    out.mkdir();receipts=[];pred={};raw_metrics={};calibrated={};maps={}
    ca=cal[target].notna().to_numpy();dv=dev[target].notna().to_numpy()
    yc=binary_labels(cal.loc[ca,target].to_numpy());yd=binary_labels(dev.loc[dv,target].to_numpy())
    require(min(int(yc.sum()),len(yc)-int(yc.sum()),int(yd.sum()),len(yd)-int(yd.sum()))>=100,'Sparse evaluation labels')
    for size in SIZES:
        d=trains[size];tr=d[target].notna().to_numpy();y=binary_labels(d.loc[tr,target].to_numpy())
        require(min(int(y.sum()),len(y)-int(y.sum()))>=100,'Sparse training labels')
        tx,cx,dx,cats=categorical_views(d,cal,dev);key='SIZE_'+str(size)
        if size==SIZES[-1]:
            data,f,original=reference_weight
            require(f['actualFitRows']==len(y) and f['fitEvents']==int(y.sum()) and
                f['scheduledFitRows']==size and f['trainCategories']==cats,'Reference training census drift')
            loaded=Booster(model_str=data.decode('utf8'));pc=loaded.predict(cx.loc[ca]);raw=loaded.predict(dx)
            check=metrics(yd,raw[dv])
            require(all(abs(check[k]-original[k])<=1e-9 for k in ('brier','logLoss','rocAuc','averagePrecision','ece')),
                'Original E07 raw metric replay mismatch')
            ref_receipt={'modelSha256':f['modelSha256'],'originalFitRows':f['actualFitRows'],
                'nativeRawMetricsReproduced':True,'newFit':False}
        else:
            model=LGBMClassifier(**PARAMS,scale_pos_weight=1);start=time.perf_counter()
            model.fit(tx.loc[tr],y,categorical_feature=list(FIELDS));elapsed=time.perf_counter()-start
            path=out/(key+'.txt');model.booster_.save_model(str(path));loaded=Booster(model_file=str(path))
            pc=model.predict_proba(cx.loc[ca])[:,1];raw=model.predict_proba(dx)[:,1]
            require(np.allclose(pc,loaded.predict(cx.loc[ca]),rtol=0,atol=1e-10) and
                np.allclose(raw,loaded.predict(dx),rtol=0,atol=1e-10),'New native reload parity failure')
            rec={'target':target,'scheduledFitRows':size,'actualFitRows':len(y),'fitEvents':int(y.sum()),
                'fitSeconds':elapsed,'modelSha256':sha(path.read_bytes()),'artifact':path.name,
                'nativeReloadParity':True,'parameters':{**PARAMS,'scale_pos_weight':1},
                'features':list(FIELDS),'trainCategories':cats,'trainingIdentitySha256':identity_hash(d)}
            receipts.append(rec);write(out/'partial-fit-receipts.json',{'actualModelFitCount':len(receipts),'fits':receipts})
            print('ACTUAL_E02_2025_FIT',target,size,len(y),elapsed,flush=True)
        q,shift=calibrate(pc,yc,raw);pred[key]=q;maps[key]=shift
        raw_metrics[key]=metrics(yd,raw[dv]);calibrated[key]=metrics(yd,q[dv])
        del tx,cx,dx
    labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    report={'target':target,'actualModelFitCount':len(receipts),'fits':receipts,'reusedReference':ref_receipt,
        'rawMetrics':raw_metrics,'calibratedMetrics':calibrated,'januaryIntercepts':maps,
        'pairedLargerMinusSmaller':{f'{a}_TO_{b}':paired_day_ci(dev.date.to_numpy()[dv],yd,
            pred['SIZE_'+str(a)][dv],pred['SIZE_'+str(b)][dv]) for a,b in zip(SIZES,SIZES[1:])},
        'capacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred),
        'developmentUsedForSelection':False,'customerReady':False,'promotionAllowed':False}
    write(out/'report.json',report);return report

def run(zip_path,out):
    aid,digest,old,expected,weights=reference(zip_path);out.mkdir();start=time.perf_counter()
    with tempfile.TemporaryDirectory(prefix='e02-safe-2025-') as tmp:
        local=Path(tmp);receipts=[]
        for m in MONTHS:
            r=build_month(m,out,local);verify_month_receipt(m,r,expected);receipts.append(r)
            write(out/'source-receipts.json',{'records':receipts});gc.collect()
        trains={n:load_months(local,allocation(n)) for n in SIZES}
        cal=load_months(local,{'2026-01':100000});dev=load_months(local,{'2026-02':100000,'2026-03':100000})
        for a,b in zip(SIZES,SIZES[1:]):verify_nested(trains[a],trains[b])
        require(all(len(trains[n])==n for n in SIZES) and len(cal)==100000 and len(dev)==200000 and
            cal.date.str[:7].eq('2026-01').all() and dev.date.str[:7].isin(('2026-02','2026-03')).all() and
            identity_hash(dev)==old['developmentIdentitySha256'] and
            not pd.concat([trains[SIZES[-1]].identity,cal.identity,dev.identity]).duplicated().any(),
            'Reference evaluation roster or time-role drift')
        # Sequential targets bound peak RAM; independent E08/E09 workflows can run in parallel.
        results={t:fit_target(t,trains,cal,dev,weights[t],out/t) for t in TARGETS}
        report={'schema':'travnr-e02-safe-2025-learning-curve-v1','status':'MATCHED_HISTORICAL_RESEARCH',
            'sourceMonths':list(MONTHS),'sizes':list(SIZES),'nestedOutcomeBlindSelection':True,
            'trainingIdentityHashes':{str(n):identity_hash(trains[n]) for n in SIZES},
            'referenceArtifactId':aid,'referenceZipSha256':digest,'referenceTrainingIdentityHistoricallyCommitted':False,
            'allOriginalCsvHashesMatched':True,'developmentIdentitySha256':identity_hash(dev),
            'calibrationSchedules':len(cal),'developmentSchedules':len(dev),
            'actualModelFitCount':sum(v['actualModelFitCount'] for v in results.values()),'reusedNativeReferences':2,
            'protectedMonthsOpened':False,'independentHoldoutEvaluated':False,'historicalScheduleAsOfVerified':False,
            'developmentUsedForSelection':False,'promotionAllowed':False,'customerReady':False,
            'elapsedSeconds':time.perf_counter()-start,'targets':results}
        write(out/'report.json',report)
        print('E02_SAFE_SCALE_COMPLETE',json.dumps({'fits':report['actualModelFitCount'],
            'metrics':{t:{k:{m:v[m] for m in ('brier','rocAuc','ece')} for k,v in r['calibratedMetrics'].items()} for t,r in results.items()}},allow_nan=False),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('reference',type=Path);p.add_argument('out',type=Path);a=p.parse_args();run(a.reference,a.out)
