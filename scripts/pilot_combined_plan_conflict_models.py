#!/usr/bin/env python3
"""Reevaluate 57/69-feature research challengers after FAA plan ambiguity correction.
Identical cohort, archived vectors and Jan calibration; no protected outcomes or promotion.
"""
import argparse,json,time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np,pandas as pd
from pilot_combined_destination_network_models import (cohort,qualify,check_arrays,frame,sha,need,
    PREVIOUS_COHORT,DEST_COLUMNS,choose_destinations,ACTIVE_MONTHS,fetch_extra,expand_vectors,
    coverage_by_role,write_json,build_vectors,NAMES,original_faa_index,verify,HEADS,FAA,WX,FIELDS,
    roles,ALGORITHMS,fixed_mean,binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget,
    fit_calibration_candidate)
from pilot_faa_plan_conflict_models import PLAN_FIELDS,plan_conflicts,corrected_origin
VARIANTS=('ORIGINAL_PLAN','CONFLICT_AWARE_PLAN')
TARGET_COUNTS={'cancellation':57,'material_60':69}

def run_target(d,base,fixed,network,target,out):
    out.mkdir()
    mask,known=roles(d,target)
    for v in known.values():binary_labels(d.loc[v,target].to_numpy())
    if list(base.columns)!=list(FIELDS)+list(FAA)+list(WX)+DEST_COLUMNS or not base.index.equals(d.index) or not fixed.index.equals(d.index) or list(fixed.columns)!=list(base.columns) or network.shape!=(len(d),len(NAMES)) or np.isinf(network).any():
        raise ValueError('Aligned source vectors required')
    if target not in TARGET_COUNTS:raise ValueError('Unknown target')
    if not base.drop(columns=PLAN_FIELDS).equals(fixed.drop(columns=PLAN_FIELDS)):
        raise ValueError('Non-plan feature changed')
    changed=~np.isclose(base[PLAN_FIELDS].to_numpy(),fixed[PLAN_FIELDS].to_numpy(),equal_nan=True)
    if np.any(changed&~np.isnan(fixed[PLAN_FIELDS].to_numpy())):
        raise ValueError('Correction may only quarantine ambiguous fields')
    sets={VARIANTS[0]:base,VARIANTS[1]:fixed}
    if target=='material_60':
        sets={k:pd.concat([x,pd.DataFrame(network,index=x.index,columns=NAMES)],axis=1) for k,x in sets.items()}
    if any(len(x.columns)!=TARGET_COUNTS[target] for x in sets.values()):raise ValueError('Incorrect target feature count')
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
        'pairedCorrectedMinusOriginalBrier':paired,'pairedSlopeMinusInterceptBrier':slope_paired,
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
    corrected=corrected_origin(d[['date','origin','localMinute']],origin,index,plan_conflicts(pd.read_parquet(a.plans)))
    cp=a.out/'corrected-private.npz';np.savez_compressed(cp,origin=corrected,network=network)
    need(sha(cp)=='3e9337fa99281098cf951adac53b0520bb0d1fc2a181e74eb1efada0f58f8aec','Exact prior corrected FAA vector differs')
    changed=~np.isclose(origin,corrected,equal_nan=True).all(axis=1)
    mask,_=roles(d,'cancellation')
    counts={k:int((v&changed).sum()) for k,v in mask.items()}
    need(counts=={'train':5485,'calibration':892,'development':1119},'Measured correction census changed')
    base=pd.concat([base,pd.DataFrame(expanded,index=base.index,columns=DEST_COLUMNS)],axis=1)
    fixed=base.copy()
    for k in PLAN_FIELDS:fixed[k]=corrected[:,list(FAA).index(k)]
    write_json(a.out/'correction-source-audit.json',{'cohortSha256':original,
        'oldNetworkVectorSha256':sha(npth),'correctedNetworkVectorSha256':sha(cp),
        'changedRowsByRole':counts,'changedFields':PLAN_FIELDS,'customerReady':False})
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks={t:pool.submit(run_target,d,base,fixed,network,t,a.out/t) for t in HEADS}
        targets={t:v.result() for t,v in tasks.items()}
    report={'schema':'travnr-pilot-combined-plan-conflict-ablation-v1',
        'originalCohortSha256':original,'originalRows':len(d),
        'expandedVectorSha256':sha(xp),'networkVectorSha256':sha(npth),
        'correctedNetworkVectorSha256':sha(cp),'changedRowsByRole':counts,
        'additionalStationMonthRequests':len(receipts),
        'actualModelFitCount':sum(v['actualModelFitCount'] for v in targets.values()),
        'targetFeatureCounts':TARGET_COUNTS,'parallelTargetWorkers':2,
        'fitEvaluationWallSeconds':time.perf_counter()-start,
        'calibrationMonths':['2026-01'],'calibrationUsesDevelopmentLabels':False,
        'q2OutcomesUsedForFitOrEvaluation':False,'independentHoldoutEvaluated':False,
        'historicalReceiverReceiptVerified':False,'customerReady':False,'promotionAllowed':False,
        'targets':targets}
    need(report['actualModelFitCount']==8,'Expected eight actual fits')
    write_json(a.out/'report.json',report)
    print('COMBINED_PLAN_CONFLICT_EIGHT_FITS',json.dumps({'fits':8,'customerReady':False}),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','faa','metar','events','plans','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
