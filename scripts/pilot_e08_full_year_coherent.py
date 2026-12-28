#!/usr/bin/env python3
"""E08: matched full-year FAA source cohort, coherent binary/conditional/joint heads.
Historical exposed diagnostic only. No paid source, real receiver claim or promotion.
"""
import argparse,hashlib,json,time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np,pandas as pd
from lightgbm import LGBMClassifier,Booster
from catboost import CatBoostClassifier
from pilot_e05_full_year_faa_robustness import (MONTHS,source_month,source_vectors,partition,verify,original_faa_index,
    FIELDS,FAA,NET_FAA,TARGETS,PARAMS,write,sha_file,binary_labels,metrics,calibrate,paired_day_ci,evaluate_all_scheduled_review_budget)
from pilot_joint_state_models import probability_matrix,joint_calibrator,apply_joint,heads
from pilot_coherent_material_models import compose
ALGORITHMS=('LightGBM','CatBoost')
CONDITIONAL='operated_60_conditional'
JOINT='joint_state'
MODES=('DIRECT','CONDITIONAL','JOINT','COHERENT_MEAN')

def labels(d):
    partition(d)
    c=d.cancellation.to_numpy();m=d.material_60.to_numpy()
    for v in (c,m):
        binary_labels(v[pd.notna(v)])
    if np.any((pd.notna(m)&pd.isna(c))|((c==1)&(m!=1))):
        raise ValueError('Nested observed label contradiction')
    known=pd.notna(c)&pd.notna(m);out=d.copy()
    for t in TARGETS:out[t]=out[t].where(known)
    out[CONDITIONAL]=np.where(known&(c==0),m,np.nan)
    out[JOINT]=np.where(known,np.where(c==1,2,np.where(m==1,1,0)),np.nan)
    return out

def probability_heads(direct_cancel,direct_material,conditional,joint):
    j=heads(joint)
    c=np.asarray(direct_cancel,dtype=float);m=np.asarray(direct_material,dtype=float)
    if c.shape!=m.shape or c.ndim!=1 or not np.isfinite(m).all() or ((m<0)|(m>1)).any() or c.shape!=j['cancellation'].shape:
        raise ValueError('Same ordered probability vectors required')
    q=compose(c,conditional)
    return {'DIRECT':{'cancellation':c,'material_60':m},
        'CONDITIONAL':{'cancellation':c,'material_60':q},'JOINT':j,
        'COHERENT_MEAN':{'cancellation':(c+j['cancellation'])/2,'material_60':(q+j['material_60'])/2}}

def fit_algorithm(d,x,algorithm,out):
    out.mkdir();m=partition(d);records=[];raw={};cal={}
    cats={k:sorted(x.loc[m['train'],k].unique().tolist()) for k in FIELDS}
    xx=x.copy()
    if algorithm=='LightGBM':
        for k in FIELDS:xx[k]=pd.Categorical(xx[k],categories=cats[k])
    for target in (*TARGETS,CONDITIONAL,JOINT):
        known={k:v&d[target].notna().to_numpy() for k,v in m.items()}
        y={k:d.loc[v,target].to_numpy(dtype=int) for k,v in known.items()}
        nclass=3 if target==JOINT else 2
        if any(min(np.bincount(v,minlength=nclass))<100 for v in y.values()):raise ValueError('Insufficient known original class support')
        if algorithm=='LightGBM':
            settings={**PARAMS,'objective':'multiclass','num_class':3} if nclass==3 else dict(PARAMS)
            model=LGBMClassifier(**settings);kwargs={'categorical_feature':list(FIELDS)}
        elif algorithm=='CatBoost':
            settings=dict(iterations=300,depth=6,learning_rate=.035,l2_leaf_reg=8,thread_count=2,random_seed=20261227,
                verbose=False,allow_writing_files=False,loss_function='MultiClass' if nclass==3 else 'Logloss')
            model=CatBoostClassifier(**settings);kwargs={'cat_features':list(FIELDS)}
        else:raise ValueError('Unknown algorithm')
        start=time.perf_counter();model.fit(xx.loc[known['train']],y['train'],**kwargs);elapsed=time.perf_counter()-start
        if list(model.classes_)!=list(range(nclass)):raise ValueError('Native class order changed')
        path=out/(target+('.txt' if algorithm=='LightGBM' else '.cbm'))
        if algorithm=='LightGBM':
            model.booster_.save_model(str(path));loaded=Booster(model_file=str(path))
            def replay(v):
                q=loaded.predict(v)
                return np.column_stack([1-q,q]) if nclass==2 else q
        else:
            model.save_model(str(path));loaded=CatBoostClassifier();loaded.load_model(str(path))
            def replay(v):return loaded.predict_proba(v)
        pc=model.predict_proba(xx.loc[known['calibration']]);pd_=model.predict_proba(xx.loc[m['development']])
        if not np.allclose(pc,replay(xx.loc[known['calibration']]),rtol=0,atol=1e-10) or not np.allclose(pd_,replay(xx.loc[m['development']]),rtol=0,atol=1e-10):raise ValueError('Native replay mismatch')
        if nclass==3:
            params=joint_calibrator(probability_matrix(pc),y['calibration'])
            raw[target]=probability_matrix(pd_);cal[target]=apply_joint(pd_,params)
        else:
            raw[target]=pd_[:,1];cal[target],shift=calibrate(pc[:,1],y['calibration'],raw[target]);params={'januaryIntercept':shift}
        rec={'algorithm':algorithm,'target':target,'fitRows':len(y['train']),'fitSeconds':elapsed,
            'knownRowsByRole':{k:len(v) for k,v in y.items()},'classCountsByRole':{k:np.bincount(v,minlength=nclass).tolist() for k,v in y.items()},
            'classOrder':list(range(nclass)),'features':list(xx.columns),'modelSha256':sha_file(path),'nativeReloadParity':True,
            'parameters':settings,'calibration':params,'trainCategories':cats}
        records.append(rec);write(out/'partial-fit-receipts.json',{'actualModelFitCount':len(records),'fits':records})
        print('ACTUAL_E08_FIT',algorithm,target,len(y['train']),elapsed,flush=True)
    by={'RAW':probability_heads(raw[TARGETS[0]],raw[TARGETS[1]],raw[CONDITIONAL],raw[JOINT]),
        'CALIBRATED':probability_heads(cal[TARGETS[0]],cal[TARGETS[1]],cal[CONDITIONAL],cal[JOINT])}
    return records,by

def evaluate(d,x,out):
    d=labels(d);m=partition(d);dev=d.loc[m['development']];good=dev[JOINT].notna().to_numpy()
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={a:pool.submit(fit_algorithm,d,x,a,out/a) for a in ALGORITHMS};res={a:j.result() for a,j in jobs.items()}
    pred={a:r[1] for a,r in res.items()}
    pred['ALGORITHM_MEAN']={cal:{mode:{t:(pred['LightGBM'][cal][mode][t]+pred['CatBoost'][cal][mode][t])/2 for t in TARGETS} for mode in MODES} for cal in ('RAW','CALIBRATED')}
    violations={}
    for alg,by in pred.items():
        violations[alg]={stage:{mode:int((p['material_60']+1e-12<p['cancellation']).sum()) for mode,p in values.items()} for stage,values in by.items()}
        if any(v[mode] for v in violations[alg].values() for mode in MODES[1:]):raise ValueError('Coherent probability violation')
    results={}
    for t in TARGETS:
        y=binary_labels(dev.loc[good,t].to_numpy());ys=[None if pd.isna(v) else int(v) for v in dev[t]]
        candidates={a+'_'+stage+'_'+mode:p[t] for a,b in pred.items() for stage,values in b.items() for mode,p in values.items()}
        candidates['TRAIN_PREVALENCE']=np.full(len(dev),float(d.loc[m['train'],t].mean()))
        results[t]={'metrics':{k:metrics(y,v[good]) for k,v in candidates.items()},
            'pairedMinusCalibratedDirectBrier':{a:{mode:paired_day_ci(dev.date.to_numpy()[good],y,b['CALIBRATED']['DIRECT'][t][good],b['CALIBRATED'][mode][t][good]) for mode in MODES[1:]} for a,b in pred.items()},
            'allScheduledCapacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),ys,candidates)}
    return {'actualModelFitCount':sum(len(v[0]) for v in res.values()),'fits':{a:r[0] for a,r in res.items()},
        'knownJointRowsByRole':{k:int((v&d[JOINT].notna().to_numpy()).sum()) for k,v in m.items()},
        'scheduledRowsByRole':{k:int(v.sum()) for k,v in m.items()},'nestedProbabilityViolations':violations,
        'targetResults':results,'conditionalFitExcludesCancelledAndUnknown':True,'ensembleWeightsFixedBeforeDevelopment':[.5,.5]}

def run(out):
    out.mkdir();start=time.perf_counter();src=verify()
    idx,census=original_faa_index(pd.read_parquet(src['events']['path']),pd.read_parquet(src['plans']['path']))
    ds=[];fs=[];receipts=[];states={}
    for month in MONTHS:
        d,rec=source_month(month);receipts.append(rec);write(out/'bts-receipts.json',{'expected':15,'completed':len(receipts),'records':receipts})
        f,states[month]=source_vectors(d[['date','origin','localMinute']],idx,month);ds.append(d);fs.append(f)
        print('E08_SOURCE_MONTH',month,len(d),json.dumps(states[month]),flush=True)
    d=pd.concat(ds,ignore_index=True);f=pd.concat(fs,ignore_index=True);m=partition(d)
    coverage={k:{'scheduled':int(v.sum()),'originKnown':int(f.loc[v,list(FAA)].notna().any(axis=1).sum()),'peerKnown':int(f.loc[v,list(NET_FAA)[2:]].notna().any(axis=1).sum())} for k,v in m.items()}
    report={'schema':'travnr-pilot-e08-full-year-coherent-v1','status':'PREFIT','sourceMonths':list(MONTHS),
        'originalBtsRowsScanned':sum(r['rawRows'] for r in receipts),'originalFaa':src,'faaCensus':census,'sourceCoverage':coverage,'sourceStatusByMonth':states,
        'cohortIdentitySha256':hashlib.sha256('\n'.join(d.identity).encode()).hexdigest(),'actualModelFitCount':0,'sourceAndFeatureSeconds':time.perf_counter()-start,
        'faaPlansUsedAsFeatures':False,'historicalReceiverReceiptVerified':False,'protectedMonthsOpened':False,
        'independentHoldoutEvaluated':False,'developmentUsedForSelection':False,'customerReady':False,'promotionAllowed':False}
    write(out/'report.json',report)
    if not all(v['originKnown']>=100 and v['peerKnown']>=100 for v in coverage.values()):
        report['status']='SOURCE_SUPPORT_HOLD_NO_FIT';write(out/'report.json',report);return
    x=pd.concat([d[list(FIELDS)],f],axis=1)
    if list(x.columns)!=list(FIELDS)+list(FAA)+list(NET_FAA) or not x.index.equals(d.index):raise ValueError('Matched feature inventory')
    report.update(evaluate(d,x,out),status='MATCHED_HISTORICAL_RESEARCH',totalSeconds=time.perf_counter()-start);write(out/'report.json',report)
    print('E08_COMPLETE',json.dumps({'fits':report['actualModelFitCount'],'violations':report['nestedProbabilityViolations'],
        'metrics':{t:{k:{z:v[z] for z in ('brier','rocAuc','averagePrecision','ece')} for k,v in r['metrics'].items() if 'CALIBRATED' in k} for t,r in report['targetResults'].items()}},allow_nan=False),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('out',type=Path);run(p.parse_args().out)
