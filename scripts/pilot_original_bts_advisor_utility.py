#!/usr/bin/env python3
"""Evidence-gated all-scheduled fixed-capacity advisor utility on ORIGINAL BTS.

No labels, source rows, passenger data or trained weights are emitted. This
module reads the independently verified original 21-month four-fit aggregate,
not a new evaluation population. Already-exposed Q2 results are never promoted.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

from audit_pilot_lagged_history_aggregate import audit, BASE, CHALLENGE, HEADS

EXPECTED_SHA='32237381cf1885644b1bbdac7ed0517737ec76b0'
EXPECTED_BYTES='8ece801063575f3e0d9ae0a76d6f66997c128a8fb94aebdc6185f027cf209a53'
CAPACITIES=('0.05','0.1','0.2')


def require(yes, reason):
    if not yes:
        raise ValueError('PILOT_ORIGINAL_ADVISOR_UTILITY_REFUSED: '+reason)


def capacity_card(cap, events, unknown):
    """All-scheduled row accounting and model-vs-random at a fixed daily budget."""
    slots=cap.get('reviewSlots')
    scheduled=cap.get('scheduledFlights')
    mean=cap.get('expectedUniformRandomKnownCaptures')
    require(type(slots) is int and type(scheduled) is int and
            0 < slots < scheduled and
            type(mean) in (float,int) and math.isfinite(mean) and
            0 < mean < min(slots, events) and
            cap.get('unknownOutcomes') == unknown and
            cap.get('knownPositiveEvents') == events,
            'Invalid all-scheduled slots, daily random expectation, or labels')
    options=cap.get('models')
    require(isinstance(options,dict), 'No original model review cards')
    baseline=options.get(BASE+'_RAW')
    challenger=options.get(CHALLENGE+'_RAW')
    require(isinstance(baseline,dict) and isinstance(challenger,dict),
            'Missing original baseline or challenger')
    result={}
    for name,item in (('baseline23',baseline),('challenger34',challenger)):
        caught=item.get('caughtKnownEvents')
        false=item.get('knownFalseReviews')
        missed=item.get('missedKnownEvents')
        unknown_sel=item.get('unknownOutcomeReviews')
        require(all(type(x) is int and x >= 0 for x in (caught,false,missed,unknown_sel)) and
                caught+missed==events and
                caught+false+unknown_sel==slots and unknown_sel <= unknown,
                'Review slots, positives, unknown labels or missed count drift')
        result[name]={
            'caughtKnownEvents':caught,
            'missedKnownEvents':missed,
            'knownFalseReviews':false,
            'unknownOutcomeReviews':unknown_sel,
            'precisionLowerBound':caught/slots,
            'precisionUpperBound':(caught+unknown_sel)/slots,
            'knownEventRecall':caught/events,
            'expectedUniformRandomKnownCapture':mean,
            'captureVsRandomExpectedFactor':caught/mean,
            'knownFalseReviewsPer100Slots':100*false/slots,
        }
    return {
        'allScheduledFlights':scheduled,'reviewSlots':slots,
        'unknownOutcomesInAllSchedules':unknown,
        'knownPositiveEvents':events,
        'expectedUniformRandomKnownCapture':mean,
        'baseline23':result['baseline23'],
        'challenger34':result['challenger34'],
        'challengerMinusBaselineKnownCaptured':result['challenger34']['caughtKnownEvents']-result['baseline23']['caughtKnownEvents'],
        'challengerMinusBaselineKnownFalseReviews':result['challenger34']['knownFalseReviews']-result['baseline23']['knownFalseReviews'],
        'customerReady':False,
    }


def make_card(report, source_sha):
    """Audit entire source report first; then make an inspectable aggregate utility card."""
    require(source_sha == EXPECTED_SHA, 'Pinned original code SHA not available')
    checked=audit(report, source_sha)
    require(checked['fitCount']==4 and checked['customerReady'] is False,
            'Independent original fit audit missing')
    heads={}
    for head in ('cancellation','material_60'):
        x=report['heads'][head]
        events=HEADS[head]['events']['comparison']
        unknown=HEADS[head]['unknown']
        caps=x['allScheduledDailyAdvisorReviews']['capacities']
        heads[head]={
            'knownComparisonFlights':HEADS[head]['rows']['comparison'],
            'comparisonKnownEvents':events,
            'unknownComparisonLabels':unknown,
            'rawBaselineQ2Brier':x['models'][BASE]['q2Raw']['brier'],
            'rawChallengerQ2Brier':x['models'][CHALLENGE]['q2Raw']['brier'],
            'capacities':{k:capacity_card(caps[k],events,unknown) for k in CAPACITIES},
        }
    return {
        'schema':'travnr-pilot-original-bts-21month-all-scheduled-advisor-utility-v1',
        'status':'GENUINE_BTS_EXPOSED_Q2_FIXED_CAPACITY_NO_CUSTOMER_OR_PROMOTION',
        'originalCodeSha':source_sha,
        'originalReportSha256':EXPECTED_BYTES,
        'sourceModelWeightsCopied':False,
        'fourOriginalFittedModelsIndependentlyAudited':True,
        'same91Q2DaysAlreadyExposed':True,
        'independentFutureTest':False,
        'genuineBeforeFlightCutoffSourceReceiptsVerified':False,
        'customerReady':False,
        'promotionAllowed':False,
        'heads':heads,
    }


def render_markdown(card):
    lines=[
        '# Real original BTS advisor review capacity — same-flight evidence',
        '',
        '**Research only, NO customer readiness or model promotion.** The 21-month original',
        'BTS study has four genuine fitted LightGBMs, but April–June 2026 was already',
        'examined. Flight/aircraft/weather original issue/receive/durable clocks were',
        'not proven. Fixed daily 5%, 10%, 20% review capacity includes ALL schedules',
        'including missing BTS labels; the same anonymous cohort ranks both models.',
        '',
        '| Target | Daily capacity | Slots | 23 baseline catches | 34 lagged catches |',
        '|---|---:|---:|---:|---:|']
    for head,x in card['heads'].items():
        for key in CAPACITIES:
            c=x['capacities'][key]
            lines.append('| '+head+' | '+str(int(float(key)*100))+'% | '+
                str(c['reviewSlots'])+' | '+str(c['baseline23']['caughtKnownEvents'])+
                ' | '+str(c['challenger34']['caughtKnownEvents'])+' |')
    lines.extend(['','## What actually works at 10% review capacity', '',
        '| Head | Known events | Uniform random expected catches | Baseline catches |',
        '|---|---:|---:|---:|'])
    for head,x in card['heads'].items():
        c=x['capacities']['0.1']
        lines.append('| '+head+' | '+str(c['knownPositiveEvents'])+' | '+
            f"{c['expectedUniformRandomKnownCapture']:.2f}"+
            ' | '+str(c['baseline23']['caughtKnownEvents'])+' |')
    lines.extend(['','## Full 10% advisor workload', '',
        '| Head | Ranker | Precision lower | Known-event recall | False reviews | Missed events | Catch vs same-day random |',
        '|---|---|---:|---:|---:|---:|---:|'])
    for head,x in card['heads'].items():
        for k,label in (('baseline23','23 base'),('challenger34','34 lag')):
            c=x['capacities']['0.1'][k]
            lines.append('| '+head+' | '+label+' | '+
                f"{100*c['precisionLowerBound']:.2f}% | {100*c['knownEventRecall']:.2f}% | "+
                str(c['knownFalseReviews'])+' | '+str(c['missedKnownEvents'])+
                ' | '+f"{c['captureVsRandomExpectedFactor']:.2f}×"+' |')
    lines.extend(['','**Meaning:** these are retrospective known-event catches, NOT proven',
        'saved travelers, true positives under airline policy, causally avoided delays,',
        'or validated prospective accuracy. False reviews are labeled known negatives;',
        'any unknown outcome occupies a real slot, not a false review. The random',
        'expectation is the exact daily-budget random comparison, NOT the event count',
        'times an overall 10% approximation. No model was selected on an independent',
        'holdout. The 34-column lagged feature challenger was weaker in raw Brier,',
        'AUC, AP and 10% useful capture for both targets; preserve the 23-column',
        'reference as research baseline and do not promote either as a live product.',
        ''])
    return '\n'.join(lines)


def main():
    p=argparse.ArgumentParser()
    p.add_argument('report',type=Path)
    p.add_argument('outdir',type=Path)
    args=p.parse_args()
    require(not args.outdir.exists(), 'Use a new output directory')
    blob=args.report.read_bytes()
    require(hashlib.sha256(blob).hexdigest()==EXPECTED_BYTES,
            'Immutable original BTS aggregate JSON hash mismatch')
    card=make_card(json.loads(blob),EXPECTED_SHA)
    args.outdir.mkdir(parents=True)
    (args.outdir/'advisor-utility.json').write_text(
        json.dumps(card,indent=2,sort_keys=True,allow_nan=False)+'\n')
    (args.outdir/'advisor-utility.md').write_text(render_markdown(card))
    print('PILOT_ORIGINAL_21MONTH_BTS_ADVISOR_UTILITY_SAME_SCHEDULES_NO_PROMOTION',
          json.dumps({h:{k:card['heads'][h]['capacities']['0.1'][k]['caughtKnownEvents']
            for k in ('baseline23','challenger34')} for h in card['heads']},
                     sort_keys=True),flush=True)


if __name__=='__main__':
    main()
