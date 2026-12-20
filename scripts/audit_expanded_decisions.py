#!/usr/bin/env python3
"""Read-only source-matched owner report; no automated model selection."""
import argparse,json,math
from pathlib import Path
HEADS=('cancellation','material_60')
ARMS=(
 ('original','oldRaw','original_raw',None),
 ('expanded','expandedRaw','expanded_raw','pairedDateUncertainty'),
 ('bank','expandedBankRaw','expanded_bank_raw','bankMinusExpandedRawPairedDate'),
 ('network','expandedNetworkRaw','expanded_network_raw','networkMinusBankRawPairedDate'),
 ('holiday','expandedHolidayRaw','expanded_holiday_raw','holidayMinusNetworkRawPairedDate'))
CHOICES=('original_frozen_history','expanded_history','expanded_schedule_bank',
 'expanded_schedule_network','expanded_holiday_calendar')
def need(x,msg):
 if not x:raise ValueError('OWNER_RESEARCH_REPORT_REFUSED: '+msg)
def finite(x,lo=0,hi=1):
 return type(x) in (float,int) and math.isfinite(x) and lo<=x<=hi
def summarize(raw):
 need(isinstance(raw,dict) and
  raw.get('status')=='PILOT_EXPANDED_2024_TRAIN_SEASON_MATCHED_RESEARCH_NO_PROMOTION'
  and raw.get('originalRun')==50572726947 and raw.get('originalCbmsShaVerified') is True
  and raw.get('customerReady') is False and raw.get('promotionAllowed') is False
  and raw.get('holdoutEvaluated') is False and raw.get('asOfQualified') is False
  and raw.get('april2024Protected') is True and raw.get('julyOctober2026Excluded') is True,
  'authentic original source or research-only scope')
 need(raw.get('oldTrainRows')==1142856 and raw.get('expandedTrainRows')==1523808,
  'frozen matched train populations')
 source=raw.get('source',{})
 need(source.get('holdoutExported') is False and
  len(source.get('sources',[]))==25,'protected original source months')
 need(set(raw.get('heads',{}))==set(HEADS),'exact two outcome families')
 result={'status':'SOURCE_MATCHED_OWNER_DIAGNOSTIC_NOT_CUSTOMER_READY',
  'comparison':'2026 Apr-Jun repeatedly exposed development, NOT pristine test',
  'modelSelectionAllowed':False,'customerReady':False,'asOfQualified':False,
  'alertAllowed':False,'heldoutOutcomesUsed':False,'heads':{}}
 for head in HEADS:
  h=raw['heads'][head];n=h.get('developmentRows');ev=h.get('developmentEvents')
  need(type(n)==int and n>200000 and type(ev)==int and 0<ev<n,
   'unmatched target denominators')
  fit_n=h.get('trainRows');fit_ev=h.get('trainEvents')
  need(type(fit_n)==int and 0<fit_n<=raw['expandedTrainRows'] and
   type(fit_ev)==int and 0<fit_ev<fit_n,
   'invalid expanded training prevalence '+head)
  fit_rate=fit_ev/fit_n
  constant_brier=(ev*(1-fit_rate)**2+(n-ev)*fit_rate**2)/n
  constant_logloss=-(ev*math.log(fit_rate)+(n-ev)*math.log1p(-fit_rate))/n
  rate=h.get('reviewBudget',{}).get('rates',{}).get('0.1',{})
  review_count=rate.get('reviews')
  need(rate.get('eligible_rows')==n and rate.get('material_outcomes')==ev and
   type(review_count)==int and 0<review_count<n,'unmatched review budget')
  early=h.get('frozenEarlyCalibrationMethodSelections',{})
  need(set(early)==set(CHOICES),'missing frozen early-month candidate decisions')
  rows=[]
  for (name,field,ranker,unc),choice_name in zip(ARMS,CHOICES):
   m=h.get(field,{})
   need(m.get('rows')==n and m.get('positives')==ev and
    all(finite(m.get(k)) for k in ('brier','rocAuc','averagePrecision','ece'))
    and finite(m.get('logLoss'),0,100),'wrong denominator or metric '+head+' '+name)
   q=rate.get('rankers',{}).get(ranker,{})
   need(type(q.get('captured'))==int and type(q.get('missed'))==int and
    type(q.get('false_reviews'))==int and q['captured']+q['missed']==ev and
    q['captured']+q['false_reviews']==review_count and
    finite(q.get('precision')) and finite(q.get('recall')) and
    abs(q['precision']-q['captured']/review_count)<1e-10 and
    abs(q['recall']-q['captured']/ev)<1e-10,'review count invalid '+head+' '+name)
   c=early[choice_name]
   need(c.get('selectedWithoutAprJuneOutcomes') is True and
    c.get('developmentOutcomesUsedForMethodChoice') is False and
    c.get('customerReady') is False and
    c.get('methodSelectedByMarchBrier') in
    ('RAW','JANFEB_INTERCEPT','JANFEB_SLOPE') and
    c.get('exposedDevelopmentSelected',{}).get('rows')==n,
    'early calibration selected on future labels '+head+' '+name)
   ci=None
   if unc:
    paired=h.get(unc,{})
    ci=paired.get('interval95')
    need(paired.get('dateBlocks',0)>=80 and paired.get('notProspective') is True and
     isinstance(ci,list) and len(ci)==2 and
     all(finite(x,-1,1) for x in ci) and ci[0]<=ci[1],
     'invalid descriptive date-block uncertainty')
   rows.append({'name':name,'brier':m['brier'],'rocAuc':m['rocAuc'],
    'averagePrecision':m['averagePrecision'],'ece':m['ece'],
    'logLoss':m['logLoss'],
    'brierMinusSharedTrainConstant':m['brier']-constant_brier,
    'belowSharedTrainConstantBrier':m['brier']<constant_brier,
    'logLossMinusSharedTrainConstant':m['logLoss']-constant_logloss,
    'tenPercentReviews':review_count,'tenPercentCaptured':q['captured'],
    'tenPercentFalseReviews':q['false_reviews'],
    'tenPercentPrecision':q['precision'],'tenPercentRecall':q['recall'],
    'adjacentPairedBrierInterval95':ci,
    'frozenMarchMethod':c['methodSelectedByMarchBrier'],
    'selectedDevelopmentBrier':c['exposedDevelopmentSelected']['brier'],
    'researchOnlyNotSelected':True})
  for row in rows:
   row['rawBrierMinusOriginal']=row['brier']-rows[0]['brier']
   row['rawApMinusOriginal']=row['averagePrecision']-rows[0]['averagePrecision']
  result['heads'][head]={'rows':n,'events':ev,'prevalence':ev/n,
   'expandedTrainRows':fit_n,'expandedTrainEvents':fit_ev,
   'sharedExpandedTrainConstantProbability':fit_rate,
   'sharedExpandedTrainConstantBrier':constant_brier,
   'sharedExpandedTrainConstantLogLoss':constant_logloss,
   'candidates':rows,'exposedDevelopmentOnly':True}
 return result
def as_markdown(a):
 lines=['# Source-matched research model scorecard — NO customer release','',
  '**Caution:** Retrospective BTS final schedules; Apr-Jun 2026 previously exposed development.',
  'Multiple tested feature groups make apparent improvements exploratory. No adoption,',
  'alerts, customer-ready calibration, or live T-minus prediction is authorized.','']
 for name,r in a['heads'].items():
  lines += ['## '+('Cancellation' if name=='cancellation' else 'Cancellation OR departure delay >=60 min'),
   f"Same-cohort flights {r['rows']:,}; known events {r['events']:,} ({r['prevalence']:.2%}).",
   'Shared expanded-fit prevalence constant: {:.4%} from {:,} known training rows; '
   'development Brier {:.6f}, log loss {:.6f}. This is a common reference for '
   'the five arms, not the original model’s own-fit constant.'.format(
    r['sharedExpandedTrainConstantProbability'],r['expandedTrainRows'],
    r['sharedExpandedTrainConstantBrier'],r['sharedExpandedTrainConstantLogLoss']),'',
   '| Model | Raw Brier ↓ | Δ vs constant ↓ | Log loss ↓ | AUC ↑ | AP ↑ | 10% precision | 10% recall | Adjacent paired day-Brier 95% CI |',
   '|---|---:|---:|---:|---:|---:|---:|---:|---|']
  for v in r['candidates']:
   ci='—' if v['adjacentPairedBrierInterval95'] is None else '[{:.6f},{:.6f}]'.format(
    *v['adjacentPairedBrierInterval95'])
   lines.append('| {} | {:.6f} | {:+.6f} | {:.6f} | {:.4f} | {:.4f} | {:.2%} | {:.2%} | {} |'.format(
    v['name'],v['brier'],v['brierMinusSharedTrainConstant'],v['logLoss'],
    v['rocAuc'],v['averagePrecision'],
    v['tenPercentPrecision'],v['tenPercentRecall'],ci))
  lines+=['','Calibration methods fitted using Jan-Feb 2026 and selected by March.',
   'Apr-Jun was repeatedly exposed: no independent model selection from these metrics.','']
 lines+=['## Missing acceptance for Tuesday','',
 'Source-issued predeparture original flight evidence, licensed data rights, independent future',
 'validation, approved advisor/waiver workflow, alert threshold utility and safe rollback.',
 'The model scorecard is a transparent research result only.','']
 return '\n'.join(lines)
def main():
 p=argparse.ArgumentParser();p.add_argument('input',type=Path);p.add_argument('output',type=Path)
 x=p.parse_args()
 need(x.input.is_file() and not x.input.is_symlink(),'source report must be a file')
 a=summarize(json.loads(x.input.read_text()))
 x.output.mkdir(parents=True,exist_ok=True)
 (x.output/'owner-model-audit.json').write_text(json.dumps(a,indent=2,allow_nan=False)+'\n')
 (x.output/'owner-model-audit.md').write_text(as_markdown(a))
 print('PILOT_OWNER_RESEARCH_SCORECARD_COMPLETE_NO_PROMOTION')
if __name__=='__main__':main()
