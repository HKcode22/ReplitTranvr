#!/usr/bin/env python3
"""Matched full-data versus correlated FAA source-outage training.
New research candidates only; not the official combined model. Fixed archive
roles, unchanged calibration population, four identical development stresses.
No labels enter the outage assignment; no tuning on development outcomes."""
import argparse, hashlib, json, time
from pathlib import Path
import numpy as np
import pandas as pd
from scipy.special import expit, logit
from lightgbm import LGBMClassifier
from catboost import CatBoostClassifier
from pilot_corrected_joint_state_models import (
 verify,sha,cohort,EXPECTED_COHORT,original_faa_index,build_vectors,
 PREVIOUS_NETWORK_SHA,qualify_corrected,CORRECTED_SHA,COUNTS,FAA,NAMES,FIELDS)
from pilot_unified_faa_schedule_fusion import make_sets
from pilot_train_reference_features import ACTIVE,roles,fixed_mean,write_json,binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget
from pilot_source_evolution_models import encode,SEED
from compare_family_catboost import calibrate

SCENARIOS=('AVAILABLE','ORIGIN_MISSING','PEERS_MISSING','ALL_FAA_MISSING')
GROUPS={'AVAILABLE':(), 'ORIGIN_MISSING':tuple(FAA),'PEERS_MISSING':tuple(NAMES),'ALL_FAA_MISSING':tuple(FAA)+tuple(NAMES)}
MODES=('CLEAN','OUTAGE_TRAINED')
ALGS=('LightGBM','CatBoost')

def outage_groups(s):
    """Correlated deterministic stress by service day and departure hub."""
    if list(s.columns)!=['date','origin'] or not s.index.is_unique or not s.date.str[:7].isin(ACTIVE).all():
        raise ValueError('Outcome-free active date/origin inventory required')
    return np.array([int(hashlib.sha256(('travnr-faa-outage-v1|'+d+'|'+o).encode()).hexdigest()[:8],16)%4 for d,o in s.itertuples(index=False,name=None)])

def masked(x,scenario):
    if scenario not in GROUPS or any(k not in x for k in (*FAA,*NAMES)):
        raise ValueError('Exact source groups required')
    out=x.copy()
    if GROUPS[scenario]:out.loc[:,list(GROUPS[scenario])]=np.nan
    return out

def training_view(x,s,train,mode):
    if not x.index.equals(s.index) or len(train)!=len(x) or mode not in MODES:
        raise ValueError('Aligned source-outage train contract')
    train=np.asarray(train,dtype=bool)
    out=x.copy(); groups=outage_groups(s)
    census={}
    for i,scenario in enumerate(SCENARIOS):
        sel=train&(groups==i)
        census[scenario]=int(sel.sum()) if mode=='OUTAGE_TRAINED' else int(train.sum()) if i==0 else 0
        if mode=='OUTAGE_TRAINED' and GROUPS[scenario]:out.loc[sel,list(GROUPS[scenario])]=np.nan
    return out,census

def fit(x,d,target,algorithm,mode,out):
    masks,known=roles(d,target); y={k:binary_labels(d.loc[v,target].to_numpy()) for k,v in known.items()}
    if any(len(v)<100 or len(np.unique(v))!=2 for v in y.values()):raise ValueError('Known real labels required')
    xx,census=training_view(x,d[['date','origin']],known['train'],mode)
    if algorithm=='LightGBM':
        model=LGBMClassifier(n_estimators=300,learning_rate=.035,num_leaves=31,min_child_samples=60,reg_lambda=6,
            n_jobs=2,random_state=SEED,verbosity=-1,deterministic=True,force_col_wise=True)
        xt=encode(xx,known['train']);kwargs={'categorical_feature':list(FIELDS)}
    elif algorithm=='CatBoost':
        model=CatBoostClassifier(iterations=300,depth=6,learning_rate=.035,l2_leaf_reg=8,thread_count=2,random_seed=SEED,
            verbose=False,allow_writing_files=False)
        xt=xx;kwargs={'cat_features':list(FIELDS)}
    else:raise ValueError('Unknown algorithm')
    start=time.perf_counter();model.fit(xt.loc[known['train']],y['train'],**kwargs);elapsed=time.perf_counter()-start
    pc=model.predict_proba(xt.loc[known['calibration']])[:,1]
    _,shift=calibrate(pc,y['calibration'],pc)
    pred={}
    for scenario in SCENARIOS:
        view=masked(x,scenario)
        if algorithm=='LightGBM':view=encode(view,known['train'])
        raw=model.predict_proba(view.loc[masks['development']])[:,1]
        pred[scenario]=expit(logit(np.clip(raw,1e-6,1-1e-6))+shift)
    stem=algorithm+'_'+mode
    path=out/(stem+('.txt' if algorithm=='LightGBM' else '.cbm'))
    if algorithm=='LightGBM':model.booster_.save_model(str(path))
    else:model.save_model(str(path))
    record={'candidate':stem,'fitSeconds':elapsed,'fitRows':int(known['train'].sum()),'calibrationRows':int(known['calibration'].sum()),
        'trainOutageCensus':census,'calibrationShift':shift,'inputFeatures':list(x.columns),'artifact':path.name,'artifactSha256':sha(path),
        'parameters':model.get_params(),'calibrationUsesUnmodifiedInputs':True}
    # Exact native reload, all scheduled predictions for each stress.
    if algorithm=='LightGBM':
        from lightgbm import Booster
        reloaded=Booster(model_file=str(path))
        for scenario in SCENARIOS:
            view=encode(masked(x,scenario),known['train'])
            p=reloaded.predict(view.loc[masks['development']])
            if not np.allclose(expit(logit(np.clip(p,1e-6,1-1e-6))+shift),pred[scenario],rtol=0,atol=1e-10):raise ValueError('Native LightGBM replay mismatch')
    else:
        reloaded=CatBoostClassifier();reloaded.load_model(str(path))
        for scenario in SCENARIOS:
            p=reloaded.predict_proba(masked(x,scenario).loc[masks['development']])[:,1]
            if not np.allclose(expit(logit(np.clip(p,1e-6,1-1e-6))+shift),pred[scenario],rtol=0,atol=1e-10):raise ValueError('Native CatBoost replay mismatch')
    record['nativeReloadParity']=True
    return record,pred

def run(a):
    source=verify()
    for role,path in [('events',a.events),('plans',a.plans)]:
        if sha(path)!=source[role]['sha256']:raise ValueError('Original FAA hash mismatch')
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:raise ValueError('Cohort drift')
    plans=pd.read_parquet(a.plans);idx,_=original_faa_index(pd.read_parquet(a.events),plans)
    a.out.mkdir()
    origin,net,_=build_vectors(d[['date','origin','localMinute']],idx)
    vp=a.out/'runner-private-original.npz';np.savez_compressed(vp,origin=origin,network=net)
    if sha(vp)!=PREVIOUS_NETWORK_SHA:raise ValueError('FAA vector drift')
    fixed,counts=qualify_corrected(d[['date','origin','localMinute']],origin,net,idx,plans,a.out)
    if counts!=COUNTS:raise ValueError('Corrected vector census drift')
    active=d.date.str[:7].isin(ACTIVE).to_numpy();d=d.loc[active].copy()
    x=make_sets(d,fixed[active],net[active])['EARLY']
    masks,known=roles(d,a.target);dev=d.loc[masks['development']]
    good=dev[a.target].notna().to_numpy();y=binary_labels(dev.loc[good,a.target].to_numpy())
    labels=[None if pd.isna(v) else int(v) for v in dev[a.target]]
    receipts=[];pred={}
    for alg in ALGS:
        for mode in MODES:
            rec,p=fit(x,d,a.target,alg,mode,a.out);receipts.append(rec);pred[rec['candidate']]=p
            write_json(a.out/'partial-fit-receipts.json',{'actualCompletedFitCount':len(receipts),'fits':receipts,'customerReady':False})
            print('ACTUAL_ML_FIT',a.target,rec['candidate'],rec['fitRows'],rec['fitSeconds'],flush=True)
    scenarios={}
    for scenario in SCENARIOS:
        p={k:v[scenario] for k,v in pred.items()}
        for mode in MODES:p['MEAN_'+mode]=fixed_mean(p['LightGBM_'+mode],p['CatBoost_'+mode])
        capacity=evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,p)
        scenarios[scenario]={'metrics':{k:metrics(y,v[good]) for k,v in p.items()},
          'pairedRobustMinusCleanBrier':paired_day_ci(dev.date.to_numpy()[good],y,p['MEAN_CLEAN'][good],p['MEAN_OUTAGE_TRAINED'][good]),
          'allScheduledAdvisorCapacity':capacity}
    report={'schema':'travnr-pilot-faa-outage-training-v1','target':a.target,'actualModelFitCount':len(receipts),
      'cohortSha256':EXPECTED_COHORT,'sourceVectorSha256':CORRECTED_SHA,'inputFeatures':list(x.columns),
      'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},'fits':receipts,'scenarios':scenarios,
      'outageAssignmentUsesLabels':False,'developmentUsedForSelection':False,'independentHoldoutEvaluated':False,
      'q2OutcomesUsedForFitOrEvaluation':False,'refitOfOfficialV3':False,'customerReady':False,'promotionAllowed':False,
      'sourceReceiptIndependentlyVerified':False}
    write_json(a.out/'report.json',report)
    print('OUTAGE_MATCHED_AGGREGATE',json.dumps({k:{'metrics':{m:v for m,v in s['metrics'].items() if m.startswith('MEAN_')},
      'paired':s['pairedRobustMinusCleanBrier'],'capacity10':s['allScheduledAdvisorCapacity']['capacities']['0.1']} for k,s in scenarios.items()},allow_nan=False),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('target',choices=['cancellation','material_60'])
    for k in ('cohort','events','plans','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
