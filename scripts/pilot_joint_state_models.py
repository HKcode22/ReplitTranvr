#!/usr/bin/env python3
"""Three mutually exclusive observed outcomes, jointly calibrated.
Matched original FAA/BTS retrospective 33-column study, no protected evaluation.
"""
import argparse,hashlib,json,time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np,pandas as pd
from scipy.optimize import minimize
from scipy.special import logsumexp,softmax
from lightgbm import LGBMClassifier
from catboost import CatBoostClassifier
from pilot_faa_network_models import (FAA,NAMES,FIELDS,EXPECTED_COHORT,cohort,
    original_faa_index,build_vectors,verify,sha,roles,fit_candidate,fixed_mean,
    ALGORITHMS,write_json,binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget)
from pilot_faa_destination_models import PREVIOUS_NETWORK_SHA
from pilot_source_evolution_models import encode,SEED
from pilot_coherent_material_models import prepare
TARGETS=('cancellation','material_60')
JOINT='joint_state'
EPS=1e-8

def joint_labels(d):
    d=prepare(d)
    masks,_=roles(d,'cancellation')
    active=np.logical_or.reduce(list(masks.values()))
    c=d.cancellation.to_numpy();m=d.material_60.to_numpy()
    known=active&pd.notna(c)&pd.notna(m)
    d[JOINT]=np.where(known,np.where(c==1,2,np.where(m==1,1,0)),np.nan)
    # Match both direct baselines to exactly the joint known population.
    for t in TARGETS:d[t]=d[t].where(known)
    return d

def probability_matrix(p):
    p=np.asarray(p,dtype=float)
    if p.ndim!=2 or p.shape[1]!=3 or not len(p) or not np.isfinite(p).all() or ((p<0)|(p>1)).any() or not np.allclose(p.sum(axis=1),1,rtol=0,atol=1e-8):
        raise ValueError('Aligned normalized three-state probabilities required')
    return p

def joint_calibrator(calprob,labels):
    p=probability_matrix(calprob);y=np.asarray(labels)
    if y.shape!=(len(p),) or not np.isin(y,[0,1,2]).all() or min(np.bincount(y.astype(int),minlength=3))<20:
        raise ValueError('Calibration needs all three known outcome classes with >=20 rows')
    logp=np.log(np.clip(p,EPS,1));one=np.eye(3)[y.astype(int)]
    def objective(theta):
        offset=np.r_[0.,theta[:2]];s=theta[2]
        z=logp*s+offset;res=softmax(z,axis=1)-one
        penalty=.001*(s-1)**2
        loss=np.mean(logsumexp(z,axis=1)-np.sum(one*z,axis=1))+penalty
        grad=np.r_[res[:,1:].mean(axis=0),np.mean(np.sum(res*logp,axis=1))+.002*(s-1)]
        return loss,grad
    opt=minimize(objective,[0.,0.,1.],jac=True,method='L-BFGS-B',
        bounds=[(-12,12),(-12,12),(.05,5)],options={'maxiter':500,'ftol':1e-12,'gtol':1e-8})
    if not opt.success or not np.isfinite(opt.x).all():raise ValueError('Joint calibration optimizer failed')
    return {'offsets':[0.,*map(float,opt.x[:2])],'positiveSlope':float(opt.x[2]),
        'calibrationRows':len(p),'classCounts':np.bincount(y.astype(int),minlength=3).tolist(),
        'developmentLabelsUsed':False}

def apply_joint(p,params):
    p=probability_matrix(p);offset=np.asarray(params['offsets'],float);s=params['positiveSlope']
    if offset.shape!=(3,) or offset[0]!=0 or not np.isfinite(offset).all() or (abs(offset)>12).any() or not .05<=s<=5:
        raise ValueError('Invalid frozen joint calibration')
    return probability_matrix(softmax(np.log(np.clip(p,EPS,1))*s+offset,axis=1))

def heads(p):
    p=probability_matrix(p)
    return {'cancellation':p[:,2],'material_60':p[:,1]+p[:,2]}

def fit_joint(x,d,algorithm,mask,known,out):
    y={k:d.loc[m,JOINT].to_numpy(dtype=int) for k,m in known.items()}
    if any(set(v)!={0,1,2} for v in y.values()):raise ValueError('Three known original classes required')
    if algorithm=='LightGBM':
        xx=encode(x,known['train'])
        model=LGBMClassifier(objective='multiclass',num_class=3,n_estimators=300,learning_rate=.035,
            num_leaves=31,min_child_samples=60,reg_lambda=6,n_jobs=2,random_state=SEED,
            verbosity=-1,deterministic=True,force_col_wise=True)
        kwargs={'categorical_feature':list(FIELDS)}
    elif algorithm=='CatBoost':
        xx=x;model=CatBoostClassifier(loss_function='MultiClass',iterations=300,depth=6,
            learning_rate=.035,l2_leaf_reg=8,thread_count=2,random_seed=SEED,
            verbose=False,allow_writing_files=False)
        kwargs={'cat_features':list(FIELDS)}
    else:raise ValueError('Unknown algorithm')
    start=time.perf_counter();model.fit(xx.loc[known['train']],y['train'],**kwargs)
    elapsed=time.perf_counter()-start
    if list(model.classes_)!=[0,1,2]:raise ValueError('Unexpected multiclass output order')
    pc=probability_matrix(model.predict_proba(xx.loc[known['calibration']]))
    raw=probability_matrix(model.predict_proba(xx.loc[mask['development']]))
    params=joint_calibrator(pc,y['calibration']);cal=apply_joint(raw,params)
    if algorithm=='LightGBM':b=model.booster_.model_to_string().encode()
    else:
        path=out/'runner-private-joint.cbm';model.save_model(str(path));b=path.read_bytes();path.unlink()
    r={'algorithm':algorithm,'fitSeconds':elapsed,'fitRows':len(y['train']),
        'calibrationRows':len(y['calibration']),'inputFeatures':list(x.columns),
        'modelSha256RunnerOnly':hashlib.sha256(b).hexdigest(),'calibrator':params,
        'knownClassCountsByRole':{k:np.bincount(v,minlength=3).tolist() for k,v in y.items()}}
    return r,raw,cal

def fit_algorithm(d,x,algorithm,out):
    out.mkdir();records={};pred={};receipts=[]
    def record(t,r):
        records[t]=r;receipts.append({'target':t,'fitRows':r['fitRows'],'fitSeconds':r['fitSeconds'],
            'modelSha256RunnerOnly':r['modelSha256RunnerOnly']})
        write_json(out/'partial-fit-receipts.json',{'actualCompletedFitCount':len(receipts),'fits':receipts,'customerReady':False})
        print('ACTUAL_JOINT_STATE_FIT',algorithm,t,r['fitRows'],r['fitSeconds'],flush=True)
    for t in TARGETS:
        mask,known=roles(d,t);r,p=fit_candidate(x,d,t,algorithm,mask,known,out)
        record(t,r);pred[t]=p
    mask,known=roles(d,JOINT);r,raw,cal=fit_joint(x,d,algorithm,mask,known,out);record(JOINT,r)
    return records,{'DIRECT':pred,'JOINT_RAW':heads(raw),'JOINT_CALIBRATED':heads(cal)}

def evaluate(d,x,out):
    if list(x.columns)!=list(FIELDS)+list(FAA)+list(NAMES) or not x.index.equals(d.index):
        raise ValueError('Identical original source frame required')
    d=joint_labels(d);masks,known=roles(d,JOINT)
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={a:pool.submit(fit_algorithm,d,x,a,out/a) for a in ALGORITHMS}
        fits={a:j.result() for a,j in jobs.items()}
    models={a:v[0] for a,v in fits.items()};p={a:v[1] for a,v in fits.items()}
    modes=('DIRECT','JOINT_RAW','JOINT_CALIBRATED')
    p['MEAN']={mode:{t:fixed_mean(p['LightGBM'][mode][t],p['CatBoost'][mode][t]) for t in TARGETS} for mode in modes}
    dev=d.loc[masks['development']];good=dev[JOINT].notna().to_numpy()
    comparisons={};violations={}
    for a,by in p.items():
        violations[a]={mode:int((by[mode]['material_60']+1e-12<by[mode]['cancellation']).sum()) for mode in modes}
    for t in TARGETS:
        y=binary_labels(dev.loc[good,t].to_numpy());days=dev.date.to_numpy()[good]
        labels=[None if pd.isna(v) else int(v) for v in dev[t]]
        candidates={a+'_'+mode:by[mode][t] for a,by in p.items() for mode in modes}
        candidates['TRAIN_PREVALENCE']=np.full(len(dev),float(d.loc[known['train'],t].mean()))
        comparisons[t]={'metrics':{k:metrics(y,v[good]) for k,v in candidates.items()},
          'pairedJointCalibratedMinusDirectBrier':{a:paired_day_ci(days,y,by['DIRECT'][t][good],
            by['JOINT_CALIBRATED'][t][good]) for a,by in p.items()},
          'allScheduledAdvisorCapacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,candidates)}
    if any(v[m] for v in violations.values() for m in modes[1:]):raise ValueError('Joint coherence failure')
    return {'schema':'travnr-pilot-joint-three-state-six-fit-v1','actualModelFitCount':sum(len(v) for v in models.values()),
      'parallelAlgorithmWorkers':2,'featureCount':33,'models':models,'nestedProbabilityViolations':violations,
      'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},'comparisons':comparisons,
      'fixedEnsembleWeights':[.5,.5],'q2OutcomesUsedForFitOrEvaluation':False,
      'independentHoldoutEvaluated':False,'historicalReceiverReceiptVerified':False,
      'customerReady':False,'promotionAllowed':False}

def run(a):
    source=verify()
    for k,path in [('events',a.events),('plans',a.plans)]:
        if sha(path)!=source[k]['sha256']:raise ValueError('Original FAA SHA mismatch')
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:raise ValueError('Original cohort changed')
    idx,census=original_faa_index(pd.read_parquet(a.events),pd.read_parquet(a.plans))
    a.out.mkdir()
    origin,network,states=build_vectors(d[['date','origin','localMinute']],idx)
    vp=a.out/'private-source.npz';np.savez_compressed(vp,origin=origin,network=network)
    if sha(vp)!=PREVIOUS_NETWORK_SHA:raise ValueError('Previous exact network source fingerprint changed')
    audit={'cohortSha256':EXPECTED_COHORT,'currentVectorSha256':sha(vp),'originalFAA':source,
        'sourceStatusCounts':states,'customerReady':False}
    write_json(a.out/'source-audit.json',audit)
    x=pd.concat([d[list(FIELDS)],pd.DataFrame(origin,index=d.index,columns=FAA),
        pd.DataFrame(network,index=d.index,columns=NAMES)],axis=1)
    start=time.perf_counter()
    r=evaluate(d,x,a.out)
    r.update(sourceCohortSha256=EXPECTED_COHORT,sourceVectorSha256=sha(vp),
        fitEvaluationWallSeconds=time.perf_counter()-start)
    write_json(a.out/'report.json',r)
    print('JOINT_STATE_SIX_FITS',json.dumps({'fits':6,'customerReady':False}),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','events','plans','out'):p.add_argument(k,type=Path)
    run(p.parse_args())

