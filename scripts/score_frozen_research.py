#!/usr/bin/env python3
"""Anonymous frozen BTS historical CatBoost research scorer — NOT live alerts.

JSON feature aggregate and CBM must match explicit caller-supplied SHA-256.
No data provider requests, database writes, passenger identifiers, original
issue-time claims or production model promotion. Only the frozen experiment's
published calendar is allowed; unseen origin/route abstains.
"""
import argparse,hashlib,json
from pathlib import Path
import numpy as np
from catboost import CatBoostClassifier
from frozen_schedule_bundle import materialize,SCHEMA

VARIANTS=('history','bank','network','holiday')
def need(ok,why):
 if not ok:raise ValueError('FROZEN_RESEARCH_SCORE_REFUSED: '+why)
def digest(path):
 with path.open('rb') as f:
  h=hashlib.sha256()
  for chunk in iter(lambda:f.read(1048576),b''):h.update(chunk)
 return h.hexdigest()
def verify_local_artifact(path,expected_sha,kind):
 need(isinstance(expected_sha,str) and len(expected_sha)==64 and
  all(v in '0123456789abcdef' for v in expected_sha),
  kind+' requires exact lowercase SHA-256')
 need(isinstance(path,Path) and path.is_file() and not path.is_symlink(),
  kind+' must be a local regular artifact')
 need(digest(path)==expected_sha,kind+' immutable SHA mismatch')
 return path
def read_json(path):
 def reject_duplicates(pairs):
  d={}
  for k,v in pairs:
   if k in d:raise ValueError('FROZEN_RESEARCH_SCORE_REFUSED: duplicate JSON key')
   d[k]=v
  return d
 return json.loads(path.read_text(),object_pairs_hook=reject_duplicates)
def read_verified_bundle(path,expected_sha):
 verify_local_artifact(path,expected_sha,'feature bundle')
 need(path.stat().st_size<=100_000_000,
  'frozen bundle exceeds bounded research size')
 obj=read_json(path)
 need(isinstance(obj,dict) and obj.get('schema')==SCHEMA,
  'unrecognized frozen source bundle schema')
 return obj
def score(bundle,model_file,expected_sha,schedule,variant):
 need(variant in VARIANTS,'unapproved model feature variant')
 verify_local_artifact(model_file,expected_sha,'CatBoost model')
 need(isinstance(bundle,dict) and bundle.get('schema')==SCHEMA and
  bundle.get('head') in ('cancellation','material_60') and
  bundle.get('customerReady') is False and
  bundle.get('promotionAllowed') is False and
  bundle.get('asOfQualified') is False,'unqualified bundle')
 need(isinstance(bundle.get('sourceMonthHashes'),list) and
  len(bundle['sourceMonthHashes'])==25,'expected original 25-month source provenance')
 x=materialize(bundle,schedule,variant)
 # Frozen schedule support is not real current airline coverage. A zero count
 # is an ABSTENTION, never a fabricated low-risk probability.
 from frozen_schedule_bundle import field_key
 route=bundle['networkCounts']['route'].get(
  field_key(schedule,('route',)),0)
 origin=bundle['networkCounts']['origin'].get(
  field_key(schedule,('origin',)),0)
 support={'historicalScheduledOriginCount':origin,'historicalScheduledRouteCount':route}
 if min(origin,route)<1:
  return {'status':'RESEARCH_ONLY_INSUFFICIENT_SCHEDULE_SUPPORT',
   'head':bundle['head'],'riskProbability':None,'support':support,
   'customerReady':False,'asOfQualified':False,'alertAuthorized':False,
   'actionAuthorized':False}
 model=CatBoostClassifier();model.load_model(str(model_file))
 need(model.feature_names_==list(x.columns),'CBM and frozen feature schema differ')
 risk=float(model.predict_proba(x)[:,1][0])
 need(np.isfinite(risk) and 0<=risk<=1,'invalid CatBoost score')
 return {'status':'RESEARCH_ONLY_RETROSPECTIVE_SCHEDULE_PROXY',
  'head':bundle['head'],'riskProbability':risk,'variant':variant,
  'support':support,'source':'HISTORICAL_FINAL_PUBLISHED_BTS_STATIC',
  'predictionTimeSourceQualified':False,
  'originalAirlineScheduleReceipt':False,'airlineWaiverVerified':False,
  'customerReady':False,'asOfQualified':False,'alertAuthorized':False,
  'actionAuthorized':False,'requiresHumanPolicyVerification':True,
  'limitations':'Retrospective revised BTS schedules only; no live T-minus flight or disruption forecast.'}
def main():
 ap=argparse.ArgumentParser()
 ap.add_argument('--bundle',type=Path,required=True)
 ap.add_argument('--bundle-sha256',required=True)
 ap.add_argument('--model',type=Path,required=True)
 ap.add_argument('--model-sha256',required=True)
 ap.add_argument('--variant',choices=VARIANTS,required=True)
 ap.add_argument('--anonymous-schedule',type=Path,required=True)
 args=ap.parse_args()
 b=read_verified_bundle(args.bundle,args.bundle_sha256)
 # Refuse arbitrary passenger/customer/booking fields and unreviewed PNR.
 f=read_json(args.anonymous_schedule)
 print(json.dumps(score(b,args.model,args.model_sha256,f,args.variant),
  sort_keys=True,allow_nan=False))
if __name__=='__main__':main()
