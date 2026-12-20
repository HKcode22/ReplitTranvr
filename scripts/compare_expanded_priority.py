#!/usr/bin/env python3
"""Matched old 2m vs additional 2024 Sep-Dec fit; April24/Jul-Oct26 absent.
Experimental research-only CBMs. Different calibration choices remain visible.
"""
import argparse,hashlib,json,os
from pathlib import Path
import numpy as np
import pandas as pd
from catboost import CatBoostClassifier
from scipy.special import expit,logit
from compare_large_priority import FIELDS,HEADS,MONTHS as OLD_MONTHS,rate_features
from compare_family_catboost import metrics,calibrate,paired_day_ci
from review_budget import evaluate_review_budget
from schedule_bank_features import train_only_schedule_bank
from schedule_network_features import train_only_schedule_network
from schedule_holiday_features import lookup as public_holiday_features
from early_calibration_selection import choose_early_calibration
from frozen_schedule_bundle import freeze_bundle,materialize,write_bundle

EXTRA=('2024-09','2024-10','2024-11','2024-12')
MONTHS=sorted([*OLD_MONTHS,*EXTRA])
ORIGINAL='15776940159adfbd49e8b3b8c7e70b18c58ec111'
def require(ok,reason):
 if not ok:raise ValueError('EXPANDED_PRIORITY_REFUSED: '+reason)
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def role(m):return ('history' if m<='2024-03' else 'train' if m<='2025-12'
                    else 'calibration' if m<='2026-03' else 'comparison')
def load(cohort,old):
 m=json.loads((cohort/'manifest.json').read_text())
 require(m['status']=='PILOT_EXPANDED_2024_SEASON_MATERIAL_CANCEL_RESEARCH_ONLY'
  and m['months']==MONTHS and m['addedTrainMonths']==list(EXTRA)
  and m['capPerMonth']==95238 and m['codeSha']==os.environ.get('GITHUB_SHA')
  and m['holdoutExported'] is False and m['protectedApril2024Excluded'] is True
  and m['julyOctober2026Excluded'] is True
  and m['customerReady'] is False and m['promotionAllowed'] is False,'scope and code SHA')
 require(old['source']['codeSha']==ORIGINAL and old['source']['months']==OLD_MONTHS
  and old['holdoutEvaluated'] is False and old['customerReady'] is False
  and old['promotionAllowed'] is False,'old exact source scope')
 old_sources={r['month']:r for r in old['source']['sources']}
 frames=[]
 for record in m['sources']:
  mo=record['month'];path=cohort/record['filename']
  require(record['role']==role(mo) and record['sampledRows']<=95238,
    'role or source size '+mo)
  f=pd.read_csv(path,dtype={k:str for k in ['split','date','identity',*FIELDS]},keep_default_na=False)
  require(list(f.columns)==['split','date','identity',*FIELDS,*HEADS] and
   len(f)==record['sampledRows'] and
   f.date.str.startswith(mo+'-').all() and f.split.eq(role(mo)).all()
   and f.identity.str.fullmatch('[0-9a-f]{64}').all() and not f.identity.duplicated().any(),
   'source schema/identity '+mo)
  if mo in old_sources:
   o=old_sources[mo]
   require(record['sha256']==o['sha256'] and
    record['sampledRows']==o['sampledRows'] and
    record['rawRows']==o['rawRows'],'old source SHA/sample mismatch '+mo)
  for head in HEADS:
   require(f[head].astype(str).isin(['','0','1']).all(),'unknown outcome representation')
   f[head]=pd.to_numeric(f[head],errors='coerce').astype('float32')
  frames.append(f)
 df=pd.concat(frames,ignore_index=True)
 require(not df.identity.duplicated().any() and df.groupby('split').size().to_dict()==m['parts'],
  'cohort partition or duplicate identity')
 for k in ['history','calibration','comparison']:
  require(m['parts'][k]==old['source']['parts'][k],'historical/calibration/development cohort mismatch '+k)
 require(m['parts']['train']==old['source']['parts']['train']+95238*4,
  'extra season train population mismatch')
 return df,m
def fixed_calibration(raw,shift):
 p=np.clip(np.asarray(raw,dtype=float),1e-6,1-1e-6)
 return expit(logit(p)+shift)
def evaluate(cohort,prior,out):
 df,manifest=load(cohort,prior)
 reference=df.loc[df.split=='history']
 frame=df.loc[df.split!='history'].reset_index(drop=True)
 bank=train_only_schedule_bank(frame.loc[frame.split=='train',['date',*FIELDS]],frame[['date',*FIELDS]])
 network=train_only_schedule_network(frame.loc[frame.split=='train',['date',*FIELDS]],frame[['date',*FIELDS]])
 holidays=public_holiday_features(frame[['date',*FIELDS]])
 result={'status':'PILOT_EXPANDED_2024_TRAIN_SEASON_MATCHED_RESEARCH_NO_PROMOTION',
  'originalRun':50572726947,'originalCodeSha':ORIGINAL,
  'newCodeSha':os.environ['GITHUB_SHA'],'source':manifest,
  'addedTrainingMonths':list(EXTRA),'oldTrainRows':prior['source']['parts']['train'],
  'expandedTrainRows':manifest['parts']['train'],
  'originalCbmsShaVerified':True,'holdoutEvaluated':False,
  'april2024Protected':True,'julyOctober2026Excluded':True,
  'customerReady':False,'promotionAllowed':False,'asOfQualified':False,
  'heads':{},'notes':['Extra season selection is predeclared; 2026 Apr-Jun is already exposed development',
  'Historical reference rate uses 2024 Q1 and assumed archive-publication lag, not authenticated issue clocks',
  'Changes to raw versus calibrated Brier do not establish future capability',
  'All old and new scores evaluated on identical 2026 Apr-Jun flight identities'] }
 for head in HEADS:
  history,_=rate_features(reference,frame,head)
  m={split:(frame.split==split)&frame[head].notna()
   for split in ('train','calibration','comparison')}
  y={split:frame.loc[mask,head].to_numpy(dtype=np.int8) for split,mask in m.items()}
  # The old model used 2025 only; its validation population must be identical.
  for split in ('calibration','comparison'):
   require(len(y[split])==prior['heads'][head]['knownRows'][split] and
    int(y[split].sum())==prior['heads'][head]['events'][split],
    head+' prior target denominator mismatch '+split)
  train2025=m['train']&frame.date.str.startswith('2025-')
  require(int(train2025.sum())==prior['heads'][head]['knownRows']['train'],
    'original 2025 target eligibility mismatch')
  require(int(frame.loc[train2025,head].sum())==prior['heads'][head]['events']['train'],
    'original 2025 target event count mismatch')
  require(0<y['train'].sum()<len(y['train']),'new classes missing')
  columns=prior['heads'][head]['variants']['frozen_history']['featureColumns']
  require(columns==list(history.columns),'changed feature schema')
  oldpath=out.parent/'original'/(head+'-frozen_history.cbm')
  oldmeta=prior['heads'][head]['variants']['frozen_history']
  require(oldpath.is_file() and not oldpath.is_symlink() and sha(oldpath)==oldmeta['modelSha256'],
    head+' old trained model SHA mismatch')
  old=CatBoostClassifier();old.load_model(str(oldpath))
  require(old.feature_names_==columns,'old model feature names incompatible')
  oldraw=old.predict_proba(history.loc[m['comparison'],columns])[:,1]
  oldcal=fixed_calibration(oldraw,oldmeta['calibrationIntercept'])
  olddev=metrics(y['comparison'],oldraw)
  oldadjusted=metrics(y['comparison'],oldcal)
  require(abs(olddev['brier']-oldmeta['raw']['brier'])<1e-8 and
    abs(oldadjusted['brier']-oldmeta['calibrated']['brier'])<1e-8,
    head+' unmatched original frozen research performance')
  # Same model family/hyperparameters; only add four earlier service months.
  model=CatBoostClassifier(iterations=300,depth=6,learning_rate=.06,
   l2_leaf_reg=8,loss_function='Logloss',thread_count=2,random_seed=20261219,
   verbose=False,allow_writing_files=False)
  model.fit(history.loc[m['train'],columns],y['train'],cat_features=list(FIELDS))
  newcal=model.predict_proba(history.loc[m['calibration'],columns])[:,1]
  newraw=model.predict_proba(history.loc[m['comparison'],columns])[:,1]
  newadjusted,newshift=calibrate(newcal,y['calibration'],newraw)
  # Independent static schedule exposure / calendar ablation, with the same
  # source, per-family eligible rows, previous model, fixed tree parameters.
  augmented=pd.concat([history,bank],axis=1)
  bankmodel=CatBoostClassifier(iterations=300,depth=6,learning_rate=.06,
   l2_leaf_reg=8,loss_function='Logloss',thread_count=2,random_seed=20261219,
   verbose=False,allow_writing_files=False)
  bankmodel.fit(augmented.loc[m['train']],y['train'],cat_features=list(FIELDS))
  bankraw=bankmodel.predict_proba(augmented.loc[m['comparison']])[:,1]
  bankcal=bankmodel.predict_proba(augmented.loc[m['calibration']])[:,1]
  bankadjusted,bankshift=calibrate(bankcal,y['calibration'],bankraw)
  bankpath=out/(head+'-expanded-schedule-bank.cbm')
  bankmodel.save_model(str(bankpath))
  bankreloaded=CatBoostClassifier();bankreloaded.load_model(str(bankpath))
  require(bankreloaded.feature_names_==list(augmented.columns) and
    np.allclose(bankraw,bankreloaded.predict_proba(augmented.loc[m['comparison']])[:,1],
     rtol=0,atol=1e-10),'bank model serialization/readback failed')
  # Topology and route concentration from EARLIER training schedules only;
  # compare independently against the same bank-augmented cohort.
  network_columns=pd.concat([augmented,network],axis=1)
  netmodel=CatBoostClassifier(iterations=300,depth=6,learning_rate=.06,
   l2_leaf_reg=8,loss_function='Logloss',thread_count=2,random_seed=20261219,
   verbose=False,allow_writing_files=False)
  netmodel.fit(network_columns.loc[m['train']],y['train'],cat_features=list(FIELDS))
  netraw=netmodel.predict_proba(network_columns.loc[m['comparison']])[:,1]
  netcal=netmodel.predict_proba(network_columns.loc[m['calibration']])[:,1]
  netadjusted,netshift=calibrate(netcal,y['calibration'],netraw)
  netpath=out/(head+'-expanded-schedule-network.cbm')
  netmodel.save_model(str(netpath))
  loaded=CatBoostClassifier();loaded.load_model(str(netpath))
  require(loaded.feature_names_==list(network_columns.columns) and
    np.allclose(netraw,loaded.predict_proba(network_columns.loc[m['comparison']])[:,1],
     rtol=0,atol=1e-10),'network CBM immutable scoring parity failed')
  # Entirely public, advance-known USA calendar. No outcome, operating
  # assignment, revised forecast or retained future flight membership.
  holiday_columns=pd.concat([network_columns,holidays],axis=1)
  holidaymodel=CatBoostClassifier(iterations=300,depth=6,learning_rate=.06,
   l2_leaf_reg=8,loss_function='Logloss',thread_count=2,random_seed=20261219,
   verbose=False,allow_writing_files=False)
  holidaymodel.fit(holiday_columns.loc[m['train']],y['train'],cat_features=list(FIELDS))
  holidayraw=holidaymodel.predict_proba(holiday_columns.loc[m['comparison']])[:,1]
  holidaycal=holidaymodel.predict_proba(holiday_columns.loc[m['calibration']])[:,1]
  holidayadjusted,holidayshift=calibrate(holidaycal,y['calibration'],holidayraw)
  holidaypath=out/(head+'-expanded-holiday.cbm')
  holidaymodel.save_model(str(holidaypath))
  hreload=CatBoostClassifier();hreload.load_model(str(holidaypath))
  require(hreload.feature_names_==list(holiday_columns.columns) and
    np.allclose(holidayraw,hreload.predict_proba(holiday_columns.loc[m['comparison']])[:,1],
     rtol=0,atol=1e-10),'holiday model immutable scoring readback failed')
  importances=holidaymodel.get_feature_importance()
  importance=sorted(
   [{'feature':str(k),'predictionFitImportance':float(v)}
    for k,v in zip(holiday_columns.columns,importances)],
   key=lambda x:(-x['predictionFitImportance'],x['feature']))[:15]
  newpath=out/(head+'-expanded-frozen-history.cbm')
  model.save_model(str(newpath))
  other=CatBoostClassifier();other.load_model(str(newpath))
  require(np.allclose(newraw,other.predict_proba(history.loc[m['comparison'],columns])[:,1],atol=1e-10,rtol=0),
    head+' reloaded CBM predict parity failed')
  before=metrics(y['comparison'],oldraw)
  after=metrics(y['comparison'],newraw)
  dev_dates=frame.loc[m['comparison'],'date'].to_numpy()
  janfeb=m['calibration'] & frame.date.str.slice(0,7).isin(['2026-01','2026-02'])
  march=m['calibration'] & frame.date.str.slice(0,7).eq('2026-03')
  require(int(janfeb.sum())>100 and int(march.sum())>100 and
    int(janfeb.sum()+march.sum())==len(y['calibration']),
    head+' month-separated calibration coverage mismatch')
  janfeb_y=frame.loc[janfeb,head].to_numpy(dtype=np.int8)
  march_y=frame.loc[march,head].to_numpy(dtype=np.int8)
  def prior_frozen_choice(fitted,feature_table,predictions):
   learned=choose_early_calibration(
    fitted.predict_proba(feature_table.loc[janfeb])[:,1],janfeb_y,
    fitted.predict_proba(feature_table.loc[march])[:,1],march_y,predictions)
   selected=learned.pop('aprilJuneSelectedScores')
   untouched=learned.pop('aprilJuneRawScores')
   require(np.allclose(untouched,predictions,rtol=0,atol=1e-12),
    head+' early calendar must not change matched original score')
   learned['exposedDevelopmentSelected']=metrics(y['comparison'],selected)
   learned['exposedDevelopmentMinusRawBrier']=(learned[
    'exposedDevelopmentSelected']['brier']-metrics(y['comparison'],predictions)['brier'])
   learned['exposedDevelopmentSelectedMinusRawPairedDate']=paired_day_ci(
    dev_dates,y['comparison'],predictions,selected)
   learned['developmentOutcomesUsedForMethodChoice']=False
   learned['prospectiveIndependentValidation']=False
   learned['modelNotPromoted']=True
   return learned
  # Aggregate-only portable scientific handoff: no PNR, flight identity,
  # outcome rows or unsafe pickle. Verify independent one-row materialization
  # against the exact already-fitted per-flight feature vectors before saving.
  frozen=freeze_bundle(reference,frame.loc[frame.split=='train'],head,manifest)
  portable={name:(fitted,features,variant) for name,fitted,features,variant in [
   ('original_frozen_history',old,history,'history'),
   ('expanded_history',model,history,'history'),
   ('expanded_schedule_bank',bankmodel,augmented,'bank'),
   ('expanded_schedule_network',netmodel,network_columns,'network'),
   ('expanded_holiday_calendar',holidaymodel,holiday_columns,'holiday')]}
  inspected=frame.index[m['comparison']][::max(1,int(m['comparison'].sum())//31)][:31]
  require(len(inspected)>=30,head+' portable comparison population too small')
  checkedPortability={}
  for name,(fitted,features,variant) in portable.items():
   deltas=[]
   for i in inspected:
    schedule=frame.loc[i,['date',*FIELDS]].to_dict()
    independent=materialize(frozen,schedule,variant)
    referenceFeatures=features.loc[[i]].reset_index(drop=True)
    require(list(independent.columns)==list(referenceFeatures.columns),
     head+' '+name+' materialization feature order mismatch')
    for key in FIELDS:
     require(str(independent.loc[0,key])==str(referenceFeatures.loc[0,key]),
      head+' '+name+' original static schedule value mismatch')
    calc=independent.iloc[0,len(FIELDS):].to_numpy(dtype=float)
    want=referenceFeatures.iloc[0,len(FIELDS):].to_numpy(dtype=float)
    require(np.allclose(calc,want,atol=1e-6,rtol=1e-6),
     head+' '+name+' frozen aggregate features do not reproduce fit-time features')
    actual=float(fitted.predict_proba(independent)[:,1][0])
    expected=float(fitted.predict_proba(referenceFeatures)[:,1][0])
    require(abs(actual-expected)<=1e-10,
     head+' '+name+' immutable CBM single-row score parity failed')
    deltas.append(abs(actual-expected))
   checkedPortability[name]={
    'sameSourceScoredRows':len(deltas),'maxScoreAbsDifference':max(deltas),
    'sameFeatureOrder':True,'sameCbms':True,
    'researchOnly':True,'customerReady':False}
  frozenPath=out/(head+'-frozen-feature-bundle.json')
  bundleDigest=write_bundle(frozenPath,frozen)
  early_select={
   'original_frozen_history':prior_frozen_choice(old,history,oldraw),
   'expanded_history':prior_frozen_choice(model,history,newraw),
   'expanded_schedule_bank':prior_frozen_choice(bankmodel,augmented,bankraw),
   'expanded_schedule_network':prior_frozen_choice(netmodel,network_columns,netraw),
   'expanded_holiday_calendar':prior_frozen_choice(holidaymodel,holiday_columns,holidayraw)
  }
  reviews=evaluate_review_budget(dev_dates,y['comparison'],
   {'original_raw':oldraw,'expanded_raw':newraw,
    'original_intercept':oldcal,'expanded_intercept':newadjusted,
    'expanded_bank_raw':bankraw,'expanded_network_raw':netraw,
    'expanded_holiday_raw':holidayraw})
  result['heads'][head]={'trainRows':len(y['train']),
   'trainEvents':int(y['train'].sum()),'calibrationRows':len(y['calibration']),
   'calibrationEvents':int(y['calibration'].sum()),
   'developmentRows':len(y['comparison']),'developmentEvents':int(y['comparison'].sum()),
   'sourceMatchedOriginalCbmsSha256':oldmeta['modelSha256'],
   'expandedCbmsSha256':sha(newpath),
   'bankModelSha256':sha(bankpath),
   'networkModelSha256':sha(netpath),
   'holidayModelSha256':sha(holidaypath),
   'holidayFeatureColumns':list(holidays.columns),
   'holidayFeaturesLabelIndependent':True,
   'expandedHolidayRaw':metrics(y['comparison'],holidayraw),
   'expandedHolidayJanMarCalibrated':metrics(y['comparison'],holidayadjusted),
   'expandedHolidayIntercept':holidayshift,
   'holidayMinusNetworkRawBrier':metrics(y['comparison'],holidayraw)['brier']-
       metrics(y['comparison'],netraw)['brier'],
   'holidayMinusNetworkRawPairedDate':paired_day_ci(dev_dates,y['comparison'],netraw,holidayraw),
   'holidayTrainOnlyTopFifteenModelImportance':importance,
   'networkTrainOnlyRows':int(frame.split.eq('train').sum()),
   'networkFeatureColumns':list(network.columns),
   'networkReadsOutcomeLabels':False,
   'expandedNetworkRaw':metrics(y['comparison'],netraw),
   'expandedNetworkJanMarCalibrated':metrics(y['comparison'],netadjusted),
   'expandedNetworkIntercept':netshift,
   'networkMinusBankRawBrier':metrics(y['comparison'],netraw)['brier']-
       metrics(y['comparison'],bankraw)['brier'],
   'networkMinusBankRawPairedDate':paired_day_ci(dev_dates,y['comparison'],bankraw,netraw),
   'bankTrainOnlyRows':int(frame.split.eq('train').sum()),
   'bankFeatureColumns':list(bank.columns),
   'bankReadsOutcomeLabels':False,
   'expandedBankRaw':metrics(y['comparison'],bankraw),
   'expandedBankJanMarCalibrated':metrics(y['comparison'],bankadjusted),
   'expandedBankIntercept':bankshift,
   'bankMinusExpandedRawBrier':metrics(y['comparison'],bankraw)['brier']-
       metrics(y['comparison'],newraw)['brier'],
   'bankMinusExpandedRawPairedDate':paired_day_ci(
       frame.loc[m['comparison'],'date'].to_numpy(),y['comparison'],newraw,bankraw),
   'oldRaw':before,'oldJanMarCalibrated':oldadjusted,
   'expandedRaw':after,'expandedJanMarCalibrated':metrics(y['comparison'],newadjusted),
   'expandedIntercept':newshift,
   'expandedRawMinusOriginalRawBrier':after['brier']-before['brier'],
   'expandedRawMinusOldCalibratedBrier':after['brier']-oldadjusted['brier'],
   'pairedDateUncertainty':paired_day_ci(dev_dates,y['comparison'],oldraw,newraw),
   'reviewBudget':reviews,
   'researchPortableBundleSha256':bundleDigest,
   'researchPortableBundleFile':frozenPath.name,
   'researchPortableFeatureParity':checkedPortability,
   'frozenEarlyCalibrationMethodSelections':early_select,
   'calibrationChoiceNotBasedOnAprJunLabels':True,
   'modelTrainingOnlyEarlierSeasons':True,
   'noCustomerPromotion':True}
  print('EXPANDED_SOURCE_MATCHED_HEAD',head,json.dumps({
   'originalRawBrier':before['brier'],'expandedRawBrier':after['brier'],
   'originalCalibratedBrier':oldadjusted['brier'],
   'expandedCalibratedBrier':result['heads'][head]['expandedJanMarCalibrated']['brier'],
   'originalAUC':before['rocAuc'],'expandedAUC':after['rocAuc'],
   'bankBrier':result['heads'][head]['expandedBankRaw']['brier'],
   'networkBrier':result['heads'][head]['expandedNetworkRaw']['brier'],
   'holidayBrier':result['heads'][head]['expandedHolidayRaw']['brier'],
   'earlyMethodChoices':{k:v['methodSelectedByMarchBrier']
     for k,v in early_select.items()},
   'earlySelectedBrier':{k:v['exposedDevelopmentSelected']['brier']
     for k,v in early_select.items()},
   'comparisonRows':len(y['comparison']),
   'pairedInterval':result['heads'][head]['pairedDateUncertainty']['interval95'],
   'customerReady':False}),flush=True)
 (out/'report.json').write_text(json.dumps(result,indent=2)+'\n')
 print('EXPANDED_2024_SEASON_TRAIN_MATCHED_RESEARCH_COMPLETE_NO_PROMOTION',flush=True)
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('cohort',type=Path)
 a.add_argument('prior_report',type=Path);a.add_argument('out',type=Path)
 x=a.parse_args();x.out.mkdir(parents=True,exist_ok=False)
 original=json.loads(x.prior_report.read_text())
 evaluate(x.cohort,original,x.out)
