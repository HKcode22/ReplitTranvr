#!/usr/bin/env python3
"""Pinned origin-SPC calibration diagnostic, never independent or live acceptance."""
import argparse,hashlib,time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import pandas as pd
from pilot_spc_context_models import (load_archive,verify,sha,cohort,EXPECTED_COHORT,
    original_faa_index,build_vectors,PREVIOUS_NETWORK_SHA,qualify_corrected,CORRECTED_SHA,
    vectors,ORIGINAL_SPC_VECTOR_SHA,ARCHIVE_MANIFEST_SHA,ARCHIVE_SHA,SPC_FIELDS,FAA,FIELDS,NAMES,
    HEADS,roles,feature_presence,write_json,binary_labels,metrics,paired_day_ci,
    evaluate_all_scheduled_review_budget,fixed_mean,ALGORITHMS)
from pilot_source_evolution_models import encode,SEED,LGBMClassifier,CatBoostClassifier,calibrate
from priority_calibration import fit_slope,apply_slope
import numpy as np
from scipy.optimize import minimize
from scipy.special import expit,logit
EPS=1e-6
PENALTY=.001

def stack_matrix(a,b):
    x=[np.asarray(v,dtype=float) for v in (a,b)]
    if any(v.ndim!=1 or not len(v) or not np.isfinite(v).all() or ((v<0)|(v>1)).any() for v in x) or x[0].shape!=x[1].shape:
        raise ValueError('Matched finite probabilities required')
    return logit(np.clip(np.column_stack(x),EPS,1-EPS))

def fit_stack(a,b,labels):
    x=stack_matrix(a,b);y=np.asarray(labels,dtype=float)
    if y.shape!=(len(x),) or not np.isin(y,[0,1]).all() or min(y.sum(),len(y)-y.sum())<20:
        raise ValueError('Calibration requires matched two-class support')
    def objective(theta):
        z=theta[0]+x@theta[1:];e=expit(z)-y
        loss=np.mean(np.logaddexp(0,z)-y*z)+PENALTY*np.sum((theta[1:]-.5)**2)
        grad=np.r_[e.mean(),x.T@e/len(y)+2*PENALTY*(theta[1:]-.5)]
        return loss,grad
    opt=minimize(objective,[0.,.5,.5],jac=True,method='L-BFGS-B',bounds=[(-20,20),(0,5),(0,5)],options={'maxiter':500,'ftol':1e-12,'gtol':1e-8})
    if not opt.success or not np.isfinite(opt.x).all():raise ValueError('Stack optimizer failed')
    return {'method':'JAN_ONLY_NONNEGATIVE_TWO_LOGIT_STACK','intercept':float(opt.x[0]),'slopes':opt.x[1:].tolist(),'rows':len(y),'positives':int(y.sum()),'penalty':PENALTY,'epsilon':EPS,'developmentLabelsUsed':False}

def apply_stack(a,b,p):
    x=stack_matrix(a,b)
    if p.get('method')!='JAN_ONLY_NONNEGATIVE_TWO_LOGIT_STACK' or p.get('epsilon')!=EPS or p.get('penalty')!=PENALTY or p.get('developmentLabelsUsed') is not False:
        raise ValueError('Invalid stack identity')
    c=np.asarray(p['slopes'],dtype=float);i=p['intercept']
    if c.shape!=(2,) or not np.isfinite(c).all() or ((c<0)|(c>5)).any() or not np.isfinite(i) or not -20<=i<=20:raise ValueError('Invalid stack parameters')
    return expit(i+x@c)

# Exact learner settings and report fields copied from the pinned origin comparator.
# Raw probabilities remain inside the runner; no row-level output is uploaded.
def fit_raw_candidate(x,d,target,algorithm,mask,known,outdir):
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
    return r,cal_all,pc,raw_all

EXPECTED_BASELINE={'cancellation':(.022094978422857826,325),'material_60':(.08291300686469855,1347)}

def run_target(d,base,original,target,out,expected=None):
    out.mkdir()
    masks,known=roles(d,target)
    if list(base.columns)!=list(FIELDS)+list(FAA)+list(NAMES) or not base.index.equals(d.index):
        raise ValueError('Aligned original corrected comparator required')
    presence=feature_presence(original,len(d))
    coverage={k:int((v&presence).sum()) for k,v in masks.items()}
    x=pd.concat([base,pd.DataFrame(original,index=d.index,columns=SPC_FIELDS)],axis=1)
    caly=binary_labels(d.loc[known['calibration'],target].to_numpy())
    dev=d.loc[masks['development']];good=dev[target].notna().to_numpy()
    y=binary_labels(dev.loc[good,target].to_numpy())
    labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    models={};cal_raw={};dev_raw={};shifted={};receipts=[]
    for alg in ALGORITHMS:
        r,p,c,q=fit_raw_candidate(x,d,target,alg,masks,known,out)
        models[alg]=r;shifted[alg]=p;cal_raw[alg]=c;dev_raw[alg]=q
        receipts.append({'target':target,'candidate':alg,'fitRows':r['fitRows'],'fitSeconds':r['fitSeconds'],'modelSha256RunnerOnly':r['modelSha256RunnerOnly']})
        write_json(out/'partial-fit-receipts.json',{'actualCompletedFitCount':len(receipts),'fits':receipts,'customerReady':False})
        print('ACTUAL_ML_FIT',target,alg,r['fitRows'],r['fitSeconds'],flush=True)
    l,c=ALGORITHMS
    base_pred=fixed_mean(shifted[l],shifted[c])
    raw_cal=fixed_mean(cal_raw[l],cal_raw[c]);raw_dev=fixed_mean(dev_raw[l],dev_raw[c])
    start=time.perf_counter();slope=fit_slope(raw_cal,caly);stack=fit_stack(cal_raw[l],cal_raw[c],caly)
    cal_seconds=time.perf_counter()-start
    pred={'FIXED_MEAN':base_pred,'RAW_MEAN_POSITIVE_SLOPE':apply_slope(raw_dev,slope),
          'TWO_LOGIT_STACK':apply_stack(dev_raw[l],dev_raw[c],stack),
          'TRAIN_PREVALENCE':np.full(len(dev),float(d.loc[known['train'],target].mean()))}
    result={k:metrics(y,p[good]) for k,p in pred.items()}
    capacity=evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred)
    if expected is not None:
        captured=capacity['capacities']['0.1']['models']['FIXED_MEAN']['caughtKnownEvents']
        if abs(result['FIXED_MEAN']['brier']-expected[0])>1e-8 or captured!=expected[1]:
            raise ValueError('Exact historical comparator did not reproduce')
    paired={k:paired_day_ci(dev.date.to_numpy()[good],y,base_pred[good],pred[k][good])
            for k in ('RAW_MEAN_POSITIVE_SLOPE','TWO_LOGIT_STACK')}
    subs={}
    for field,values in [('airport',dev.origin.to_numpy()),('carrier',dev.carrier.to_numpy()),('month',dev.date.str[:7].to_numpy()),('positiveArchive',presence[masks['development']])]:
        subs[field]={}
        for value in sorted(set(values)):
            sel=(values==value)&good
            if sel.any():subs[field][str(value)]={k:metrics(binary_labels(dev.loc[sel,target].to_numpy()),p[sel]) for k,p in pred.items()}
    report={'target':target,'actualModelFitCount':len(receipts),'actualAdditionalCalibratorFitCount':2,
        'calibrationFitSeconds':cal_seconds,'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
        'positiveArchiveRowsByRole':coverage,'models':models,'calibrators':{'RAW_MEAN_POSITIVE_SLOPE':slope,'TWO_LOGIT_STACK':stack},
        'developmentMetrics':result,'pairedDifferenceVsFixedMean':paired,'allScheduledAdvisorCapacity':capacity,
        'subgroups':subs,'originalComparatorReproduced':expected is not None,'customerReady':False}
    write_json(out/'target-report.json',report)
    return report

def run(a):
    idx=load_archive(a.archive)
    source=verify()
    for k,path in [('events',a.events),('plans',a.plans)]:
        if sha(path)!=source[k]['sha256']:raise ValueError('Original FAA SHA mismatch')
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:raise ValueError('Original cohort changed')
    plans=pd.read_parquet(a.plans)
    faa_index,_=original_faa_index(pd.read_parquet(a.events),plans)
    schedule=d[['date','origin','localMinute']]
    a.out.mkdir()
    origin,network,_=build_vectors(schedule,faa_index)
    vp=a.out/'old-private.npz';np.savez_compressed(vp,origin=origin,network=network)
    if sha(vp)!=PREVIOUS_NETWORK_SHA:raise ValueError('Original comparator fingerprint changed')
    fixed,_=qualify_corrected(schedule,origin,network,faa_index,plans,a.out)
    original=vectors(schedule,idx)
    p=a.out/'spc-origin-private.npy';np.save(p,original,allow_pickle=False)
    if sha(p)!=ORIGINAL_SPC_VECTOR_SHA:raise ValueError('Original origin SPC comparator changed')
    mask,_=roles(d,'cancellation')
    presence=feature_presence(original,len(d))
    coverage={k:int((v&presence).sum()) for k,v in mask.items()}
    if min(coverage.values())<100:raise ValueError('Pinned origin comparator coverage changed')
    base=pd.concat([d[list(FIELDS)],pd.DataFrame(fixed,index=d.index,columns=FAA),pd.DataFrame(network,index=d.index,columns=NAMES)],axis=1)
    audit={'cohortSha256':EXPECTED_COHORT,'correctedVectorSha256':CORRECTED_SHA,
        'spcOriginVectorSha256':ORIGINAL_SPC_VECTOR_SHA,'sourceArtifactId':17832680408,
        'sourceManifestSha256':ARCHIVE_MANIFEST_SHA,'originalArchiveSha256ByAirport':ARCHIVE_SHA,
        'positiveArchiveRowsByRole':coverage,'noAdditionalSpcSourceRequests':True,'customerReady':False}
    write_json(a.out/'source-audit.json',audit)
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks={target:pool.submit(run_target,d,base,original,target,a.out/target,EXPECTED_BASELINE[target]) for target in HEADS}
        targets={target:job.result() for target,job in tasks.items()}
    report={'schema':'travnr-pilot-pinned-spc-logit-stack-v1','sourceAudit':audit,
        'actualModelFitCount':sum(v['actualModelFitCount'] for v in targets.values()),
        'actualAdditionalCalibratorFitCount':sum(v['actualAdditionalCalibratorFitCount'] for v in targets.values()),
        'fitEvaluationWallSeconds':time.perf_counter()-start,'targets':targets,
        'q2OutcomesUsedForFitOrEvaluation':False,'independentHoldoutEvaluated':False,
        'historicalReceiverReceiptVerified':False,'customerReady':False,'promotionAllowed':False}
    if report['actualModelFitCount']!=4 or report['actualAdditionalCalibratorFitCount']!=4:raise ValueError('Incomplete fit count')
    write_json(a.out/'report.json',report)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','events','plans','archive','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
