#!/usr/bin/env python3
"""Original FAA/IEM/BTS research: does change between T6 and T2 add signal?
Development only: 2025 fit, Jan 2026 calibration, Feb-Mar 2026 comparison.
Never score Q2 or protected outcomes. Historical issue/observation proxies only.
"""
import argparse,hashlib,json,platform,time
from pathlib import Path
import numpy as np
import pandas as pd
import lightgbm,catboost
from lightgbm import LGBMClassifier
from catboost import CatBoostClassifier
from pilot_six_hub_joint_faa_metar import qualify,check_arrays,frame,sha,HEADS,FAA,WX
from pilot_six_hub_methistory import cohort
from compare_family_catboost import binary_labels,FIELDS,metrics,calibrate,paired_day_ci
from review_budget import evaluate_all_scheduled_review_budget

DELTAS=('wx_tmpf','wx_dwpf','wx_sknt','wx_gust','wx_vsby',
 'faa_signed_all_events24','faa_signed_gs24','faa_signed_gdp24',
 'faa_signed_weather_cause24','faa_latest_valid_avg_delay_minutes')
CROSSES=(('faa_active_valid_gdp_proxy','wx_visibility_under_1mi'),
 ('faa_active_valid_gs_proxy','wx_wind_at_least_25kt'),
 ('faa_signed_weather_cause24','wx_visibility_under_1mi'),
 ('faa_latest_valid_avg_delay_minutes','wx_wind_at_least_25kt'))
VARIANTS=('JOINT_T2','JOINT_T2_PLUS_CHANGE_INTERACTION')
ALGORITHMS=('LightGBM','CatBoost')
SEED=20261223
def enhanced(current,earlier):
    if list(current.columns)!=list(FIELDS)+list(FAA)+list(WX) or list(earlier.columns)!=list(current.columns) or not current.index.equals(earlier.index):
        raise ValueError('Same original flight order and 39 source columns required')
    out=current.copy()
    for name in DELTAS:
        out['change_T6_to_T2_'+name]=current[name]-earlier[name]
    for left,right in CROSSES:
        out['interaction_'+left+'__'+right]=current[left]*current[right]
    if np.isinf(out.select_dtypes(include='number').to_numpy()).any():
        raise ValueError('Nonfinite derived feature')
    return out

def roles(d,target):
    dates=d.date
    masks={'train':dates.str.startswith('2025-').to_numpy(),
           'calibration':dates.str.startswith('2026-01-').to_numpy(),
           'development':dates.str[:7].isin(['2026-02','2026-03']).to_numpy()}
    if np.any(sum(m.astype(int) for m in masks.values())>1):
        raise ValueError('Overlapping roles')
    known={k:m & d[target].notna().to_numpy() for k,m in masks.items()}
    return masks,known

def encode(x,train):
    out=x.copy()
    for name in FIELDS:
        # Only training categories; unseen categories become missing, not learned from later rows.
        cats=pd.Index(x.loc[train,name].unique())
        out[name]=pd.Categorical(x[name],categories=cats)
    return out

def fixed_mean(a,b):
    a=np.asarray(a,dtype=float);b=np.asarray(b,dtype=float)
    if a.shape!=b.shape or a.ndim!=1 or not np.isfinite(a).all() or not np.isfinite(b).all() or ((a<0)|(a>1)|(b<0)|(b>1)).any():
        raise ValueError('Same ordered finite probabilities required for fixed ensemble')
    return (a+b)/2

def fit_candidate(x,d,target,algorithm,mask,known,outdir):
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
    return r,cal_all

def run(a):
    d,m=cohort(a.cohort)
    fa=json.loads((a.faa/'faa-feature-audit.json').read_text())
    wx=json.loads((a.metar/'source-feature-audit.json').read_text())
    original=qualify(m,fa,wx)
    fp=a.faa/'faa-original-bts-source-private.npz'; wp=a.metar/'source-weather-private.npz'
    if sha(fp)!=fa['sourcePrivateVectorSha256'] or sha(wp)!=wx['privateInRunnerWeatherVectorsSha256']:
        raise ValueError('Original source vector hash mismatch')
    with np.load(fp,allow_pickle=False) as f,np.load(wp,allow_pickle=False) as w:
        ff={k:f[k] for k in f.files};ww={k:w[k] for k in w.files}
    check_arrays(ff,ww,len(d))
    base=frame(d[list(FIELDS)],ff['120'],ww['120'],'JOINT')
    earlier=frame(d[list(FIELDS)],ff['360'],ww['360'],'JOINT')
    extended=enhanced(base,earlier)
    a.out.mkdir()
    report={'schema':'travnr-pilot-original-t2-source-evolution-v1','sourceCohortSha256':original,
      'sourceFaaVectorSha256':sha(fp),'sourceMetarVectorSha256':sha(wp),
      'allOriginalSourceRows':len(d),'sourceHorizonMinutes':[360,120],
      'trainingMonths':['2025-01','2025-04','2025-07','2025-10'],
      'calibrationMonths':['2026-01'],'developmentMonths':['2026-02','2026-03'],
      'q2OutcomesUsedForFitOrEvaluation':False,'independentHoldoutEvaluated':False,
      'historicalReceiverReceiptVerified':False,'customerReady':False,
      'actualModelFitCount':0,'environment':{'cpu':platform.processor(),'python':platform.python_version(),
        'lightgbm':lightgbm.__version__,'catboost':catboost.__version__},
      'newFeatures':list(extended.columns[39:]),'targets':{}}
    fit_receipts=[]
    for target in HEADS:
        mask,known=roles(d,target); dev=d.loc[mask['development']]
        # Validate original known outcomes before any int/float narrowing, even
        # when the downstream learner is skipped or no model fits are emitted.
        for role in ('train','calibration','development'):
            binary_labels(d.loc[known[role],target].to_numpy())
        labels=[None if pd.isna(v) else int(v) for v in dev[target]]
        part={'scheduledRowsByRole':{k:int(v.sum()) for k,v in mask.items()},
              'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
              'eventsByRole':{k:int(d.loc[v,target].sum()) for k,v in known.items()},
              'models':{},'pairedChangeVsJoint':{},
              'newFeaturePresentByRole':{k:{name:int(extended.loc[v,name].notna().sum()) for name in report['newFeatures']} for k,v in mask.items()}}
        pred={}
        for algorithm in ALGORITHMS:
            for variant,x in zip(VARIANTS,(base,extended)):
                key=algorithm+'_'+variant
                part['models'][key],pred[key]=fit_candidate(x,d,target,algorithm,mask,known,a.out)
                report['actualModelFitCount']+=1
                r=part['models'][key]
                fit_receipts.append({'target':target,'candidate':key,'fitRows':r['fitRows'],'fitSeconds':r['fitSeconds'],'modelSha256RunnerOnly':r['modelSha256RunnerOnly']})
                # Keep completed fit evidence even if a later candidate or report fails.
                receipt={'status':'PARTIAL_FIT_RECEIPTS_NOT_FINAL_SCIENCE','sourceCohortSha256':original,
                    'actualCompletedFitCount':len(fit_receipts),'fits':fit_receipts,'customerReady':False}
                tmp=a.out/'partial-fit-receipts.tmp';tmp.write_text(json.dumps(receipt,indent=2,allow_nan=False)+'\n');tmp.replace(a.out/'partial-fit-receipts.json')
                print('ACTUAL_ML_FIT',target,key,part['models'][key]['fitRows'],part['models'][key]['fitSeconds'],flush=True)
            good=dev[target].notna().to_numpy()
            part['pairedChangeVsJoint'][algorithm]=paired_day_ci(dev.date.to_numpy()[good],
                dev[target].to_numpy()[good],pred[algorithm+'_'+VARIANTS[0]][good],
                pred[algorithm+'_'+VARIANTS[1]][good])
        # Fixed 50/50 averages are specified BEFORE development outcomes.
        # Neither fitted component nor ensemble weights use February/March labels.
        good=dev[target].notna().to_numpy()
        ydev=binary_labels(dev.loc[good,target].to_numpy())
        days=dev.date.to_numpy()[good]
        constant=float(d.loc[known['train'],target].mean())
        part['trainPrevalenceBaseline']=metrics(ydev,np.full(len(ydev),constant))
        pred['TRAIN_PREVALENCE']=np.full(len(dev),constant)
        part['fixedEnsembles']={}
        for variant in VARIANTS:
            left='LightGBM_'+variant;right='CatBoost_'+variant;key='MEAN_'+variant
            p=fixed_mean(pred[left],pred[right]);pred[key]=p
            part['fixedEnsembles'][key]={'components':[left,right],'weights':[.5,.5],
              'developmentCalibrated':metrics(ydev,p[good]),
              'pairedBrierMinusEachComponent':{name:paired_day_ci(days,ydev,pred[name][good],p[good]) for name in (left,right)},
              'weightsLearnedFromDevelopment':False}
        part['allScheduledAdvisorCapacity']=evaluate_all_scheduled_review_budget(
            dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred)
        report['targets'][target]=part
    if report['actualModelFitCount']!=8:raise ValueError('Expected eight actual fits')
    (a.out/'report.json').write_text(json.dumps(report,indent=2,allow_nan=False)+'\n')
    lines=['# Real BTS + FAA + IEM — T2 source evolution development experiment','',
      'Historical source proxies only; NOT a live model or independent holdout. Q2 comparison outcomes unused.','',
      '| Target | Model | Fit rows | Fit seconds | Development known | Features | Raw Brier | Cal Brier | AUC | AP | ECE |',
      '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|']
    for target,p in report['targets'].items():
        for key,r in p['models'].items():
            z=r['developmentCalibrated']
            lines.append(f"| {target} | {key} | {r['fitRows']} | {r['fitSeconds']:.2f} | {r['developmentKnownRows']} | {len(r['inputFeatures'])} | {r['developmentRaw']['brier']:.6f} | {z['brier']:.6f} | {z['rocAuc']:.5f} | {z['averagePrecision']:.5f} | {z['ece']:.5f} |")
        for key,r in p['fixedEnsembles'].items():
            z=r['developmentCalibrated']
            lines.append(f"| {target} | {key} | - | - | {z['rows']} | - | - | {z['brier']:.6f} | {z['rocAuc']:.5f} | {z['averagePrecision']:.5f} | {z['ece']:.5f} |")
    lines+=['','All-scheduled 5/10/20% review workload, unknown outcomes, per-airport and per-month metrics, exact source hashes, parameter settings, and feature availability are in report.json. No weights or individual flight records uploaded.']
    (a.out/'report.md').write_text('\n'.join(lines)+'\n')
if __name__=='__main__':
    p=argparse.ArgumentParser()
    for name in ('cohort','faa','metar','out'):p.add_argument(name,type=Path)
    run(p.parse_args())
