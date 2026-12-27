#!/usr/bin/env python3
"""Independent aggregate-only decision audit of 64 ACTUALLY FIT original BTS FAA+TAF models.

The source artifact is SHA pinned and has no source/flight/PNR rows. Never fit,
select on the exposed April 6–7 grade, or claim real T-minus receiver clocks.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

SCHEMA = 'travnr-pilot-original-64-candidate-advisor-decision-v1'
SOURCE_SCHEMA = 'travnr-pilot-seven-day-alternative-model-and-source-ablation-v1'
GROUPS = ('STATIC', 'FAA_ONLY', 'TAF_ONLY', 'FAA_TAF')
ALGORITHMS = ('LOGREG_L2', 'LOGREG_BALANCED', 'LGBM_REGULARIZED', 'EXTRA_TREES')
HEADS = ('cancel', 'material')
HORIZONS = ('120', '360')
REVIEW = ('5pct', '10pct', '20pct')
SOURCE_RUN = 50779070366

def require(ok, message):
    if not ok:
        raise ValueError('PILOT_64_ORIGINAL_AUDIT_REFUSED: ' + message)

def integer(value, label, lo=0):
    require(type(value) is int and value >= lo, label + ' must be a real integer >= ' + str(lo))
    return value

def real(value, label, minimum=0, maximum=1):
    require(type(value) in (float, int) and math.isfinite(value)
            and minimum <= value <= maximum, label + ' not finite/in range')
    return float(value)

def sha_ok(value, label):
    require(isinstance(value, str) and len(value)==64
            and all(c in '0123456789abcdef' for c in value), label + ' invalid SHA')

def source_check(variants, original, cohort, source):
    require(variants.get('schema') == SOURCE_SCHEMA
      and variants.get('role') == 'RETROSPECTIVE_EXPLORATORY_EXPOSED_APRIL_EVALUATION_ONLY'
      and variants.get('sourceOriginalPopulation') == 14764
      and variants.get('sourceFeatureColumns') == 26
      and variants.get('fitDates') == ['2026-04-01','2026-04-02','2026-04-03','2026-04-04']
      and variants.get('calibrationDate') == '2026-04-05'
      and variants.get('evaluationDates') == ['2026-04-06','2026-04-07']
      and variants.get('evaluationAlreadySeenDuringPriorDevelopment') is True
      and variants.get('automaticModelPromotion') is False
      and variants.get('customerReady') is False
      and variants.get('originalTeamV2V3ModelsReplaced') is False
      and variants.get('sourceOriginalReceiptTimeQualified') is False
      and variants.get('finalPublishedScheduleIssueTimeQualified') is False
      and variants.get('individualModelWeightsOrPerFlightOutputsUploaded') is False
      and variants.get('sameOriginalFlightAcrossHorizonIsNotFourIndependentFlights') is True,
      'actual-source candidate history, dates or nonpromotion flags')
    require(cohort.get('eligibleThreeAirportSevenServiceDaySchedules') == 14764
      and cohort.get('originalSourceCsvRowsRead') == 597919
      and cohort.get('didNotLimitRowsTo120kSample') is True
      and cohort.get('customerReady') is False,
      'unselected original complete BTS schedule census')
    require(source.get('finalSourceScheduleProxyPopulation') == 14764
      and source.get('sourceFeatureColumns',26)==26
      and source.get('realReceiverDurableOrCommercialSourceRightsVerified') is False
      and source.get('scheduledVersionNotProvenAtRealHistoricalFlightCutoff') is True,
      'original source availability/restrictions')
    require(original.get('schema') == 'travnr-pilot-weekly-exploratory-matched-LightGBM-v1'
      and original.get('originalDistinctBtsReportRows') == 14764
      and original.get('trainDates') == variants.get('fitDates')
      and original.get('validationDate') == variants.get('calibrationDate')
      and original.get('historicalTestDates') == variants.get('evaluationDates')
      and original.get('customerReady') is False and original.get('promotionAllowed') is False,
      'original real independent LightGBM research source roles')
    checks = [(variants.get('originalBtsSha256'),
      cohort.get('originalBtsCsvSha256'), 'BTS original'),
      (variants.get('originalBtsSha256'),
       source.get('originalBtsMonthSha256'),'Source census BTS'),
      (variants.get('originalBtsSha256'),
       original.get('originalSourceMonthSha256'),'Original 8 fit BTS'),
      (variants.get('originalPrivateJoinedSourceSha256'),
       original.get('originalJoinedPrivateSha256'),'Private outcome-source join'),
      (source.get('btsLocalOnly7dScheduleProxySha256'),
       cohort.get('privateSelectedProxySha256'),'Census original schedule identity')]
    for left,right,name in checks:
        sha_ok(left,name);require(left==right,name+' SHA mismatch')
    require(set(variants.get('experiments',{}))==set(HORIZONS)
      and set(original.get('outcomes',{}))=={'120','360','90','1440'},
      'four historical 64-fit/original source horizons')

def review_card(row, metric, expected_rows, actual_events, label):
    require(row.get('incumbentFlightAwareOrTravelPlexStatusFeedCompared') is False
      and row.get('measuredPreventedDisruptions') is False
      and row.get('actionEffectNeverMeasured') is True,
      label+' false customer utility')
    slots=integer(row.get('reviewed'),label+' reviewed')
    require(slots==integer(row.get('nominalSlots'),label+' slots')
      and slots<=expected_rows, label+' inconsistent review slots')
    tp=integer(row.get('knownDisruptionsCaught'),label+' TP')
    fp=integer(row.get('knownFalseReviews'),label+' FP')
    missing=integer(row.get('unknownOutcomeReviews'),label+' unknown')
    require(tp+fp+missing==slots, label+' TP/FP/unknown must sum to review slots')
    require(integer(row.get('knownEventsInAllScheduledTestDays'),label+' events')==actual_events
      and tp<=actual_events, label+' different event denominator')
    exp=real(row.get('uniformRandomExpectedKnownCapture'),label+' uniform random',0,expected_rows)
    require(0<=exp<=min(slots,actual_events),label+' invalid random expected hits')
    require(math.isclose(row.get('reviewCapacityFractionOfAllScheduled'),metric,abs_tol=1e-10),
      label+' wrong precommitted budget fraction')
    precision=row.get('precisionAmongKnownReviews')
    recall=row.get('recallOfAllKnownEvents')
    require((precision is None and tp+fp==0) or (type(precision) in (int,float) and tp+fp>0
      and math.isclose(precision,tp/(tp+fp),abs_tol=1e-9)),label+' review precision mismatch')
    require((recall is None and actual_events==0) or (type(recall) in (int,float) and actual_events>0
      and math.isclose(recall,tp/actual_events,abs_tol=1e-9)),label+' recall denominator')
    return dict(slots=slots,events=actual_events,caught=tp,falseReviews=fp,unknown=missing,
      randomExpectedCaught=exp,expectedCaptureMultiple=tp/exp if exp>0 else None,
      recall=recall,knownPrecision=precision)

def audit(variants, original, cohort, source, source_sha=None):
    source_check(variants,original,cohort,source)
    all_rows=[];summaries=[];nfit=0;fitseconds=0
    for horizon in HORIZONS:
      for head in HEADS:
        detail=variants['experiments'][horizon][head]
        candidates=detail.get('candidates')
        require(isinstance(candidates,list) and len(candidates)==16
          and detail.get('candidateCount')==16,
          horizon+'/'+head+' must have 16 genuine original models')
        keys=set()
        label_counts=detail.get('labelCounts',{})
        require(set(label_counts)=={'EVENT','NONEVENT','UNKNOWN'} or
           set(label_counts)=={'EVENT','NONEVENT'},'original target count keys')
        require(sum(label_counts.values())==14764,'same original schedule population')
        ref=original['outcomes'][horizon][head]
        require(ref.get('status')=='EXPLORATORY_MODELS_FITTED_SOURCE_ONLY',
          'real upstream 8 fit original source run did not fit')
        ntr=integer(ref.get('trainKnownRows'),'real fit rows',1)
        ncal=integer(ref.get('validationKnownRows'),'real calibration rows',1)
        ntest=integer(ref.get('testKnownRows'),'real testing rows',1)
        ntest_events=integer(ref.get('testEvents'),'real events',1)
        for c in candidates:
          algo=c.get('algorithm');group=c.get('featureGroup')
          require(algo in ALGORITHMS and group in GROUPS,'candidate key not genuine known family')
          require((algo,group) not in keys,'duplicate model candidate')
          keys.add((algo,group))
          require(c.get('fittedTrainRows')==ntr and c.get('validationRows')==ncal
            and c.get('evaluationKnownRows')==ntest
            and c.get('evaluationAllScheduledRows')==4266
            and c.get('actualOriginalProviderReceiveTimeQualified') is False
            and c.get('commerciallyDeployable') is False,
            'strict same actual original cohort and not commercially deployable')
          seconds=real(c.get('fitSecondsMeasured'),'measured actual model fit',0,1e5)
          require(seconds>0,'actual fit clock unavailable')
          fitseconds+=seconds;nfit+=1
          for name in ('validationRaw','testRaw','testValidationIsotonic'):
            met=c.get(name,{});
            require(met.get('rows')== (ncal if name=='validationRaw' else ntest),
              name+' has different source denominator')
            require(met.get('events')== (ref['validationEvents'] if name=='validationRaw'
                   else ntest_events),name+' has different known event count')
            for field in ('brier','logLoss','prevalence'):
              real(met.get(field),name+'/'+field,0,1e3 if field=='logLoss' else 1)
            require(math.isclose(met['prevalence'],met['events']/met['rows'],abs_tol=1e-10),
              name+' prevalence/denominator mismatch')
            for field in ('rocAuc','averagePrecision'):
              if met.get(field) is not None:real(met[field],name+'/'+field)
          budget=c.get('reviewCapacityOnAllScheduled',{})
          require(set(budget)==set(REVIEW),'same fixed 5/10/20% source reviewer budgets')
          card={}
          for review,fraction in [('5pct',.05),('10pct',.1),('20pct',.2)]:
            card[review]=review_card(budget[review],fraction,4266,ntest_events,
                horizon+'/'+head+'/'+algo+'/'+group+'/'+review)
          all_rows.append(dict(horizonHours=int(horizon)//60,target=head,
            algorithm=algo,featureGroup=group,trainRows=ntr,calibrationRows=ncal,
            historicalTestRows=ntest,historicalTestEvents=ntest_events,
            validationBrier=c['validationRaw']['brier'],
            exposedTestRawBrier=c['testRaw']['brier'],
            exposedTestCalibratedBrier=c['testValidationIsotonic']['brier'],
            exposedTestRawRocAuc=c['testRaw']['rocAuc'],
            exposedTestRawAveragePrecision=c['testRaw']['averagePrecision'],
            originalFitSeconds=seconds,review=card))
        require(keys=={(a,g) for a in ALGORITHMS for g in GROUPS},
          'missing any algorithm or source subset')
        section=[r for r in all_rows if r['horizonHours']==int(horizon)//60 and r['target']==head]
        chosen=min(section,key=lambda r:(r['validationBrier'],r['algorithm'],r['featureGroup']))
        selection=detail.get('validationOnlySelection',{})
        require(selection.get('algorithm')==chosen['algorithm']
            and selection.get('featureGroup')==chosen['featureGroup']
            and math.isclose(selection.get('validationBrier'),chosen['validationBrier'],abs_tol=1e-12)
            and selection.get('notPromoted') is True
            and selection.get('evaluationAlreadyPreviouslySeen') is True,
            'actual model must be selected on Apr 5 validation only')
        oracle=min(section,key=lambda r:(r['exposedTestRawBrier'],r['algorithm'],r['featureGroup']))
        bestReview=max(section,key=lambda r:(r['review']['10pct']['caught'],r['algorithm'],r['featureGroup']))
        originalbaseline=ref['trainPrevalenceConstantBaseline']['testMetrics']
        require(originalbaseline.get('rows')==ntest and originalbaseline.get('events')==ntest_events,
          'actual original prevalence constant source denominators')
        const_brier=real(originalbaseline.get('brier'),'real train constant Brier')
        group_choices={}
        for group in GROUPS:
          choices=[r for r in section if r['featureGroup']==group]
          group_choices[group]=min(choices,key=lambda r:(r['validationBrier'],r['algorithm']))
        summaries.append(dict(horizonHours=int(horizon)//60,target=head,
           modelChoiceFromValidation=dict(algorithm=chosen['algorithm'],
             featureGroup=chosen['featureGroup'],validationBrier=chosen['validationBrier']),
           knownTestRows=ntest,knownEvents=ntest_events,
           eventPrevalence=ntest_events/ntest,
           review10=chosen['review']['10pct'],
           rawBrier=chosen['exposedTestRawBrier'],
           calibratedBrier=chosen['exposedTestCalibratedBrier'],
           rocAuc=chosen['exposedTestRawRocAuc'],
           averagePrecision=chosen['exposedTestRawAveragePrecision'],
           trainPrevalenceConstantTestBrier=const_brier,
           selectedBrierMinusTrainConstant=chosen['exposedTestRawBrier']-const_brier,
           sameAprilExposedRetrospectiveOracleRawBrier=oracle['exposedTestRawBrier'],
           selectionVsOracleBrierGap=chosen['exposedTestRawBrier']-oracle['exposedTestRawBrier'],
           hindsightMostKnownEventsCaughtAt10pct=bestReview['review']['10pct']['caught'],
           validationSelectedCaughtAt10pct=chosen['review']['10pct']['caught'],
           warning='The hindsight model is not a valid selection policy; this comparison measures selection-objective mismatch, not live uplift.',
           byPredeclaredSourceFamily={g:dict(algorithm=x['algorithm'],
             rawBrier=x['exposedTestRawBrier'],captured10=x['review']['10pct']['caught'],
             falseReviews10=x['review']['10pct']['falseReviews']) for g,x in group_choices.items()}))
    require(nfit==64 and len(all_rows)==64 and len(summaries)==4,
      'exact original 64 separately fitted source variants')
    return dict(schema=SCHEMA,status='ORIGINAL_64_FITTED_HISTORICAL_SOURCE_CHOICES_NO_RELEASE',
      originalRunId=SOURCE_RUN, originalSourceReportSha256=source_sha,
      originalBtsMonthSha256=cohort['originalBtsCsvSha256'],
      originalOutcomeAndSourcePrivateSha256=variants['originalPrivateJoinedSourceSha256'],
      originalFAAEventsSha256=source['originalTeamFAAEventsSha256'],
      originalFAAPlansSha256=source['originalTeamFAAPlansSha256'],
      originalIEMTAFSha256=source['originalArchivedIEMTAFBytesSha256'],
      originalBtsMonthRowsRead=597919,oneWeekThreeAirportsFlights=14764,
      originalFourHorizonVectorRows=14764*4,modelFitted=64,
      originalFitSecondsSum=round(fitseconds,4),
      selectionRole='APR_05_VALIDATION_ONLY_NO_CHANGE_AFTER_APR_06_07_EXPOSED',
      summaries=summaries,candidates=all_rows,
      noNewTrainingOrSourceDownload=True,
      sourceIssueNotObservedReceiver=True,
      pastBtsScheduleNotOriginalAirlineVersion=True,
      evaluationPreviouslyExposed=True,retrospectiveTestIsNotPristine=True,
      noIndependentProspectivePerformance=True,
      noCustomerOrIncumbentEffectMeasured=True,customerReady=False,
      automaticModelPromotion=False,
      note='Original labels and private features remain in prior GitHub Actions job, never exported here. Calibration and ranking benefits need independent, genuinely new outcome-blind future cohorts.')

def render(r):
    lines=['# Original 64-model source-ablation: does calibration-first model selection help advisors?',
      '', '**Source-backed, newly independently audited, research-only.** Original full [7-day official BTS + FAA + IEM TAF GitHub run #50779070366](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779070366), [original immutable aggregate artifact #17428552401](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779070366/artifacts/17428552401). All models were actually fit in that run: 4 methods × 4 source options × 2 independent targets × 2 horizon proxies. **No model newly trained** in this statistical audit.',
      '',f"**Original official BTS April 2026 SHA256:** {r['originalBtsMonthSha256']}  **Private source/label join SHA256 (runner-only data):** {r['originalOutcomeAndSourcePrivateSha256']}.",
      '',f"Source raw April 2026 rows read: **{r['originalBtsMonthRowsRead']:,}**; seven-day ATL/ORD/STL original flights: **{r['oneWeekThreeAirportsFlights']:,}**. Training first four days, calibration April 5, already-seen April 6–7 assessment. T−2 and T−6 are retrospective forecast-issue *proxies*, not authentic received flight-status snapshots.",
      '', '## Precommitted Brier-selected candidates versus actual advisor usefulness',
      '', 'The model in each row was selected exclusively using April 5 **validation Brier**, not evaluation results. On April 6–7, we inspect *both* probability accuracy and the operational question: how many actual disruptions appear within 10% of flights an advisor can review each day?',
      '', '| Target | Horizon | Validation-chosen model | Test events | Raw Brier | Calibrated Brier | ROC AUC | Avg precision | 10% reviewed | Hits | False reviews | Random expected hits |',
      '|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|']
    for x in r['summaries']:
        m=x['modelChoiceFromValidation'];v=x['review10']
        lines.append('| '+x['target']+' | T−'+str(x['horizonHours'])+'h | '+m['algorithm']+' / '+m['featureGroup']+
         ' | '+str(x['knownEvents'])+' | '+format(x['rawBrier'],'.5f')+' | '+format(x['calibratedBrier'],'.5f')+
         ' | '+format(x['rocAuc'],'.3f')+' | '+format(x['averagePrecision'],'.4f')+
         ' | '+str(v['slots'])+' | '+str(v['caught'])+' | '+str(v['falseReviews'])+
         ' | '+format(v['randomExpectedCaught'],'.2f')+' |')
    t6_cancel=next(x for x in r['summaries'] if x['target']=='cancel' and x['horizonHours']==6)
    t6_review=t6_cancel['review10']
    lines.extend(['',
      '**Why this matters:** Brier can look excellent on rare cancellations simply because most flights do not cancel. In the validation-selected **T−6 cancellation** candidate, '+str(t6_review['caught'])+
      ' of '+str(t6_cancel['knownEvents'])+' actual cancellations appeared in '+str(t6_review['slots'])+
      ' top-10% advisor review slots, versus '+format(t6_review['randomExpectedCaught'],'.2f')+
      ' expected captures from uniform random review. Selection based on Brier alone does not guarantee useful rare-event ranking.',
      '', '## Source-family validation-only sensitivity (no cherry-picked test winner)',
      '', '| Target | Horizon | Source feature subset | Algorithm selected on April 5 | April 6–7 raw Brier | Events caught in 10% daily review | Known false reviews |',
      '|---|---|---|---|---:|---:|---:|'])
    for x in r['summaries']:
      for group,d in x['byPredeclaredSourceFamily'].items():
        lines.append('| '+x['target']+' | T−'+str(x['horizonHours'])+'h | '+group+' | '+d['algorithm']+
            ' | '+format(d['rawBrier'],'.5f')+' | '+str(d['captured10'])+' | '+str(d['falseReviews10'])+' |')
    lines+=['','## Model-selection objective and hindsight traps',
      '', '| Target | Horizon | Brier-selected test Brier − train constant | Brier gap to post-hoc best of 16 | Validation-selected captures | Hindsight maximum captures (not eligible for selection) |',
      '|---|---|---:|---:|---:|---:|']
    for x in r['summaries']:
      lines.append('| '+x['target']+' | T−'+str(x['horizonHours'])+'h | '+
        format(x['selectedBrierMinusTrainConstant'],'+.6f')+' | '+
        format(x['selectionVsOracleBrierGap'],'+.6f')+' | '+
        str(x['validationSelectedCaughtAt10pct'])+' | '+
        str(x['hindsightMostKnownEventsCaughtAt10pct'])+' |')
    lines+=['','The rightmost column is **not** a fair alternative. Choosing the best April 6–7 observed advisor hits would tune directly on exposed outcomes. The discrepancy quantifies how a calibration-first objective and rare-event operational usefulness can diverge. There are no per-flight scores in the artifact, so **no paired confidence intervals can be computed honestly**; no independent source receiver, novel holdout, permitted TravelPlex policy or real advisor action was evaluated.',
      '', '## Experiment design and interpretation',
      '', '- Original algorithms: regularized logistic, class-balanced logistic, regularized LightGBM, ExtraTrees. Source subsets: static published schedule, FAA only, issued TAF only, FAA+TAF; a model uses missing-value indicator flags, without proof that the underlying source was actually available to Travnr at historical prediction time.',
      '- Four chronological training days (April 1–4), only one calibration day (April 5), and two historically exposed evaluation days (April 6–7). Outcomes: cancellation and cancellation-or-departure-60+. Same flight appears at both T−2/T−6, not independent samples.',
      '- Review slots use ceil(5%, 10%, 20% of **all scheduled flights per day**, even if an outcome is unknown); known events caught, false reviews and unknown reviews reconcile to exactly the original slots. We do not substitute review capacity on only labeled/scored flights.',
      '- The source artifact contains no traveler/PNR details and no row-level flight status or new model weights. This audit never re-downloads original 597,919 BTS rows, consumes paid source calls, unseals later data or selects model weights for customer service.',
      '- **Actionable next scientific experiment:** predeclare ranking-aware advisor utility and confidence intervals from training/calibration only, obtain a genuinely fresh date-separated original source cohort with actual as-of issue/receive/durable schedules, then assess frozen T−2 and T−6 rankings and complete customer workflow under real airline authorization.',
      '']
    return '\n'.join(lines)

def main():
    p=argparse.ArgumentParser()
    for arg in ('variants','original','cohort','source','out-json','out-md'):
        p.add_argument('--'+arg,type=Path,required=True)
    args=p.parse_args()
    for path in (args.out_json,args.out_md):
        require(path.parent.is_dir() and not path.exists(),
          'only brand-new aggregate-only output files')
    source_bytes=args.variants.read_bytes()
    report=audit(json.loads(source_bytes),json.loads(args.original.read_text()),
      json.loads(args.cohort.read_text()),json.loads(args.source.read_text()),
      hashlib.sha256(source_bytes).hexdigest())
    args.out_json.write_text(json.dumps(report,indent=2,sort_keys=True)+'\n')
    args.out_md.write_text(render(report))
    print('PILOT_ORIGINAL_64_MODEL_ADVISOR_OBJECTIVE_AUDIT_PASS',json.dumps({
      'fits':report['modelFitted'],'actualFitSecondsSum':report['originalFitSecondsSum'],
      'realFlights':report['oneWeekThreeAirportsFlights'],
      'validationChosen':[{k:x[k] for k in ('horizonHours','target','validationSelectedCaughtAt10pct')}
          for x in report['summaries']],
      'customerReady':report['customerReady']},sort_keys=True))
if __name__=='__main__':
    main()
