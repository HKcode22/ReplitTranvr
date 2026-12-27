#!/usr/bin/env python3
"""A3/A4: bounded matched historical family comparison; no paid source.
Same corrected source matrices, two targets, full-weather vs weather-only.
No tuning on the exposed development cohort and no serving promotion.
"""
import argparse,json,time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np,pandas as pd
from catboost import CatBoostClassifier
from pilot_corrected_joint_state_models import (
 verify,sha,cohort,EXPECTED_COHORT,original_faa_index,build_vectors as faa_vectors,
 PREVIOUS_NETWORK_SHA,qualify_corrected,CORRECTED_SHA,COUNTS,FAA,NAMES as FAA_PEERS)
from pilot_peer_metar_models import HUBS,original_station,build_vectors as weather_vectors,NAMES as PEER_WX
from pilot_unified_faa_schedule_fusion import make_sets
from pilot_corrected_weather_fallback import assemble
from pilot_train_reference_features import ACTIVE,roles,write_json,binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget
from pilot_source_conditioned_calibration import fit_native,predict,iso_fit,checked_iso,mapping
from pilot_source_evolution_models import FIELDS,SEED

SCOPES=('FULL_WEATHER','WEATHER_FALLBACK')
FAMILIES=('LightGBM','CatBoost')

def cat_fit(x,d,target,known,masks,out,name):
    y=binary_labels(d.loc[known['train'],target].to_numpy())
    model=CatBoostClassifier(iterations=300,depth=6,learning_rate=.035,l2_leaf_reg=8,thread_count=2,
        random_seed=SEED,verbose=False,allow_writing_files=False)
    start=time.perf_counter()
    model.fit(x.loc[known['train']],y,cat_features=list(FIELDS))
    elapsed=time.perf_counter()-start
    p=out/(name+'.cbm');model.save_model(str(p))
    reloaded=CatBoostClassifier();reloaded.load_model(str(p))
    rec={'name':name,'fitRows':len(y),'fitSeconds':elapsed,'features':list(x.columns),
         'artifact':p.name,'artifactSha256':sha(p),'parameters':model.get_params()}
    print('ACTUAL_ML_FIT',target,name,len(y),elapsed,flush=True)
    return model,reloaded,rec

def cat_predict(model,loaded,x,known,masks):
    result={}
    for role,mask in [('calibration',known['calibration']),('development',masks['development'])]:
        view=x.loc[mask];p=model.predict_proba(view)[:,1]
        if not np.allclose(p,loaded.predict_proba(view)[:,1],rtol=0,atol=1e-10):raise ValueError('CatBoost native reload mismatch')
        result[role]=p
    return result

def group_errors(dev,target,pred):
    """Descriptive grouped errors; no candidate selection or raw row export."""
    y=dev[target].to_numpy(dtype=float)
    if not all(np.asarray(p).shape==y.shape and np.isfinite(p).all() and ((p>=0)&(p<=1)).all() for p in pred.values()):
        raise ValueError('Invalid aligned probability inventory')
    groups={}
    for label,series in [('airport',dev.origin),('month',dev.date.str[:7]),('carrier',dev.carrier)]:
        result={}
        for key in sorted(series.unique()):
            sel=(series==key).to_numpy();known=sel&np.isfinite(y)
            yy=binary_labels(y[known]) if known.any() else np.array([],dtype=np.int8);pos=int(yy.sum());neg=len(yy)-pos
            support={'scheduled':int(sel.sum()),'known':len(yy),'positives':pos,'negatives':neg}
            if min(pos,neg)<20:
                result[str(key)]={**support,'status':'SPARSE_DESCRIPTIVE_HOLD','metrics':None};continue
            result[str(key)]={**support,'status':'DESCRIPTIVE_ONLY','metrics':{
                name:{k:v[k] for k in ('brier','rocAuc','averagePrecision','ece','logLoss')}
                for name,p in pred.items() for v in [metrics(yy,p[known])]}}
        groups[label]=result
    return groups

def add_fixed_mean(pred):
    for scope in SCOPES:
        l='LightGBM_'+scope;c='CatBoost_'+scope
        if l in pred and c in pred:pred['FIXED_MEAN_'+scope]=(pred[l]+pred[c])/2
    return pred

def fit_target(d,sets,target,out):
    out.mkdir()
    masks,known=roles(d,target);dev=d.loc[masks['development']]
    good=dev[target].notna().to_numpy();y=binary_labels(dev.loc[good,target].to_numpy())
    yc=binary_labels(d.loc[known['calibration'],target].to_numpy())
    labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    pred={};outage={};receipts=[];maps={}
    for scope in SCOPES:
        x=sets[scope]
        for family in FAMILIES:
            name=family+'_'+scope
            if family=='LightGBM':
                model,loaded,rec=fit_native(x,d,target,known,out,name);scorer=predict
            else:
                model,loaded,rec=cat_fit(x,d,target,known,masks,out,name);scorer=cat_predict
            receipts.append(rec);write_json(out/'partial-fit-receipts.json',{'actualModelFitCount':len(receipts),'fits':receipts})
            raw=scorer(model,loaded,x,known,masks)
            cal=iso_fit(raw['calibration'],yc);maps[name]=mapping(cal)
            pred[name]=checked_iso(cal,raw['development'])
            if scope=='FULL_WEATHER':
                miss=x.copy();miss.loc[:,list(FAA)+list(FAA_PEERS)]=np.nan
                p=scorer(model,loaded,miss,known,masks)
                outage[name]=checked_iso(cal,p['development'])
                cond=iso_fit(p['calibration'],yc)
                outage[name+'_CONDITION_ISOTONIC']=checked_iso(cond,p['development'])
                maps[name+'_CONDITION_ISOTONIC']=mapping(cond)
            else:outage[name]=pred[name]
    add_fixed_mean(pred);add_fixed_mean(outage)
    def evaluate(p,baseline):
        return {'metrics':{k:metrics(y,v[good]) for k,v in p.items()},
         'pairedMinusBaselineBrier':{k:paired_day_ci(dev.date.to_numpy()[good],y,p[baseline][good],v[good]) for k,v in p.items() if k!=baseline},
         'capacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,p),
         'errorSlices':group_errors(dev,target,p)}
    result={'target':target,'actualModelFitCount':len(receipts),'fits':receipts,'nativeReloadParity':True,
     'calibrationMaps':maps,'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
     'available':evaluate(pred,'LightGBM_FULL_WEATHER'),
     'allFaaMissing':evaluate(outage,'LightGBM_FULL_WEATHER'),
     'customerReady':False,'promotionAllowed':False}
    write_json(out/'report.json',result);return result

def run(a):
    sources=verify()
    for k,path in [('events',a.events),('plans',a.plans)]:
        if sha(path)!=sources[k]['sha256']:raise ValueError('FAA source drift')
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:raise ValueError('Cohort drift')
    a.out.mkdir()
    plans=pd.read_parquet(a.plans);idx,_=original_faa_index(pd.read_parquet(a.events),plans)
    origin,network,_=faa_vectors(d[['date','origin','localMinute']],idx)
    p=a.out/'runner-private-original.npz';np.savez_compressed(p,origin=origin,network=network)
    if sha(p)!=PREVIOUS_NETWORK_SHA:raise ValueError('Original vector drift')
    fixed,counts=qualify_corrected(d[['date','origin','localMinute']],origin,network,idx,plans,a.out)
    if counts!=COUNTS:raise ValueError('Corrected FAA census drift')
    active=d.date.str[:7].isin(ACTIVE).to_numpy();d=d.loc[active].copy()
    base=make_sets(d,fixed[active],network[active])['EARLY']
    indexes={};receipts=[]
    for month in ACTIVE:
        for apt in HUBS:
            indexes[month,apt],rec=original_station(month,apt);receipts.append(rec)
            write_json(a.out/'source-receipts.json',{'expected':42,'completed':len(receipts),'records':receipts})
        print('FAMILY_WEATHER_MONTH',month,flush=True)
    ow,pw=weather_vectors(d[['date','origin','localMinute']],indexes)
    masks,_=roles(d,'cancellation')
    support={k:{'originObserved':int(np.isfinite(ow[v]).any(axis=1).sum()),
      'peerCoreKnown':int(np.isfinite(pw[v][:,[PEER_WX.index(x) for x in ('peer_wx_min_visibility','peer_wx_max_wind','peer_wx_min_temperature')]]).all(axis=1).sum())} for k,v in masks.items()}
    p=a.out/'runner-private-weather.npz';np.savez_compressed(p,origin=ow,peer=pw)
    result={'schema':'travnr-weather-family-comparison-v1','hypothesisId':'A3-FAMILY-01','cohortSha256':EXPECTED_COHORT,
      'faaVectorSha256':CORRECTED_SHA,'weatherVectorSha256RunnerOnly':sha(p),'sourceRequests':len(receipts),
      'sourceSupport':support,'scopes':{'FULL_WEATHER':76,'WEATHER_FALLBACK':52},'actualModelFitCount':0,'status':'PREFIT',
      'customerReady':False,'promotionAllowed':False,'independentHoldoutEvaluated':False,
      'historicalScheduleAsOfVerified':False,'sourceReceiptIndependentlyVerified':False,'q2OutcomesUsedForFitOrEvaluation':False}
    write_json(a.out/'report.json',result)
    if any(min(v.values())<100 for v in support.values()):
        result['status']='SOURCE_SUPPORT_HOLD_NO_FIT';write_json(a.out/'report.json',result);return
    sets=assemble(base,ow,pw)
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={t:pool.submit(fit_target,d,sets,t,a.out/t) for t in ('cancellation','material_60')}
        targets={t:j.result() for t,j in jobs.items()}
    result.update(status='MATCHED_RESEARCH',targets=targets,actualModelFitCount=sum(t['actualModelFitCount'] for t in targets.values()))
    if result['actualModelFitCount']!=8:raise ValueError('Incomplete fit count')
    write_json(a.out/'report.json',result)
    for target,t in targets.items():
        print('WEATHER_FAMILY_RESULTS',target,json.dumps({k:{'metrics':{n:{q:m[q] for q in ('brier','rocAuc','averagePrecision','ece','logLoss')} for n,m in v['metrics'].items()},
          'paired':v['pairedMinusBaselineBrier'],'capacity10':v['capacity']['capacities']['0.1']} for k,v in t.items() if k in ('available','allFaaMissing')},allow_nan=False),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','events','plans','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
