#!/usr/bin/env python3
"""Second experiment: 21 BTS months, original CatBoost cohort, matched LightGBM
static/history alternatives. Train 2025, calibrate Jan-Mar 2026, compare
exposed Apr-Jun 2026. Original 2024 Jan-Mar frozen history is *earlier*
than all training rows; no protected Apr2024/Jul-Oct2026 data is loaded.
No live source, saved model weights, customer travel, PNR or deployment.
"""
import argparse,hashlib,json,os,time
from pathlib import Path
import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier
from compare_large_priority import load,rate_features,FIELDS,HEADS
from compare_family_catboost import metrics,calibrate,paired_day_ci
from review_budget import evaluate_review_budget
MODELS=('LGBM_REGULARIZED','LGBM_CLASS_BALANCED')
FEATURES=('STATIC','FROZEN_HISTORY')
def require(cond,msg):
 if not cond:raise ValueError('PILOT_MULTISEASON_LGBM_REFUSED: '+msg)
def fit_categories(frame,trainmask):
 require(all(k in frame.columns for k in FIELDS),'Missing categorical schedule columns')
 return {col:pd.CategoricalDtype(categories=sorted(frame.loc[trainmask,col].astype(str).unique()))
  for col in FIELDS}
def encoded(frame,mask,columns,categories):
 x=frame.loc[mask,columns].copy()
 for col in FIELDS:
  require(col in columns,'Every candidate retains independent static schedule columns')
  x[col]=x[col].astype(str).astype(categories[col])
 require(all(x[col].dtype.name=='category' for col in FIELDS),'Frozen category vocab')
 for col in columns:
  if col not in FIELDS:
   x[col]=pd.to_numeric(x[col],errors='raise').astype('float32')
   require(np.isfinite(x[col].to_numpy()).all(),'Nonfinite frozen history input')
 return x
def new_model(name):
 common=dict(n_estimators=200,learning_rate=.035,num_leaves=15,
  min_child_samples=230,reg_lambda=12.,reg_alpha=1.2,max_bin=127,
  deterministic=True,force_col_wise=True,verbosity=-1,n_jobs=2,
  random_state=20261221)
 if name=='LGBM_REGULARIZED':return LGBMClassifier(**common)
 if name=='LGBM_CLASS_BALANCED':return LGBMClassifier(**common,class_weight='balanced')
 raise ValueError('Unknown LightGBM alternative')
def evaluate(cohort,catboost):
 original=json.loads(catboost.read_text())
 df,manifest=load(cohort)
 require(original.get('status')=='HISTORICAL_DEVELOPMENT_ONLY'
  and original.get('holdoutEvaluated') is False and original.get('customerReady') is False
  and original.get('source')==manifest and
  set(original.get('heads',{}))==set(HEADS),
  'Same exact original 21-month source cohort and CatBoost reference')
 history=df.loc[df.split=='history']
 dev=df.loc[df.split!='history'].reset_index(drop=True)
 report={'schema':'travnr-pilot-21month-source-matched-LGBM-alternatives-v1',
  'status':'EXPOSED_2026_APR_JUN_RESEARCH_NOT_AN_INDEPENDENT_FUTURE_TEST',
  'source':manifest,'originalCatBoostReportSha256':hashlib.sha256(catboost.read_bytes()).hexdigest(),
  'trainingDates':'2025-01 through 2025-12',
  'calibrationDates':'2026-01 through 2026-03',
  'comparisonDates':'2026-04 through 2026-06 (ALREADY INSPECTED)',
  'frozenHistoricalSource':'2024-01 through 2024-03 (train-only prior period)',
  'protectedLaterHoldoutRead':False,
  'commercialTimeOfAvailabilityVerified':False,
  'candidateWeightsUploaded':False,'modelPromotionAuthorized':False,'customerReady':False,
  'heads':{},'fitCount':0}
 for target in HEADS:
  prepared,_=rate_features(history,dev,target)
  masks={role:((dev.split==role)&dev[target].notna()).to_numpy()
    for role in ('train','calibration','comparison')}
  y={role:dev.loc[m,target].to_numpy(dtype=np.int8) for role,m in masks.items()}
  require(all(len(y[role])>100 and set(np.unique(y[role]))=={0,1} for role in y),
   'Three source-separated chronological cohorts with real outcome classes')
  ref=original['heads'][target]
  require(ref['knownRows']=={k:int(m.sum()) for k,m in masks.items()}
    and ref['events']=={k:int(v.sum()) for k,v in y.items()},
    'Actual known outcome identical to original CatBoost same-sample study')
  categories=fit_categories(prepared,masks['train'])
  dates=dev.loc[masks['comparison'],'date'].to_numpy()
  ids=dev.loc[masks['comparison'],'identity'].to_numpy()
  order=np.lexsort((ids,dates))
  models={};rawpred={};calpred={}
  for group in FEATURES:
   columns=list(FIELDS) if group=='STATIC' else list(prepared.columns)
   # These outcome-independent rate features were fit ONLY from original
   # 2024 Jan-Mar historical source by rate_features(), never 2025-26 labels.
   xtrain=encoded(prepared,masks['train'],columns,categories)
   xcal=encoded(prepared,masks['calibration'],columns,categories)
   xtest=encoded(prepared,masks['comparison'],columns,categories)
   for algo in MODELS:
    key=algo+'__'+group
    clf=new_model(algo)
    begun=time.perf_counter()
    clf.fit(xtrain,y['train'],categorical_feature=list(FIELDS))
    seconds=time.perf_counter()-begun
    val=clf.predict_proba(xcal)[:,1]
    te=clf.predict_proba(xtest)[:,1]
    cte,shift=calibrate(val,y['calibration'],te)
    gains=clf.booster_.feature_importance(importance_type='gain')
    imp=[{'feature':columns[int(i)],'relativeGain':round(float(gains[i]/max(np.sum(gains),1)),5)}
       for i in np.argsort(-gains)[:8] if gains[i]>0]
    models[key]={'algorithm':algo,'featureSet':group,'featureColumns':len(columns),
      'trainRows':len(y['train']),'calibrationRows':len(y['calibration']),
      'comparisonRows':len(y['comparison']),
      'fittedInSecondsMeasured':round(seconds,4),
      'unadjusted':metrics(y['comparison'],te),
      'calibrated':metrics(y['comparison'],cte),
      'calibrationInterceptFitFrom2026JanMar':shift,
      'modelWeightSha256EphemeralOnly':hashlib.sha256(clf.booster_.model_to_string().encode()).hexdigest(),
      'featureGainNamesOnly':imp,
      'didNotReadProtectedOutcomes':True,'customerReady':False}
    rawpred[key]=te
    calpred[key]=cte
    del clf
  review=evaluate_review_budget(dates[order],y['comparison'][order],
    {k:v[order] for k,v in calpred.items()})
  paired={algo:paired_day_ci(dates,y['comparison'],
      calpred[algo+'__STATIC'],calpred[algo+'__FROZEN_HISTORY'])
    for algo in MODELS}
  report['heads'][target]={'knownRows':ref['knownRows'],
    'events':ref['events'],'originalCatBoostReference':{
      k:{'calibratedBrier':v['calibrated']['brier'],
        'calibratedRocAuc':v['calibrated']['rocAuc'],
        'featureColumns':len(v['featureColumns'])} for k,v in ref['variants'].items()},
    'candidates':models,'dailyReviewOnSameKnownLabeledComparison':review,
    'frozenHistoryMinusStaticPairedDayBootstrap':paired,
    'previousOriginalReferenceModelPredictionsNotReconstructed':True}
  report['fitCount']+=len(models)
  print('MULTISEASON_ALTERNATIVE_REAL_SOURCE_HEAD',target,
    json.dumps({k:dict(brier=v['calibrated']['brier'],
      rocAuc=v['calibrated']['rocAuc'],fitSeconds=v['fittedInSecondsMeasured'])
      for k,v in models.items()}),flush=True)
 return report
def render(r):
 lines=['# Multi-season source-matched LightGBM alternatives — actual BTS, retrospective research','',
 '**NOT CUSTOMER READY.** 21 public BTS monthly sources, same original 2025/2026 labeled development sample, exposed Apr–Jun comparison. Exact source receipts and customer live access not established.',
 '','## Separation','',
 'Frozen 2024 Jan–Mar origin/carrier/route propensity prior -> 2025 train -> Jan–Mar 2026 calibration -> Apr–Jun 2026 retrospective comparison.',
 'Original public BTS source; independent historical source dates are not live airline issue-time feeds.',
 '','| Target | Candidate | Train rows | Comparison rows | Brier calibrated | ROC AUC | Average precision |',
 '|---|---|---:|---:|---:|---:|---:|']
 def fmt(x):return 'n/a' if x is None else f'{x:.5f}'
 for target,head in r['heads'].items():
  for name,x in head['candidates'].items():
   lines.append(f"| {target} | {name} | {x['trainRows']} | {x['comparisonRows']} | {fmt(x['calibrated']['brier'])} | {fmt(x['calibrated']['rocAuc'])} | {fmt(x['calibrated']['averagePrecision'])} |")
 lines.extend(['','## Scientific limitations','','We did not use 2026 July–October outcomes or April 2024 protected rows in fit/calibrate/evaluate. The April–June development sample has already been examined by the research team. Historical rates use only 2024 Jan–Mar, not a future label. Calibration is intercept-only from 2026 Jan–Mar; no contender is promoted. Report contains aggregate scores and source/model SHA only, not private flights or model weights.'])
 return '\n'.join(lines)+'\n'
def main():
 a=argparse.ArgumentParser()
 a.add_argument('cohort',type=Path);a.add_argument('catboost',type=Path)
 a.add_argument('outdir',type=Path);args=a.parse_args()
 require(args.outdir.is_dir(),'Existing model report directory')
 require(not (args.outdir/'report-lgbm-alternatives.json').exists(),'Fresh aggregate output')
 r=evaluate(args.cohort,args.catboost)
 (args.outdir/'report-lgbm-alternatives.json').write_text(
   json.dumps(r,indent=2,sort_keys=True,allow_nan=False)+'\n')
 (args.outdir/'report-lgbm-alternatives.md').write_text(render(r))
 print('PILOT_21MONTH_ACTUAL_LGBM_8_MATCHED_FITTED_MODELS_NO_PROMOTION',
  json.dumps({'fittedComparisons':r['fitCount'],'heads':list(r['heads']),
   'customerReady':False}),flush=True)
if __name__=='__main__':main()
