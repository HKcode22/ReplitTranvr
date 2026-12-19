#!/usr/bin/env python3
"""One fixed post-March 2024 transfer check using already-trained CatBoost.
May and June are later than the Jan fit/Feb calibration/March development
of this candidate, BUT NOT globally pristine across prior 34-month studies.
Absolutely no refit, recalibration or April evaluation is performed.
"""
import argparse
import hashlib
import json
from collections import defaultdict
from pathlib import Path
import numpy as np
from catboost import CatBoostClassifier
from scipy.special import logit,expit
from compare_family_catboost import metrics,paired_day_ci
from score_catboost_bundle import FEATURES,HEADS,verify_report

def require(p,msg):
 if not p:raise ValueError('TRANSFER_EVIDENCE_REFUSED: '+msg)

def read_export(root):
 manifest=json.loads((root/'external-manifest.json').read_text())
 require(manifest.get('status')=='FIXED_MAY_JUNE_2024_EXTERNAL_RETROSPECTIVE_TRANSFER_NO_PROMOTION',
         'unexpected or late source')
 require(manifest.get('aprilProtectedTestRead') is False and
         manifest.get('mayJuneNotPristineAcrossEarlier34MonthProject') is True,
         'test seal / project-wide novelty error')
 require(manifest.get('sourceSelectionMode')=='SCHEDULE_ONLY_ALL_OUTCOMES',
         'target-biased source selection')
 require(manifest.get('customerReady') is False,'published candidate')
 rows=[];ids=set()
 for line in (root/'external.jsonl').open():
  r=json.loads(line)
  require(r.get('split')=='temporal_transfer' and
    '2024-05-01'<=r.get('date','')<='2024-06-30','unexpected split or April')
  f=r.get('fields',{})
  require(type(f) is dict and set(f)==set(FEATURES)
   and f['route']==f['origin']+'-'+f['dest']
   and all(type(v) is str for v in f.values()),'forbidden or malformed feature')
  y=r.get('labels')
  require(type(y) is dict and set(y)==set(HEADS)
   and all(x is None or type(x) is int and x in (0,1) for x in y.values()),
   'target semantics corrupt')
  require('nodeReference' not in r and set(r)=={'split','date','identity','fields','labels'},
   'unknown or postflight predictor in transfer')
  identity=r.get('identity')
  require(type(identity) is str and identity and identity not in ids,'duplicate operating identity')
  ids.add(identity);rows.append(r)
 require(len(rows)==manifest.get('rows') and len(rows)>=1000,'source count mismatch')
 for k in HEADS:
  require(sum(x['labels'][k] is not None for x in rows)==manifest['eligibleByFamily'][k],
    'head-specific eligibility mismatch '+k)
 return manifest,rows

def daily_capture(dates,identities,y,p):
 y=np.asarray(y,dtype=int);p=np.asarray(p,dtype=float)
 res=[]
 for fraction in (.05,.1,.2):
  count=caught=0
  expected=0.0
  for date in sorted(set(dates)):
   idx=[i for i,d in enumerate(dates) if d==date]
   k=int(np.ceil(len(idx)*fraction))
   ranks=sorted(idx,key=lambda i:(-p[i],identities[i]))
   count+=k;caught+=int(y[ranks[:k]].sum())
   expected+=k*float(np.mean(y[idx]))
  positives=int(np.sum(y))
  res.append({'capacity':fraction,'reviewed':count,'captured':caught,
   'materialEvents':positives,'recall':caught/positives if positives else None,
   'precision':caught/count if count else None,
   'falseReviews':count-caught,'missedEvents':positives-caught,
   'uniformDailyRandomExpected':expected})
 return res

def evaluate_transfer(bundle,original,transfer):
 bundle=Path(bundle);transfer=Path(transfer)
 report=json.loads((bundle/'catboost-report.json').read_text());verify_report(report)
 original=json.loads(Path(original).read_text())
 require(original['cohort']['holdout']['outcomes']=='SEALED','original April seal broken')
 manifest,rows=read_export(transfer)
 X=np.asarray([[r['fields'][k] for k in FEATURES] for r in rows],dtype=object)
 dates=[r['date'] for r in rows];ids=[r['identity'] for r in rows]
 outcome={};material_scores=None;material_labels=None;material_dates=None;material_ids=None
 for head in HEADS:
  headReport=report['sixFamilies'][head]
  cbm=bundle/'models'/(head+'.cbm')
  require(cbm.is_file() and not cbm.is_symlink() and cbm.stat().st_size<24*1024*1024,
          'missing bounded model '+head)
  sha=hashlib.sha256(cbm.read_bytes()).hexdigest()
  require(sha==headReport['modelSha256'],'model SHA mismatch '+head)
  m=CatBoostClassifier();m.load_model(str(cbm))
  require(m.feature_names_==[str(i) for i in range(len(FEATURES))],
          'unrecognized feature schema '+head)
  eligible=np.fromiter((r['labels'][head] is not None for r in rows),bool)
  observed=np.asarray([r['labels'][head] for r,ok in zip(rows,eligible) if ok],dtype=np.int8)
  require(len(observed)>100 and 0<int(np.sum(observed,dtype=np.int64))<len(observed),
          'missing observed classes '+head)
  p=m.predict_proba(X[eligible])[:,1]
  shift=headReport['calibrationInterceptShift']
  p=expit(logit(np.clip(p,1e-6,1-1e-6))+shift)
  train=original['targets'][head]
  require(train['trainedOn']==headReport['trainRows'] and
          0<train['trainPositives']<train['trainedOn'],'frozen Jan prior absent')
  prior=train['trainPositives']/train['trainedOn']
  constant=np.full(len(observed),prior)
  n=metrics(observed,p);baseline=metrics(observed,constant)
  subdates=[d for d,ok in zip(dates,eligible) if ok]
  intervals=paired_day_ci(subdates,observed,constant,p)
  perMonth={}
  for month in ('2024-05','2024-06'):
   mask=np.array([d[:7]==month for d in subdates])
   if mask.any():perMonth[month]=metrics(observed[mask],p[mask])
  carrier_groups=defaultdict(list)
  # The index into model probabilities must advance only for eligible rows.
  # Never recompute prefix sums for each flight (quadratic on 120k rows).
  for j,i in enumerate(np.flatnonzero(eligible)):
   carrier_groups[rows[int(i)]['fields']['carrier']].append(j)
  byCarrier={}
  for carrier,ix in carrier_groups.items():
   if len(ix)>=200:
    sub=metrics(observed[ix],p[ix])
    byCarrier[carrier]={'rows':sub['rows'],'positives':sub['positives'],
      'brier':sub['brier'],'rocAuc':sub['rocAuc'],'averagePrecision':sub['averagePrecision']}
  outcome[head]={
   'observedRows':len(observed),'events':int(observed.sum()),
   'mayJune':n,'janOnlyConstant':baseline,'brierGainVsTrainConstant':baseline['brier']-n['brier'],
   'marchDevelopmentBrier':headReport['catboost']['brier'],
   'mayJuneMinusMarchBrier':n['brier']-headReport['catboost']['brier'],
   'pairedDateBootstrapVsConstant':intervals,
   'byMonth':perMonth,'byCarrier':dict(sorted(byCarrier.items())),
   'frozenModelSha256':sha,'febInterceptUnchanged':shift
  }
  if head=='material_60':
   material_scores=p;material_labels=observed
   material_dates=subdates;material_ids=[r['identity'] for r,ok in zip(rows,eligible) if ok]
 review=daily_capture(material_dates,material_ids,material_labels,material_scores)
 return {
  'status':'POST_MARCH_2024_HISTORICAL_TRANSFER_NO_PROMOTION',
  'sourceAudit':manifest['sourceAudit'],
  'originalModelSourceSha256':report['sourceSha256'],
  'transferSourceSha256':manifest['sourceSha256'],
  'transferRows':len(rows),'transferDates':manifest['dates'],
  'sixFamilies':outcome,'materialReview':review,
  'modelsRefitted':False,'februaryRecalibrated':False,
  'aprilSealed':True,'mayJuneFreshProjectWide':False,
  'historicalFinalScheduleOnly':True,'liveTMinusQualified':False,
  'customerReady':False,'automaticPromotionAllowed':False,
  'limitations':[
    'Later than THIS 2024 model fitting, but May/June already involved in earlier 34-month pilot research; not pristine project-wide',
    'Final BTS scheduled fields are not validated as-of T-24/T-6/T-90 snapshots',
    'No actual advisor intervention, permitted live status or qualified physical outcome clock',
    'No tuning, selection, rescaling or change to candidate parameters after seeing these dates',
    'April 2024 original protected set was not used or evaluated'
  ]}
def main():
 ap=argparse.ArgumentParser();ap.add_argument('bundle',type=Path)
 ap.add_argument('original_node_family_report',type=Path)
 ap.add_argument('external',type=Path)
 args=ap.parse_args();res=evaluate_transfer(args.bundle,args.original_node_family_report,args.external)
 path=args.external/'temporal-transfer-report.json'
 path.write_text(json.dumps(res,indent=2)+'\n')
 print('HISTORICAL_MAY_JUNE_CATBOOST_TRANSFER_EVALUATED_NO_PROMOTION')
 for name,z in res['sixFamilies'].items():
  print(name,'n',z['observedRows'],'Brier',round(z['mayJune']['brier'],6),
    'JanConstant',round(z['janOnlyConstant']['brier'],6),
    'AUC',round(z['mayJune']['rocAuc'],5))
 print('MATERIAL_BUDGET',json.dumps(res['materialReview']))
if __name__=='__main__':main()
