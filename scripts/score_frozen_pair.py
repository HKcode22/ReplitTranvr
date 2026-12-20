#!/usr/bin/env python3
"""Paired retrospective cancellation/material risk: never a customer alert.

These are independently trained BTS-final-schedule P(C) and P(C or D60).
The second includes cancellations and operated departure delay >=60.
C must be a subset of material disruption at the outcome level, but
independently trained models need not obey that inequality. Never silently
clamp, average, or transform contradictory model predictions into
a fabricated operational operated-flight delay distribution.
"""
import argparse,json,math
from pathlib import Path
from score_frozen_research import read_json,read_verified_bundle,score

def require(ok,msg):
 if not ok:raise ValueError('PAIR_RESEARCH_REFUSED: '+msg)

def join_predictions(cancel,material):
 require(isinstance(cancel,dict) and isinstance(material,dict),'two model outputs required')
 require(cancel.get('head')=='cancellation' and material.get('head')=='material_60',
  'expected separate cancellation and direct material heads')
 for x in (cancel,material):
  require(x.get('customerReady') is False and x.get('asOfQualified') is False and
   x.get('alertAuthorized') is False and x.get('actionAuthorized') is False,
   'unqualified research output flags must all be FALSE')
  require(x.get('status') in (
    'RESEARCH_ONLY_RETROSPECTIVE_SCHEDULE_PROXY',
    'RESEARCH_ONLY_INSUFFICIENT_SCHEDULE_SUPPORT'),
    'unrecognized or potentially live model result')
  probability=x.get('riskProbability')
  if probability is not None:
   require(type(probability) in (int,float) and math.isfinite(probability) and
    0<=probability<=1,'invalid numerical research probability')
 both_supported=all(
  x['status']=='RESEARCH_ONLY_RETROSPECTIVE_SCHEDULE_PROXY' and
  x['riskProbability'] is not None for x in (cancel,material))
 if not both_supported:
  require(all(x['riskProbability'] is None for x in (cancel,material)),
   'asymmetric coverage requires abstaining on both output heads')
  status='RESEARCH_ONLY_PAIR_INSUFFICIENT_SHARED_SUPPORT'
  consistent=None;gap=None
 else:
  gap=material['riskProbability']-cancel['riskProbability']
  consistent=gap>=0
  status=('RESEARCH_ONLY_TWO_HEADS_COHERENT_STATIC' if consistent else
   'RESEARCH_ONLY_TWO_HEADS_INCONSISTENT_ABSTAIN_COMBINED')
 return {
  'schema':'travnr-pilot-retrospective-paired-risk-v1',
  'status':status,
  'source':'HISTORICAL_FINAL_PUBLISHED_BTS_STATIC',
  'cancellationProbability':cancel['riskProbability'] if both_supported else None,
  'directCancellationOr60MinuteDepartureDelayProbability':
   material['riskProbability'] if both_supported else None,
  'outcomeFamilyConsistent':consistent,
  'materialMinusCancellationProbability':gap,
  'conditionalOperatedDelay60Probability':None,
  'conditionalSeverityNotIndependentlyFitted':True,
  'compositeProbabilityNeverClampedOrInvented':True,
  'originalAirlineScheduleReceipt':False,
  'asOfQualified':False,'customerReady':False,
  'alertAuthorized':False,'actionAuthorized':False,'advisorReviewSuggested':False,
  'noAutoRebooking':True,
  'humanReviewRequiredBeforeRealDecisions':True,
  'limitations':'Retrospective BTS only. No issued T-minus flight data, genuine uncertainty interval, authorized waiver or future prospective validation.'
 }

def score_pair(cancel_bundle,cancel_model,cancel_sha,material_bundle,
               material_model,material_sha,schedule,variant):
 require(isinstance(cancel_bundle,dict) and isinstance(material_bundle,dict),
  'two independent research bundle manifests required')
 require(cancel_bundle.get('head')=='cancellation' and
  material_bundle.get('head')=='material_60','incorrect target family pairing')
 for attr in ('schema','sourceCodeSha','sourceMonthHashes','referenceRows',
              'trainSchedules','referenceThrough','trainedThrough','staticFields'):
  require(cancel_bundle.get(attr)==material_bundle.get(attr),
   'nonidentical original-source, fitting or code identity '+attr)
 require(cancel_bundle.get('sourceMonthHashes') and
  len(cancel_bundle['sourceMonthHashes'])==25,
  'authenticated exact 25-month research source catalog required')
 a=score(cancel_bundle,cancel_model,cancel_sha,schedule,variant)
 b=score(material_bundle,material_model,material_sha,schedule,variant)
 return join_predictions(a,b)

def main():
 p=argparse.ArgumentParser(description=__doc__)
 for head in ('cancellation','material'):
  p.add_argument('--'+head+'-bundle',type=Path,required=True)
  p.add_argument('--'+head+'-bundle-sha256',required=True)
  p.add_argument('--'+head+'-model',type=Path,required=True)
  p.add_argument('--'+head+'-model-sha256',required=True)
 p.add_argument('--anonymous-schedule',type=Path,required=True)
 p.add_argument('--variant',choices=('history','bank','network','holiday'),required=True)
 x=p.parse_args()
 cancel_bundle=read_verified_bundle(x.cancellation_bundle,x.cancellation_bundle_sha256)
 material_bundle=read_verified_bundle(x.material_bundle,x.material_bundle_sha256)
 require(x.anonymous_schedule.is_file() and not x.anonymous_schedule.is_symlink(),
  'anonymous schedule must be a local plain file')
 require(x.anonymous_schedule.stat().st_size<=4096,
  'schedule input limit exceeded')
 schedule=read_json(x.anonymous_schedule)
 print(json.dumps(score_pair(cancel_bundle,x.cancellation_model,x.cancellation_model_sha256,
  material_bundle,x.material_model,x.material_model_sha256,schedule,x.variant),
  sort_keys=True,allow_nan=False))
if __name__=='__main__':main()
