#!/usr/bin/env python3
"""Fixed event-weight comparison on original joint FAA/METAR/BTS T2 features.
One source acquisition, two concurrent independent target processes, 8 fits.
Exposed development only. No model promotion, protected outcome use or provider purchase.
"""
import argparse,hashlib,json,platform,time
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context
from pathlib import Path
import numpy as np
import pandas as pd
import lightgbm,catboost
from lightgbm import LGBMClassifier
from catboost import CatBoostClassifier
from pilot_six_hub_joint_faa_metar import qualify,check_arrays,frame,sha,HEADS,FAA,WX
from pilot_six_hub_methistory import cohort
from pilot_source_evolution_models import roles,encode,fixed_mean,SEED,ALGORITHMS
from compare_family_catboost import FIELDS,metrics,calibrate,paired_day_ci
from review_budget import evaluate_all_scheduled_review_budget

VARIANTS=('UNWEIGHTED','EVENT_WEIGHTED')
POSITIVE_WEIGHTS={'cancellation':4.0,'material_60':2.0}
INCUMBENTS={'cancellation':'CatBoost_UNWEIGHTED','material_60':'MEAN_UNWEIGHTED'}

def write_json(path,obj):
    tmp=path.with_suffix('.tmp')
    tmp.write_text(json.dumps(obj,indent=2,allow_nan=False)+'\n')
    tmp.replace(path)

def fit_candidate(x,d,target,algorithm,mask,known,outdir,positive_weight):
    y={k:d.loc[m,target].to_numpy(dtype=np.int8) for k,m in known.items()}
    if any(len(v)<100 or len(np.unique(v))!=2 for v in y.values()):
        raise ValueError('Insufficient known real outcomes')
    if algorithm=='LightGBM':
        xx=encode(x,known['train'])
        model=LGBMClassifier(n_estimators=300,learning_rate=.035,num_leaves=31,
            min_child_samples=60,reg_lambda=6,n_jobs=1,random_state=SEED,
            verbosity=-1,deterministic=True,force_col_wise=True)
        kwargs={'categorical_feature':list(FIELDS)}
    else:
        xx=x
        model=CatBoostClassifier(iterations=300,depth=6,learning_rate=.035,
            l2_leaf_reg=8,thread_count=1,random_seed=SEED,verbose=False,
            allow_writing_files=False)
        kwargs={'cat_features':list(FIELDS)}
    if positive_weight not in (1.0,POSITIVE_WEIGHTS[target]):
        raise ValueError('Undeclared event weight')
    if positive_weight!=1.0:
        kwargs['sample_weight']=np.where(y['train']==1,positive_weight,1.0)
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
    r={'algorithm':algorithm,'positiveWeight':positive_weight,'weightAppliedToTrainingOnly':True,'fitSeconds':elapsed,'fitRows':int(known['train'].sum()),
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
                r[key][str(val)]=metrics(dev.loc[sel,target].to_numpy(dtype=np.int8),cal_all[sel])
    return r,cal_all


def fit_target(d,base,target,outdir,original):
    outdir.mkdir()
    mask,known=roles(d,target)
    dev=d.loc[mask['development']]
    labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    part={'scheduledRowsByRole':{k:int(v.sum()) for k,v in mask.items()},
          'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
          'eventsByRole':{k:int(d.loc[v,target].sum()) for k,v in known.items()},
          'models':{},'pairedWeightedMinusUnweighted':{},
          'sourceFeaturePresentByRole':{k:{name:int(base.loc[v,name].notna().sum()) for name in (*FAA,*WX)} for k,v in mask.items()}}
    pred={}; receipts=[]
    good=dev[target].notna().to_numpy()
    ydev=dev.loc[good,target].to_numpy(dtype=np.int8)
    days=dev.date.to_numpy()[good]
    for algorithm in ALGORITHMS:
        for variant,weight in zip(VARIANTS,(1.0,POSITIVE_WEIGHTS[target])):
            key=algorithm+'_'+variant
            part['models'][key],pred[key]=fit_candidate(base,d,target,algorithm,mask,known,outdir,weight)
            r=part['models'][key]
            receipts.append({'target':target,'candidate':key,'fitRows':r['fitRows'],
                'fitSeconds':r['fitSeconds'],'positiveWeight':weight,'modelSha256RunnerOnly':r['modelSha256RunnerOnly']})
            write_json(outdir/'partial-fit-receipts.json',{'status':'PARTIAL_FIT_RECEIPTS_NOT_FINAL_SCIENCE',
                'sourceCohortSha256':original,'actualCompletedFitCount':len(receipts),'fits':receipts,'customerReady':False})
            print('ACTUAL_ML_FIT',target,key,r['fitRows'],r['fitSeconds'],flush=True)
        part['pairedWeightedMinusUnweighted'][algorithm]=paired_day_ci(days,ydev,
            pred[algorithm+'_UNWEIGHTED'][good],pred[algorithm+'_EVENT_WEIGHTED'][good])
    constant=float(d.loc[known['train'],target].mean())
    part['trainPrevalenceBaseline']=metrics(ydev,np.full(len(ydev),constant))
    pred['TRAIN_PREVALENCE']=np.full(len(dev),constant)
    part['fixedEnsembles']={}
    for variant in VARIANTS:
        left='LightGBM_'+variant;right='CatBoost_'+variant;key='MEAN_'+variant
        p=fixed_mean(pred[left],pred[right]);pred[key]=p
        part['fixedEnsembles'][key]={'components':[left,right],'weights':[.5,.5],
           'developmentCalibrated':metrics(ydev,p[good]),'weightsLearnedFromDevelopment':False}
    part['allScheduledAdvisorCapacity']=evaluate_all_scheduled_review_budget(
        dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred)
    incumbent=INCUMBENTS[target]
    caps=part['allScheduledAdvisorCapacity']['capacities']
    b=metrics(ydev,pred[incumbent][good])
    part['predeclaredIncumbent']=incumbent
    part['weightedVsIncumbent']={}
    for candidate in ('LightGBM_EVENT_WEIGHTED','CatBoost_EVENT_WEIGHTED','MEAN_EVENT_WEIGHTED'):
        z=metrics(ydev,pred[candidate][good])
        delta={r:cap['models'][candidate]['caughtKnownEvents']-cap['models'][incumbent]['caughtKnownEvents'] for r,cap in caps.items()}
        part['weightedVsIncumbent'][candidate]={'brierDelta':z['brier']-b['brier'],
            'averagePrecisionDelta':z['averagePrecision']-b['averagePrecision'],
            'rocAucDelta':z['rocAuc']-b['rocAuc'],'eceDelta':z['ece']-b['ece'],
            'knownCaptureDeltaByDailyCapacity':delta,
            'pairedBrierCandidateMinusIncumbent':paired_day_ci(days,ydev,pred[incumbent][good],pred[candidate][good]),
            'noAutomaticPromotion':True}
    write_json(outdir/'target-report.json',part)
    return part

def run(a):
    d,m=cohort(a.cohort)
    fa=json.loads((a.faa/'faa-feature-audit.json').read_text())
    wx=json.loads((a.metar/'source-feature-audit.json').read_text())
    original=qualify(m,fa,wx)
    fp=a.faa/'faa-original-bts-source-private.npz';wp=a.metar/'source-weather-private.npz'
    if sha(fp)!=fa['sourcePrivateVectorSha256'] or sha(wp)!=wx['privateInRunnerWeatherVectorsSha256']:
        raise ValueError('Original source vector hash mismatch')
    with np.load(fp,allow_pickle=False) as f,np.load(wp,allow_pickle=False) as w:
        ff={k:f[k] for k in f.files};ww={k:w[k] for k in w.files}
    check_arrays(ff,ww,len(d))
    base=frame(d[list(FIELDS)],ff['120'],ww['120'],'JOINT')
    a.out.mkdir()
    start=time.perf_counter()
    # Spawn independent processes, one thread per learner. No raw source
    # artifacts uploaded, shared network acquisition occurs exactly once.
    with ProcessPoolExecutor(max_workers=2,mp_context=get_context('spawn')) as pool:
        futures={h:pool.submit(fit_target,d,base,h,a.out/h,original) for h in HEADS}
        targets={h:f.result() for h,f in futures.items()}
    fit_count=sum(len(p['models']) for p in targets.values())
    if fit_count!=8:raise ValueError('Expected eight actual fits')
    report={'schema':'travnr-pilot-original-t2-event-weighting-v1','sourceCohortSha256':original,
      'sourceFaaVectorSha256':sha(fp),'sourceMetarVectorSha256':sha(wp),
      'allOriginalSourceRows':len(d),'sourceHorizonMinutes':120,'featureCount':39,
      'trainingMonths':['2025-01','2025-04','2025-07','2025-10'],
      'calibrationMonths':['2026-01'],'developmentMonths':['2026-02','2026-03'],
      'q2OutcomesUsedForFitOrEvaluation':False,'independentHoldoutEvaluated':False,
      'historicalReceiverReceiptVerified':False,'customerReady':False,
      'actualModelFitCount':fit_count,'parallelTargetProcesses':2,
      'targetFitAndEvaluationWallSeconds':time.perf_counter()-start,
      'summedModelFitSeconds':sum(r['fitSeconds'] for p in targets.values() for r in p['models'].values()),
      'environment':{'cpu':platform.processor(),'python':platform.python_version(),
        'lightgbm':lightgbm.__version__,'catboost':catboost.__version__},
      'fixedPositiveWeights':POSITIVE_WEIGHTS,'selectionOnDevelopment':False,'targets':targets}
    write_json(a.out/'report.json',report)
    lines=['# Original joint T2 event-weight comparison — exposed development only','',
      'Fixed positive-class training weights: cancellation 4x, Material60 2x. Both weighted and unweighted models use unweighted January intercept calibration. No live promotion or independent holdout.','',
      '| Target | Model | Fit rows | Fit seconds | Brier | AP | AUC | 10% known captures |',
      '|---|---|---:|---:|---:|---:|---:|---:|']
    for target,p in targets.items():
        cap=p['allScheduledAdvisorCapacity']['capacities']['0.1']['models']
        for key,r in p['models'].items():
            z=r['developmentCalibrated']
            lines.append(f"| {target} | {key} | {r['fitRows']} | {r['fitSeconds']:.2f} | {z['brier']:.6f} | {z['averagePrecision']:.5f} | {z['rocAuc']:.5f} | {cap[key]['caughtKnownEvents']} |")
        for key,r in p['fixedEnsembles'].items():
            z=r['developmentCalibrated']
            lines.append(f"| {target} | {key} | - | - | {z['brier']:.6f} | {z['averagePrecision']:.5f} | {z['rocAuc']:.5f} | {cap[key]['caughtKnownEvents']} |")
    lines+=['','No raw predictions, passenger records, source vectors or weights uploaded. Same-flight, target-specific incumbent comparisons and date-block descriptive uncertainty are in report.json.']
    (a.out/'report.md').write_text('\n'.join(lines)+'\n')

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for name in ('cohort','faa','metar','out'):p.add_argument(name,type=Path)
    run(p.parse_args())
