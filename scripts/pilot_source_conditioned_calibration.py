#!/usr/bin/env python3
"""Same-cohort source specialists and calibration of a shared boosted model.
Research on historical BTS/FAA only; source outages simulated, no live qualification.
All calibration maps fitted on January only, never on development labels.
"""
import argparse,json,time
from pathlib import Path
import numpy as np,pandas as pd
from lightgbm import LGBMClassifier,Booster
from sklearn.isotonic import IsotonicRegression
from pilot_faa_outage_robust_models import SCENARIOS,GROUPS,masked,FAA,NAMES,FIELDS
from pilot_corrected_joint_state_models import (
 verify,sha,cohort,EXPECTED_COHORT,original_faa_index,build_vectors,
 PREVIOUS_NETWORK_SHA,qualify_corrected,CORRECTED_SHA,COUNTS)
from pilot_unified_faa_schedule_fusion import make_sets
from pilot_train_reference_features import ACTIVE,roles,write_json,binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget
from pilot_source_evolution_models import encode,SEED
from compare_family_catboost import calibrate

def feature_scope(x,scenario):
    if scenario not in GROUPS or not x.columns.is_unique or any(k not in x for k in (*FAA,*NAMES)):
        raise ValueError('Unknown scenario or source inventory')
    return x.drop(columns=list(GROUPS[scenario]))

def iso_fit(p,y):
    p=np.asarray(p,dtype=float); y=binary_labels(y)
    if p.ndim!=1 or p.shape!=y.shape or not np.isfinite(p).all() or ((p<0)|(p>1)).any() or min(int(y.sum()),len(y)-int(y.sum()))<100:
        raise ValueError('Calibration support or probability contract')
    return IsotonicRegression(out_of_bounds='clip',y_min=1e-4,y_max=1-1e-4).fit(p,y)

def checked_iso(model,p):
    p=np.asarray(p,dtype=float)
    if not np.isfinite(p).all() or ((p<0)|(p>1)).any():raise ValueError('Invalid raw probability')
    q=model.predict(p)
    if not np.isfinite(q).all():raise ValueError('Invalid calibrated probability')
    return q

def fit_native(x,d,target,known,out,name):
    xx=encode(x,known['train'])
    y=binary_labels(d.loc[known['train'],target].to_numpy())
    model=LGBMClassifier(n_estimators=300,learning_rate=.035,num_leaves=31,min_child_samples=60,reg_lambda=6,
        n_jobs=2,random_state=SEED,verbosity=-1,deterministic=True,force_col_wise=True)
    start=time.perf_counter()
    model.fit(xx.loc[known['train']],y,categorical_feature=list(FIELDS))
    elapsed=time.perf_counter()-start
    path=out/(name+'.txt');model.booster_.save_model(str(path))
    loaded=Booster(model_file=str(path))
    rec={'name':name,'fitRows':len(y),'fitSeconds':elapsed,'features':list(x.columns),
      'artifact':path.name,'artifactSha256':sha(path),'trainCategories':{k:list(xx[k].cat.categories) for k in FIELDS}}
    print('ACTUAL_ML_FIT',target,name,len(y),elapsed,flush=True)
    return model,loaded,rec

def predict(model,loaded,x,known,masks):
    xx=encode(x,known['train'])
    result={}
    for role,mask in [('calibration',known['calibration']),('development',masks['development'])]:
        view=xx.loc[mask];p=model.predict_proba(view)[:,1]
        if not np.allclose(p,loaded.predict(view),rtol=0,atol=1e-10):raise ValueError('Native reload mismatch')
        result[role]=p
    return result

def mapping(m):return {'x':m.X_thresholds_.tolist(),'y':m.y_thresholds_.tolist()}

def run(a):
    source=verify()
    for role,path in [('events',a.events),('plans',a.plans)]:
        if sha(path)!=source[role]['sha256']:raise ValueError('FAA source mismatch')
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:raise ValueError('Cohort drift')
    plans=pd.read_parquet(a.plans);idx,_=original_faa_index(pd.read_parquet(a.events),plans)
    a.out.mkdir()
    origin,network,_=build_vectors(d[['date','origin','localMinute']],idx)
    vp=a.out/'runner-private-original.npz';np.savez_compressed(vp,origin=origin,network=network)
    if sha(vp)!=PREVIOUS_NETWORK_SHA:raise ValueError('Original vector drift')
    fixed,census=qualify_corrected(d[['date','origin','localMinute']],origin,network,idx,plans,a.out)
    if census!=COUNTS:raise ValueError('Corrected census drift')
    active=d.date.str[:7].isin(ACTIVE).to_numpy();d=d.loc[active].copy()
    x=make_sets(d,fixed[active],network[active])['EARLY']
    masks,known=roles(d,a.target);dev=d.loc[masks['development']]
    yc=binary_labels(d.loc[known['calibration'],a.target].to_numpy())
    good=dev[a.target].notna().to_numpy();y=binary_labels(dev.loc[good,a.target].to_numpy())
    labels=[None if pd.isna(v) else int(v) for v in dev[a.target]]
    full,loaded,rec=fit_native(x,d,a.target,known,a.out,'FULL')
    receipts=[rec];write_json(a.out/'partial-fit-receipts.json',{'fits':receipts,'actualModelFitCount':1})
    nominal=predict(full,loaded,x,known,masks)
    global_iso=iso_fit(nominal['calibration'],yc)
    scenarios={}
    for scenario in SCENARIOS:
        shared=predict(full,loaded,masked(x,scenario),known,masks)
        cond=iso_fit(shared['calibration'],yc)
        pc,pd_=shared['calibration'],shared['development']
        shift,shift_value=calibrate(nominal['calibration'],yc,pd_)
        pred={'FULL_GLOBAL_SHIFT':shift,'FULL_GLOBAL_ISOTONIC':checked_iso(global_iso,pd_),
          'FULL_CONDITION_ISOTONIC':checked_iso(cond,pd_)}
        maps={'globalShift':shift_value,'globalIsotonic':mapping(global_iso),'conditionIsotonic':mapping(cond)}
        if scenario!='AVAILABLE':
            sub=feature_scope(x,scenario)
            model,subload,receipt=fit_native(sub,d,a.target,known,a.out,scenario)
            receipts.append(receipt);write_json(a.out/'partial-fit-receipts.json',{'fits':receipts,'actualModelFitCount':len(receipts)})
            specialist=predict(model,subload,sub,known,masks)
            cal=iso_fit(specialist['calibration'],yc)
            pred['SPECIALIST_ISOTONIC']=checked_iso(cal,specialist['development'])
            maps['specialistIsotonic']=mapping(cal)
        baseline=pred['FULL_GLOBAL_SHIFT']
        pred['TRAIN_PREVALENCE']=np.full(len(dev),float(d.loc[known['train'],a.target].mean()))
        scenarios[scenario]={'calibrationMaps':maps,'metrics':{k:metrics(y,v[good]) for k,v in pred.items()},
            'pairedMinusGlobalShiftBrier':{k:paired_day_ci(dev.date.to_numpy()[good],y,baseline[good],v[good]) for k,v in pred.items() if k!='FULL_GLOBAL_SHIFT'},
            'allScheduledAdvisorCapacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred)}
    report={'schema':'travnr-source-conditioned-calibration-v1','target':a.target,'actualModelFitCount':len(receipts),
      'fits':receipts,'nativeReloadParity':True,'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
      'sourceVectorSha256':CORRECTED_SHA,'cohortSha256':EXPECTED_COHORT,'scenarios':scenarios,
      'calibrationMonth':'2026-01','developmentMonths':['2026-02','2026-03'],'sourceOutagesSimulated':True,
      'independentHoldoutEvaluated':False,'refitOfOfficialV3':False,'promotionAllowed':False,'customerReady':False,
      'q2OutcomesUsedForFitOrEvaluation':False,'sourceReceiptIndependentlyVerified':False}
    write_json(a.out/'report.json',report)
    print('SOURCE_CONDITIONED_RESULTS',json.dumps({k:{'metrics':{m:{q:v[q] for q in ('brier','rocAuc','ece')} for m,v in s['metrics'].items()},
      'capacity':s['allScheduledAdvisorCapacity']['capacities']['0.1']} for k,s in scenarios.items()},allow_nan=False),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('target',choices=['cancellation','material_60'])
    for k in ('cohort','events','plans','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
