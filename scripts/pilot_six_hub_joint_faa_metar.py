#!/usr/bin/env python3
"""A single true six-airport BTS cohort, original FAA and IEM METAR, four-way ablation.
T2/T6 are historical pre-cutoff proxies; source RECEIPT at the original issue time is unverified.
"""
import argparse,hashlib,json,time
from pathlib import Path
import numpy as np,pandas as pd
from catboost import CatBoostClassifier
from pilot_six_hub_methistory import cohort,HORIZONS,COLUMNS as WX
from pilot_six_hub_faa import FEATURES as FAA
from compare_family_catboost import binary_labels,FIELDS,metrics,calibrate,paired_day_ci
from review_budget import evaluate_review_budget
HEADS=('cancellation','material_60')
GROUPS=('STATIC','FAA','METAR','JOINT')
def need(ok,message):
 if not ok:raise ValueError('PILOT_ORIGINAL_JOINT_REFUSED: '+message)
def sha(p):
 h=hashlib.sha256()
 with Path(p).open('rb') as f:
  for v in iter(lambda:f.read(1024*1024),b''):h.update(v)
 return h.hexdigest()
def qualify(m,f,w):
 need(m.get('status')=='SIX_HUB_ORIGINAL_BTS_SCHEDULE_OUTCOME_BLIND_RESEARCH_ONLY'
  and m.get('noProtectedJulOct2026Dates') is True,'Exact unprotected original BTS role')
 need(f.get('schema')=='travnr-pilot-six-hub-original-faa-pre-model-source-audit-v1'
  and w.get('schema')=='travnr-pilot-six-hub-iem-metar-original-source-audit-v1',
  'Pretrained original source audit missing')
 need(f.get('sourceOriginalBtsSha256')==m['originalFlightCohortSha256']
  and w.get('sourceShaOfJoinedOriginalBts')==m['originalFlightCohortSha256']
  and w.get('codeSha')==m['codeSha'],'Original same-flight SHA mismatch')
 need(f.get('sourceFeatureNames')==list(FAA) and w.get('sourceFeatures')==list(WX)
  and len(FAA)==12 and len(WX)==18 and not set(FAA)&set(WX),
  'Exact FAA and IEM numerical inputs unknown')
 need(f.get('horizonsMinutes')==[360,120] and w.get('horizonsMinutes')==[360,120]
  and w.get('originalObservedAirportMonths')==60
  and f.get('sourceOriginalBtsEligibleFlights')==sum(m['parts'].values())
  and w.get('knownBtsFlightPopulation')==sum(m['parts'].values()),
  'Time horizons, 60 originals or complete flight count mismatch')
 need(f.get('originalHistoricalReceiverTimestampVerified') is False
  and w.get('realOriginalProviderObservedIssuedTimeReceiptVerified') is False
  and f.get('customerReady') is False and w.get('customerReady') is False
  and f.get('noIndividualFlightSourceVectorsUploaded') is True
  and w.get('noOutputFlightIdentitiesOrRawWeatherRecords') is True,
  'Cannot promote historical source signature to verified received live')
 for h in ('360','120'):
  for role,n in m['parts'].items():
   need(sum(f['sourceSignedRecordCountBySplitAndHorizon'][h][role].values())==n
    and sum(w['coverage'][h]['roles'][role].values())==n,
    'Source horizon role population drift')
 return m['originalFlightCohortSha256']
def check_arrays(f,w,n):
 need(set(f)=={'120','360'} and set(w)=={'120','360'},
  'Independent T6 and T2 matrices required')
 for h in ('360','120'):
  need(f[h].shape==(n,12) and w[h].shape==(n,18)
   and f[h].dtype.kind=='f' and w[h].dtype.kind=='f'
   and not np.isinf(f[h]).any() and not np.isinf(w[h]).any(),
   'Actual source row and numeric missingness failure')
 return True
def frame(base,f,w,group):
 need(group in GROUPS and list(base.columns)==list(FIELDS)
  and len(base)==len(f)==len(w),'Original cohort order or missing source')
 parts=[base.reset_index(drop=True)]
 if group in ('FAA','JOINT'):parts.append(pd.DataFrame(f,columns=FAA))
 if group in ('METAR','JOINT'):parts.append(pd.DataFrame(w,columns=WX))
 out=pd.concat(parts,axis=1)
 need(len(out.columns)=={'STATIC':9,'FAA':21,'METAR':27,'JOINT':39}[group]
  and len(out.columns)==len(set(out.columns)),'Duplicate or wrong feature columns')
 return out
def mask_source_family(x,group):
 # Never modify the original matrix or substitute zero for unavailable sources.
 need(group in ('FAA','METAR','BOTH'),'Unknown outage family')
 cols=list(FAA if group=='FAA' else WX if group=='METAR' else (*FAA,*WX))
 need(set(cols).issubset(x.columns),'Missing outage feature schema')
 out=x.copy()
 out.loc[:,cols]=np.nan
 return out


# Seed and source mask rates were fixed before inspecting this experimental candidate.
# Scenario labels denote which family is unavailable. No target or comparison label
# enters the deterministic training assignment.
DROPOUT_SCENARIOS=('FULL','FAA','METAR','BOTH')
DROPOUT_MIX=(.40,.20,.20,.20)
DROPOUT_SEED='travnr-joint-availability-v1-predeclared-20261221'

def source_dropout_label(identity,horizon):
 need(horizon in (120,360),'Only studied source horizons can be dropped')
 need(isinstance(identity,str) and bool(identity.strip()),'Nonempty immutable flight identity needed')
 digest=hashlib.sha256((DROPOUT_SEED+'|'+str(horizon)+'|'+identity).encode()).digest()
 u=int.from_bytes(digest[:8],'big')/2**64
 return 'FULL' if u<.40 else 'FAA' if u<.60 else 'METAR' if u<.80 else 'BOTH'

def training_source_dropout(x,train_mask,identities,horizon):
 need(list(x.columns)==list(FIELDS)+list(FAA)+list(WX),
  'Exact 39-column source input required')
 train_mask=np.asarray(train_mask)
 identities=np.asarray(identities)
 need(train_mask.shape==(len(x),) and train_mask.dtype==np.bool_
  and identities.shape==(len(x),),'Same-flight and role masks required')
 out=x.copy(deep=True)
 roles=np.flatnonzero(train_mask)
 labels=np.array([source_dropout_label(str(identities[i]),horizon) for i in roles])
 counts={scenario:int((labels==scenario).sum()) for scenario in DROPOUT_SCENARIOS}
 need(sum(counts.values())==len(roles),'Training source dropout lost rows')
 for scenario in ('FAA','METAR','BOTH'):
  indices=roles[labels==scenario]
  if len(indices):
   columns=list(FAA if scenario=='FAA' else WX if scenario=='METAR' else (*FAA,*WX))
   out.loc[indices,columns]=np.nan
 return out,counts

def availability_robust_fit(x,m,y,identities,horizon,days,order,measured,pred):
 need(x.shape[1]==39,'Only prequalified 39-column joint candidate')
 train,counts=training_source_dropout(x,m['train'],identities,horizon)
 model=CatBoostClassifier(iterations=200,depth=5,learning_rate=.045,
  l2_leaf_reg=8,thread_count=2,random_seed=20261221,
  verbose=False,allow_writing_files=False)
 begin=time.perf_counter()
 model.fit(train.loc[m['train']],y['train'],cat_features=list(FIELDS))
 elapsed=time.perf_counter()-begin
 results={}
 for scenario,fallback in (('FULL','JOINT'),('FAA','METAR'),('METAR','FAA'),('BOTH','STATIC')):
  cal=x.loc[m['calibration']]
  comp=x.loc[m['comparison']]
  if scenario!='FULL':
   cal=mask_source_family(cal,scenario)
   comp=mask_source_family(comp,scenario)
  pcal=model.predict_proba(cal)[:,1]
  raw=model.predict_proba(comp)[:,1]
  p,shift=calibrate(pcal,y['calibration'],raw)
  results[scenario]=dict(
   fallbackVariant=fallback,calibrationRows=len(pcal),comparisonRows=len(p),
   calibrationOnlyShift=shift,calibrated=metrics(y['comparison'],p),
   independentlyFittedFallback=measured[fallback]['calibrated'],
   pairedRobustMinusFallbackBrier=paired_day_ci(days,y['comparison'],pred[fallback],p),
   advisorDailyCapacities=evaluate_review_budget(days[order],y['comparison'][order],
    {'DROPOUT_ROBUST':p[order],'FITTED_FALLBACK':pred[fallback][order]}))
 return dict(candidate='AVAILABILITY_ROBUST_JOINT_RESEARCH_ONLY',
  fixedOutageMix=dict(zip(DROPOUT_SCENARIOS,DROPOUT_MIX)),
  deterministicAssignmentSeedSha256=hashlib.sha256(DROPOUT_SEED.encode()).hexdigest(),
  trainingSourceOutageCounts=counts,actualCpuFitSeconds=round(elapsed,4),
  inputFeatures=39,scenarioCalibrationsFittedOnlyOnHistoricalCalibration=True,
  actualSourceReceiptsQualified=False,customerReady=False,scenarios=results)

def fit(x,m,y,*,outages=False):
 z=CatBoostClassifier(iterations=200,depth=5,learning_rate=.045,
  l2_leaf_reg=8,thread_count=2,random_seed=20261221,
  verbose=False,allow_writing_files=False)
 began=time.perf_counter()
 z.fit(x.loc[m['train']],y['train'],cat_features=list(FIELDS))
 seconds=time.perf_counter()-began
 pcal=z.predict_proba(x.loc[m['calibration']])[:,1]
 raw=z.predict_proba(x.loc[m['comparison']])[:,1]
 p,shift=calibrate(pcal,y['calibration'],raw)
 importance=z.get_feature_importance()
 top=[{'name':x.columns[int(i)],'relativeImportance':round(float(importance[i]),5)}
  for i in np.argsort(-importance)[:10] if importance[i]>0]
 stress={}
 if outages:
  for family in ('FAA','METAR','BOTH'):
   # Calibrator is fitted to the SAME original calibration probabilities, never outage outcomes.
   masked=mask_source_family(x.loc[m['comparison']],family)
   masked_raw=z.predict_proba(masked)[:,1]
   stress[family],same_shift=calibrate(pcal,y['calibration'],masked_raw)
   need(same_shift==shift,'Frozen calibration changed under outage')
 return dict(inputFeatures=len(x.columns),actualCpuFitSeconds=round(seconds,4),
  calibrated=metrics(y['comparison'],p),raw=metrics(y['comparison'],raw),
  calibrationOnlyShift=shift,realFeatureImportance=top,customerReady=False),p,stress
def run(a):
 need(not a.out.exists(),'Output already exists; never overwrite original experiment')
 d,m=cohort(a.cohort)
 fa=json.loads((a.faa/'faa-feature-audit.json').read_text())
 wx=json.loads((a.metar/'source-feature-audit.json').read_text())
 source=qualify(m,fa,wx)
 fpath=a.faa/'faa-original-bts-source-private.npz'
 wpath=a.metar/'source-weather-private.npz'
 need(sha(fpath)==fa['sourcePrivateVectorSha256']
  and sha(wpath)==wx['privateInRunnerWeatherVectorsSha256'],
  'Original source private vector fingerprint drift')
 with np.load(fpath,allow_pickle=False) as ff,np.load(wpath,allow_pickle=False) as ww:
  f={h:ff[h] for h in ff.files};w={h:ww[h] for h in ww.files}
 check_arrays(f,w,len(d))
 base=d[list(FIELDS)]
 r=dict(schema='travnr-pilot-original-six-hub-joint-faa-metar-v2',
  status='ARCHIVED_ORIGINAL_SOURCES_ONLY_NOT_LIVE',
  sourceOriginalFlightCohortSha256=source,
  originalFaaSha256=fa['sourceOriginalFaaParquetSha256'],
  originalIem60StationMonthSha256=[x['sourceSha256'] for x in wx['sourceRecords']],
  actualSixHubFlightRows=len(d),sourceRoleCounts=m['parts'],
  originalFaaRowCounts=fa['originalFaaRecords'],
  modelFitCount=0,modelComparisons={},targets=list(HEADS),
  historicalProxyHorizonMinutes=[360,120],
  originalSourceReceiverReceiptVerified=False,
  independentNewFutureHoldoutEvaluated=False,
  actualAirlineScheduleVersionAvailableAtRealCutoffVerified=False,
  customerReady=False,customerModelReleased=False,
  originalSourceFlightRowsOrModelWeightsUploaded=False)
 for name in HEADS:
  masks={p:((d.split==p)&d[name].notna()).to_numpy()
   for p in ('train','calibration','comparison')}
  y={p:binary_labels(d.loc[mask,name].to_numpy()) for p,mask in masks.items()}
  need(all(len(z)>100 and set(np.unique(z))=={0,1} for z in y.values()),
   'Separate known and observed real outcomes required')
  days=d.loc[masks['comparison'],'date'].to_numpy()
  hubs=d.loc[masks['comparison'],'origin'].to_numpy()
  ids=d.loc[masks['comparison'],'identity'].to_numpy()
  order=np.lexsort((ids,days))
  static,static_pred,_=fit(base,masks,y)
  r['modelFitCount']+=1
  r['modelComparisons'][name]={}
  for h in ('360','120'):
   measured={'STATIC':static};pred={'STATIC':static_pred}
   outage={}
   for group in ('FAA','METAR','JOINT'):
    model,p,stress=fit(frame(base,f[h],w[h],group),masks,y,outages=group=='JOINT')
    measured[group]=model;pred[group]=p
    if group=='JOINT':outage=stress
    r['modelFitCount']+=1
   q=dict(knownRows={role:len(z) for role,z in y.items()},
    events={role:int(z.sum()) for role,z in y.items()},
    variants=measured,advisorDailyCapacities=evaluate_review_budget(
     days[order],y['comparison'][order],{group:p[order] for group,p in pred.items()}),
    pairedBrierNewMinusStatic={
     group:paired_day_ci(days,y['comparison'],static_pred,pred[group])
     for group in ('FAA','METAR','JOINT')},
    pairedJointMinusMetar=paired_day_ci(days,y['comparison'],
     pred['METAR'],pred['JOINT']),
    sourceNullCells={
     'FAA':{part:int(np.isnan(f[h][masks[part]]).sum()) for part in masks},
     'METAR':{part:int(np.isnan(w[h][masks[part]]).sum()) for part in masks}},
    byMonth={},byAirport={})
   # Compare a frozen joint model deprived of an entire source against a separately
   # fitted model designed for the remaining inputs. Same flights, no outage-driven selection.
   q['sourceOutageStress']={}
   for family,fallback in (('FAA','METAR'),('METAR','FAA'),('BOTH','STATIC')):
    p=outage[family]
    q['sourceOutageStress'][family]=dict(
     comparisonRows=len(p),fallbackVariant=fallback,maskedJoint=metrics(y['comparison'],p),
     independentlyFittedFallback=measured[fallback]['calibrated'],
     pairedMaskedMinusFallbackBrier=paired_day_ci(days,y['comparison'],pred[fallback],p),
     advisorDailyCapacities=evaluate_review_budget(days[order],y['comparison'][order],
      {'MASKED_JOINT':p[order],'FITTED_FALLBACK':pred[fallback][order]}),
     meanAbsoluteChangeFromFullJoint=float(np.abs(p-pred['JOINT']).mean()))
   print('JOINT_SOURCE_OUTAGE_STRESS',json.dumps({
    'target':name,'horizonMinutes':int(h),
    'scenarios':{k:{'maskedAuc':v['maskedJoint']['rocAuc'],
     'fallbackAuc':v['independentlyFittedFallback']['rocAuc'],
     'maskedBrier':v['maskedJoint']['brier'],
     'fallbackBrier':v['independentlyFittedFallback']['brier']}
     for k,v in q['sourceOutageStress'].items()},'customerReady':False}),flush=True)
   q['availabilityRobustJoint']=availability_robust_fit(
    frame(base,f[h],w[h],'JOINT'),masks,y,d['identity'].astype(str).to_numpy(),int(h),
    days,order,measured,pred)
   r['modelFitCount']+=1
   print('JOINT_AVAILABILITY_ROBUST_RESEARCH',json.dumps({
    'target':name,'horizonMinutes':int(h),
    'trainingOutages':q['availabilityRobustJoint']['trainingSourceOutageCounts'],
    'scenarios':{key:{'robustAuc':v['calibrated']['rocAuc'],
     'fallbackAuc':v['independentlyFittedFallback']['rocAuc'],
     'robustBrier':v['calibrated']['brier'],
     'fallbackBrier':v['independentlyFittedFallback']['brier']}
     for key,v in q['availabilityRobustJoint']['scenarios'].items()},'customerReady':False}),flush=True)
   for month in ('2026-04','2026-05','2026-06'):
    select=np.array([date.startswith(month) for date in days])
    if select.sum()>100 and len(np.unique(y['comparison'][select]))==2:
     q['byMonth'][month]={g:metrics(y['comparison'][select],p[select]) for g,p in pred.items()}
   for apt in m['airports']:
    select=hubs==apt
    if select.sum()>100 and len(np.unique(y['comparison'][select]))==2:
     q['byAirport'][apt]={g:metrics(y['comparison'][select],p[select]) for g,p in pred.items()}
   r['modelComparisons'][name][h]=q
   print('JOINT_ACTUAL_SOURCE_MODELS',json.dumps({
    'target':name,'horizonMinutes':int(h),
    'auc':{group:round(z['calibrated']['rocAuc'],5)
     for group,z in measured.items()},
    'brier':{group:round(z['calibrated']['brier'],6)
     for group,z in measured.items()},'customerReady':False}),flush=True)
 need(r['modelFitCount']==18,'Actual 14 original plus four new availability-robust fits required')
 a.out.mkdir()
 (a.out/'report.json').write_text(json.dumps(r,indent=2,sort_keys=True,allow_nan=False)+'\n')
 lines=['# Original FAA + IEM weather vs static on exactly same six-hub BTS flights','',
 '**Retrospective only, not customer ready.** T6/T2 historical original source proxies are NOT proven real received timestamps or airline issued schedule.',
 '','| Target | Horizon | Comparison flights | Static AUC | FAA AUC | IEM AUC | Joint AUC | Static Brier | FAA Brier | IEM Brier | Joint Brier |',
 '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|']
 for head,hh in r['modelComparisons'].items():
  for h,q in hh.items():
   v=q['variants']
   lines.append('| '+head+' | T−'+str(int(h)//60)+'h | '+
    str(q['knownRows']['comparison'])+' | '+
    ' | '.join(f"{v[g]['calibrated']['rocAuc']:.5f}" for g in GROUPS)+' | '+
    ' | '.join(f"{v[g]['calibrated']['brier']:.6f}" for g in GROUPS)+' |')
 lines+=['','Original Apr–Jun 2026 evaluation period was previously exposed. Original per-airport and monthly grades, source null counts, feature importance, actual fit seconds, 5/10/20% advisor false reviews and paired date uncertainty in report.json. No original flight rows or fitted weights uploaded.']
 (a.out/'report.md').write_text('\n'.join(lines)+'\n')
 print('PILOT_REAL_ORIGINAL_FAA_IEM_JOINT_18_MODEL_FITS',json.dumps({
  'fits':r['modelFitCount'],'customerReady':False}),flush=True)
if __name__=='__main__':
 cli=argparse.ArgumentParser()
 cli.add_argument('cohort',type=Path)
 cli.add_argument('faa',type=Path)
 cli.add_argument('metar',type=Path)
 cli.add_argument('out',type=Path)
 run(cli.parse_args())
