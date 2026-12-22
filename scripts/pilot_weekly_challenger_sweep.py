#!/usr/bin/env python3
"""Matched retrospective alternative-model and FAA-vs-TAF ablation experiments.

Never release any candidate based on this EXPOSED, 2-day April grade.
Private source/label rows stay on the workflow runner. Aggregate-only metrics
and small public feature-name explanations are emitted. Uses exact original
source fingerprints and the existing outcome-blind feature/target builder.
"""
import argparse,hashlib,json,math,time
from collections import Counter
from pathlib import Path
import numpy as np
from lightgbm import LGBMClassifier
from sklearn.ensemble import ExtraTreesClassifier
from sklearn.feature_extraction import DictVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import MaxAbsScaler
from sklearn.metrics import roc_auc_score,average_precision_score,brier_score_loss,log_loss
from sklearn.isotonic import IsotonicRegression
from pilot_weekly_multisource_challenger import (
 load,feats,safe_metric,workload,FIT_DAYS,CAL_DAY,TEST_DAYS
)
from pilot_weekly_source_outage import (OUTAGES,mask_original_source_families,
 source_outage_census,validation_only_source_fallback_audit)
HORIZONS=(360,120)  # TravelPlex two-hour decision window + earlier six-hour signal.
TARGETS=('cancel','material')
GROUPS=('STATIC','FAA_ONLY','TAF_ONLY','FAA_TAF')
ALGORITHMS=('LOGREG_L2','LOGREG_BALANCED','LGBM_REGULARIZED','EXTRA_TREES')
def require(ok,reason):
 if not ok:raise ValueError('PILOT_ALTERNATIVE_MODEL_RESEARCH_REFUSED: '+reason)
def features(record,group):
 require(group in GROUPS,'Unknown feature subset')
 r=feats(record['schedule'],record['source'],group!='STATIC')
 if group=='FAA_ONLY':
  return {k:v for k,v in r.items() if not k.startswith('src_') or k.startswith('src_faa_')}
 if group=='TAF_ONLY':
  return {k:v for k,v in r.items() if not k.startswith('src_') or k.startswith('src_taf_')}
 return r
def new_model(name):
 if name=='LOGREG_L2':return LogisticRegression(
    C=.04,max_iter=280,solver='liblinear',random_state=20261221)
 if name=='LOGREG_BALANCED':return LogisticRegression(
    C=.04,max_iter=280,solver='liblinear',class_weight='balanced',random_state=20261221)
 if name=='LGBM_REGULARIZED':return LGBMClassifier(
    n_estimators=90,learning_rate=.035,num_leaves=5,min_child_samples=120,
    reg_lambda=12,reg_alpha=1.0,max_bin=95,random_state=20261221,
    deterministic=True,force_col_wise=True,verbosity=-1,n_jobs=2)
 if name=='EXTRA_TREES':return ExtraTreesClassifier(
    n_estimators=90,min_samples_leaf=50,max_features=.75,
    random_state=20261221,n_jobs=2)
 raise ValueError('Unknown algorithm')
def matrix(train,cal,test,group):
 v=DictVectorizer(sparse=True,sort=True)
 tr=v.fit_transform([features(r,group) for r in train])
 cv=v.transform([features(r,group) for r in cal])
 te=v.transform([features(r,group) for r in test])
 require(tr.shape[1]==len(v.feature_names_) and tr.shape[1]>5,'Nonempty train-only feature scheme')
 for x in (tr,cv,te):
  require(np.isfinite(x.data).all(),'No nan/inf predictor values')
 return v,tr,cv,te
def rank_grade(all_test,pred,all_days,target):
 return {str(int(f*100))+'pct':workload(all_test,pred,all_days,TEST_DAYS,target,f) for f in (.05,.10,.20)}
def training_source_dropout(train):
 """One deterministic mask per unique fitting flight; no duplication or test labels."""
 require(all(r['date'] in FIT_DAYS for r in train),'Dropout accepts fitting dates only')
 ordinals=[r['ordinal'] for r in train]
 require(all(type(o) is int and o>=0 for o in ordinals) and len(set(ordinals))==len(ordinals),
  'Dropout requires unique original schedule ordinals')
 options=('ORIGINAL',*OUTAGES)
 counts=Counter()
 masked=[]
 for r in train:
  digest=hashlib.sha256(('travnr-fixed-training-source-dropout-v1|'+str(r['ordinal'])).encode()).digest()
  mode=options[digest[0]%len(options)]
  counts[mode]+=1
  masked.append(r if mode=='ORIGINAL' else mask_original_source_families(r,mode))
 return masked,{k:counts[k] for k in options}

def model_grade(name,group,train,cal,test,all_cal,all_test,all_days,target,*,training_dropout=False):
 require(not training_dropout or (name=='LGBM_REGULARIZED' and group=='FAA_TAF'),
  'Only predeclared joint LightGBM dropout experiment')
 train,dropout_counts=training_source_dropout(train) if training_dropout else (train,None)
 v,tr,cv,te=matrix(train,cal,test,group)
 # Fit scaler *only* on train, apply unchanged to calibration and evaluation.
 # MaxAbs preserves sparse one-hot entries. Tree models do not need scaling.
 scaler=None
 if name.startswith('LOGREG_'):
  scaler=MaxAbsScaler()
  tr=scaler.fit_transform(tr);cv=scaler.transform(cv);te=scaler.transform(te)
  al=v.transform([features(r,group) for r in all_test])
  al=scaler.transform(al)
  av=v.transform([features(r,group) for r in all_cal])
  av=scaler.transform(av)
 else:
  al=v.transform([features(r,group) for r in all_test])
  av=v.transform([features(r,group) for r in all_cal])
 ytr=np.asarray([r['labels'][target] for r in train],dtype=int)
 yval=np.asarray([r['labels'][target] for r in cal],dtype=int)
 yte=np.asarray([r['labels'][target] for r in test],dtype=int)
 require(len(ytr)>100 and set(ytr)=={0,1} and len(yval)>1 and len(yte)>1,
  'Train/val/test must be labeled and train must contain both outcomes')
 model=new_model(name);beg=time.perf_counter()
 model.fit(tr,ytr)
 seconds=time.perf_counter()-beg
 predv=model.predict_proba(cv)[:,1]
 predt=model.predict_proba(te)[:,1]
 preda=model.predict_proba(al)[:,1]
 predvall=model.predict_proba(av)[:,1]
 cal_status='UNAVAILABLE_RARE_VALIDATION_CLASS'
 adjusted=predt
 if sum(yval)>=5 and len(yval)-sum(yval)>=5:
  calmodel=IsotonicRegression(out_of_bounds='clip',y_min=0,y_max=1)
  calmodel.fit(predv,yval);adjusted=calmodel.predict(predt)
  cal_status='ISOTONIC_TRAINED_ON_VALIDATION_DATE_ONLY'
 explain=[]
 if name=='LGBM_REGULARIZED':
  gains=model.booster_.feature_importance(importance_type='gain')
  featsnames=v.feature_names_
  explain=[{'feature':featsnames[i], 'relativeGain':round(float(gains[i]/max(gains.sum(),1)),5)}
   for i in np.argsort(-gains)[:7] if gains[i]>0]
 elif name.startswith('LOGREG_'):
  coefs=np.abs(model.coef_[0]);order=np.argsort(-coefs)[:7]
  explain=[{'feature':v.feature_names_[int(i)],'absScaledCoefficient':round(float(coefs[i]),5)}
    for i in order if np.isfinite(coefs[i])]
 # PREDECLARED NO-RETRAIN SOURCE OUTAGE CHALLENGES:
 # Frozen fitted same model, same already-viewed Apr 6-7 evaluation rows,
 # same original labels, all-scheduled daily review fractions and feature encoder.
 # Missing FAA/TAF original source is explicit NULL, not a safe zero.
 source_census=source_outage_census(all_test)
 original_eval=safe_metric(yte,predt)
 ref_reviews=rank_grade(all_test,preda,all_days,target)
 outages={}
 for outage in OUTAGES:
  changed_test=[mask_original_source_families(r,outage) for r in test]
  changed_all=[mask_original_source_families(r,outage) for r in all_test]
  xt=v.transform([features(r,group) for r in changed_test])
  xa=v.transform([features(r,group) for r in changed_all])
  if scaler is not None:
   xt=scaler.transform(xt);xa=scaler.transform(xa)
  # A model cannot depend on a source family excluded by its original
  # pre-fit feature subset. Verify invariance at the *model input boundary*,
  # rather than comparing independently parallelized model predictions
  # bit-for-bit (identical inputs may produce last-bit FP differences).
  supposed_noop=(group=='STATIC' or
     group=='FAA_ONLY' and outage=='TAF_UNAVAILABLE' or
     group=='TAF_ONLY' and outage=='FAA_UNAVAILABLE')
  if supposed_noop:
   require(all(features(a,group)==features(b,group)
       for a,b in zip(test,changed_test)) and
       all(features(a,group)==features(b,group)
       for a,b in zip(all_test,changed_all)),
       'Outage of unused original source changed selected feature values')
   require(xt.shape==te.shape and xa.shape==al.shape and
       (xt!=te).nnz==0 and (xa!=al).nnz==0,
       'Outage of unused original source changed frozen encoded model inputs')
   # Since the fitted weights and exact encoded input are identical, reuse
   # the frozen original output. This avoids nondeterministic OpenMP/tree
   # accumulation making a mathematical no-op appear to be a model change.
   pts=np.array(predt,copy=True)
   pas=np.array(preda,copy=True)
  else:
   pts=np.asarray(model.predict_proba(xt)[:,1],dtype=float)
   pas=np.asarray(model.predict_proba(xa)[:,1],dtype=float)
  outage_eval=safe_metric(yte,pts)
  reviews=rank_grade(all_test,pas,all_days,target)
  delta=float(np.mean(np.abs(pts-predt)))
  outages[outage]={
   'status':'RETROSPECTIVE_FIXED_MODEL_SOURCE_OUTAGE_SENSITIVITY_ONLY',
   'sameHistoricalTestKnownRows':int(len(yte)),
   'sameHistoricalAllScheduledRows':int(len(all_test)),
   'fitOrCalibrationRepeatedForOutage':False,
   'sourceOriginalReceiverReceiptVerified':False,
   'sourceUnknownNeverAssumedSafeZero':True,
   'target':target,
   'originalTestRawBrier':original_eval['brier'],
   'outageTestRaw':outage_eval,
   'outageMinusOriginalRawBrier':outage_eval['brier']-original_eval['brier'],
   'meanAbsoluteTestScoreChange':delta,
   'fractionKnownTestScoresChanged':float(np.mean(np.abs(pts-predt)>1e-12)),
   'originalTop10pctAllScheduled':ref_reviews['10pct'],
   'outageTop10pctAllScheduled':reviews['10pct'],
   'deltaKnownCaughtAtSameDailyCapacity':reviews['10pct']['knownDisruptionsCaught']-
       ref_reviews['10pct']['knownDisruptionsCaught'],
   'deltaKnownFalseReviewsAtSameDailyCapacity':reviews['10pct']['knownFalseReviews']-
       ref_reviews['10pct']['knownFalseReviews'],
   'originalFeatureFamilyWasNotUsed':bool(supposed_noop),
   'commerciallyDeployable':False}
 return {'algorithm':name,'featureGroup':group,
  'trainingSourceDropoutCounts':dropout_counts,
  'fittedTrainRows':int(len(ytr)),'validationRows':int(len(yval)),
  'evaluationKnownRows':int(len(yte)),'evaluationAllScheduledRows':len(all_test),
  'encodedColumns':len(v.feature_names_),'fitSecondsMeasured':round(seconds,4),
  'validationRaw':safe_metric(yval,predv),
  'testRaw':original_eval,
  'testValidationIsotonic':safe_metric(yte,adjusted),
  'calibrationPolicy':cal_status,
  'reviewCapacityOnAllScheduled':ref_reviews,
  # All known and missing validation outcomes are counted in fixed Apr 5
  # slots. This is a research chooser; never read any April 6-7 labels here.
  'validationDayReview10pct':workload(all_cal,predvall,all_days,(CAL_DAY,),target,.10),
  'trainFittedExplainableFeatureNamesOnly':explain,
  'postFitCounterfactualOutageFamilyAvailability':source_census,
  'sameFrozenModelPostFitSourceOutages':outages,
  'sourceOutageExperimentNoNewFits':True,
  'actualOriginalProviderReceiveTimeQualified':False,
  'commerciallyDeployable':False}
def select_by_validation_reviews(entries):
 require(isinstance(entries,list) and bool(entries),'Research candidate choices required')
 for c in entries:
  r=c.get('validationDayReview10pct',{})
  require(all(type(r.get(k)) is int and r[k]>=0 for k in
    ('knownDisruptionsCaught','knownFalseReviews','unknownOutcomeReviews','reviewed')) and
    r['knownDisruptionsCaught']+r['knownFalseReviews']+r['unknownOutcomeReviews']==r['reviewed'],
    'Training-only validated daily review counts are required; test labels forbidden')
  require(c.get('commerciallyDeployable') is False,
    'Never select a customer deployed candidate here')
 # Fixed, retrospective research objective: maximize captured *known*
 # Apr 5 validation events at 10% daily review; prefer fewer unknown
 # reviews then lower validation Brier. No Apr 6-7 grade is consulted.
 return min(entries,key=lambda c:(
   -c['validationDayReview10pct']['knownDisruptionsCaught'],
    c['validationDayReview10pct']['unknownOutcomeReviews'],
    c['validationRaw']['brier'],c['algorithm'],c['featureGroup']))

def sweep(schedules,groups,m,original,*,horizons=HORIZONS,targets=TARGETS,
      featuresets=GROUPS,algorithms=ALGORITHMS):
 for name,opts,allowed in [('horizons',horizons,HORIZONS),
   ('targets',targets,TARGETS),('featureGroups',featuresets,GROUPS),
   ('algorithms',algorithms,ALGORITHMS)]:
  require(bool(opts) and len(set(opts))==len(opts) and
     set(opts).issubset(allowed),'Unexpected/duplicate '+name)
 require(isinstance(original,dict) and isinstance(m,dict) and
   original.get('originalDistinctBtsReportRows')==len(schedules) and
   original.get('originalJoinedPrivateSha256')==m.get('privateJoinedVectorSha256') and
   original.get('trainDates')==list(FIT_DAYS) and original.get('validationDate')==CAL_DAY
   and original.get('historicalTestDates')==list(TEST_DAYS) and
   original.get('customerReady') is False,
   'Genuine original same source/chronology baseline required')
 dates=Counter(r['flightDate'] for r in schedules)
 require(set(dates)==set((*FIT_DAYS,CAL_DAY,*TEST_DAYS)),'Seven date strata')
 out={'schema':'travnr-pilot-seven-day-alternative-model-and-source-ablation-v1',
  'role':'RETROSPECTIVE_EXPLORATORY_EXPOSED_APRIL_EVALUATION_ONLY',
  'originalBtsSha256':m['originalBtsSha256'],
  'originalPrivateJoinedSourceSha256':m['privateJoinedVectorSha256'],
  'sourceOriginalPopulation':len(schedules),'sourceFeatureColumns':26,
  'sourceOriginalReceiptTimeQualified':False,'finalPublishedScheduleIssueTimeQualified':False,
  'fitDates':list(FIT_DAYS),'calibrationDate':CAL_DAY,'evaluationDates':list(TEST_DAYS),
  'evaluationAlreadySeenDuringPriorDevelopment':True,
  'sameOriginalFlightAcrossHorizonIsNotFourIndependentFlights':True,
  'individualModelWeightsOrPerFlightOutputsUploaded':False,'customerReady':False,
  'predeclaredPostFitFAA_TAFSourceOutageScenarios':list(OUTAGES),
  'sourceOutageUsesSameOriginalModelWeightsNoRefit':True,
  'originalSourceAvailabilityNotAtCutoffVerified':True,
  'automaticModelPromotion':False,'originalTeamV2V3ModelsReplaced':False,
  'experiments':{},'selectionPolicy':'validation Brier only; evaluation only for diagnosis'}
 for horizon in horizons:
  data=groups[horizon];hour={}
  for target in targets:
   tr=[r for r in data if r['date'] in FIT_DAYS and r['labels'][target] in (0,1)]
   val=[r for r in data if r['date']==CAL_DAY and r['labels'][target] in (0,1)]
   tst=[r for r in data if r['date'] in TEST_DAYS and r['labels'][target] in (0,1)]
   allval=[r for r in data if r['date']==CAL_DAY]
   alltest=[r for r in data if r['date'] in TEST_DAYS]
   require(len(tr)>100 and len(val)>1 and len(tst)>1 and
      len(allval)==dates[CAL_DAY] and
      len(alltest)==sum(dates[d] for d in TEST_DAYS),'Same fully scheduled evaluation population')
   prior=original['outcomes'][str(horizon)][target]
   require(prior['trainKnownRows']==len(tr) and
     prior['validationKnownRows']==len(val) and
     prior['testKnownRows']==len(tst),'Identical original LightGBM denominators')
   entries=[]
   for group in featuresets:
    for algorithm in algorithms:
     entries.append(model_grade(algorithm,group,tr,val,tst,allval,alltest,dates,target))
   winner=min(entries,key=lambda x:(x['validationRaw']['brier'],x['algorithm'],x['featureGroup']))
   reviewWinner=select_by_validation_reviews(entries)
   availabilityResearch=validation_only_source_fallback_audit(entries)
   # New fixed experiment, separate from the original 64-model scoreboard.
   # Same rows, same regularization, one mask per fit row only, no model selection.
   dropout=None
   if 'FAA_TAF' in featuresets and 'LGBM_REGULARIZED' in algorithms:
    reference=next(c for c in entries if c['algorithm']=='LGBM_REGULARIZED' and c['featureGroup']=='FAA_TAF')
    candidate=model_grade('LGBM_REGULARIZED','FAA_TAF',tr,val,tst,allval,alltest,dates,target,training_dropout=True)
    def compare(b,c,br,cr):
     require(br['nominalSlots']==cr['nominalSlots'] and br['reviewed']==cr['reviewed'],
      'Dropout matched review capacity')
     return {'reference':b,'dropout':c,'deltaBrier':c['brier']-b['brier'],
      'referenceReview':br,'dropoutReview':cr,
      'deltaKnownCaught':cr['knownDisruptionsCaught']-br['knownDisruptionsCaught']}
    comparisons={'ORIGINAL':compare(reference['testRaw'],candidate['testRaw'],
     reference['reviewCapacityOnAllScheduled']['10pct'],candidate['reviewCapacityOnAllScheduled']['10pct'])}
    for mode in OUTAGES:
     a=reference['sameFrozenModelPostFitSourceOutages'][mode]
     b=candidate['sameFrozenModelPostFitSourceOutages'][mode]
     comparisons[mode]=compare(a['outageTestRaw'],b['outageTestRaw'],
      a['outageTop10pctAllScheduled'],b['outageTop10pctAllScheduled'])
    dropout={'policy':'FIXED_SHA256_ORDINAL_TRAINING_ONLY_SOURCE_DROPOUT',
     'referenceAlgorithm':'LGBM_REGULARIZED','referenceFeatureGroup':'FAA_TAF',
     'sameUniqueFitFlightCount':candidate['fittedTrainRows']==reference['fittedTrainRows'],
     'evaluationUsedForSelection':False,'evaluationAlreadyExposed':True,
     'candidate':candidate,'comparisons':comparisons,'customerReady':False}
   hour[target]={
    'labelCounts':dict(Counter('EVENT' if r['labels'][target]==1 else
       'NONEVENT' if r['labels'][target]==0 else 'UNKNOWN' for r in data)),
    'originalReferenceStaticAndAllFeatures':[
     {'name':r['model'],'testBrier':r['testUncalibrated']['brier'],
      'testRocAuc':r['testUncalibrated']['rocAuc'],
      'testAveragePrecision':r['testUncalibrated']['averagePrecision']}
      for r in prior['candidates']],
    'candidateCount':len(entries),
    'trainingSourceDropoutResearchOnly':dropout,
    'validationSelectedAvailabilityFallbackResearchOnly':availabilityResearch,
    'validationReviewerSelectionResearchOnly':{
      'algorithm':reviewWinner['algorithm'],
      'featureGroup':reviewWinner['featureGroup'],
      'validationCaught10pct':reviewWinner['validationDayReview10pct']['knownDisruptionsCaught'],
      'validationFalseReviews10pct':reviewWinner['validationDayReview10pct']['knownFalseReviews'],
      'validationUnknownReviews10pct':reviewWinner['validationDayReview10pct']['unknownOutcomeReviews'],
      'evaluationCaught10pctForDiagnosticOnly':reviewWinner['reviewCapacityOnAllScheduled']['10pct']['knownDisruptionsCaught'],
      'evaluationFalseReviews10pctForDiagnosticOnly':reviewWinner['reviewCapacityOnAllScheduled']['10pct']['knownFalseReviews'],
      'evaluationAlreadyExposed':True,
      'postHocResearchQuestionNotProspectivelyPrecommitted':True,
      'selectionUsedEvaluationOutcomes':False,
      'customerReady':False,'notPromoted':True},
    'validationOnlySelection':{'algorithm':winner['algorithm'],
      'featureGroup':winner['featureGroup'],'validationBrier':winner['validationRaw']['brier'],
      'evaluationAlreadyPreviouslySeen':True,'notPromoted':True},
    'candidates':entries
   }
  out['experiments'][str(horizon)]=hour
 return out
def render(report):
 lines=['# Pilot alternative algorithms and FAA-vs-TAF ablation: real BTS flights, exploratory only','',
  '**NOT CUSTOMER READY.** These April 6–7 outcomes were previously examined by the team; selection is made on April 5 only, but this exposed historical grade cannot certify a winning model. Original airline schedule issue and provider receipt time remain unverified.',
  '','## Exactly what was compared','',
  'Official original BTS selected first 7 days of April 2026, three airports, one original flight per row.',
  'Fit Apr 1–4, calibration/model comparison Apr 5, exploratory evaluation Apr 6–7; 26 outcome-blind FAA/issued-TAF proxy fields; source subsets static/FAA-only/TAF-only/both.',
  '','Algorithms: L2 logistic regression, class-balanced logistic regression, conservative regularized LightGBM, and large-leaf ExtraTrees. Four feature groups × four algorithms × two targets × T−6/T−2 horizons. All candidate scores come from actual fits; archived original team v2/v3 weights are not touched.',
  '','| Horizon | Target | Feature group | Algorithm | Train | Evaluation | AUC | Avg precision | Raw Brier | Isotonic Brier | Caught at top 10% | False at top 10% |',
  '|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|']
 def fmt(x):return 'n/a' if x is None else f'{x:.4f}'
 for h,section in report['experiments'].items():
  for target,detail in section.items():
   for x in detail['candidates']:
    ten=x['reviewCapacityOnAllScheduled']['10pct']
    lines.append(f"| {int(h)/60:g}h | {target} | {x['featureGroup']} | {x['algorithm']} | {x['fittedTrainRows']} | {x['evaluationKnownRows']} | {fmt(x['testRaw']['rocAuc'])} | {fmt(x['testRaw']['averagePrecision'])} | {fmt(x['testRaw']['brier'])} | {fmt(x['testValidationIsotonic']['brier'])} | {ten['knownDisruptionsCaught']} | {ten['knownFalseReviews']} |")
 lines+=['','## Additional measured experiment: one-day validation reviewer capacity versus validation Brier',
   '',
   '**Post-hoc research question, not a clean release test.** Each selector sees only Apr 5 training-calibration labels and the same all-scheduled 10% advisor capacity. Brier chooses the smallest validation squared probability error. Review selector chooses the largest count of known disruptions captured at Apr 5 top-10% daily slots; tie by fewer unknown reviews then validation Brier. April 6-7 was previously exposed, so its results diagnose objective mismatch rather than certify a new selection rule.',
   '',
   '| Horizon | Target | Validation Brier chosen | Brier-choice test hits / false reviews | Validation review chosen | Review-choice test hits / false reviews |',
   '|---|---|---|---:|---|---:|']
 for h,section in report['experiments'].items():
  for target,detail in section.items():
   v=detail['validationOnlySelection'];r=detail['validationReviewerSelectionResearchOnly']
   b=next(x for x in detail['candidates'] if x['algorithm']==v['algorithm'] and x['featureGroup']==v['featureGroup'])
   ten=b['reviewCapacityOnAllScheduled']['10pct']
   lines.append('| T−'+str(int(h)//60)+'h | '+target+' | '+v['algorithm']+'/'+v['featureGroup']+
     ' | '+str(ten['knownDisruptionsCaught'])+' / '+str(ten['knownFalseReviews'])+
     ' | '+r['algorithm']+'/'+r['featureGroup']+' | '+
     str(r['evaluationCaught10pctForDiagnosticOnly'])+' / '+str(r['evaluationFalseReviews10pctForDiagnosticOnly'])+' |')
 lines.extend(['',
   '## Actual postfit original FAA / IEM TAF outages: fixed matched source, no extra fits',
   '',
   'For each of the 64 original fitted model variants, we set all FAA, all TAF, or',
   'both original source feature families to explicit NULL *after fitting*, retaining',
   'the same trained weights, train-only encoder, source-backed historical test',
   'flights, known labels and all-scheduled top-10% daily review slots.',
   'This is a retrospective stress test on already-exposed April 6–7, NOT proof',
   'that these original inputs were legitimately received at T−2/T−6.',
   '',
   '| Horizon | Target | Group | Algorithm | Original Brier | FAA-missing ΔBrier | TAF-missing ΔBrier | Both-missing ΔBrier | Both-missing Δ top-10% events |',
   '|---|---|---|---|---:|---:|---:|---:|---:|'])
 for h,section in report['experiments'].items():
  for target,detail in section.items():
   for c in detail['candidates']:
    x=c['sameFrozenModelPostFitSourceOutages']
    fmt=lambda v:f"{v:+.6f}"
    lines.append('| T−'+str(int(h)//60)+'h | '+target+' | '+c['featureGroup']+
      ' | '+c['algorithm']+' | '+f"{c['testRaw']['brier']:.6f}"+' | '+
      fmt(x['FAA_UNAVAILABLE']['outageMinusOriginalRawBrier'])+' | '+
      fmt(x['TAF_UNAVAILABLE']['outageMinusOriginalRawBrier'])+' | '+
      fmt(x['BOTH_UNAVAILABLE']['outageMinusOriginalRawBrier'])+' | '+
      str(x['BOTH_UNAVAILABLE']['deltaKnownCaughtAtSameDailyCapacity'])+' |')
 lines.extend(['',
 '## Counterfactual outages for the April 5 validation-only Brier chooser',
 '',
 'The *same* one-day validation Brier chooser from the existing 64 fitted',
 'experiments selects a single candidate for each target/horizon; this',
 'table compares its unchanged original model to source-outage scores',
 'on Apr 6–7. No outage scenario or evaluation label affects selection.',
 '',
 '| Horizon | Target | Frozen validation-only chooser | Original test Brier | Both original source families absent: Brier | Δ known top-10% catches |',
 '|---|---|---|---:|---:|---:|'])
 for h,section in report['experiments'].items():
  for target,detail in section.items():
   selection=detail['validationOnlySelection']
   chosen=next(c for c in detail['candidates']
     if c['algorithm']==selection['algorithm'] and
        c['featureGroup']==selection['featureGroup'])
   r=chosen['sameFrozenModelPostFitSourceOutages']['BOTH_UNAVAILABLE']
   lines.append('| T−'+str(int(h)//60)+'h | '+target+' | '+
     chosen['algorithm']+' / '+chosen['featureGroup']+' | '+
     f"{chosen['testRaw']['brier']:.6f}"+' | '+
     f"{r['outageTestRaw']['brier']:.6f}"+' | '+
     str(r['deltaKnownCaughtAtSameDailyCapacity'])+' |')


 lines.extend(['',
   '## April 5 validation-only, source-compatible previously fitted fallback: research audit',
   '',
   'The model identity in each FAA/TAF outage is chosen exclusively by Apr 5',
   'validation Brier among fitted candidates that need no unavailable source.',
   'It is NOT a decision to deploy, and April 6-7 outcomes were exposed before',
   'this fallback hypothesis. The same all-scheduled 10% review slots compare',
   'the source-compatible fitted fallback to a masked frozen original champion.',
   'No train/refit, airline timetable receipt, source rights, or traveler data.',
   '',
   '| Horizon | Target | Outage | Validation-selected fallback | Fallback Brier | Masked original Brier | Known catches fallback / masked | Known false reviews fallback / masked |',
   '|---|---|---|---|---:|---:|---:|---:|'])
 for h,section in report['experiments'].items():
  for target,detail in section.items():
   audit=detail['validationSelectedAvailabilityFallbackResearchOnly']
   for outage,s in audit['scenarios'].items():
    lines.append('| T−'+str(int(h)//60)+'h | '+target+' | '+outage+
      ' | '+s['chosenAlgorithm']+'/'+s['chosenFeatureGroup']+
      ' | '+f"{s['fallbackTestRawBrier']:.6f}"+
      ' | '+f"{s['frozenChampionOutageTestRawBrier']:.6f}"+
      ' | '+str(s['fallbackKnownCaught'])+' / '+str(s['championOutageKnownCaught'])+
      ' | '+str(s['fallbackKnownFalseReviews'])+' / '+str(s['championOutageKnownFalseReviews'])+' |')
 lines.extend(['','The fallback choice is validation-only, but the observed comparative',
 'grade is a previously exposed two-day retrospective diagnostic. Neither a',
 'source-specific switch nor abstention policy is customer-qualified.'])

 lines.extend(['','A smaller Brier under source outage is not evidence the source was',
 'harmful in general; source proxy availability, finite sample variance and',
 'pre-existing model training dependence can all confound this one-week diagnostic.',
 'All test days were previously exposed and no candidate is auto-promoted.'])

 lines.extend(['','## Fixed training-only source dropout experiment','','One new joint LightGBM fit per horizon/target; same unique fitting flights, same hyperparameters, no duplication. A fixed ordinal SHA assigns original, FAA missing, TAF missing or both missing. April 6–7 remains exposed.','', '| Horizon | Target | Evaluation source state | Original-fit Brier | Dropout-fit Brier | Original / dropout known catches |','|---|---|---|---:|---:|---:|'])
 for h,section in report['experiments'].items():
  for target,detail in section.items():
   experiment=detail.get('trainingSourceDropoutResearchOnly')
   if experiment:
    for mode,c in experiment['comparisons'].items():
     lines.append(f"| T−{int(h)//60}h | {target} | {mode} | {c['reference']['brier']:.6f} | {c['dropout']['brier']:.6f} | {c['referenceReview']['knownDisruptionsCaught']} / {c['dropoutReview']['knownDisruptionsCaught']} |")
 lines.extend(['','## How to read the output','','The '+
  '**validationOnlySelection** fields designate the smallest validation-day Brier, **not** the largest observed evaluation-day AUC. We report all 64 candidates to avoid cherry-picking a favorable result. Testing many alternatives on a historically exposed two-day period increases the chance of a spurious winner. More seasons, independent later dates and real prediction-time source receipts are needed. No selected model is promoted or added to the customer website.',
  '',f"Original source cohort: {report['sourceOriginalPopulation']:,} flights; no private rows or saved model weights uploaded."])
 return '\n'.join(lines)+'\n'
def main():
 p=argparse.ArgumentParser()
 for arg in ('private-schedules','private-labeled','label-manifest','original-grade','aggregate-json','aggregate-md'):
  p.add_argument('--'+arg,type=Path,required=True)
 a=p.parse_args()
 require(a.aggregate_json.parent.is_dir() and a.aggregate_md.parent.is_dir()
  and not a.aggregate_json.exists() and not a.aggregate_md.exists(),
  'New aggregate only outputs')
 s,groups,m=load(a.private_schedules,a.private_labeled,a.label_manifest)
 original=json.loads(a.original_grade.read_text())
 report=sweep(s,groups,m,original)
 a.aggregate_json.write_text(json.dumps(report,indent=2,sort_keys=True,allow_nan=False)+'\n')
 a.aggregate_md.write_text(render(report))
 print('PILOT_REAL_64_MODEL_VARIANTS_4_FEATURE_SETS_2_HORIZONS',json.dumps({
  'originalFlights':len(s),
  'candidateFits':sum(len(t['candidates']) for sec in report['experiments'].values() for t in sec.values()),
  'additionalSourceDropoutFits':sum(t['trainingSourceDropoutResearchOnly'] is not None for sec in report['experiments'].values() for t in sec.values()),
  'customerReady':False,'noModelPromoted':True}))
if __name__=='__main__':main()
