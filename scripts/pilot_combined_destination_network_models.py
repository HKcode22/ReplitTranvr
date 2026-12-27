#!/usr/bin/env python3
"""Combined expanded destination and FAA network context; historical diagnostics only."""
import argparse,hashlib,json,time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np,pandas as pd
from lightgbm import LGBMClassifier
from catboost import CatBoostClassifier
from pilot_destination_coverage_models import (
    cohort,qualify,check_arrays,frame,sha,need,PREVIOUS_COHORT,DEST_COLUMNS,
    choose_destinations,ACTIVE_MONTHS,fetch_extra,expand_vectors,coverage_by_role,write_json)
from pilot_faa_network_models import build_vectors,NAMES
from pilot_six_hub_faa import original_faa_index
from pilot_faa_source_preflight import verify
from pilot_source_evolution_models import HEADS,FAA,WX,FIELDS,roles,encode,ALGORITHMS,SEED,fixed_mean
from compare_family_catboost import binary_labels,metrics,calibrate,paired_day_ci
from priority_calibration import fit_slope,apply_slope
from review_budget import evaluate_all_scheduled_review_budget

VARIANTS=('EXPANDED_DEST','EXPANDED_DEST_NETWORK')
# Both candidates use exactly the same learners, parameters and original feature inputs.
# Existing intercept-only pipeline is kept untouched for previous workflows.
def fit_calibration_candidate(x,d,target,algorithm,mask,known,outdir):
    y={k:binary_labels(d.loc[m,target].to_numpy()) for k,m in known.items()}
    if any(len(v)<100 or len(np.unique(v))!=2 for v in y.values()):
        raise ValueError('Insufficient known real outcomes')
    if algorithm=='LightGBM':
        xx=encode(x,known['train'])
        model=LGBMClassifier(n_estimators=300,learning_rate=.035,num_leaves=31,
            min_child_samples=60,reg_lambda=6,n_jobs=2,random_state=SEED,
            verbosity=-1,deterministic=True,force_col_wise=True)
        kwargs={'categorical_feature':list(FIELDS)}
    else:
        xx=x
        model=CatBoostClassifier(iterations=300,depth=6,learning_rate=.035,
            l2_leaf_reg=8,thread_count=2,random_seed=SEED,verbose=False,
            allow_writing_files=False)
        kwargs={'cat_features':list(FIELDS)}
    start=time.perf_counter()
    model.fit(xx.loc[known['train']],y['train'],**kwargs)
    elapsed=time.perf_counter()-start
    pc=model.predict_proba(xx.loc[known['calibration']])[:,1]
    raw_all=model.predict_proba(xx.loc[mask['development']])[:,1]
    cal_all,shift=calibrate(pc,y['calibration'],raw_all)
    dev=d.loc[mask['development']]
    good=dev[target].notna().to_numpy()
    if algorithm=='LightGBM':
        weights=model.booster_.model_to_string().encode()
    else:
        path=outdir/'runner-private-model.cbm'
        model.save_model(str(path));weights=path.read_bytes();path.unlink()
    r={'algorithm':algorithm,'fitSeconds':elapsed,'fitRows':int(known['train'].sum()),
       'calibrationRows':int(known['calibration'].sum()),'developmentKnownRows':int(good.sum()),
       'developmentScheduledRows':len(dev),'inputFeatures':list(x.columns),
       'modelSha256RunnerOnly':hashlib.sha256(weights).hexdigest(),
       'trainMetrics':metrics(y['train'],model.predict_proba(xx.loc[known['train']])[:,1]),
       'calibrationRaw':metrics(y['calibration'],pc),'calibrationShift':shift,
       'developmentRaw':metrics(y['development'],raw_all[good]),
       'developmentCalibrated':metrics(y['development'],cal_all[good]),
       'parameters':model.get_params(),'byAirport':{},'byMonth':{},'byCarrier':{}}
    for key,values in [('byAirport',dev.origin.to_numpy()),('byMonth',dev.date.str[:7].to_numpy()),('byCarrier',dev.carrier.to_numpy())]:
        for val in sorted(set(values)):
            sel=(values==val)&good
            if sel.any():
                r[key][str(val)]=metrics(binary_labels(dev.loc[sel,target].to_numpy()),cal_all[sel])
    slope=fit_slope(pc,y['calibration'])
    slope_all=apply_slope(raw_all,slope)
    r['slopeCalibration']=slope
    r['developmentSlopeCalibrated']=metrics(y['development'],slope_all[good])
    return r,cal_all,slope_all

def run_target(d,base,network,target,out):
    out.mkdir()
    mask,known=roles(d,target)
    for v in known.values():binary_labels(d.loc[v,target].to_numpy())
    if list(base.columns)!=list(FIELDS)+list(FAA)+list(WX)+DEST_COLUMNS or not base.index.equals(d.index) or network.shape!=(len(d),len(NAMES)) or np.isinf(network).any():
        raise ValueError('Aligned source vectors required')
    sets={VARIANTS[0]:base,VARIANTS[1]:pd.concat([base,pd.DataFrame(network,index=base.index,columns=NAMES)],axis=1)}
    dev=d.loc[mask['development']];good=dev[target].notna().to_numpy()
    y=binary_labels(dev.loc[good,target].to_numpy());days=dev.date.to_numpy()[good]
    labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    results={};pred={};receipts=[]
    for alg in ALGORITHMS:
        for variant,x in sets.items():
            k=alg+'_'+variant
            r,p,s=fit_calibration_candidate(x,d,target,alg,mask,known,out)
            results[k]=r;pred[k]=p;pred[k+'_SLOPE']=s
            receipts.append({'target':target,'candidate':k,'fitRows':r['fitRows'],
                'fitSeconds':r['fitSeconds'],'modelSha256RunnerOnly':r['modelSha256RunnerOnly']})
            write_json(out/'partial-fit-receipts.json',{'actualCompletedFitCount':len(receipts),'fits':receipts,'customerReady':False})
            print('ACTUAL_ML_FIT',target,k,r['fitRows'],r['fitSeconds'],flush=True)
    ensembles={}
    for v in VARIANTS:
        for suffix in ('','_SLOPE'):
            k='MEAN_'+v+suffix
            pred[k]=fixed_mean(pred['LightGBM_'+v+suffix],pred['CatBoost_'+v+suffix])
            ensembles[k]={'weights':[.5,.5],'developmentCalibrated':metrics(y,pred[k][good])}
    paired={a+suffix:paired_day_ci(days,y,pred[a+'_'+VARIANTS[0]+suffix][good],pred[a+'_'+VARIANTS[1]+suffix][good]) for a in (*ALGORITHMS,'MEAN') for suffix in ('','_SLOPE')}
    slope_paired={k:paired_day_ci(days,y,pred[k][good],pred[k+'_SLOPE'][good]) for k in [a+'_'+v for a in (*ALGORITHMS,'MEAN') for v in VARIANTS]}
    pred['TRAIN_PREVALENCE']=np.full(len(dev),float(d.loc[known['train'],target].mean()))
    report={'target':target,'actualModelFitCount':len(receipts),'models':results,'fixedEnsembles':ensembles,
        'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
        'scheduledRowsByRole':{k:int(v.sum()) for k,v in mask.items()},
        'pairedNetworkMinusExpandedBrier':paired,'pairedSlopeMinusInterceptBrier':slope_paired,
        'allScheduledAdvisorCapacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred),
        'customerReady':False}
    write_json(out/'target-report.json',report)
    return report

def run(a):
    d,m=cohort(a.cohort)
    fa=json.loads((a.faa/'faa-feature-audit.json').read_text())
    wx=json.loads((a.metar/'source-feature-audit.json').read_text())
    original=qualify(m,fa,wx)
    need(original==PREVIOUS_COHORT,'Original 12-fit cohort changed; no incomparable rerun')
    fp=a.faa/'faa-original-bts-source-private.npz';wp=a.metar/'source-weather-private.npz'
    dp=a.metar/'destination-weather-private.npz';dest=wx['destinationT2']
    need(sha(fp)==fa['sourcePrivateVectorSha256'] and sha(wp)==wx['privateInRunnerWeatherVectorsSha256']
        and sha(dp)==dest['privateVectorSha256'] and dest['columns']==DEST_COLUMNS
        and dest['sameOriginalStationMonthSources'] is True and dest['additionalSourceRequests']==0
        and dest['cutoffRelativeToOriginScheduledDeparture'] is True,'Restricted source audit mismatch')
    for k,n in m['parts'].items():need(sum(dest['coverageByOriginalRole'][k].values())==n,'Original destination denominator mismatch')
    with np.load(fp,allow_pickle=False) as f,np.load(wp,allow_pickle=False) as w,np.load(dp,allow_pickle=False) as z:
        ff={k:f[k] for k in f.files};ww={k:w[k] for k in w.files}
        need(set(z.files)=={'120'},'Restricted T2 vector only');restricted=z['120']
    check_arrays(ff,ww,len(d))
    selected=choose_destinations(d[['date','dest']])
    need(bool(selected),'No eligible extra destinations in train schedules')
    a.out.mkdir()
    receipts=[];indexes={}
    start=time.perf_counter()
    for month in ACTIVE_MONTHS:
        for apt in selected:
            indexes[month,apt],record=fetch_extra(month,apt);receipts.append(record)
            write_json(a.out/'extra-source-receipts.json',{'selectedFromTrainingScheduleCounts':selected,
                'plannedRequests':len(selected)*len(ACTIVE_MONTHS),'completedRequests':len(receipts),
                'records':receipts,'customerReady':False})
    expanded,extra=expand_vectors(d[['date','origin','dest','localMinute']],restricted,indexes)
    source_seconds=time.perf_counter()-start
    cov=coverage_by_role(d,restricted,expanded,'cancellation')
    need(cov['train']['newlyCovered']>0,'No actual expanded training coverage')
    xp=a.out/'expanded-private.npz';np.savez_compressed(xp,**{'120':expanded})
    write_json(a.out/'source-audit.json',{'cohortSha256':original,'restrictedVectorSha256':sha(dp),
        'expandedVectorSha256':sha(xp),'sourceExtraStatusCounts':extra,'coverage':cov,
        'extraRequests':len(receipts),'activeMonths':list(ACTIVE_MONTHS),'sourceSeconds':source_seconds,
        'historicalReceiverReceiptVerified':False,'customerReady':False})
    base=frame(d[list(FIELDS)],ff['120'],ww['120'],'JOINT')
    # The exact earlier original source provenance and matrices must match,
    # rather than silently comparing a revised archive with the earlier results.
    need(sha(dp)=='b0530dd40dabaf654de623f81409e79ca30ae579307465390bbb27681ff8991a'
        and sha(xp)=='b807acfe5b8ff6e9b6f850d8ceb1b2dd1b34e10dd39c2b348ddc601d141033a6',
        'Destination original vector fingerprint changed; preserve source receipts')
    source=verify()
    for k,path in [('events',a.events),('plans',a.plans)]:
        need(sha(path)==source[k]['sha256'],'Original FAA file changed')
    index,census=original_faa_index(pd.read_parquet(a.events),pd.read_parquet(a.plans))
    origin,network,status=build_vectors(d[['date','origin','localMinute']],index)
    active=d.date.str[:7].isin(ACTIVE_MONTHS).to_numpy()
    need(np.array_equal(origin[active],ff['120'][active],equal_nan=True),'Origin FAA vector disagrees')
    need((network[:,0]>0).any(),'No peer network observations')
    npth=a.out/'network-private.npz';np.savez_compressed(npth,origin=origin,network=network)
    need(sha(npth)=='9c124d22e102e9d0d05fab3d1ade4ae0a325b8f13718a8893305d08dc15c7b78','Network original vector fingerprint changed')
    write_json(a.out/'network-source-audit.json',{'originalFAA':source,'census':census,
        'vectorSha256':sha(npth),'sourceStatusCounts':status,'historicalReceiverReceiptVerified':False,'customerReady':False})
    base=pd.concat([base,pd.DataFrame(expanded,index=base.index,columns=DEST_COLUMNS)],axis=1)
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks={t:pool.submit(run_target,d,base,network,t,a.out/t) for t in HEADS}
        targets={t:v.result() for t,v in tasks.items()}
    report={'schema':'travnr-pilot-expanded-destination-network-calibration-v1',
        'originalCohortSha256':original,'originalRows':len(d),'selectedDestinations':selected,
        'sourceSelectionUsesOutcomes':False,'additionalStationMonthRequests':len(receipts),
        'expandedVectorSha256':sha(xp),'networkVectorSha256':sha(npth),
        'actualModelFitCount':sum(v['actualModelFitCount'] for v in targets.values()),
        'variantFeatureCounts':dict(zip(VARIANTS,(57,69))),'parallelTargetWorkers':2,
        'fitEvaluationWallSeconds':time.perf_counter()-start,'calibrationMonths':['2026-01'],
        'calibrationUsesDevelopmentLabels':False,'q2OutcomesUsedForFitOrEvaluation':False,
        'independentHoldoutEvaluated':False,'historicalReceiverReceiptVerified':False,
        'customerReady':False,'promotionAllowed':False,'targets':targets}
    need(report['actualModelFitCount']==8,'Expected eight actual fits')
    write_json(a.out/'report.json',report)
    print('COMBINED_DESTINATION_NETWORK_EIGHT_FITS',json.dumps({'fits':8,'customerReady':False}),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','faa','metar','events','plans','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
