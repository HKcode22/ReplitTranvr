#!/usr/bin/env python3
"""Corrected FAA + archived METAR fusion, source-compatible fallback comparison.
One matched six-hub cohort; one bounded source reconstruction; two targets.
Research only, no official-model promotion or independent source receipt claim.
"""
import argparse,json,time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np,pandas as pd
from pilot_corrected_joint_state_models import (verify,sha,cohort,EXPECTED_COHORT,
 original_faa_index,build_vectors as faa_vectors,PREVIOUS_NETWORK_SHA,
 qualify_corrected,CORRECTED_SHA,COUNTS,FAA,NAMES as FAA_PEERS)
from pilot_peer_metar_models import (HUBS,COLUMNS as ORIGIN_WX,NAMES as PEER_WX,
 original_station,build_vectors as weather_vectors)
from pilot_unified_faa_schedule_fusion import make_sets
from pilot_train_reference_features import ACTIVE,roles,write_json,binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget
from pilot_source_conditioned_calibration import fit_native,predict,iso_fit,checked_iso,mapping
from compare_family_catboost import calibrate

VARIANTS={'FAA_SCHEDULE':45,'ORIGIN_WEATHER':63,'FULL_WEATHER':76,'WEATHER_FALLBACK':52}
def assemble(base,origin,peer):
    if not base.index.is_unique or len(base.columns)!=45 or not base.columns.is_unique or \
       origin.shape!=(len(base),len(ORIGIN_WX)) or peer.shape!=(len(base),len(PEER_WX)) or \
       np.isinf(origin).any() or np.isinf(peer).any() or not set((*FAA,*FAA_PEERS)).issubset(base.columns):
        raise ValueError('Exact aligned source inventory required')
    ow=pd.DataFrame(origin,index=base.index,columns=ORIGIN_WX)
    pw=pd.DataFrame(peer,index=base.index,columns=PEER_WX)
    sets={'FAA_SCHEDULE':base,'ORIGIN_WEATHER':pd.concat([base,ow],axis=1),
      'FULL_WEATHER':pd.concat([base,ow,pw],axis=1),
      'WEATHER_FALLBACK':pd.concat([base.drop(columns=list(FAA)+list(FAA_PEERS)),ow,pw],axis=1)}
    if {k:len(v.columns) for k,v in sets.items()}!=VARIANTS or any(not v.columns.is_unique or not v.index.equals(base.index) for v in sets.values()):
        raise ValueError('Feature scope mismatch')
    return sets

def fit_target(d,sets,target,out):
    out.mkdir()
    masks,known=roles(d,target)
    dev=d.loc[masks['development']]
    good=dev[target].notna().to_numpy()
    y=binary_labels(dev.loc[good,target].to_numpy())
    yc=binary_labels(d.loc[known['calibration'],target].to_numpy())
    labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    pred={};receipts=[];maps={};outage={}
    for name,x in sets.items():
        model,loaded,receipt=fit_native(x,d,target,known,out,name)
        receipts.append(receipt)
        write_json(out/'partial-fit-receipts.json',{'actualModelFitCount':len(receipts),'fits':receipts})
        p=predict(model,loaded,x,known,masks);cal=iso_fit(p['calibration'],yc)
        pred[name]=checked_iso(cal,p['development']);maps[name]=mapping(cal)
        if name in ('FAA_SCHEDULE','FULL_WEATHER'):
            masked=x.copy();masked.loc[:,list(FAA)+list(FAA_PEERS)]=np.nan
            raw=predict(model,loaded,masked,known,masks)
            outage[name+'_FROZEN_ISOTONIC']=checked_iso(cal,raw['development'])
            cond=iso_fit(raw['calibration'],yc)
            outage[name+'_CONDITION_ISOTONIC']=checked_iso(cond,raw['development'])
            maps[name+'_CONDITION_ISOTONIC']=mapping(cond)
    outage['WEATHER_FALLBACK']=pred['WEATHER_FALLBACK']
    def evaluate(p,baseline):
        return {'metrics':{k:metrics(y,v[good]) for k,v in p.items()},
            'pairedMinusBaselineBrier':{k:paired_day_ci(dev.date.to_numpy()[good],y,p[baseline][good],v[good]) for k,v in p.items() if k!=baseline},
            'capacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,p)}
    r={'target':target,'actualModelFitCount':len(receipts),'fits':receipts,'nativeReloadParity':True,
      'calibrationMaps':maps,'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
      'available':evaluate(pred,'FAA_SCHEDULE'),
      'allFaaMissing':evaluate(outage,'FAA_SCHEDULE_FROZEN_ISOTONIC'),
      'customerReady':False,'promotionAllowed':False}
    write_json(out/'report.json',r)
    return r

def run(a):
    source=verify()
    for k,path in [('events',a.events),('plans',a.plans)]:
        if sha(path)!=source[k]['sha256']:raise ValueError('FAA source drift')
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:raise ValueError('BTS cohort drift')
    a.out.mkdir()
    plans=pd.read_parquet(a.plans);idx,_=original_faa_index(pd.read_parquet(a.events),plans)
    origin,network,_=faa_vectors(d[['date','origin','localMinute']],idx)
    p=a.out/'runner-private-original.npz';np.savez_compressed(p,origin=origin,network=network)
    if sha(p)!=PREVIOUS_NETWORK_SHA:raise ValueError('Original FAA vector drift')
    fixed,counts=qualify_corrected(d[['date','origin','localMinute']],origin,network,idx,plans,a.out)
    if counts!=COUNTS:raise ValueError('FAA correction census drift')
    active=d.date.str[:7].isin(ACTIVE).to_numpy();d=d.loc[active].copy()
    base=make_sets(d,fixed[active],network[active])['EARLY']
    indexes={};receipts=[]
    for month in ACTIVE:
        for apt in HUBS:
            indexes[month,apt],rec=original_station(month,apt);receipts.append(rec)
            write_json(a.out/'source-receipts.json',{'expected':42,'completed':len(receipts),'records':receipts})
        print('CORRECTED_WEATHER_MONTH',month,flush=True)
    ow,pw=weather_vectors(d[['date','origin','localMinute']],indexes)
    masks,_=roles(d,'cancellation')
    support={k:{'originObserved':int(np.isfinite(ow[v]).any(axis=1).sum()),
      'peerCoreKnown':int(np.isfinite(pw[v][:,[PEER_WX.index(x) for x in ('peer_wx_min_visibility','peer_wx_max_wind','peer_wx_min_temperature')]]).all(axis=1).sum())} for k,v in masks.items()}
    p=a.out/'runner-private-weather.npz';np.savez_compressed(p,origin=ow,peer=pw)
    report={'schema':'travnr-corrected-weather-fallback-v1','cohortSha256':EXPECTED_COHORT,
      'faaVectorSha256':CORRECTED_SHA,'weatherVectorSha256RunnerOnly':sha(p),
      'sourceRequests':len(receipts),'sourceSupport':support,'variants':VARIANTS,
      'sourceReceiptIndependentlyVerified':False,'independentHoldoutEvaluated':False,
      'q2OutcomesUsedForFitOrEvaluation':False,'historicalScheduleAsOfVerified':False,
      'customerReady':False,'promotionAllowed':False,'actualModelFitCount':0,
      'status':'PREFIT'}
    write_json(a.out/'report.json',report)
    if any(min(v.values())<100 for v in support.values()):
        report['status']='SOURCE_SUPPORT_HOLD_NO_FIT';write_json(a.out/'report.json',report);return
    sets=assemble(base,ow,pw)
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={t:pool.submit(fit_target,d,sets,t,a.out/t) for t in ('cancellation','material_60')}
        targets={t:j.result() for t,j in jobs.items()}
    report.update(status='MATCHED_RESEARCH',targets=targets,actualModelFitCount=sum(t['actualModelFitCount'] for t in targets.values()))
    if report['actualModelFitCount']!=8:raise ValueError('Incomplete fit count')
    write_json(a.out/'report.json',report)
    for target,t in targets.items():
        print('CORRECTED_WEATHER_MATCHED',target,json.dumps({k:{'metrics':v['metrics'],'paired':v['pairedMinusBaselineBrier'],'capacity10':v['capacity']['capacities']['0.1']} for k,v in t.items() if k in ('available','allFaaMissing')},allow_nan=False),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','events','plans','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
