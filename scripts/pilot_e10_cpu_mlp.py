#!/usr/bin/env python3
"""E10 bounded CPU tabular MLP challenger. Fixed 50k label-independent training
sample; matched LightGBM compact baseline, 2025 fit / Jan26 intercept / exposed
Feb-Mar26 diagnostic. No selection, paid calls, protected labels or promotion.
"""
import argparse,hashlib,json,time,warnings
from pathlib import Path
import joblib
import numpy as np,pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.neural_network import MLPClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder,StandardScaler
from sklearn.exceptions import ConvergenceWarning
from lightgbm import LGBMClassifier,Booster
from pilot_e05_full_year_faa_robustness import (MONTHS,source_month,source_vectors,partition,verify,original_faa_index,
    FIELDS,FAA,NET_FAA,TARGETS,write,sha_file,binary_labels,metrics,calibrate,paired_day_ci,evaluate_all_scheduled_review_budget)
from pilot_e06_bounded_tuning import CONFIGS
from pilot_2025_calibration_study import error_slices

N=50000
MLP_PARAMS={'hidden_layer_sizes':(64,32),'activation':'relu','solver':'adam','alpha':.01,
    'batch_size':512,'learning_rate_init':.001,'max_iter':25,'early_stopping':False,'random_state':20261228}
NUM=tuple(FAA)+tuple(NET_FAA)
def sample_mask(d,limit=N):
    m=partition(d)
    if not d.identity.is_unique or limit<1:raise ValueError('Invalid stable identity sample')
    rows=np.flatnonzero(m['train'])
    if len(rows)<limit:raise ValueError('Insufficient training schedules')
    # Identity only; no target, source completeness or later labels influence sample.
    ordered=sorted(rows,key=lambda i:(hashlib.sha256(('E10-v1|'+d.identity.iloc[i]).encode()).digest(),d.identity.iloc[i]))
    mask=np.zeros(len(d),dtype=bool);mask[ordered[:limit]]=True
    return mask
def preprocessor():
    return ColumnTransformer([('category',OneHotEncoder(handle_unknown='ignore',sparse_output=True,dtype=np.float32),list(FIELDS)),
        ('numeric',Pipeline([('impute',SimpleImputer(strategy='median',add_indicator=True,keep_empty_features=True)),
          ('scale',StandardScaler())]),list(NUM))],sparse_threshold=1.0)
def fit_target(d,x,mask,target,out):
    out.mkdir();m=partition(d)
    if (mask&~m['train']).any() or int(mask.sum())!=N:raise ValueError('Fixed training sample required')
    known=d[target].notna().to_numpy();tr=mask&known;ca=m['calibration']&known;dv=m['development'];good=known[dv]
    y=binary_labels(d.loc[tr,target].to_numpy());yc=binary_labels(d.loc[ca,target].to_numpy());yd=binary_labels(d.loc[dv&known,target].to_numpy())
    if any(min(int(v.sum()),len(v)-int(v.sum()))<100 for v in (y,yc,yd)):raise ValueError('Insufficient class support')
    dev=d.loc[dv];pred={};rec=[];scores={}
    for name in ('COMPACT_LGBM','CPU_MLP'):
        start=time.perf_counter()
        if name=='COMPACT_LGBM':
            z=x.copy();cats={k:sorted(x.loc[tr,k].unique().tolist()) for k in FIELDS}
            for k in FIELDS:z[k]=pd.Categorical(z[k],categories=cats[k])
            model=LGBMClassifier(**CONFIGS['COMPACT'])
            model.fit(z.loc[tr],y,categorical_feature=list(FIELDS));fit_sec=time.perf_counter()-start
            path=out/(name+'.txt');model.booster_.save_model(str(path));loaded=Booster(model_file=str(path))
            infer=time.perf_counter();pc=model.predict_proba(z.loc[ca])[:,1];p=model.predict_proba(z.loc[dv])[:,1];inference_sec=time.perf_counter()-infer
            replay=loaded.predict(z.loc[dv]);extra={'trainCategories':cats,'parameters':CONFIGS['COMPACT'],'format':'lightgbm-native'}
        else:
            # Fit vocabulary, imputation and scaling only on sampled training rows.
            model=Pipeline([('prepare',preprocessor()),('model',MLPClassifier(**MLP_PARAMS))])
            with warnings.catch_warnings(record=True) as w:
                warnings.simplefilter('always',ConvergenceWarning)
                model.fit(x.loc[tr],y)
            fit_sec=time.perf_counter()-start
            path=out/(name+'.joblib');joblib.dump(model,path,compress=3)
            # Only reload this job's own file, never an untrusted pickle.
            loaded=joblib.load(path)
            infer=time.perf_counter();pc=model.predict_proba(x.loc[ca])[:,1];p=model.predict_proba(x.loc[dv])[:,1];inference_sec=time.perf_counter()-infer
            replay=loaded.predict_proba(x.loc[dv])[:,1]
            extra={'parameters':MLP_PARAMS,'format':'own-job-sklearn-pipeline','iterations':int(model.named_steps['model'].n_iter_),
                'convergenceWarning':any(issubclass(v.category,ConvergenceWarning) for v in w)}
        if not np.isfinite(p).all() or not np.allclose(p,replay,rtol=0,atol=1e-10):raise ValueError('Saved-model replay or probability failed')
        q,shift=calibrate(pc,yc,p);pred[name]=q
        scores[name]={'raw':metrics(yd,p[good]),'calibrated':metrics(yd,q[good]),'januaryIntercept':shift}
        r={'target':target,'candidate':name,'actualFitRows':len(y),'fitSeconds':fit_sec,'batchInferenceSeconds':inference_sec,
            'inferenceRows':int(ca.sum()+dv.sum()),'nativeReloadParity':True,'artifact':path.name,'modelSha256':sha_file(path),
            'artifactBytes':path.stat().st_size,'featureOrder':list(x.columns),**extra}
        rec.append(r);write(out/'partial-fit-receipts.json',{'actualModelFitCount':len(rec),'fits':rec})
        print('ACTUAL_E10_FIT',target,name,len(y),fit_sec,inference_sec,flush=True)
    result={'target':target,'actualModelFitCount':len(rec),'fits':rec,'metrics':scores,
        'pairedMlpMinusLgbm':paired_day_ci(dev.date.to_numpy()[good],yd,pred['COMPACT_LGBM'][good],pred['CPU_MLP'][good]),
        'capacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),[None if pd.isna(v) else int(v) for v in dev[target]],pred),
        'errorSlices':error_slices(dev,target,pred),'promotionAllowed':False}
    write(out/'report.json',result);return result
def run(out):
    out.mkdir();start=time.perf_counter();src=verify()
    idx,census=original_faa_index(pd.read_parquet(src['events']['path']),pd.read_parquet(src['plans']['path']))
    ds=[];fs=[];receipts=[]
    for month in MONTHS:
        d,r=source_month(month);receipts.append(r);write(out/'bts-receipts.json',{'records':receipts})
        f,states=source_vectors(d[['date','origin','localMinute']],idx,month);ds.append(d);fs.append(f)
        print('E10_SOURCE_MONTH',month,len(d),json.dumps(states),flush=True)
    d=pd.concat(ds,ignore_index=True);f=pd.concat(fs,ignore_index=True);m=partition(d);mask=sample_mask(d)
    x=pd.concat([d[list(FIELDS)],f],axis=1)
    if list(x.columns)!=list(FIELDS)+list(NUM) or not x.index.equals(d.index):raise ValueError('Exact matched feature schema')
    coverage={k:{'scheduled':int(v.sum()),'originKnown':int(f.loc[v,list(FAA)].notna().any(axis=1).sum()),
        'peerKnown':int(f.loc[v,list(NET_FAA)[2:]].notna().any(axis=1).sum())} for k,v in {**m,'sampledTrain':mask}.items()}
    report={'schema':'travnr-e10-bounded-cpu-mlp-v1','status':'PREFIT','sourceMonths':list(MONTHS),'coverage':coverage,
        'sampleIdentitySha256':hashlib.sha256('\n'.join(d.loc[mask,'identity']).encode()).hexdigest(),'sampleSelectionUsesLabels':False,
        'sourceAndFeatureSeconds':time.perf_counter()-start,'originalFaa':src,'faaCensus':census,'actualModelFitCount':0,
        'protectedMonthsOpened':False,'independentHoldoutEvaluated':False,'developmentUsedForSelection':False,
        'historicalReceiverReceiptVerified':False,'customerReady':False,'promotionAllowed':False}
    write(out/'report.json',report)
    if not all(v['originKnown']>=100 and v['peerKnown']>=100 for v in coverage.values()):
        report['status']='SOURCE_SUPPORT_HOLD_NO_FIT';write(out/'report.json',report);return
    # Sequential target fits bound CPU/RAM for the neural challenger.
    results={t:fit_target(d,x,mask,t,out/t) for t in TARGETS}
    report.update(status='MATCHED_HISTORICAL_RESEARCH',actualModelFitCount=sum(r['actualModelFitCount'] for r in results.values()),targets=results,totalSeconds=time.perf_counter()-start)
    write(out/'report.json',report)
    print('E10_COMPLETE',json.dumps({'fits':report['actualModelFitCount'],'targets':{k:{'metrics':{n:{m:v['calibrated'][m] for m in ('brier','rocAuc','averagePrecision','ece')} for n,v in r['metrics'].items()},'paired':r['pairedMlpMinusLgbm']} for k,r in results.items()}},allow_nan=False),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('out',type=Path);run(p.parse_args().out)
