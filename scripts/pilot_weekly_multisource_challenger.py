#!/usr/bin/env python3
"""First matched real LightGBM baseline-versus-FAA/TAF seven-day research only.

Four service dates train, fifth date calibrates, last two dates retrospectively
evaluate cancellation + material60. As-of source clocks are PROXIES and all
source receipts/schedules are published retrospectively; NEVER customer-ready.
One flight's four horizons do not count as four independent observations.
No model weights or individual source flight/prediction rows are uploaded.
"""
import argparse,hashlib,json,math,time
from collections import Counter,defaultdict
from pathlib import Path
import numpy as np
from lightgbm import LGBMClassifier
from sklearn.feature_extraction import DictVectorizer
from sklearn.isotonic import IsotonicRegression
from sklearn.metrics import roc_auc_score,average_precision_score,brier_score_loss,log_loss
HORIZONS=(1440,360,120,90)
TARGETS=('cancel','material')
FIT_DAYS=('2026-04-01','2026-04-02','2026-04-03','2026-04-04')
CAL_DAY='2026-04-05'
TEST_DAYS=('2026-04-06','2026-04-07')
def ensure(cond,reason):
 if not cond:raise ValueError('PILOT_RESEARCH_LGBM_REFUSED: '+reason)
def digest(p):
 h=hashlib.sha256()
 with p.open('rb') as f:
  for chunk in iter(lambda:f.read(1024*1024),b''):h.update(chunk)
 return h.hexdigest()
def feats(s,o,with_source):
 static=o['scheduleStatic']; d={
  'carrier='+str(static['carrier'] or 'UNKNOWN'):1,
  'origin='+s['origin']:1,
  'dest='+str(static['destination'] or 'UNKNOWN'):1,
  'scheduledHour':float(static['scheduledLocalHour']),
  'dayOfWeek':float(static['dayOfWeek']),
  'month':float(static['month']),
  'distanceMiles':float(static['distanceMiles'] or 0),
  'distanceMissing':int(static['distanceMiles'] is None)
 }
 if with_source:
  for k,v in o['sourceFeatures'].items():
   d['src_'+k+'_missing']=1 if v is None else 0
   d['src_'+k+'_value']=float(v) if v is not None else 0.0
 return d
def safe_metric(y,p):
 y=np.asarray(y,dtype=int);p=np.asarray(p,dtype=float)
 ensure(len(y)==len(p) and len(y)>0 and np.isfinite(p).all() and
   (p>=0).all() and (p<=1).all(),'Valid finite probability metrics')
 prevalence=float(y.mean()); metrics={
   'rows':int(len(y)),'events':int(y.sum()),'prevalence':prevalence,
   'brier':float(brier_score_loss(y,p)),
   'logLoss':float(log_loss(y,p,labels=[0,1])),
   'rocAuc':float(roc_auc_score(y,p)) if len(set(y))==2 else None,
   'averagePrecision':float(average_precision_score(y,p)) if y.sum()>0 else None}
 return metrics
def workload(rows,pred,all_rows,day_names,target,fraction):
 # Rank ALL scheduled flights (not just already-labeled survivors); always
 # count unobserved outcome reviews as unknown, never a clean negative.
 ensure(fraction in (.05,.10,.20) and len(rows)==len(pred),
    'Predeclared reviewer fraction and complete schedule probabilities')
 groups=defaultdict(list)
 for i,r in enumerate(rows):
  prob=float(pred[i])
  ensure(math.isfinite(prob) and 0<=prob<=1,'Valid review-ranking probability')
  groups[r['date']].append((prob,r['ordinal'],r['labels'][target]))
 reviewed=tp=fp=unknown=total_slots=0;uniform_expected=0.0
 for day in day_names:
  dayitems=groups[day]
  ensure(len(dayitems)==all_rows[day],'All original scheduled test-day rows present')
  slots=math.ceil(fraction*all_rows[day]);total_slots+=slots
  take=sorted(dayitems,key=lambda x:(-x[0],x[1]))[:slots]
  reviewed+=len(take)
  uniform_expected+=slots*sum(int(x[2]==1) for x in dayitems)/len(dayitems)
  for _,_,truth in take:
   if truth==1:tp+=1
   elif truth==0:fp+=1
   else:unknown+=1
 known_events=sum(int(r['labels'][target]==1) for r in rows)
 return {'reviewCapacityFractionOfAllScheduled':fraction,
   'nominalSlots':total_slots,'reviewed':reviewed,
   'knownDisruptionsCaught':tp,'knownFalseReviews':fp,'unknownOutcomeReviews':unknown,
   'precisionAmongKnownReviews':tp/(tp+fp) if tp+fp else None,
   'recallOfAllKnownEvents':tp/known_events if known_events else None,
   'knownEventsInAllScheduledTestDays':known_events,
   'uniformRandomExpectedKnownCapture':uniform_expected,
   'incumbentFlightAwareOrTravelPlexStatusFeedCompared':False,
   'measuredPreventedDisruptions':False,'actionEffectNeverMeasured':True}
def load(schedules_path,joined_path,manifest_path):
 m=json.loads(manifest_path.read_text());ensure(
  m.get('schema')=='travnr-pilot-private-seven-day-BTS-labeled-source-v1' and
  m.get('privateLabeledRowsNotUploaded') is True and
  m.get('originalSourceReceiptProven') is False and
  m.get('trainedModel') is False,'Strict private original source role')
 ensure(digest(joined_path)==m.get('privateJoinedVectorSha256') and
   digest(schedules_path)==m.get('privateSchedulesSha256'),
   'Original complete private source+outcome SHA')
 s=[json.loads(line) for line in schedules_path.read_text().splitlines() if line]
 n=len(s);ensure(n>=100 and m.get('distinctBtsSelectedFlightReportRows')==n
   and m.get('privateFourHorizonRows')==n*4,
   'Complete schedule denominator')
 groups={h:[] for h in HORIZONS}
 count=0
 with joined_path.open('r',encoding='utf-8') as f:
  for line in f:
   v=json.loads(line);i=count//4;h=HORIZONS[count%4]
   ensure(i<n and type(v)==dict and set(v)=={
      'sampleOrdinal','horizonMinutes','scheduleStatic','sourceFeatures','outcomes'
   } and v['sampleOrdinal']==i and v['horizonMinutes']==h,
     'Original flight ordinal and horizon must remain joined')
   o=v['outcomes'];ensure(type(o)==dict and set(o)=={'cancel','material','dot'}
     and all(o[k] in (0,1,None) for k in o) and
     len(v['sourceFeatures'])==26,
     'Valid 3 distinct retrospective labels and 26 source inputs')
   day=s[i]['flightDate'];ensure(day in (*FIT_DAYS,CAL_DAY,*TEST_DAYS),
     'Only genuine seven named service dates')
   groups[h].append({'date':day,'ordinal':i,'source':v,'schedule':s[i],
    'labels':o})
   count+=1
 ensure(count==n*4 and all(len(v)==n for v in groups.values()),
   'Original all-four-horizon complete cohort')
 return s,groups,m
def fit_and_grade(train,cal,test,all_test,h,target,variant,all_days):
 with_source=variant=='STATIC_PLUS_FAA_TAF_26'
 vec=DictVectorizer(sparse=True,sort=True)
 xtr=vec.fit_transform([feats(x['schedule'],x['source'],with_source) for x in train])
 xcal=vec.transform([feats(x['schedule'],x['source'],with_source) for x in cal])
 xte=vec.transform([feats(x['schedule'],x['source'],with_source) for x in test])
 xall=vec.transform([feats(x['schedule'],x['source'],with_source) for x in all_test])
 ytr=np.array([x['labels'][target] for x in train],dtype=int)
 ycal=np.array([x['labels'][target] for x in cal],dtype=int)
 yte=np.array([x['labels'][target] for x in test],dtype=int)
 start=time.perf_counter()
 model=LGBMClassifier(n_estimators=100,learning_rate=.05,num_leaves=15,
  min_child_samples=25,reg_lambda=3.0,max_bin=127,n_jobs=2,
  random_state=20261221,verbosity=-1,deterministic=True,force_col_wise=True)
 model.fit(xtr,ytr)
 elapsed=time.perf_counter()-start
 pred_val=model.predict_proba(xcal)[:,1]
 pred_test=model.predict_proba(xte)[:,1]
 pred_all=model.predict_proba(xall)[:,1]
 calibration=None;cal_test=pred_test
 if np.sum(ycal)>=5 and len(ycal)-np.sum(ycal)>=5:
  calibrator=IsotonicRegression(out_of_bounds='clip',y_min=0,y_max=1)
  calibrator.fit(pred_val,ycal)
  cal_test=np.asarray(calibrator.predict(pred_test),dtype=float)
  calibration={'kind':'validation-day-isotonic','trainedOnlyOn':CAL_DAY,
   'validationEvents':int(np.sum(ycal))}
 test_rows=len(test)
 result={'model':variant,'fittedTrainRows':len(train),'inputColumns':len(vec.feature_names_),
  'trainingSeconds':round(elapsed,4),
  'savedFrozenModelSha256RunnerOnly':hashlib.sha256(model.booster_.model_to_string().encode()).hexdigest(),
  'validationUncalibrated':safe_metric(ycal,pred_val),
  'testUncalibrated':safe_metric(yte,pred_test),
  'calibration':calibration,
  'testCalibrated':safe_metric(yte,cal_test),
  'testAllScheduledDailyReviewBudget':[
   workload(all_test,pred_all,all_days,TEST_DAYS,target,fraction)
   for fraction in (.05,.10,.20)],
  'sourceFeatureClockProof':'HISTORICAL_ISSUED_PROXY_ONLY_NOT_ORIGINAL_RECEIPT'}
 # One-day validation calibrator was not tuned on two later test days.
 return result
def experiment(schedules,groups,m):
 population=Counter(x['flightDate'] for x in schedules)
 ensure(set(population)==set((*FIT_DAYS,CAL_DAY,*TEST_DAYS)) and
   all(population[d]>0 for d in population),'All seven real days')
 report={'schema':'travnr-pilot-weekly-exploratory-matched-LightGBM-v1',
  'status':'RESEARCH_HISTORICAL_ONE_WEEK_NOT_CUSTOMER_READY',
  'trainDates':list(FIT_DAYS),'validationDate':CAL_DAY,'historicalTestDates':list(TEST_DAYS),
  'sourceOnlyPredictorsAtFourIssueTimeProxies':True,
  'sameOriginalFlightAcrossHorizonsNotIndependent':True,
  'actualAirlineScheduleAvailableAtCutoffProven':False,
  'originalSourceReceiverReceiptProven':False,'commercialSourceRightsProven':False,
  'originalDistinctBtsReportRows':len(schedules),
  'originalSourceMonthSha256':m['originalBtsSha256'],
  'originalJoinedPrivateSha256':m['privateJoinedVectorSha256'],
  'serviceDateFlightRows':dict(sorted(population.items())),
  'outcomes':{},'fitCalibrationOrTestAllowedToWriteSourceRows':False,
  'trainedWeightsUploaded':False,'customerReady':False,'promotionAllowed':False}
 for h,data in groups.items():
  section={}
  for target in TARGETS:
   def eligible(days):
    return [r for r in data if r['date'] in days and
      r['labels'][target] in (0,1)]
   tr=eligible(FIT_DAYS);cal=eligible((CAL_DAY,));test=eligible(TEST_DAYS)
   all_test=[r for r in data if r['date'] in TEST_DAYS]
   count=Counter('EVENT' if r['labels'][target]==1 else
     'NONEVENT' if r['labels'][target]==0 else 'UNKNOWN' for r in data)
   detail={'knownEventAndUnknownCounts':dict(count),'trainKnownRows':len(tr),
    'validationKnownRows':len(cal),'testKnownRows':len(test),
    'trainEvents':sum(r['labels'][target] for r in tr),
    'validationEvents':sum(r['labels'][target] for r in cal),
    'testEvents':sum(r['labels'][target] for r in test),'candidates':[]}
   if len(tr)<100 or min(detail['trainEvents'],len(tr)-detail['trainEvents'])<5 or len(cal)<1 or len(test)<1:
    detail['status']='SKIPPED_INSUFFICIENT_REAL_LABEL_SUPPORT'
   else:
    detail['status']='EXPLORATORY_MODELS_FITTED_SOURCE_ONLY'
    constprob=detail['trainEvents']/len(tr)
    detail['trainPrevalenceConstantBaseline']={
     'trainPrevalence':constprob,
     'testMetrics':safe_metric([r['labels'][target] for r in test],
       np.full(len(test),constprob))}
    for variant in ('STATIC_SCHEDULE_ONLY','STATIC_PLUS_FAA_TAF_26'):
     detail['candidates'].append(fit_and_grade(tr,cal,test,all_test,h,target,variant,population))
   section[target]=detail
  report['outcomes'][str(h)]=section
 return report
def render(report):
 lines=['# Pilot exploratory seven-day LightGBM experiment — actual original source data','',
  '**Research-only, NOT customer ready.** One April 2026 week, three airports, original issued FAA/TAF proxies; not a prospective prediction. No current airline timetable, historical original receiver clock, paid provider, traveler, GDS, booking or operational intervention.','',
  '## Data lineage and chronology','',
  'Training: Apr 1–4, calibration: Apr 5, retrospective evaluation: Apr 6–7. Dates are distinct; a flight with four horizon rows is still **one flight**. This week and these dates are publicly explored by the team and are not a fresh sealed holdout.',
  '',f"Original scheduled BTS source rows: **{report['originalDistinctBtsReportRows']:,}**.",
  '','## Target/horizon comparisons (lower Brier and log loss generally better)','',
  '| Horizon | Outcome | Candidate | Train rows | Test rows | Test events | Brier (raw) | Brier (calibrated) | ROC AUC | Average precision |',
  '|---|---|---|---:|---:|---:|---:|---:|---:|---:|']
 def fmt(v):
  return 'n/a' if v is None else f'{v:.4f}'
 for h,section in report['outcomes'].items():
  for target,r in section.items():
   if r['status']!='EXPLORATORY_MODELS_FITTED_SOURCE_ONLY':
    lines.append(f'| {h} min | {target} | SKIPPED: insufficient known class support | - | - | - | - | - | - | - |')
    continue
   base=r['trainPrevalenceConstantBaseline']['testMetrics']
   lines.append(f"| {h} min | {target} | constant train prevalence | {r['trainKnownRows']} | {base['rows']} | {base['events']} | {fmt(base['brier'])} | n/a | {fmt(base['rocAuc'])} | {fmt(base['averagePrecision'])} |")
   for c in r['candidates']:
    t=c['testUncalibrated'];cal=c['testCalibrated']
    lines.append(f"| {h} min | {target} | {c['model']} | {c['fittedTrainRows']} | {t['rows']} | {t['events']} | {fmt(t['brier'])} | {fmt(cal['brier'])} | {fmt(cal['rocAuc'])} | {fmt(cal['averagePrecision'])} |")
 lines.extend(['',
  '## Advisor daily review workload: same original scheduled test population',
  '',
  'Predicted-score top 5/10/20% per service day, not manually chosen ACT/WATCH probability cutoffs. Every scheduled flight uses a reviewer slot denominator, including unknown outcomes. Baseline is expected capture from uniform random selection, not a FlightAware or agency status-feed comparison.',
  '',
  '| Horizon | Target | Candidate | Daily capacity | Reviewed | Caught (known) | False reviews (known) | Outcome unknown | Random expected caught |',
  '|---|---|---|---:|---:|---:|---:|---:|---:|'])
 for h,section in report['outcomes'].items():
  for target,r in section.items():
   for candidate in r.get('candidates',[]):
    for v in candidate['testAllScheduledDailyReviewBudget']:
     lines.append(f"| {h} min | {target} | {candidate['model']} | {int(v['reviewCapacityFractionOfAllScheduled']*100)}% | {v['reviewed']} | {v['knownDisruptionsCaught']} | {v['knownFalseReviews']} | {v['unknownOutcomeReviews']} | {v['uniformRandomExpectedKnownCapture']:.2f} |")
 lines.extend(['','## What this is **not**','','The test period is two days in one already explored month and is too narrow for seasonal/independent customer acceptance. The original FAA issued-time data and BTS final schedules are not established provider records received at that T-minus moment; the model may cheat if interpreted as a true operational lead-time prediction. Dynamic feature gain is exploratory, not proof of benefit. No model weights are released and no advisor threshold is automatically selected.'])
 return '\n'.join(lines)+'\n'
def main():
 p=argparse.ArgumentParser()
 for name in ('private-schedules','private-labeled','label-manifest','aggregate-json','aggregate-md'):
  p.add_argument('--'+name,required=True,type=Path)
 args=p.parse_args()
 ensure(args.aggregate_json.parent.is_dir() and not args.aggregate_json.exists() and
   args.aggregate_md.parent.is_dir() and not args.aggregate_md.exists(),
   'New aggregate-only report outputs')
 schedules,groups,m=load(args.private_schedules,args.private_labeled,args.label_manifest)
 result=experiment(schedules,groups,m)
 args.aggregate_json.write_text(json.dumps(result,indent=2,sort_keys=True,allow_nan=False)+'\n')
 args.aggregate_md.write_text(render(result))
 print('PILOT_ORIGINAL_BTS_WEEK_MATCHED_SOURCE_LGBM_RESEARCH',json.dumps({
  'originalFlightRows':len(schedules),'fitDays':list(FIT_DAYS),
  'validationDay':CAL_DAY,'testDays':list(TEST_DAYS),
  'fittedComparisons':sum(len(r['candidates']) for s in result['outcomes'].values() for r in s.values()),
  'customerReady':False}))
if __name__=='__main__':main()
