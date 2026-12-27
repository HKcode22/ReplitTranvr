#!/usr/bin/env python3
"""Portable Material60 schedule research challenger; not a live forecast.

Refit the fixed, previously measured 21-field candidate only to preserve
reusable models and outcome-free training-reference aggregates. No additional
candidate selection, protected labels, live inputs or automated promotion.
"""
import argparse, hashlib, json, math, tempfile, time
from pathlib import Path
import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier, Booster
from catboost import CatBoostClassifier
from scipy.special import expit, logit
from pilot_train_reference_features import (
    FIELDS, GROUPS, RATIOS, SCHEDULE_NAMES, SCHEDULE_COLS, TRAIN, CAL, DEV, ACTIVE,
    EXPECTED_COHORT, cohort, training_mask, schedule_features)
from pilot_source_evolution_models import SEED, roles, encode, fixed_mean
from compare_family_catboost import binary_labels, calibrate, metrics
from review_budget import evaluate_all_scheduled_review_budget

SCHEMA='travnr-pilot-material60-portable-schedule-v1'
FEATURES=tuple(FIELDS)+SCHEDULE_NAMES
ALGORITHMS=('LightGBM','CatBoost')
FILES={'reference.json','material-lightgbm.txt','material-catboost.cbm'}
MODEL_FILES={'LightGBM':'material-lightgbm.txt','CatBoost':'material-catboost.cbm'}
PRIOR={'runId':52027779428,'jobId':160866695065,'brier':.09499275351411009,'captures':924}
MAX_FILE=48*1024*1024

def need(ok,message):
    if not ok:raise ValueError('PORTABLE_MATERIAL60_REFUSED: '+message)

def digest(b):return hashlib.sha256(b).hexdigest()
def hexsha(x):return isinstance(x,str) and len(x)==64 and all(c in '0123456789abcdef' for c in x)
def dump(p,obj):
    p.write_text(json.dumps(obj,indent=2,allow_nan=False)+'\n',encoding='utf8')
def key(parts):return json.dumps(list(parts),ensure_ascii=True,separators=(',',':'))

def validate_rows(x):
    need(isinstance(x,pd.DataFrame) and list(x.columns)==list(FIELDS) and x.index.is_unique and len(x)>0,
        'Exact nine anonymous schedule fields required')
    for k in FIELDS:
        need(x[k].map(lambda v:isinstance(v,str) and 0<len(v)<=64 and v.isascii()).all(),'Invalid static category '+k)
    for k,pattern in [('carrier',r'[A-Z0-9]{2,3}'),('origin',r'[A-Z]{3}'),('dest',r'[A-Z]{3}')]:
        need(x[k].str.fullmatch(pattern).all(),'Invalid '+k)
    need(x.route.eq(x.origin+'-'+x.dest).all() and x.origin.ne(x.dest).all(),'Route mismatch')
    for k,lo,hi in [('month',1,12),('dow',0,6),('hour',0,23),('hourbin',0,5)]:
        need(x[k].str.fullmatch(r'0|[1-9][0-9]*').all() and x[k].astype(int).between(lo,hi).all(),'Invalid '+k)
    need(x.hourbin.astype(int).eq(x.hour.astype(int)//4).all(),'Hour bin mismatch')
    need(x.distancebin.str.fullmatch(r'missing|0|[1-9][0-9]{0,6}').all(),'Invalid distance bin')
    return x

def freeze_reference(s):
    need(list(s.columns)==list(SCHEDULE_COLS),'Only outcome-free schedule reference')
    train=training_mask(s)
    ref=s.loc[train]
    maps={}
    for name,cols in GROUPS.items():
        counts=ref[list(cols)].value_counts(sort=False)
        maps[name]={key(k if isinstance(k,tuple) else (k,)):int(n) for k,n in counts.items()}
    return {'schema':SCHEMA,'trainMonths':list(TRAIN),'trainScheduleRows':int(train.sum()),
        'groups':maps,'outcomeLabelsUsed':False,'laterReferenceRowsUsed':False,'customerReady':False}

def validate_reference(r):
    need(type(r) is dict and set(r)=={'schema','trainMonths','trainScheduleRows','groups',
        'outcomeLabelsUsed','laterReferenceRowsUsed','customerReady'} and r['schema']==SCHEMA
        and r['trainMonths']==list(TRAIN) and all(r[k] is False for k in
        ('outcomeLabelsUsed','laterReferenceRowsUsed','customerReady'))
        and type(r['trainScheduleRows']) is int and 0<r['trainScheduleRows']<=400000
        and type(r['groups']) is dict and set(r['groups'])==set(GROUPS),'Reference schema/scope')
    n=r['trainScheduleRows']
    for name,cols in GROUPS.items():
        m=r['groups'][name]
        need(type(m) is dict and 0<len(m)<=n,'Missing or oversized reference map')
        for k,v in m.items():
            parts=json.loads(k)
            need(type(parts) is list and len(parts)==len(cols) and
                all(type(p) is str and 0<len(p)<=64 and p.isascii() for p in parts)
                and key(parts)==k and type(v) is int and 0<v<=n,'Invalid aggregate key/count')
        need(sum(m.values())==n,'Reference group census mismatch')
    return r

def apply_reference(ref,x):
    x=validate_rows(x)
    counts={}
    for name,cols in GROUPS.items():
        m=ref['groups'][name]
        counts[name]=np.fromiter((m.get(key(v),0) for v in x[list(cols)].itertuples(index=False,name=None)),
            dtype=float,count=len(x))
    extra={'ref_log_count_'+k:np.log1p(v) for k,v in counts.items()}
    for name,(num,den) in RATIOS.items():
        extra['ref_'+name]=np.divide(counts[num],counts[den],out=np.full(len(x),np.nan),where=counts[den]>0)
    return pd.concat([x,pd.DataFrame(extra,index=x.index,columns=SCHEDULE_NAMES)],axis=1)

def read_bytes(path):
    need(path.is_file() and not path.is_symlink() and 0<path.stat().st_size<=MAX_FILE,'Missing, symlink or oversized artifact')
    b=path.read_bytes()
    need(0<len(b)<=MAX_FILE,'Invalid artifact size')
    return b

def frozen_categories(x,train):
    return {k:list(x.loc[train,k].unique()) for k in FIELDS}

def encoded(x,cats):
    out=x.copy()
    for k in FIELDS:out[k]=pd.Categorical(out[k],categories=cats[k])
    return out

def calibrated(raw,shift):
    p=np.asarray(raw,dtype=float)
    need(p.ndim==1 and np.isfinite(p).all() and ((p>=0)&(p<=1)).all(),'Invalid model probability')
    return expit(logit(np.clip(p,1e-6,1-1e-6))+shift)

def load_bundle(root,expected_sha):
    need(hexsha(expected_sha),'Independent manifest SHA required')
    mbytes=read_bytes(root/'manifest.json')
    need(digest(mbytes)==expected_sha,'Manifest SHA mismatch')
    m=json.loads(mbytes)
    need(type(m) is dict and set(m)=={'schema','cohortSha256','codeSha','sourceRun','target',
        'features','trainMonths','calibrationMonths','developmentMonths','trainRows','calibrationRows',
        'developmentRows','files','models','categories','customerReady','promotionAllowed',
        'historicalScheduleAsOfTMinusVerified','independentHoldoutEvaluated'} and
        m['schema']==SCHEMA and m['cohortSha256']==EXPECTED_COHORT and
        isinstance(m['codeSha'],str) and len(m['codeSha'])==40 and
        all(c in '0123456789abcdef' for c in m['codeSha']) and
        m['sourceRun']==PRIOR['runId'] and m['target']=='material_60' and
        m['features']==list(FEATURES) and m['trainMonths']==list(TRAIN)
        and m['calibrationMonths']==list(CAL) and m['developmentMonths']==list(DEV)
        and all(m[k] is False for k in ('customerReady','promotionAllowed',
        'historicalScheduleAsOfTMinusVerified','independentHoldoutEvaluated'))
        and all(type(m[k]) is int and m[k]>0 for k in ('trainRows','calibrationRows','developmentRows'))
        and set(m['files'])==FILES and set(m['models'])==set(ALGORITHMS)
        and set(m['categories'])==set(FIELDS),'Manifest contract')
    cats=m['categories']
    need(all(type(v) is list and 0<len(v)<=m['trainRows'] and all(type(k) is str and 0<len(k)<=64 and k.isascii() for k in v)
        and len(set(v))==len(v) for v in cats.values()),'Category dictionary')
    blobs={}
    for name in FILES:
        b=read_bytes(root/name)
        need(hexsha(m['files'][name]) and digest(b)==m['files'][name],'Artifact SHA mismatch '+name)
        blobs[name]=b
    ref=validate_reference(json.loads(blobs['reference.json']))
    need(ref['trainScheduleRows']>=m['trainRows'],'Reference fit census')
    for name in ALGORITHMS:
        model=m['models'][name]
        need(type(model) is dict and set(model)=={'file','calibrationShift','fitSeconds'} and
            model['file']==MODEL_FILES[name] and type(model['calibrationShift']) in (float,int)
            and math.isfinite(model['calibrationShift']) and abs(model['calibrationShift'])<=20 and
            type(model['fitSeconds']) in (float,int) and math.isfinite(model['fitSeconds'])
            and model['fitSeconds']>0,'Model metadata')
    lgb=Booster(model_str=blobs[MODEL_FILES['LightGBM']].decode('utf8'))
    cat=CatBoostClassifier()
    # Load the same verified bytes into a new private temporary file, not a
    # second unverified read of the caller's model path.
    with tempfile.TemporaryDirectory(prefix='pilot-material60-') as temp:
        q=Path(temp)/'verified.cbm';q.write_bytes(blobs[MODEL_FILES['CatBoost']]);cat.load_model(str(q))
    need(lgb.feature_name()==list(FEATURES) and cat.feature_names_==list(FEATURES)
         and list(cat.classes_)==[0,1],'Model feature or label ordering')
    return m,ref,lgb,cat

def replay(bundle,static):
    m,ref,lgb,cat=bundle
    x=apply_reference(ref,static)
    a=calibrated(lgb.predict(encoded(x,m['categories']),num_threads=2),m['models']['LightGBM']['calibrationShift'])
    b=calibrated(cat.predict_proba(x,thread_count=2)[:,1],m['models']['CatBoost']['calibrationShift'])
    return {'LightGBM':a,'CatBoost':b,'MEAN_SUPPORT':fixed_mean(a,b)}

def train(cohort_dir,out):
    d,source=cohort(cohort_dir)
    need(source['originalFlightCohortSha256']==EXPECTED_COHORT,'Exact original cohort')
    d=d.loc[d.date.str[:7].isin(ACTIVE)].copy()
    x=d[list(FIELDS)].copy()
    ref=validate_reference(freeze_reference(d[list(SCHEDULE_COLS)]))
    xx=apply_reference(ref,x)
    original=schedule_features(d[list(SCHEDULE_COLS)])
    np.testing.assert_allclose(xx[list(SCHEDULE_NAMES)].to_numpy(),original.to_numpy(),rtol=0,atol=0,equal_nan=True)
    mask,known=roles(d,'material_60')
    y={k:binary_labels(d.loc[v,'material_60'].to_numpy()) for k,v in known.items()}
    need([len(y[k]) for k in ('train','calibration','development')]==[104438,26126,51878],'Pinned known label census')
    need(int(mask['development'].sum())==51878,'Pinned scheduled denominator')
    cats=frozen_categories(xx,known['train'])
    out.mkdir()
    dump(out/'reference.json',ref)
    models={};pred={}
    for alg in ALGORITHMS:
        if alg=='LightGBM':
            model=LGBMClassifier(n_estimators=300,learning_rate=.035,num_leaves=31,min_child_samples=60,
                reg_lambda=6,n_jobs=2,random_state=SEED,verbosity=-1,deterministic=True,force_col_wise=True)
            frame=encoded(xx,cats);kwargs={'categorical_feature':list(FIELDS)}
        else:
            model=CatBoostClassifier(iterations=300,depth=6,learning_rate=.035,l2_leaf_reg=8,
                thread_count=2,random_seed=SEED,verbose=False,allow_writing_files=False)
            frame=xx;kwargs={'cat_features':list(FIELDS)}
        t=time.perf_counter()
        model.fit(frame.loc[known['train']],y['train'],**kwargs)
        elapsed=time.perf_counter()-t
        pc=model.predict_proba(frame.loc[known['calibration']])[:,1]
        pdv=model.predict_proba(frame.loc[mask['development']])[:,1]
        pred[alg],shift=calibrate(pc,y['calibration'],pdv)
        name=MODEL_FILES[alg]
        if alg=='LightGBM':(out/name).write_text(model.booster_.model_to_string(),encoding='utf8')
        else:model.save_model(str(out/name))
        models[alg]={'file':name,'calibrationShift':shift,'fitSeconds':elapsed}
        print('ACTUAL_PORTABLE_ML_FIT',alg,len(y['train']),elapsed,digest(read_bytes(out/name)),flush=True)
    m={'schema':SCHEMA,'cohortSha256':EXPECTED_COHORT,'codeSha':source['codeSha'],'sourceRun':PRIOR['runId'],
        'target':'material_60','features':list(FEATURES),'trainMonths':list(TRAIN),'calibrationMonths':list(CAL),
        'developmentMonths':list(DEV),'trainRows':len(y['train']),'calibrationRows':len(y['calibration']),
        'developmentRows':len(y['development']),'files':{name:digest(read_bytes(out/name)) for name in sorted(FILES)},
        'models':models,'categories':cats,'customerReady':False,'promotionAllowed':False,
        'historicalScheduleAsOfTMinusVerified':False,'independentHoldoutEvaluated':False}
    dump(out/'manifest.json',m)
    pin=digest(read_bytes(out/'manifest.json'))
    loaded=load_bundle(out,pin)
    dev=d.loc[mask['development']]
    replayed=replay(loaded,dev[list(FIELDS)])
    pred['MEAN_SUPPORT']=fixed_mean(pred['LightGBM'],pred['CatBoost'])
    parity={k:float(np.max(np.abs(pred[k]-replayed[k]))) for k in pred}
    need(all(v<=1e-10 for v in parity.values()),'Serialized full-population readback drift')
    result=metrics(y['development'],replayed['MEAN_SUPPORT'])
    capacity=evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),
        [int(v) for v in dev.material_60],replayed)['capacities']['0.1']
    captures=capacity['models']['MEAN_SUPPORT']['caughtKnownEvents']
    report={'schema':SCHEMA,'actualModelFitCount':2,'manifestSha256':pin,'parityMaxAbs':parity,
        'parityRows':len(dev),'referenceFeatureExactParityRows':len(d),'referenceTrainRows':ref['trainScheduleRows'],
        'metrics':result,'reviewSlots':capacity['reviewSlots'],'captures':captures,'prior':PRIOR,
        'reproducesPrior':abs(result['brier']-PRIOR['brier'])<=2e-7 and captures==PRIOR['captures'],
        'customerReady':False,'promotionAllowed':False,'independentHoldoutEvaluated':False,
        'historicalScheduleAsOfTMinusVerified':False,'q2OutcomesUsedForFitOrEvaluation':False}
    dump(out/'report.json',report)
    print('PORTABLE_MATERIAL60_READBACK',json.dumps({'manifestSha256':pin,'rows':len(dev),'parity':parity,
        'brier':result['brier'],'captures':captures,'priorReproduced':report['reproducesPrior']}),flush=True)

def score(root,expected_sha,rows):
    need(type(rows) is list and 0<len(rows)<=1000 and all(type(r) is dict and set(r)==set(FIELDS) for r in rows),
        'Only bounded anonymous static rows; no identifiers or extra inputs')
    static=validate_rows(pd.DataFrame(rows,columns=FIELDS))
    bundle=load_bundle(root,expected_sha)
    result=replay(bundle,static)
    cats=bundle[0]['categories']
    outputs=[]
    for i,row in enumerate(rows):
        missing=[k for k in ('carrier','origin','dest','route') if row[k] not in cats[k]]
        outputs.append({'row':i,'researchProbability':None if missing else float(result['MEAN_SUPPORT'][i]),
            'unsupportedCategories':missing,'status':'UNSUPPORTED_RESEARCH_CATEGORY' if missing else 'RETROSPECTIVE_MODEL_ONLY'})
    return {'schema':SCHEMA,'scores':outputs,'customerReady':False,'promotionAllowed':False,
        'liveForecast':False,'actionAuthorized':False}

if __name__=='__main__':
    p=argparse.ArgumentParser()
    cmd=p.add_subparsers(dest='command',required=True)
    t=cmd.add_parser('train');t.add_argument('cohort',type=Path);t.add_argument('out',type=Path)
    s=cmd.add_parser('score');s.add_argument('bundle',type=Path);s.add_argument('manifest_sha');s.add_argument('rows',type=Path)
    a=p.parse_args()
    if a.command=='train':train(a.cohort,a.out)
    else:print(json.dumps(score(a.bundle,a.manifest_sha,json.loads(read_bytes(a.rows))),indent=2,allow_nan=False))
