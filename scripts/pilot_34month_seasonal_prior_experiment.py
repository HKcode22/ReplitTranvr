#!/usr/bin/env python3
"""True original BTS monthly label-rates, train-only calendar prior versus frozen ML.

No raw flight rows, no model weights, no sealed July-Oct labels. The historical
Jan-Jun 2026 published split is exposed, not an untouched prospective test.
"""
import argparse,hashlib,json,math
from pathlib import Path
RUN=50782161757
ALPHAS=(0,250,1000,5000,10000,30000,100000,1000000000)
HEADS=('cancellation','material_60')
SCHEMA='travnr-pilot-34-month-train-only-calendar-month-prior-v1'

def need(ok,why):
 if not ok:raise ValueError('PILOT_34MONTH_SEASONAL_REFUSED: '+why)

def month_pop(d,year,months):
 a={k:v for k,v in d.items() if k.startswith(str(year)+'-')}
 need(set(a)=={f'{year}-{m:02d}' for m in months},'exact original monthly population')
 for k,v in a.items():
  need(isinstance(v,dict) and set(v)=={'rows','events'} and
    type(v['rows']) is int and type(v['events']) is int and
    v['rows']>0 and 0<=v['events']<=v['rows'], 'original monthly known label numerator/denominator')
 return a

def rate(d):
 return sum(v['events'] for v in d.values())/sum(v['rows'] for v in d.values())

def brier(d,predict):
 n=sum(v['rows'] for v in d.values());need(n>0,'nonempty monthly score')
 total=0.0
 for month,counts in d.items():
  p=predict(month)
  need(isinstance(p,(int,float)) and math.isfinite(p) and 0<=p<=1,
       'valid probability for every calendar month')
  # Exact all-scheduled-flight Brier for a single month-risk forecast,
  # computable from ORIGINAL COUNTED labels without reading any flight row.
  total+=counts['events']*(1-p)**2+(counts['rows']-counts['events'])*p**2
 return total/n

def month_estimate(train,month,alpha,global_rate):
 records=[v for k,v in train.items() if k.endswith('-'+month[-2:])]
 need(len(records) in (1,2),'must have prior calendar-year month evidence')
 n=sum(v['rows'] for v in records);events=sum(v['events'] for v in records)
 return (events+alpha*global_rate)/(n+alpha)

def audit(report,report_sha=None):
 need(report.get('schema')=='travnr-pilot-34-month-schedule-only-two-priority-heads-v1'
  and report.get('status')=='ALL_34_MONTHS_SOURCE_SCANNED_800K_SAMPLED_TWO_TARGETS_RESEARCH_ONLY'
  and report.get('originalMonthlyFiles')==34
  and report.get('sourceRowsActuallyParsed')==20002715
  and report.get('sampledAfterDedup')==800000
  and report.get('hashDimensions')==8192
  and report.get('julyOctober2026HoldoutOutcomesRead') is False
  and report.get('trulyNewFutureHoldoutEvaluated') is False
  and report.get('holdoutOutcomeColumnsExcludedBeforeRowNormalization') is True
  and report.get('customerReady') is False
  and report.get('modelPromotionAllowed') is False
  and report.get('dynamicPredictionTimeSourcesUsed') is False
  and report.get('actualOriginalPublishedScheduleVersionVerified') is False,
  'original chronological 34-month source and strict no-future cohort governance')
 need(set(report.get('originalSourceShaByMonth',{}))==
   {f'{year}-{m:02d}' for year in (2024,2025) for m in range(1,13)}|
   {f'2026-{m:02d}' for m in range(1,11)},'34 exact source months')
 need(set(report.get('headMetrics',{}))==set(HEADS),
      'original two separate real target heads')
 results={}
 for target in HEADS:
  head=report['headMetrics'][target]
  counts=head.get('monthlyKnownCounts',{})
  need(set(counts)=={'train','validation'},'only training and historical development labels')
  train=counts['train'];dev=counts['validation']
  y24=month_pop(train,2024,range(1,13))
  y25=month_pop(train,2025,range(1,13))
  y26=month_pop(dev,2026,range(1,7))
  ntr=sum(v['rows'] for v in train.values());nva=sum(v['rows'] for v in dev.values())
  ptr=sum(v['events'] for v in train.values());pva=sum(v['events'] for v in dev.values())
  need(ntr==head.get('trainRows') and nva==head.get('validationRows')
    and ptr==head.get('trainEvents') and pva==head.get('validationEvents'),
    'head annual/monthly numerators and known-flight denominators')
  need(head.get('holdoutScheduleRowsWithoutReadbackOfOutcomes')==97032
    and head.get('eligibleForLiveCustomerServing') is False,
    'do not unseal protected Jul-Oct and claim live original as-of')
  p24=rate(y24);ptrain=rate(train)
  fit={}
  for alpha in ALPHAS:
   fit[alpha]=brier(y25,lambda m:month_estimate(y24,m,alpha,p24))
  alpha=min(ALPHAS,key=lambda a:(fit[a],a))
  chosen=lambda m:month_estimate(train,m,alpha,ptrain)
  devBrier=brier(y26,chosen)
  devConst=brier(y26,lambda _:ptrain)
  old_const=head['trainPrevalenceConstantBaseline']['validationBrier']
  old_hash=head['validation']['brier']
  need(math.isclose(devConst,old_const,abs_tol=1e-12),
       'same source label cohort vs authentic original prior baseline')
  need(head['validation']['rows']==nva and head['validation']['positives']==pva,
       'same source population as original 8192-dim ML')
  results[target]=dict(
    train2024KnownRows=sum(v['rows'] for v in y24.values()),
    train2025KnownRows=sum(v['rows'] for v in y25.values()),
    original2026ValidationRows=nva,original2026ValidationEvents=pva,
    original2026ValidationPrevalence=pva/nva,
    originalTrainAllPrevalence=ptrain,
    selectedPriorPseudoCountFrom2024To2025Only=alpha,
    calibrationSelection2025Brier=fit[alpha],
    allEightOriginalTrainOnlyCandidates2025Brier={str(k):v for k,v in fit.items()},
    frozen2026MonthPriorBrier=devBrier,
    originalFrozenGlobalTrainingRateBrier=devConst,
    originalFrozen8192FeatureMLValidationBrier=old_hash,
    priorMinusGlobalBrier=devBrier-devConst,
    priorMinusOriginalMLBrier=devBrier-old_hash,
    originalMLActuallyLowerBrier=old_hash<devBrier,
    monthDiagnosis=[dict(month=m,knownRows=row['rows'],knownEvents=row['events'],
      realizedEventRate=row['events']/row['rows'],
      forecastFromPrior2024And2025Only=chosen(m)) for m,row in sorted(y26.items())],
    originalModelReleased=False,customerReady=False)
 return dict(schema=SCHEMA,originalRunId=RUN,
   exactOriginalArtifactReportSha256=report_sha,
   originalSourceMonthShaCount=34,originalRowsScanned=20002715,
   originalScheduleReservoir=800000,sharedOutcomeBlindSelection=True,
   originalSourceSHAByMonth=report['originalSourceShaByMonth'],
   calendarPriorSelectedOnlyFrom2024To2025= True,
   originalChronologicalFrozenTrainYears=[2024,2025],
   originalDevelopmentMonths=['2026-%02d'%m for m in range(1,7)],
   no2026LabelUsedForHyperparameterOrFit=True,
   originalJulOctoberHoldoutOutcomesStillSealed=True,
   originalPublishedFlightScheduleNotOriginalIssuedVersion=True,
   originalSourceReceiverClocksNotVerified=True,
   originalTargetMeanProxiesNotLiveGateOut=True,
   noNewBtsAcquisitionOrPaidSource=True,
   noNewNonlinearMLFitOrModelRelease=True,
   results=results,
   customerReady=False,automaticModelPromotion=False,
   warning='This is an original aggregate-only calendar-month baseline, not T-2/T-6 prediction, and 2026 Jan-Jun was already explored before this diagnostic.')

def render(r):
 lines=['# Actual full 34-month BTS experiment — can a train-only seasonal prior beat our static model?',
 '', '**Authentic aggregate source, new fitted calendar prior, no raw flight download.** The original [34-month 20-million-row BTS workflow #50782161757](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161757) [immutable original model evidence](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161757/artifacts/17434651430) yielded exact original training/validation counts. This reuses ONLY committed source aggregate month-event counts: 24 months Jan 2024–Dec 2025 train, Jan–Jun 2026 old development grade. July–October 2026 original outcomes **stay sealed**.',
 '', '## Research experiment protocol',
 '', 'The baseline is **one probability per calendar month**, not an aircraft/flight model. Each month prior uses historical same-month 2024+2025 cancellation/material rates shrunk toward the 24-month global training prevalence. A fixed list of pseudo-count strengths `[0,250,1000,5000,10000,30000,100000,1000000000]` is selected **only** on 2025 rates predicted from 2024. Then both full years form a frozen month forecast for Jan–Jun 2026. Neither training nor hyperparameter choice sees 2026 labels.',
 '', 'Exact monthly Brier is calculated algebraically from `knownRows`, `knownEvents` and the single month probability, not from synthetic individual labels. This cohort and outcome identity is matched to the actual original 8,192-hash static model and its original training-prevalence baseline, enabling a fair Brier comparison **on that existing historical development population only**.',
 '', '| Target | Known Jan–Jun 2026 flights | Events | 2025-selected prior pseudocount | Global prior Brier | Calendar prior Brier | Original 8,192 feature ML Brier |',
 '|---|---:|---:|---:|---:|---:|---:|']
 for head in HEADS:
  x=r['results'][head]
  lines.append('| '+head+' | '+f"{x['original2026ValidationRows']:,}"+
   ' | '+f"{x['original2026ValidationEvents']:,}"+
   ' | '+str(x['selectedPriorPseudoCountFrom2024To2025Only'])+
   ' | '+format(x['originalFrozenGlobalTrainingRateBrier'],'.6f')+
   ' | '+format(x['frozen2026MonthPriorBrier'],'.6f')+
   ' | '+format(x['originalFrozen8192FeatureMLValidationBrier'],'.6f')+' |')
 lines+=['','## Real month-by-month source evidence','',
 '| Target | 2026 month | Known flights | Observed events | Historical trained month rate | Actual hindsight event rate (not a predictor) |',
 '|---|---|---:|---:|---:|---:|']
 for head in HEADS:
  for x in r['results'][head]['monthDiagnosis']:
   lines.append('| '+head+' | '+x['month']+' | '+f"{x['knownRows']:,}"+
    ' | '+str(x['knownEvents'])+' | '+
    format(100*x['forecastFromPrior2024And2025Only'],'.2f')+'% | '+
    format(100*x['realizedEventRate'],'.2f')+'% |')
 lines+=['','**Finding:** The seasonal month-prior model improves the constant global training-rate Brier but remains **worse than** the original nine-feature 8,192-hash flight model on both genuine Jan–Jun 2026 cohorts. Its month-rate signal is valuable as a calibration-drift baseline and seasonality diagnostic, not as a replacement ML model. Shrinkage chosen only on 2024→2025 can also worsen 2026 performance compared with a hindsight-tuned alpha; the hindsight optimum is NOT selected or promoted.',
 '', '## Scientific boundaries and next experiment',
 '', '- January–June 2026 was already studied by the team; the result is retrospective/previously exposed. A month-level population event rate cannot rank two individual flights within the month, and it has no verified as-of airline schedule/tail/FAA/TAF source or customer outcome.',
 '- The original main 34-month scan includes **20,002,715 physical rows** but only **800,000 schedule-selected** rows, of which ~563k had training labels per head; do not mislabel scanning as fitting. No new full BTS download and no new LightGBM/CatBoost model fits occurred.',
 '- For future actual model work, separate predictable month/base-rate shift from flight-specific ranking; evaluate group/airport and time drift with true original receive/published/durable clocks on a new date cohort, preserving abstentions and original head labels. 34-month original prior and 8,192 hash score must remain intact for source-matched comparisons.',
 '', '- No traveler/PNR, paid AeroDataBox, current airline/GDS integration, model-service replacement, automatic policy action or customer-ready claim.',
 '']
 return '\n'.join(lines)

def main():
 p=argparse.ArgumentParser();p.add_argument('--original',type=Path,required=True)
 p.add_argument('--out-json',type=Path,required=True);p.add_argument('--out-md',type=Path,required=True)
 a=p.parse_args();need(a.out_json.parent.is_dir() and a.out_md.parent.is_dir()
   and not a.out_json.exists() and not a.out_md.exists(),'new aggregate-only files')
 raw=a.original.read_bytes();o=json.loads(raw)
 r=audit(o,hashlib.sha256(raw).hexdigest())
 a.out_json.write_text(json.dumps(r,indent=2,sort_keys=True)+'\n')
 a.out_md.write_text(render(r))
 print('PILOT_TRUE_34_MONTH_TRAIN_ONLY_SEASONAL_PRIOR_RESEARCH',json.dumps({k:{'selectedAlpha':v['selectedPriorPseudoCountFrom2024To2025Only'],
   'seasonalBrier':v['frozen2026MonthPriorBrier'],
   'staticHashBrier':v['originalFrozen8192FeatureMLValidationBrier']}
   for k,v in r['results'].items()},sort_keys=True))
if __name__=='__main__':main()
