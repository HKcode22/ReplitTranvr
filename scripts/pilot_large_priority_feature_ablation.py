#!/usr/bin/env python3
"""Actual 21-month *feature* ablation, not a new provider, live scoring or model release.

Outcome-blind schedule/calendar/bank features are audited BEFORE new fitting.
2024 Jan-Mar source rows are older than 2025 train and 2026 comparison; public
holiday proximity is derivable from a schedule date. Original BTS schedules may
be revised after cutoff: this retrospective experiment does not certify T-2.
"""
import argparse,gc,hashlib,json,os,time
from pathlib import Path
import numpy as np
import pandas as pd
from compare_large_priority import load,rate_features,FIELDS,HEADS
from compare_family_catboost import metrics,calibrate,paired_day_ci
from review_budget import evaluate_review_budget
from schedule_holiday_features import lookup as holiday
from pilot_large_priority_lgbm import fit_categories,encoded,new_model
INPUT=('date',*FIELDS)
GROUPS={
 'CALENDAR':('calendar','static'),
 'CALENDAR_BANK':('calendar','bank','static'),
 'CALENDAR_HIST':('calendar','history','static'),
 'CALENDAR_HIST_BANK':('calendar','history','bank','static')}
BANK_KEYS=(('origin',),('dest',),('carrier',),('route',),
 ('origin','hour'),('origin','dow','hourbin'),('dest','hour'),
 ('carrier','origin'),('carrier','route'),('carrier','origin','hour'))
def require(ok,why):
 if not ok:raise ValueError('PILOT_21MONTH_FEATURES_REFUSED: '+why)
def schedule_input(frame):
 require(isinstance(frame,pd.DataFrame) and set(frame.columns)==set(INPUT),
  'Precisely date and nine schedule predictors required: NO labels, postflight or peers')
 source=frame.loc[:,list(INPUT)].reset_index(drop=True).copy()
 require(not source.isna().any().any(),'Missing mandatory schedule predictor')
 dates=pd.to_datetime(source.date,format='%Y-%m-%d',errors='coerce')
 require(dates.notna().all() and source.date.eq(dates.dt.strftime('%Y-%m-%d')).all(),
  'Invalid service-date tokens')
 require(source.route.eq(source.origin+'-'+source.dest).all(),'Route mismatch')
 for k,lo,hi in [('month',1,12),('dow',0,6),('hour',0,23),('hourbin',0,5)]:
  a=pd.to_numeric(source[k],errors='coerce')
  require(a.notna().all() and a.between(lo,hi).all(),'Invalid '+k)
 require(pd.to_numeric(source.month).eq(dates.dt.month).all(),'Month differs from calendar')
 require(pd.to_numeric(source.dow).eq((dates.dt.dayofweek+1)%7).all(),
  'BTS source uses Sunday=0, not pandas Monday=0')
 return source,dates
def bank_from_earlier_schedules(ref,frame):
 reference,rdates=schedule_input(ref)
 target,dates=schedule_input(frame)
 require(rdates.min()>=pd.Timestamp('2024-01-01') and
  rdates.max()<=pd.Timestamp('2024-03-31') and
  dates.min()>=pd.Timestamp('2025-01-01') and
  dates.max()<=pd.Timestamp('2026-06-30') and
  rdates.max()<dates.min(),
  'Prior source must be 2024 Jan-Mar and strictly before every 2025/26 target date')
 out=pd.DataFrame(index=frame.index)
 counts={}
 for keys in BANK_KEYS:
  name='_'.join(keys)
  observed=reference.groupby(list(keys),sort=False).size()
  selector=target[keys[0]] if len(keys)==1 else pd.MultiIndex.from_frame(target[list(keys)])
  n=observed.reindex(selector,fill_value=0).to_numpy(dtype=np.float32)
  counts[name]=n
  out['old_'+name+'_log_n']=np.log1p(n)
 out['old_origin_hour_fraction']=(
  (counts['origin_hour']+1)/(counts['origin']+24)).astype(np.float32)
 out['old_route_of_carrier_fraction']=(
  (counts['carrier_route']+1)/(counts['carrier']+2)).astype(np.float32)
 out['old_carrier_at_origin_fraction']=(
  (counts['carrier_origin']+1)/(counts['origin']+2)).astype(np.float32)
 require(len(out.columns)==13 and out.notna().all().all() and
   np.isfinite(out.to_numpy(dtype=np.float32)).all(),
  'Reference-only historical schedule-bank output malformed')
 return out
def public_calendar_features(frame):
 x,dates=schedule_input(frame)
 require(dates.min()>=pd.Timestamp('2025-01-01') and
  dates.max()<=pd.Timestamp('2026-06-30'),
  'Public calendar outside independent allowed 2025/2026 development')
 # Existing public fixed-date holiday helper; cannot inspect flight outcomes.
 holidays=holiday(x).reset_index(drop=True)
 hour=pd.to_numeric(x.hour).to_numpy(dtype=np.float64)
 month=pd.to_numeric(x.month).to_numpy(dtype=np.float64)
 calendar=pd.DataFrame({
  'cal_hour_sin':np.sin(2*np.pi*hour/24).astype(np.float32),
  'cal_hour_cos':np.cos(2*np.pi*hour/24).astype(np.float32),
  'cal_month_sin':np.sin(2*np.pi*(month-.5)/12).astype(np.float32),
  'cal_month_cos':np.cos(2*np.pi*(month-.5)/12).astype(np.float32)})
 out=pd.concat([holidays,calendar],axis=1)
 require(out.shape==(len(frame),15) and
  out.notna().all().all() and np.isfinite(out.to_numpy()).all(),
  'Exactly 11 public holiday plus four cyclic time inputs required')
 return out
def features_only(ref,frame):
 # Deliberately separate from target/cancel/delay. No model label is accepted.
 reference,rd=schedule_input(ref)
 target,td=schedule_input(frame)
 require(rd.max()<td.min(),'Historical reference source must be strictly before every target flight (future flights forbidden)')
 cal=public_calendar_features(target)
 bank=bank_from_earlier_schedules(reference,target)
 require(set(cal).isdisjoint(FIELDS) and set(bank).isdisjoint(FIELDS) and
  set(cal).isdisjoint(bank),'Feature name collision')
 return cal,bank
def audit_features(reference,development,manifest):
 require(manifest['holdoutExported'] is False and manifest['months'] and
  manifest['codeSha']==os.environ.get('GITHUB_SHA'),
  'Authentic source manifest at exact commit and no protected test')
 ref=reference.loc[:,list(INPUT)].reset_index(drop=True)
 dev=development.loc[:,list(INPUT)].reset_index(drop=True)
 cal,bank=features_only(ref,dev)
 require(len(ref)==manifest['parts']['history'] and
  len(dev)==sum(manifest['parts'][k] for k in ('train','calibration','comparison')),
  'No source rows missing across train-calibrate-development comparison')
 return {'schema':'pilot-21m-true-original-schedule-feature-audit-v1',
  'sourceCodeSha':manifest['codeSha'],
  'frozenReferenceRows':len(ref),
  'developmentScheduleRows':len(dev),
  'originalSourceMonthCount':len(manifest['months']),
  'referencePeriod':'2024-01 through 2024-03 ONLY',
  'laterSchedulePeriod':'2025-01 through 2026-06 ONLY',
  'publicCalendarNames':list(cal.columns),'priorScheduleBankNames':list(bank.columns),
  'newOutcomeBlindColumns':len(cal.columns)+len(bank.columns),
  'publicHolidayDerivedFromServiceDateOnly':True,
  'historicalScheduleBankFromStrictlyEarlier2024SourceOnly':True,
  'originalSchedulePublicationClockVerified':False,
  'futureAirlineScheduleVersionProven':False,
  'independentLaterHoldoutRead':False,
  'customerReady':False,'trainingPerformedAtAuditStage':False,
  'missingNewFeatureCells':{
   'calendar':int(cal.isna().sum().sum()),'bank':int(bank.isna().sum().sum())}}
def run_feature_study(cohort,original_path,audit_path,out):
 original=json.loads(original_path.read_text());audit=json.loads(audit_path.read_text())
 df,manifest=load(cohort)
 require(original.get('source')==manifest and original.get('fitCount')==8 and
   not original.get('customerReady') and
   not original.get('protectedLaterHoldoutRead'),
  'Must pair actual 21month original reference and exact source cohort')
 history=df[df.split=='history'].reset_index(drop=True)
 dev=df[df.split!='history'].reset_index(drop=True)
 require(audit==audit_features(history,dev,manifest),
  'First before-fit source audit must match exactly what model sees')
 cal,bank=features_only(history.loc[:,list(INPUT)],dev.loc[:,list(INPUT)])
 report={'schema':'travnr-pilot-21-month-original-frozen-schedule-calendar-ablation-v1',
  'status':'OUTCOME_BLIND_FEATURE_GROUPS_ACTUALLY_FITTED_EXPOSED_DEVELOPMENT_ONLY',
  'source':manifest,'sourceAudit':audit,
  'comparedWithOriginalLgbmSha256':hashlib.sha256(original_path.read_bytes()).hexdigest(),
  'newFeatureFamilies':{'calendar':list(cal),'oldScheduleBank':list(bank)},
  'heads':{},'candidateFits':0,
  'usedTruePredictionTimeScheduleSnapshots':False,
  'usedRealProviderReceiptTimestamps':False,
  'usedProtectedLaterOutcomes':False,
  'customerReady':False,'promotionAllowed':False}
 for head in HEADS:
  hist,_=rate_features(history,dev,head) # Original separately older labeled history.
  # Existing rate_features returns nine static predictor columns PLUS the
  # older 2024 history rates. The current dev schedule already has nine static
  # columns: never concatenate the nine again as duplicate feature names.
  old_only=hist.drop(columns=list(FIELDS))
  require(len(old_only.columns)==14 and
    set(old_only).isdisjoint(FIELDS) and
    old_only.index.equals(dev.index),
    'Actual original frozen historical source has 14 disjoint numeric columns')
  full=pd.concat([dev.loc[:,list(FIELDS)].reset_index(drop=True),
    old_only.reset_index(drop=True),cal,bank],axis=1)
  require(full.columns.is_unique and
    len(full.columns)==9+14+15+13 and
    len(full)==len(dev),'Duplicate or unmatched original feature names / rows')
  masks={part:((dev.split==part)&dev[head].notna()).to_numpy()
    for part in ('train','calibration','comparison')}
  y={part:dev.loc[mask,head].to_numpy(dtype=np.int8) for part,mask in masks.items()}
  expected=original['heads'][head]['knownRows']
  require(expected=={k:int(mask.sum()) for k,mask in masks.items()} and
    all(len(y[k])>1000 and set(np.unique(y[k]))=={0,1} for k in y),
    'Original labels/eligibility/chronology must match prior 8 genuine fits')
  categories=fit_categories(full,masks['train'])
  dates=dev.loc[masks['comparison'],'date'].to_numpy()
  ids=dev.loc[masks['comparison'],'identity'].to_numpy()
  order=np.lexsort((ids,dates))
  preds={};entries={}
  for group in GROUPS:
   columns=list(FIELDS)+list(cal)
   if 'HIST' in group:columns.extend(old_only.columns)
   if 'BANK' in group:columns.extend(bank.columns)
   require(len(columns)==len(set(columns)) and
     columns[:len(FIELDS)]==list(FIELDS),
     'Only declared pre-flight feature names may be fitted')
   model=new_model('LGBM_REGULARIZED')
   xtrain=encoded(full,masks['train'],columns,categories)
   xval=encoded(full,masks['calibration'],columns,categories)
   xcomp=encoded(full,masks['comparison'],columns,categories)
   begin=time.perf_counter()
   model.fit(xtrain,y['train'],categorical_feature=list(FIELDS))
   secs=time.perf_counter()-begin
   pc=model.predict_proba(xval)[:,1];pr=model.predict_proba(xcomp)[:,1]
   calibrated,shift=calibrate(pc,y['calibration'],pr)
   gains=model.booster_.feature_importance(importance_type='gain')
   top=[{'name':columns[int(i)],
     'relativeFittedGain':round(float(gains[i]/max(gains.sum(),1)),6)}
    for i in np.argsort(-gains)[:10] if gains[i]>0]
   entries[group]={'sourceFeatureGroup':group,'realTrainRows':len(y['train']),
    'realCalibrationRows':len(y['calibration']),
    'realRetrospectiveComparisonRows':len(y['comparison']),
    'featureCount':len(columns),'featureNames':columns,
    'measuredTrainSeconds':round(secs,4),
    'comparisonRaw':metrics(y['comparison'],pr),
    'comparisonCalibrated':metrics(y['comparison'],calibrated),
    'calibrationOnlyIntercept':shift,
    'topFeatureGainFromTrainingOnly':top,
    'noModelWeightsOrPerFlightRowsUploaded':True,'customerReady':False}
   preds[group]=calibrated
   del xtrain,xval,xcomp,model
  review=evaluate_review_budget(dates[order],y['comparison'][order],
   {k:v[order] for k,v in preds.items()})
  paired={
    'publicScheduleBankMinusCalendar':paired_day_ci(
      dates,y['comparison'],preds['CALENDAR'],preds['CALENDAR_BANK']),
    'frozenHistoryPlusOldBankMinusHistory':paired_day_ci(
      dates,y['comparison'],preds['CALENDAR_HIST'],preds['CALENDAR_HIST_BANK'])}
  report['heads'][head]={
   'knownRows':expected,'events':original['heads'][head]['events'],
   'originalStaticLgbm':original['heads'][head]['candidates']['LGBM_REGULARIZED__STATIC']['calibrated'],
   'originalFrozenHistoryLgbm':original['heads'][head]['candidates']['LGBM_REGULARIZED__FROZEN_HISTORY']['calibrated'],
   'candidateModels':entries,'reviewOnIdenticalOriginalKnownScheduledDates':review,
   'pairedDateBlockSourceOnlyDiagnostics':paired,
   'noComparisonBasedChampionSelection':True}
  report['candidateFits']+=len(entries)
  print('PILOT_TRUE_2025_TRAIN_2026_HOLIDAY_SCHEDULE_FIT',head,
   json.dumps({k:{'auc':v['comparisonCalibrated']['rocAuc'],
    'brier':v['comparisonCalibrated']['brier'],
    'averagePrecision':v['comparisonCalibrated']['averagePrecision'],
    'fitSeconds':v['measuredTrainSeconds']} for k,v in entries.items()}),flush=True)
  del full,hist,preds;gc.collect()
 require(report['candidateFits']==8,'All eight new source-first fits required')
 return report
def markdown(report):
 lines=['# 21-month original BTS schedule/calendar feature study — actual fitted data',
  '', '**NOT customer-ready.** Each actual model was fitted on 2025 original BTS schedules and later outcomes, calibrated only Jan–Mar 2026, examined on Apr–Jun 2026 (historically exposed). No true flight T−2 source receipt or 2026 Jul–Oct outcomes used.',
  '',f"Earlier 2024 original source records: {report['sourceAudit']['frozenReferenceRows']:,}. Source-only 2025/2026 schedule rows: {report['sourceAudit']['developmentScheduleRows']:,}. New field definitions: {report['sourceAudit']['newOutcomeBlindColumns']} (15 public holiday/time + 13 strictly earlier 2024 schedule-count/market-share).",
  '','| Head | New variant | Original feature columns | Fit rows | Date-comparison rows | ROC AUC | Average precision | Brier calibrated | Actual fit seconds |',
  '|---|---|---:|---:|---:|---:|---:|---:|---:|']
 for name,x in report['heads'].items():
  for k,v in x['candidateModels'].items():
   m=v['comparisonCalibrated']
   lines.append(f"| {name} | {k} | {v['featureCount']} | {v['realTrainRows']} | {v['realRetrospectiveComparisonRows']} | {m['rocAuc']:.5f} | {m['averagePrecision']:.5f} | {m['brier']:.6f} | {v['measuredTrainSeconds']:.2f} |")
 lines.extend(['','## Important restrictions','',
  '- A model may learn seasonal/airport volumes from prior schedule dates; those are **not** automatically authentic airline-published T−2 snapshots. Original BTS timetable revisions remain unverified.',
  '- Comparisons reused an April–June study period already inspected by the team; repeated experiments can overfit it, so no candidate is promoted.',
  '- 2024 Jan–Mar historical schedule counts use no target labels and every source date is before every 2025/2026 studied flight. Public US holiday dates are externally knowable static features.',
  '- No extra provider, paid FAA/NOAA source, customer data, GPU, real rebooking or flight identity is uploaded. All output is aggregate only.'])
 return '\n'.join(lines)+'\n'
def main():
 p=argparse.ArgumentParser()
 p.add_argument('cohort',type=Path)
 p.add_argument('--audit',type=Path,required=True)
 p.add_argument('--audit-only',action='store_true')
 p.add_argument('--original',type=Path)
 p.add_argument('--output',type=Path)
 a=p.parse_args()
 require(a.audit.parent.is_dir() and
  (a.audit_only or a.original is not None and a.output is not None),
  'Required existing local report paths')
 if a.audit_only:
  df,manifest=load(a.cohort)
  ref=df[df.split=='history'].reset_index(drop=True)
  dev=df[df.split!='history'].reset_index(drop=True)
  j=audit_features(ref,dev,manifest)
  require(not a.audit.exists(),'Audit source file must be new')
  a.audit.write_text(json.dumps(j,indent=2,sort_keys=True,allow_nan=False)+'\n')
  print('PILOT_21MONTH_SOURCE_FEATURE_AUDIT_BEFORE_ACTUAL_MODEL_FIT',
   json.dumps({'frozenPriorSchedules':j['frozenReferenceRows'],
    'targetSchedules':j['developmentScheduleRows'],
    'newFeatures':j['newOutcomeBlindColumns'],
    'missingNewCells':j['missingNewFeatureCells']}))
  return
 require(a.audit.exists() and not a.output.exists(),'Pretraining signed local audit exists and output is new')
 result=run_feature_study(a.cohort,a.original,a.audit,a.output)
 a.output.mkdir()
 (a.output/'feature-ablation.json').write_text(
  json.dumps(result,indent=2,sort_keys=True,allow_nan=False)+'\n')
 (a.output/'feature-ablation.md').write_text(markdown(result))
 print('PILOT_21MONTH_8_NEW_SCHEDULE_HOLIDAY_HISTORY_FITS_RESEARCH_ONLY',
  json.dumps({'fits':result['candidateFits'],'customerReady':False}))
if __name__=='__main__':main()
