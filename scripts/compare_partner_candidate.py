#!/usr/bin/env python3
"""Two-model same-flight research-only comparison — neutral partner handoff.

Consumes already-computed predictions, NOT arbitrary partner source code or
model pickles; cannot authenticate partner's training claims, BTS original
files, released-at-two-hours evidence, source rights or customer outcomes.
Strict exact schema, source/month/head match, no comparison label leakage and
no protected future cohorts. Missing labels remain missing, never 0.
"""
import argparse,json,math,random,re
from collections import defaultdict
from pathlib import Path

SHA=re.compile(r'^[a-f0-9]{64}$')
HEADS=('cancellation','material_60')
INPUT_KEYS={'schema','status','head','sourceFingerprint','modelRecords','cohort','rows'}
ROW_KEYS={'identity','date','label','baseline','partner'}
MODEL_KEYS={'role','sha256','trainedThrough','sourceScope','asOfVerified','sourceRightsVerified'}
def require(ok,msg):
 if not ok:raise ValueError('PARTNER_COMPARISON_REFUSED: '+msg)
def finite(p):
 return type(p) in (int,float) and math.isfinite(p) and 0<=p<=1
def metrics(rows,field):
 records=[(r[field],r['label'],r['identity']) for r in rows]
 n=len(records);positives=sum(y for _,y,_ in records)
 require(n>=40 and 0<positives<n,'two-class matched sample requires >=40 rows')
 brier=sum((p-y)**2 for p,y,_ in records)/n
 logloss=-sum(y*math.log(max(p,1e-9))+(1-y)*math.log(max(1-p,1e-9))
              for p,y,_ in records)/n
 ordered=sorted(records,key=lambda x:(-x[0],x[2]))
 good=bad=0;not_wins=0.;ap=0.;i=0
 while i<n:
  j=i
  while j<n and ordered[j][0]==ordered[i][0]:j+=1
  pos=sum(v[1] for v in ordered[i:j])
  neg=j-i-pos
  not_wins+=pos*(bad+neg/2)
  good+=pos;bad+=neg
  if pos:ap+=(pos/positives)*(good/(good+bad))
  i=j
 return {'rows':n,'events':positives,'prevalence':positives/n,
  'brier':brier,'logLoss':logloss,
  'rocAuc':1-not_wins/(positives*(n-positives)),
  'averagePrecision':ap}
def ten_percent(rows,field):
 days=defaultdict(list)
 for r in rows:days[r['date']].append(r)
 reviewed=hits=0;expected=0.
 for date,records in days.items():
  k=int(len(records)*.1)
  ranked=sorted(records,key=lambda r:(-r[field],r['identity']))
  reviewed+=k;hits+=sum(x['label'] for x in ranked[:k])
  expected+=k*sum(x['label'] for x in records)/len(records)
 positives=sum(x['label'] for x in rows)
 return {'reviewBudgetFraction':.1,'serviceDays':len(days),
  'reviews':reviewed,'caught':hits,'falseReviews':reviewed-hits,
  'missed':positives-hits,
  'precision':hits/reviewed if reviewed else None,
  'recall':hits/positives if positives else None,
  'randomExpectedCaught':expected,
  'sameBTSRetrospectiveDatesOnly':True}
def paired_day_ci(rows,replications=320):
 days=defaultdict(lambda:[0,0.])
 for r in rows:
  s=days[r['date']];s[0]+=1
  s[1]+=(r['partner']-r['label'])**2-(r['baseline']-r['label'])**2
 if len(days)<7:return None
 blocks=list(days.values());rng=random.Random(20261220)
 out=[]
 for _ in range(replications):
  sampled=rng.choices(blocks,k=len(blocks))
  out.append(sum(x[1] for x in sampled)/sum(x[0] for x in sampled))
 out.sort()
 return {'serviceDays':len(days),'seed':20261220,
  'resamples':replications,
  'interval95':[out[int(replications*.025)],out[int(replications*.975)]],
  'descriptiveNotMultipleComparisonAdjusted':True,
  'notProspective':True}
def compare(data):
 require(type(data) is dict and set(data)==INPUT_KEYS,'exact schema required')
 require(data['schema']=='travnr-pilot-partner-static-predictions-v1' and
  data['status']=='UNVERIFIED_PARTNER_HANDOFF_RESEARCH_ONLY' and
  data['head'] in HEADS and
  type(data['sourceFingerprint']) is str and SHA.fullmatch(data['sourceFingerprint']),
  'source/target/identity contract')
 cohort=data['cohort']
 require(type(cohort) is dict and set(cohort)=={'start','end','previouslyExposed','holdoutUsed'} and
  cohort['start']=='2026-04-01' and cohort['end']=='2026-06-30' and
  cohort['previouslyExposed'] is True and cohort['holdoutUsed'] is False,
  'only already exposed Apr-Jun developer research, no protected test')
 models=data['modelRecords']
 require(type(models) is list and len(models)==2 and
  [x.get('role') for x in models]==['baseline','partner'],'two distinct models required')
 for x in models:
  require(type(x) is dict and set(x)==MODEL_KEYS and
   type(x['sha256']) is str and SHA.fullmatch(x['sha256']) and
   type(x['trainedThrough']) is str and re.fullmatch(r'\d{4}-\d{2}-\d{2}',x['trainedThrough']) and
   x['trainedThrough']<cohort['start'] and
   x['sourceScope']=='BTS_REPORTED_STATIC_FINAL_SCHEDULES_ONLY' and
   x['asOfVerified'] is False and x['sourceRightsVerified'] is False,
   'model version/training cutoff/source provider claim invalid')
 require(models[0]['sha256']!=models[1]['sha256'],'cannot compare a model with itself')
 original=data['rows']
 require(type(original) is list and len(original)<=500000,'bounded identities')
 seen=set();known=paired=[];den={'rows':len(original),'knownLabels':0,
  'unknownLabels':0,'baselineScored':0,'partnerScored':0,'pairedObserved':0,
  'pairedMissingLabels':0,'missingBaselineScores':0,'missingPartnerScores':0}
 for r in original:
  require(type(r) is dict and set(r)==ROW_KEYS and
   type(r['identity']) is str and SHA.fullmatch(r['identity']) and
   type(r['date']) is str and cohort['start']<=r['date']<=cohort['end'] and
   re.fullmatch(r'\d{4}-\d{2}-\d{2}',r['date']),
   'candidate data identity, public date or private/extra fields')
  require(r['identity'] not in seen,'same operating flight repeated')
  seen.add(r['identity'])
  require(r['label'] is None or type(r['label']) is int and r['label'] in (0,1),
   'unknown outcome must be null')
  for field in ('baseline','partner'):
   require(r[field] is None or finite(r[field]),'unknown probability must be null')
  den['knownLabels' if r['label'] is not None else 'unknownLabels']+=1
  for role in ('baseline','partner'):
   den[role+'Scored' if r[role] is not None else 'missing'+role.title()+'Scores']+=1
  if r['baseline'] is not None and r['partner'] is not None:
   if r['label'] is None:den['pairedMissingLabels']+=1
   else:paired.append(r)
 den['pairedObserved']=len(paired)
 result={'schema':'travnr-pilot-partner-model-comparison-result-v1',
  'status':'INSUFFICIENT_VERIFIED_MATCHED_RESEARCH_COMPARISON',
  'targetHead':data['head'],'cohort':cohort,
  'denominators':den,'sourceFingerprintDeclaredOnly':data['sourceFingerprint'],
  'baselineModelSha256':models[0]['sha256'],
  'partnerModelSha256':models[1]['sha256'],
  'measured':None,'independentOriginalSourceReadback':False,
  'partnerTrainingDataLeakageIndependentlyAudited':False,
  'genuineIssuedTMinusTwoModel':False,'customerReady':False,
  'modelPromotionAllowed':False,'futureHoldoutUsed':False,
  'disclaimer':'Candidate manifest is unverified. Earlier exposed BTS evaluation cannot establish 2h forecasting, commercial rights or customer performance.'}
 if len(paired)>=40 and 0<sum(r['label'] for r in paired)<len(paired):
  b=metrics(paired,'baseline');p=metrics(paired,'partner')
  result['status']='PAIRED_RETROSPECTIVE_PARTNER_ABLATION_NO_PROMOTION'
  result['measured']={'baseline':b,'partner':p,
   'partnerMinusBaselineRawBrier':p['brier']-b['brier'],
   'baselineReviewAtTenPercent':ten_percent(paired,'baseline'),
   'partnerReviewAtTenPercent':ten_percent(paired,'partner'),
   'pairedUtcDayBrierUncertainty':paired_day_ci(paired),
   'winnerNotSelectedFromExposedDevelopment':True}
 return result
def main():
 a=argparse.ArgumentParser()
 a.add_argument('input',type=Path)
 x=a.parse_args()
 require(x.input.is_file() and not x.input.is_symlink() and x.input.stat().st_size<=100*1024*1024,
  'bounded private approved read-only input required')
 print(json.dumps(compare(json.loads(x.input.read_text())),indent=2,allow_nan=False))
if __name__=='__main__':main()
