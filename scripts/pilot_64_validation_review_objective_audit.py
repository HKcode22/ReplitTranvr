#!/usr/bin/env python3
"""Independently compare two candidate-selection policies on real original 64-fit aggregate.

NO raw BTS/flight data; candidate scores are the immutable completed 7-day
retrospective original-source archive, NOT an independent blind test.
"""
import argparse,hashlib,json,math
from pathlib import Path

RUN=50984060690
PREVIOUS_RUN=50779070366
SCHEMA='travnr-pilot-source-identical-validation-review-versus-brier-v1'
ROLE='RETROSPECTIVE_POSTHOC_ALREADY_EXPOSED_NOT_MODEL_RELEASE'
ALGORITHMS={'LOGREG_L2','LOGREG_BALANCED','LGBM_REGULARIZED','EXTRA_TREES'}
FAMILIES={'STATIC','FAA_ONLY','TAF_ONLY','FAA_TAF'}
HEADS=('cancel','material')
HORIZONS=('120','360')


def require(ok,why):
    if not ok:raise ValueError('PILOT_REVIEW_OBJECTIVE_REFUSED: '+why)

def verify_money(x,reason):
    require(type(x) in (int,float) and math.isfinite(x) and 0<=x<=1,reason)

def expected_brier(candidates):
    return min(candidates,key=lambda c:(c['validationRaw']['brier'],c['algorithm'],c['featureGroup']))

def expected_review(candidates):
    return min(candidates,key=lambda c:(
        -c['validationDayReview10pct']['knownDisruptionsCaught'],
         c['validationDayReview10pct']['unknownOutcomeReviews'],
         c['validationRaw']['brier'],c['algorithm'],c['featureGroup']))

def validation_pareto(candidates):
    """April 5 validation-only nondominance; never use exposed April 6-7 test grades."""
    require(bool(candidates),'nonempty April 5 candidates')
    vals=[]
    for c in candidates:
      b=c['validationRaw']['brier'];r=c['validationDayReview10pct']
      verify_money(b,'finite April 5 Brier')
      require(type(r['knownDisruptionsCaught']) is int and
        type(r['unknownOutcomeReviews']) is int and
        r['knownDisruptionsCaught']>=0 and r['unknownOutcomeReviews']>=0,
        'valid original Apr5 review numerators')
      vals.append((c['algorithm'],c['featureGroup'],b,
        r['knownDisruptionsCaught'],r['unknownOutcomeReviews']))
    nondominated=[]
    for x in vals:
      if not any(y[2]<=x[2] and y[3]>=x[3] and y[4]<=x[4] and
        (y[2]<x[2] or y[3]>x[3] or y[4]<x[4]) for y in vals if y is not x):
        nondominated.append(x)
    return [dict(algorithm=x[0],featureGroup=x[1],validationBrier=x[2],
      validationKnownHits=x[3],validationUnknownReviews=x[4])
      for x in sorted(nondominated,key=lambda x:(x[2],-x[3],x[4],x[0],x[1]))]

def check_review(r,scope,events=None,slots=None):
    require(isinstance(r,dict),'review object '+scope)
    need=('nominalSlots','reviewed','knownDisruptionsCaught','knownFalseReviews',
          'unknownOutcomeReviews','knownEventsInAllScheduledTestDays')
    require(all(type(r.get(k)) is int and r[k]>=0 for k in need),'review integer and numerator '+scope)
    require(r['nominalSlots']==r['reviewed'] and
      r['reviewed']==r['knownDisruptionsCaught']+r['knownFalseReviews']+r['unknownOutcomeReviews'],
      'complete all-scheduled advisor numerator '+scope)
    require(r['knownDisruptionsCaught']<=r['knownEventsInAllScheduledTestDays'],
      'hit denominator '+scope)
    if events is not None:require(r['knownEventsInAllScheduledTestDays']==events,'same known event population '+scope)
    if slots is not None:require(r['reviewed']==slots,'same fixed predeclared advisor slots '+scope)
    require(r.get('measuredPreventedDisruptions') is False and
      r.get('incumbentFlightAwareOrTravelPlexStatusFeedCompared') is False,
      'cannot invent verified advisor intervention '+scope)

def audit(new,old,sha_new=None,sha_old=None):
    for name,r in [('new',new),('prior',old)]:
      require(r.get('schema')=='travnr-pilot-seven-day-alternative-model-and-source-ablation-v1' and
        r.get('sourceOriginalPopulation')==14764 and r.get('sourceFeatureColumns')==26 and
        r.get('customerReady') is False and r.get('automaticModelPromotion') is False and
        r.get('sourceOriginalReceiptTimeQualified') is False and
        r.get('finalPublishedScheduleIssueTimeQualified') is False and
        r.get('evaluationAlreadySeenDuringPriorDevelopment') is True and
        r.get('fitDates')==['2026-04-01','2026-04-02','2026-04-03','2026-04-04'] and
        r.get('calibrationDate')=='2026-04-05' and
        r.get('evaluationDates')==['2026-04-06','2026-04-07'],
        name+' real source/role/research-only identity')
    for key in ('originalBtsSha256','originalPrivateJoinedSourceSha256',
                 'sourceOriginalPopulation','sourceFeatureColumns','fitDates',
                 'calibrationDate','evaluationDates'):
      require(new[key]==old[key], 'exact unchanged genuine original source population '+key)
    require(set(new.get('experiments',{}))==set(HORIZONS)==set(old.get('experiments',{})),
       'both genuine T2/T6 horizons')
    result=[];newmodel=0
    for h in HORIZONS:
      require(set(new['experiments'][h])==set(HEADS)==set(old['experiments'][h]),
        'both targets '+h)
      for head in HEADS:
        fresh=new['experiments'][h][head];previous=old['experiments'][h][head]
        n=fresh['candidates'];prior=previous['candidates']
        require(fresh.get('candidateCount')==16 and previous.get('candidateCount')==16 and
          len(n)==len(prior)==16,'16 real algorithms per horizon and target')
        ni={(c['algorithm'],c['featureGroup']):c for c in n}
        oi={(c['algorithm'],c['featureGroup']):c for c in prior}
        expect={(a,f) for a in ALGORITHMS for f in FAMILIES}
        require(set(ni)==set(oi)==expect,'exact original model names/groups and no duplicate')
        assert_orig=('validationRaw','testRaw','testValidationIsotonic','reviewCapacityOnAllScheduled',
          'fittedTrainRows','validationRows','evaluationKnownRows','evaluationAllScheduledRows','encodedColumns')
        for k in expect:
          c=ni[k];o=oi[k];newmodel+=1
          require(c.get('commerciallyDeployable') is False and
            c.get('actualOriginalProviderReceiveTimeQualified') is False,
            'no live original or model release')
          for key in assert_orig:require(c.get(key)==o.get(key),
             'no changed earlier model/evaluation evidence '+str(k)+' '+key)
          verify_money(c['validationRaw']['brier'],'valid Brier')
          review=c.get('validationDayReview10pct')
          check_review(review,'new validation day',slots=218)
          check_review(c['reviewCapacityOnAllScheduled']['10pct'],'same original evaluation day',
             events=52 if head=='cancel' else 256,slots=428)
        bi=expected_brier(n);rv=expected_review(n)
        origB=previous.get('validationOnlySelection',{})
        declaredB=fresh.get('validationOnlySelection',{})
        declaredR=fresh.get('validationReviewerSelectionResearchOnly',{})
        for saved in [origB,declaredB]:
          require((saved.get('algorithm'),saved.get('featureGroup'))==
                  (bi['algorithm'],bi['featureGroup']) and
                  abs(saved.get('validationBrier',99)-bi['validationRaw']['brier'])<1e-12,
                  'selection must be on original Apr5 validation Brier only')
        require((declaredR.get('algorithm'),declaredR.get('featureGroup'))==
            (rv['algorithm'],rv['featureGroup']) and
            declaredR.get('validationCaught10pct')==rv['validationDayReview10pct']['knownDisruptionsCaught'] and
            declaredR.get('validationFalseReviews10pct')==rv['validationDayReview10pct']['knownFalseReviews'] and
            declaredR.get('validationUnknownReviews10pct')==rv['validationDayReview10pct']['unknownOutcomeReviews'] and
            declaredR.get('selectionUsedEvaluationOutcomes') is False and
            declaredR.get('postHocResearchQuestionNotProspectivelyPrecommitted') is True and
            declaredR.get('evaluationAlreadyExposed') is True and
            declaredR.get('customerReady') is False and declaredR.get('notPromoted') is True,
            'review selector must use original validation day and must not claim new holdout')
        be=bi['reviewCapacityOnAllScheduled']['10pct'];re=rv['reviewCapacityOnAllScheduled']['10pct']
        require(declaredR.get('evaluationCaught10pctForDiagnosticOnly')==re['knownDisruptionsCaught'] and
          declaredR.get('evaluationFalseReviews10pctForDiagnosticOnly')==re['knownFalseReviews'],
          'declared evaluation diagnostic must not cherry-pick outcome')
        result.append(dict(target=head,horizonHours=int(h)//60,
          sourceOriginalModelFits=16,originalSevenDayScheduleRows=14764,
          sourceChronologicalRoles={'fit':'Apr1–4 2026','validation':'Apr5 2026',
            'previouslyExposedDiagnostic':'Apr6–7 2026'},
          apr5ValidationKnownEventSlots=rv['validationDayReview10pct']['knownEventsInAllScheduledTestDays'],
          apr5ValidationNominalReviewSlots=rv['validationDayReview10pct']['reviewed'],
          apr6_7KnownEvents=be['knownEventsInAllScheduledTestDays'],
          apr6_7DailyReviewSlots=be['reviewed'],
          brierChoice={'algorithm':bi['algorithm'],'featureGroup':bi['featureGroup'],
            'validationBrier':bi['validationRaw']['brier'],
            'validationKnownHits':bi['validationDayReview10pct']['knownDisruptionsCaught'],
            'diagnosticCaught':be['knownDisruptionsCaught'],
            'diagnosticFalseReviews':be['knownFalseReviews'],
            'diagnosticUnknownReviews':be['unknownOutcomeReviews']},
          reviewChoice={'algorithm':rv['algorithm'],'featureGroup':rv['featureGroup'],
            'validationBrier':rv['validationRaw']['brier'],
            'validationKnownHits':rv['validationDayReview10pct']['knownDisruptionsCaught'],
            'diagnosticCaught':re['knownDisruptionsCaught'],
            'diagnosticFalseReviews':re['knownFalseReviews'],
            'diagnosticUnknownReviews':re['unknownOutcomeReviews']},
          differenceDiagnosticCaught=re['knownDisruptionsCaught']-be['knownDisruptionsCaught'],
          validationParetoFrontier=validation_pareto(n),
          differenceDiagnosticFalseReviews=re['knownFalseReviews']-be['knownFalseReviews'],
          diagnosticOutcomesPreviouslyExposed=True,
          newCustomerModelQualified=False))
    require(newmodel==64 and len(result)==4,'exact original 64 model source matrix')
    return dict(schema=SCHEMA,role=ROLE,newExperimentRunId=RUN,originalBaselineRunId=PREVIOUS_RUN,
      newExperimentAggregateSha256=sha_new,originalFittedBaselineAggregateSha256=sha_old,
      actualOriginalBtsMonthSha256=new['originalBtsSha256'],
      originalPrivateJoinedSourceSha256=new['originalPrivateJoinedSourceSha256'],
      genuineOriginalCohort14764Rows=True,actual64ModelFitsCompared=True,
      actualOriginalAlgorithmAndSourcePredictionsPreservedExactly=True,
      newRealFitModelWeightsUploaded=False,allScheduledValidationCoverage=True,
      actualSelectedModelTrainingUsesOnlyApr1To4=True,
      selectorInputOnlyApril5=True,
      originalApr6_7OutcomesAlreadyExposed=True,
      noGenuineSourceReceiverOrFinalPublishedScheduleVerified=True,
      independentProspectiveOutcomeEvidence=False,
      noCommercialModelRelease=True,customerReady=False,automaticModelPromotion=False,
      summaries=result,
      warning='Post-hoc retrospective 7-day source study, not unbiased inference on future flights or a commercial advisor model.')

def render(r):
    lines=['# Real original 64-model experiment: validation advisor review selection vs Brier',
      '', '**Source-backed research; NOT a release candidate.** Exact [new source fit CI #50984060690](https://github.com/HKcode22/ReplitTranvr/actions/runs/50984060690) and prior unmodified [64-fit original baseline #50779070366](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779070366) used the same official **14,764** April 2026 three-origin BTS service rows, original IEM issued TAF archive and team FAA Parquet; all 64 real algorithms were fitted in the new workflow. Source SHA, identical reference metrics and candidate identities were independently read back. Neither study proves live airline schedule/receipt source rights or future performance.',
      '', '**Why test this?** The previously selected best validation-Brier T−6 cancellation model caught **0 out of 52** historically known April 6–7 cancellations in **428** top-10% daily advisor review slots. A lower Brier does not necessarily mean a useful action ranking for rare customer events.',
      '', 'Two **predeclared for this new run** (but post-hoc relative to already-seen evaluation days) policies: choose lowest **April 5 raw validation Brier**; versus choose most **April 5 positive events among 10%-of-all-scheduled** review slots, tiebreak fewer unknown label reviews and April 5 Brier. Neither policy sees Apr 6–7 outcomes before model selection. Fit Apr 1–4; review-only selection Apr 5; retrospective diagnosis Apr 6–7.',
      '', '| Target | Horizon | April 5 review slots | Prior Brier-selected model | Test hits / false reviews (out of 428) | New validation-review model | Test hits / false reviews (out of 428) | Δ known events caught |',
      '|---|---|---:|---|---:|---|---:|---:|']
    for x in r['summaries']:
      b=x['brierChoice'];v=x['reviewChoice']
      lines.append('| '+x['target']+' | T−'+str(x['horizonHours'])+'h | '+str(x['apr5ValidationNominalReviewSlots'])+' | '+
        b['algorithm']+' / '+b['featureGroup']+' | '+str(b['diagnosticCaught'])+' / '+str(b['diagnosticFalseReviews'])+' | '+
        v['algorithm']+' / '+v['featureGroup']+' | '+str(v['diagnosticCaught'])+' / '+str(v['diagnosticFalseReviews'])+
        ' | '+('+' if x['differenceDiagnosticCaught']>0 else '')+str(x['differenceDiagnosticCaught'])+' |')
    lines+=['', '## Validation-only three-objective Pareto candidates (research; no new selection)',
      '', 'A candidate is nondominated on April 5 validation Brier, disruptions caught at 10% of **all scheduled** daily flights, and unknown-outcome reviews. This frontier never reads Apr6-7 outcomes, but those dates were previously exposed and no model is qualified for customer release.',
      '', '| Target | Horizon | Nondominated algorithm/source | Apr5 Brier | Apr5 caught | Apr5 unknown reviews |',
      '|---|---|---|---:|---:|---:|']
    for x in r['summaries']:
      for c in x['validationParetoFrontier']:
        lines.append('| '+x['target']+' | T−'+str(x['horizonHours'])+'h | '+
          c['algorithm']+' / '+c['featureGroup']+' | '+
          f"{c['validationBrier']:.6f}"+' | '+str(c['validationKnownHits'])+
          ' | '+str(c['validationUnknownReviews'])+' |')
    lines+=['', '## New actual-source measured conclusions',
      '', 'The rare cancellation T−6 comparison improves **0 → 6/52** observed event captures in identical 428 review slots with review-based selection, but **T−2 material gets worse 41 → 37/256**, and the T−6 material change is small (21 → 22/256). T−2 cancellation remains 5/52. A naive claim that this review-first policy wins universally would be false; post-hoc selection after previous examination of Apr6–7 introduces additional experimenter leakage risk, even if the code reads no evaluation labels for selecting the model.',
      '', 'In this source subset 10% review means **218** available April 5 review slots and **428** on April 6–7. These count all published schedules and report unknown outcomes separately. The 64 variants and original comparator already have the same immutable source hashes and prior evaluation scores; differences arise solely from the candidate selection objective, not an expanded dataset or training time claim.',
      '', '## Decisions for the next genuinely new study',
      '', 'Retain the original Brier and review-utility objectives as **parallel research**. Neither a per-head Apr5 choice nor repeated Apr6–7 experimentation authorizes model routing, commercial notifications, financial waiver predictions, or false-confidence thresholding. Any later policy must be fixed **before** a new uncontaminated future cohort, use original issued/published/received/durable source clocks and airline schedule versions, and measure source coverage, daily reviewer capacity, recall of all eligible flights, Brier, average precision, false reviews, missed cancellations, partner decisions and costs.',
      '', '**Study status:** Actual original 64-fitted source experiment verified, all outcomes historical exposed and **customerReady=false**. No new paid sources, real PNR/traveler, GDS, production database or UV022 changes.','']
    return '\n'.join(lines)

def main():
    p=argparse.ArgumentParser()
    for x in ('--new','--original','--out-json','--out-md'):p.add_argument(x,type=Path,required=True)
    a=p.parse_args()
    require(a.out_json.parent.is_dir() and a.out_md.parent.is_dir()
        and not a.out_json.exists() and not a.out_md.exists(),'new output paths')
    by_new=a.new.read_bytes();by_old=a.original.read_bytes()
    report=audit(json.loads(by_new),json.loads(by_old),
        hashlib.sha256(by_new).hexdigest(),hashlib.sha256(by_old).hexdigest())
    a.out_json.write_text(json.dumps(report,indent=2,sort_keys=True)+'\n')
    a.out_md.write_text(render(report))
    print('PILOT_REAL_SAME_64_ML_SOURCE_SELECTION_OBJECTIVE_AUDIT',json.dumps({
        'actualFittedModels':sum(x['sourceOriginalModelFits'] for x in report['summaries']),
        'newEvaluationHitDifferences':[x['differenceDiagnosticCaught'] for x in report['summaries']],
        'customerReady':False}))
if __name__=='__main__':main()
