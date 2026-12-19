#!/usr/bin/env python3
"""2023 four-season + Jan2024 versus Jan-only SAME-MARCH frozen CatBoost models.

Older seasons: Feb/May/Aug/Nov 2023. The original real Jan2024 fit, Feb
calibration, March development, protected April populations remain identical
to previously SHA-verified experiment 50477543604. Frozen original six
model files and 2024 source/label catalog are verified before comparison.
March 2024 and these older months have been used in earlier research; this
is a fixed historical ablation, not independently prospectively acceptable.
"""
import argparse,hashlib,json
from collections import Counter
from pathlib import Path
import numpy as np
from catboost import CatBoostClassifier
from scipy.special import expit,logit
from compare_family_catboost import HEADS,FIELDS,PARAMS,calibrate,metrics,paired_day_ci,review
from score_catboost_bundle import verify_report

def need(ok,why):
 if not ok:raise ValueError('SEASONAL_COHORT_REFUSED: '+why)

def validate_seasonal(r):
 months=('2023-02','2023-05','2023-08','2023-11')
 need(r.get('status')=='FOUR_PRE_CUTOFF_2023_SEASONS_DEVELOPMENT_ONLY','wrong older study')
 need(r.get('trainingOnly') is True and r.get('april2024OutcomesRead') is False and
  r.get('customerReady') is False and r.get('original2024CohortUntouched') is True,
  'not source-safe research')
 need(tuple(r.get('predeclaredMonths',()))==months and
  r.get('sourceAudit',{}).get('sourceOutcomeAudit',{}).get('protectedHoldoutOutcomesAudited') is False,
  'unapproved older-source month')
 need(tuple(r['sourceAudit']['sourceOutcomeAudit']['byServiceMonth'])==months,
  'unexpected raw source quality month')
 need(r['sampleFraction']==.25 and r['reservoirCap']==100000 and
  r['selectedSchedules']>10000,'unbounded/biased older sample')
 need(sum(r['monthCounts'].values())==r['selectedSchedules'] and
  all(r['monthCounts'].get(m,0)>1000 for m in months),'seasonal calendar underrepresented')
 need(tuple(x['filename'] for x in r['sourceSha256'])==
  ('bts_2023_02.csv','bts_2023_05.csv','bts_2023_08.csv','bts_2023_11.csv'),
  'source month catalog mismatch')
 return months

def research_rows(path,required=None):
 rows=[];ids=set()
 for line in Path(path).open():
  r=json.loads(line)
  date=r.get('date','')
  if required=='seasonal_train':
   need(r.get('split')=='seasonal_train' and date[:7] in
    ('2023-02','2023-05','2023-08','2023-11'),'leakage from future month')
  else:
   split=r.get('split')
   need(split in ('train','calibration','comparison'),'sealed April was serialized')
   need((split=='train' and '2024-01-01'<=date<='2024-01-31') or
    (split=='calibration' and '2024-02-01'<=date<='2024-02-29') or
    (split=='comparison' and '2024-03-01'<=date<='2024-03-31'),
    'unexpected original calendar split')
  f=r.get('fields')
  need(type(f) is dict and set(f)==set(FIELDS) and
   f['route']==f['origin']+'-'+f['dest'],'changed source schedule contract')
  q=r.get('labels')
  need(type(q) is dict and set(q)==set(HEADS) and all(
   v is None or type(v) is int and v in (0,1) for v in q.values()),'different outcome target')
  identity=r.get('identity')
  need(identity and identity not in ids,'duplicate included service')
  ids.add(identity)
  need((required=='seasonal_train' or
   (r['split']=='comparison')==('nodeReference' in r)),
   'original March logistic baseline absent or contaminated')
  rows.append(r)
 return rows,ids

def evaluate(original_root,season_root,model_root):
 original_root=Path(original_root);season_root=Path(season_root);model_root=Path(model_root)
 legacy=json.loads((model_root/'catboost-cohort'/'catboost-report.json').read_text())
 original=json.loads((original_root/'cohort.json').read_text())
 seasonal=json.loads((season_root/'seasonal-manifest.json').read_text())
 baseline=json.loads((model_root/'js-reference'/'family-report.json').read_text())
 verify_report(legacy);validate_seasonal(seasonal)
 need(original['sourceSha256']==legacy['sourceSha256']==baseline['sourceSha256'],
  'original Jan-Apr source fingerprint does not match frozen historical models')
 need(original['sourceAudit']==legacy['sourceAudit']==baseline['sourceAudit'],
  'changed Jan-Apr source cleaning or source sample')
 need(original['holdoutOutcomes']=='SEALED' and original['holdoutExported'] is False and
  original['cohort']['sealed']==legacy['cohort']['sealed'] and
  original['cohort']['comparison']==legacy['cohort']['comparison'],
  '2024 March/April contract differs from original frozen run')
 ref,refids=research_rows(original_root/'development.jsonl')
 extra,extraids=research_rows(season_root/'seasonal.jsonl','seasonal_train')
 need(len(refids)==sum(original['cohort'][k] for k in ('train','calibration','comparison')),
  'missing original 2024 population')
 need(len(extra)==seasonal['selectedSchedules'] and not refids.intersection(extraids),
  'overlap of source identities or seasonal count mismatch')
 for head in HEADS:
  need(sum(r['labels'][head] is not None for r in extra)==seasonal['knownLabels'][head],
   'per-target older-season label mismatch '+head)
 dataset=extra+ref
 x=np.asarray([[r['fields'][k] for k in FIELDS] for r in dataset],dtype=object)
 splits=np.asarray([r['split'] for r in dataset])
 dates=np.asarray([r['date'] for r in dataset])
 ids=np.asarray([r['identity'] for r in dataset])
 observed={head:np.asarray([r['labels'][head] for r in dataset],dtype=object)
  for head in HEADS}
 result={}
 reviews=None
 (season_root/'models').mkdir(exist_ok=True)
 for head in HEADS:
  y=observed[head]
  eligible=np.fromiter((v is not None for v in y),dtype=bool)
  train=eligible&np.isin(splits,('seasonal_train','train'))
  cal=eligible&(splits=='calibration')
  dev=eligible&(splits=='comparison')
  ytrain=np.asarray(y[train],dtype=np.int8)
  ycal=np.asarray(y[cal],dtype=np.int8)
  ydev=np.asarray(y[dev],dtype=np.int8)
  known=baseline['targets'][head]
  old=legacy['sixFamilies'][head]
  need(np.sum(train)>known['trainedOn']+5000 and
   int(np.sum(cal))==old['calibrationRows'] and
   int(np.sum(dev))==old['developmentRows']==known['comparedOn'] and
   int(np.sum(ydev,dtype=np.int64))==known['comparisonPositives'] and
   0<int(np.sum(ytrain,dtype=np.int64))<len(ytrain),
   'target eligibility or comparison population mismatch: '+head)
  path=model_root/'catboost-cohort'/'models'/(head+'.cbm')
  need(path.is_file() and not path.is_symlink() and
   hashlib.sha256(path.read_bytes()).hexdigest()==old['modelSha256'],
   'original comparator weights changed '+head)
  refmodel=CatBoostClassifier()
  refmodel.load_model(str(path))
  need(refmodel.feature_names_==[str(i) for i in range(len(FIELDS))],
   'original model feature contract')
  refraw=np.asarray(refmodel.predict_proba(x[dev])[:,1],dtype=float)
  pref=expit(logit(np.clip(refraw,1e-6,1-1e-6))+old['calibrationInterceptShift'])
  refmetrics=metrics(ydev,pref)
  need(abs(refmetrics['brier']-old['catboost']['brier'])<2e-8,
   'original frozen March same-row prediction parity '+head)
  model=CatBoostClassifier(**PARAMS)
  model.fit(x[train],ytrain,cat_features=list(range(len(FIELDS))))
  pcal=model.predict_proba(x[cal])[:,1]
  pdevraw=model.predict_proba(x[dev])[:,1]
  pdev,shift=calibrate(pcal,ycal,pdevraw)
  candidate=metrics(ydev,pdev)
  constantOriginal=metrics(ydev,np.full(len(ydev),known['trainPositives']/known['trainedOn']))
  constantSeasonal=metrics(ydev,np.full(len(ydev),float(np.mean(ytrain))))
  save=season_root/'models'/(head+'.cbm')
  model.save_model(str(save))
  fingerprint=hashlib.sha256(save.read_bytes()).hexdigest()
  diff=paired_day_ci(dates[dev],ydev,pref,pdev,replicates=320)
  result[head]={
   'trainRows':len(ytrain),'olderSeasonTrainRows':int(np.sum(eligible&(splits=='seasonal_train'))),
   'jan2024OriginalTrainRows':int(np.sum(eligible&(splits=='train'))),
   'calibrationRows':len(ycal),'developmentRows':len(ydev),
   'developmentEvents':int(np.sum(ydev,dtype=np.int64)),
   'originalJanOnlyCatBoost':refmetrics,'seasonalCatBoost':candidate,
   'brierDifferenceSeasonalMinusJanOnly':candidate['brier']-refmetrics['brier'],
   'janOnlyTrainConstant':constantOriginal,'expandedTrainConstant':constantSeasonal,
   'pairedServiceDateInterval':diff,'februaryOnlyCalibrationInterceptShift':float(shift),
   'originalJanOnlyModelSha256':old['modelSha256'],'seasonalModelSha256':fingerprint,
   'noAprilOutcomeUse':True,'noCustomerModelPromotion':True}
  if head=='material_60':
   reviews=review(dates[dev],ids[dev],ydev,pref,pdev)
 conclusion=['higher','lower','equal']
 return {
  'status':'SIX_HEAD_MATCHED_2023_SEASONS_HISTORICAL_ABLATION_NO_PROMOTION',
  'preCutoffTrainingMonths':['2023-02','2023-05','2023-08','2023-11','2024-01'],
  'originalModelRunId':50477543604,
  'originalSourceSha256':legacy['sourceSha256'],
  'olderSeasonSources':seasonal['sourceSha256'],
  'olderSeasonSourceQuality':seasonal['sourceAudit'],
  'sampledOlderSchedules':len(extra),'originalJanFebMar':original['cohort'],
  'features':list(FIELDS),'parameters':PARAMS,
  'sixHeads':result,'materialDailyReview':reviews,
  'heldApril2024OutcomesUsed':False,'marchDevelopmentExposed':True,
  'laterMayJuneProjectExposed':True,'futureIssuedAsOfQualified':False,
  'modelServingChanged':False,'customerReady':False,'automaticPromotionAllowed':False,
  'limitations':['2023 four-season historical research not newly pristine across project',
   'Exact original 2024 March cohort is development, not final acceptance',
   'April 2024 protected test remains SEALED and not exported',
   '2023 and 2024 BTS final schedule does not establish real T-6 input issue time',
   'Review quota benchmark is not a real advisor intervention outcome']
 }
def main():
 p=argparse.ArgumentParser()
 p.add_argument('same_2024_development',type=Path)
 p.add_argument('pre_cutoff_2023_seasons',type=Path)
 p.add_argument('original_archive',type=Path)
 a=p.parse_args()
 r=evaluate(a.same_2024_development,a.pre_cutoff_2023_seasons,a.original_archive)
 out=a.pre_cutoff_2023_seasons/'seasonal-catboost-comparison.json'
 out.write_text(json.dumps(r,indent=2)+'\n')
 print('SIX_HEAD_2023_SEASONAL_CATBOOST_RESEARCH_TRAINED_NO_PROMOTION')
 for head,z in r['sixHeads'].items():
  print(head,'n',z['developmentRows'],'old',round(z['originalJanOnlyCatBoost']['brier'],7),
   'new',round(z['seasonalCatBoost']['brier'],7),'delta',round(z['brierDifferenceSeasonalMinusJanOnly'],7),
   'AUC',z['seasonalCatBoost']['rocAuc'])
 print('MATERIAL_5_10_20',json.dumps(r['materialDailyReview']))
if __name__=='__main__':main()
