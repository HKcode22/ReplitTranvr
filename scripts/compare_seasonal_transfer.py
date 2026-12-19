#!/usr/bin/env python3
"""Same-month, same-leg May/June 2024 score transfer of two frozen CatBoost sets.

The original genuine Jan-only fitted weights and the 2023 multi-season + Jan
fitted weights have identical Feb 2024 calibration dates and nine features.
This compares the two at the ORIGINAL 120k May/June source cohort and separately
its January-prevalence constant. April 2024 labels are not opened. May/June
were exposed in previous project-wide research: NOT pristine or deployable.
"""
import argparse,hashlib,json
from pathlib import Path
import numpy as np
from scipy.special import expit,logit
from catboost import CatBoostClassifier
from compare_family_catboost import HEADS,FIELDS,metrics,paired_day_ci,review
from evaluate_catboost_transfer import read_export
from score_catboost_bundle import verify_report

def need(x,reason):
 if not x:raise ValueError('SEASONAL_TRANSFER_REFUSED: '+reason)

MAX_CBM_BYTES=40*1024*1024  # measured seasonal cancellation model ~27.7 MiB; bounded by SHA\ndef load_sha_checked_model(directory,head,sha):
 p=Path(directory)/(head+'.cbm')
 need(p.is_file() and not p.is_symlink() and 0<p.stat().st_size<MAX_CBM_BYTES,
  'model file not present/too large '+head)
 need(hashlib.sha256(p.read_bytes()).hexdigest()==sha,
  'actual model file sha mismatch '+head)
 m=CatBoostClassifier()
 m.load_model(str(p))
 need(m.feature_names_==[str(i) for i in range(len(FIELDS))],
  'frozen nine schedule features changed '+head)
 return m

def calibrated(m,x,offset):
 need(type(offset) in (float,int) and np.isfinite(offset) and abs(offset)<20,
  'invalid frozen February offset')
 prob=np.asarray(m.predict_proba(x)[:,1],dtype=float)
 return expit(logit(np.clip(prob,1e-6,1-1e-6))+offset)

def measure(archive,seasonal_root,prior_report,transfer):
 archive=Path(archive);seasonal_root=Path(seasonal_root)
 original=json.loads((archive/'catboost-cohort'/'catboost-report.json').read_text())
 initial=json.loads((archive/'js-reference'/'family-report.json').read_text())
 seasonal=json.loads((seasonal_root/'seasonal'/'seasonal-catboost-comparison.json').read_text())
 previous=json.loads(Path(prior_report).read_text())
 manifest,rows=read_export(Path(transfer))
 verify_report(original)
 need(seasonal.get('status')=='SIX_HEAD_MATCHED_2023_SEASONS_HISTORICAL_ABLATION_NO_PROMOTION' and
  seasonal['heldApril2024OutcomesUsed'] is False and seasonal['automaticPromotionAllowed'] is False and
  seasonal['customerReady'] is False and seasonal['originalModelRunId']==50477543604,
  'unverified six-head pre-cutoff seasonal model bundle')
 need(seasonal['originalSourceSha256']==original['sourceSha256']==
  previous['originalModelSourceSha256'],'January training source changed')
 need(manifest['sourceSha256']==previous['transferSourceSha256'] and
  manifest['sourceAudit']==previous['sourceAudit'] and
  manifest['rows']==previous['transferRows'],'May/June source not identical to original')
 need(previous['aprilSealed'] is True and previous['customerReady'] is False,
  'April or customer release changed')
 need(len(rows)==120000 and set(seasonal['sixHeads'])==set(HEADS),
  'same-period target sample missing')
 dates=np.asarray([r['date'] for r in rows])
 ids=np.asarray([r['identity'] for r in rows])
 features=np.asarray([[r['fields'][k] for k in FIELDS] for r in rows],dtype=object)
 outcome={};reviews=None
 for head in HEADS:
  orig=original['sixFamilies'][head]
  sea=seasonal['sixHeads'][head]
  need(sea['originalJanOnlyModelSha256']==orig['modelSha256'] and
   sea['noAprilOutcomeUse'] is True and sea['noCustomerModelPromotion'] is True,
   'original comparator or research flags changed '+head)
  a=load_sha_checked_model(archive/'catboost-cohort'/'models',head,orig['modelSha256'])
  b=load_sha_checked_model(seasonal_root/'seasonal'/'models',head,sea['seasonalModelSha256'])
  eligible=np.fromiter((r['labels'][head] is not None for r in rows),dtype=bool)
  y=np.asarray([r['labels'][head] for r,yes in zip(rows,eligible) if yes],dtype=np.int8)
  need(len(y)>=1000 and 0<int(np.sum(y,dtype=np.int64))<len(y) and
   len(y)==previous['sixFamilies'][head]['observedRows'],'observed label coverage mismatch '+head)
  x=features[eligible];date=dates[eligible];name=ids[eligible]
  po=calibrated(a,x,orig['calibrationInterceptShift'])
  pn=calibrated(b,x,sea['februaryOnlyCalibrationInterceptShift'])
  reference=metrics(y,po)
  new=metrics(y,pn)
  old=previous['sixFamilies'][head]
  need(abs(reference['brier']-old['mayJune']['brier'])<2e-8,
   'actual old May/Jun model scores no longer reproduce original source '+head)
  need(reference['positives']==new['positives']==old['events'],
   'target prevalence differs between models '+head)
  prior=initial['targets'][head]['trainPositives']/initial['targets'][head]['trainedOn']
  need(0<prior<1,'train-only original constant not available '+head)
  constant=metrics(y,np.full(len(y),prior))
  need(abs(constant['brier']-old['janOnlyConstant']['brier'])<2e-8,
   'frozen original constant not reproduced '+head)
  grouped={}
  for month in ('2024-05','2024-06'):
   subset=np.asarray([d.startswith(month) for d in date],dtype=bool)
   grouped[month]=dict(original=metrics(y[subset],po[subset]),
    seasonal=metrics(y[subset],pn[subset]))
  paired=paired_day_ci(date,y,po,pn,replicates=320)
  outcome[head]={
   'rows':len(y),'positives':int(np.sum(y,dtype=np.int64)),
   'oldJanOnly':reference,'preCutoffSeasonal':new,'originalJanTrainConstant':constant,
   'seasonalMinusJanOnlyBrier':new['brier']-reference['brier'],
   'seasonalMinusOriginalConstantBrier':new['brier']-constant['brier'],
   'pairedServiceDateBootstrap':paired,'byMonth':grouped,
   'modelSha256Original':orig['modelSha256'],
   'modelSha256Seasonal':sea['seasonalModelSha256'],
   'frozenFebruaryShifts':{
    'original':orig['calibrationInterceptShift'],
    'seasonal':sea['februaryOnlyCalibrationInterceptShift']},
   'heldAprilOutcomeScored':False}
  if head=='material_60':
   reviews=review(date,name,y,po,pn)
 return {
  'status':'SIX_HEAD_SAME_2024_MAY_JUNE_SEASONAL_TRANSFER_NO_PROMOTION',
  'originalSourceSha256':original['sourceSha256'],
  'seasonalSourceSha256':seasonal['olderSeasonSources'],
  'transferSourceSha256':manifest['sourceSha256'],
  'samples':len(rows),'originalSourceRunId':50477543604,
  'originalTemporalTransferRunId':50479474224,
  'preCutoffSeasonalRunId':50482298739,
  'sixHeads':outcome,'materialDailyReview':reviews,
  'original2024AprilProtectedOutcomesUnscored':True,
  'mayJuneProjectWideAlreadyExposed':True,
  'bothModelsAndFebruaryCalibrationFrozen':True,
  'customerReady':False,'liveForecast':False,
  'automaticPromotionAllowed':False,'newTMinusIssueEvidence':False,
  'limitations':[
   'BTS historical published schedule attributes are not independently issued-as-of T minus 6 source evidence',
   'March model development and May-June transfer were previously exposed across this project',
   'No held-out 2024 April outcome was analyzed, tuned or reported',
   'Same-row Brier/AUC/AP/calibration and 5/10/20 review are not customer interventions',
   'A model can improve ranking yet still fail a constant-risk reference on out-of-period months']
 }
def main():
 p=argparse.ArgumentParser()
 p.add_argument('original_archived_models',type=Path)
 p.add_argument('seasonal_model_artifact',type=Path)
 p.add_argument('old_may_june_report',type=Path)
 p.add_argument('may_june_source_export',type=Path)
 a=p.parse_args()
 out=measure(a.original_archived_models,a.seasonal_model_artifact,
  a.old_may_june_report,a.may_june_source_export)
 output=a.may_june_source_export/'seasonal-may-june-comparison.json'
 output.write_text(json.dumps(out,indent=2)+'\n')
 print('FROZEN_SIX_HEAD_SEASONAL_MAY_JUNE_MATCHED_RESEARCH_PASS')
 for name,r in out['sixHeads'].items():
  print(name,'original',round(r['oldJanOnly']['brier'],7),
   'seasonal',round(r['preCutoffSeasonal']['brier'],7),
   'janConstant',round(r['originalJanTrainConstant']['brier'],7),
   '95% service-date difference',r['pairedServiceDateBootstrap']['interval95'])
 print('MATERIAL_REVIEW',json.dumps(out['materialDailyReview']))
if __name__=='__main__':main()
