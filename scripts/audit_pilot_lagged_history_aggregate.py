#!/usr/bin/env python3
"""Independent, source-free readback of actual four-model BTS lagged-history report.

Never interprets exposed Q2-2026 outcomes as a pristine holdout or promotes a
candidate. Requires exact known-label populations and events already verified
from the independent six-fit BTS original-source census, not invented counts.
"""
import argparse
import calendar
import hashlib
import json
import math
import re
from datetime import date, timedelta
from pathlib import Path

SCHEMA='travnr-pilot-lagged-120-day-operating-history-four-fits-v1'
HEADS={
    'cancellation': {
        'rows': {'train': 1142856, 'calibration':285714, 'comparison':285714},
        'events': {'train':16931, 'calibration':9344, 'comparison':3292},
        'unknown': 0},
    'material_60': {
        'rows': {'train':1142855,'calibration':285713,'comparison':285713},
        'events': {'train':106517,'calibration':31213,'comparison':25375},
        'unknown': 1},
}
BASE='FROZEN_Q1_2024_23'
CHALLENGE='LAG120_TRAIN_HISTORY_34'
FEATURES=('lag_global_prior',
          'lag_carrier_log_n','lag_carrier_risk',
          'lag_origin_log_n','lag_origin_risk',
          'lag_dest_log_n','lag_dest_risk',
          'lag_route_log_n','lag_route_risk',
          'lag_carrier_route_log_n','lag_carrier_route_risk')
HEX64=re.compile(r'[0-9a-f]{64}\Z')
MONTHS=[f'2024-{m:02}' for m in range(1,4)]+[f'2025-{m:02}' for m in range(1,13)]+[f'2026-{m:02}' for m in range(1,7)]
TARGET_MONTHS=MONTHS[3:]


def need(ok,msg):
    if not ok:
        raise ValueError('PILOT_LAGGED_REPORT_REFUSED: '+msg)


def number(v,name,lo=None,hi=None):
    need(type(v) in (float,int) and math.isfinite(v),name+' must be finite')
    if lo is not None: need(v>=lo,name+' below bound')
    if hi is not None: need(v<=hi,name+' above bound')
    return v


def whole(v,name,lo=0):
    need(type(v) is int and v>=lo,name+' must be integer')
    return v


def metric(m,rows,events,label):
    need(isinstance(m,dict) and m.get('rows')==rows and m.get('positives')==events,
         label+' original known outcomes')
    number(m.get('brier'),label+' Brier',0,1)
    number(m.get('logLoss'),label+' log loss',0)
    number(m.get('rocAuc'),label+' AUC',0,1)
    number(m.get('averagePrecision'),label+' AP',0,1)
    number(m.get('ece'),label+' ECE',0,1)
    need(math.isclose(m['prevalence'],events/rows,rel_tol=0,abs_tol=1e-12),
         label+' event prevalence')
    bins=m.get('reliabilityBins')
    need(isinstance(bins,list) and sum(whole(b.get('rows'),'bin rows') for b in bins)==rows,
         label+' reliability bin denominator')
    return m


def end_of(month):
    y,m=map(int,month.split('-'))
    return date(y,m,calendar.monthrange(y,m)[1])


def audit(r,sha):
    need(isinstance(r,dict) and r.get('schema')==SCHEMA and
         r.get('status')=='HISTORICAL_DEVELOPMENT_ONLY_NOT_CUSTOMER_READY' and
         r.get('fitCount')==4 and not r.get('customerReady') and
         not r.get('promotionAllowed') and
         r.get('2026LabelsReadForLaggedFeatureConstruction') is False and
         r.get('protectedApril2024OrLater2026HoldoutRead') is False and
         r.get('sourceReceiptsAndOriginalScheduleIssueClocksQualified') is False and
         r.get('evaluationUsedForModelSelection') is False,
         'source-first study contract, no promotion or future leakage')
    need(isinstance(sha,str) and re.fullmatch(r'[0-9a-f]{40}',sha) is not None,
         'exact source commit SHA')
    src=r.get('source',{})
    need(src.get('codeSha')==sha and src.get('capPerMonth')==95238 and
         src.get('months')==MONTHS and src.get('holdoutExported') is False and
         src.get('customerReady') is False,
         'original source SHA/months/locked selection')
    parts=src.get('parts',{})
    need(parts=={'history':285714,'train':1142856,
                 'calibration':285714,'comparison':285714},
         'original source schedule partitions')
    sources=src.get('sources',[])
    need(isinstance(sources,list) and len(sources)==21 and
         [s.get('month') for s in sources]==MONTHS,
         'exact original month sources')
    for s in sources:
        month=s['month']
        role=('history' if month.startswith('2024') else
              'train' if month.startswith('2025') else
              'calibration' if month<='2026-03' else 'comparison')
        need(s.get('role')==role and
             s.get('sampledRows')==95238 and
             isinstance(s.get('sha256'),str) and HEX64.fullmatch(s['sha256']),
             'source hash/role/count '+month)
    need(isinstance(r.get('sourceManifestSha256'),str) and
         HEX64.fullmatch(r['sourceManifestSha256']),
         'source manifest byte hash')
    need(set(r.get('heads',{}))==set(HEADS),'two distinct binary heads')
    outcomes={}
    for head,original in HEADS.items():
        x=r['heads'][head]
        need(x.get('knownRows')==original['rows'] and
             x.get('events')==original['events'] and
             x.get('allComparisonSchedules')==285714 and
             x.get('unknownComparisonLabels')==original['unknown'],
             'independently established labels and denominators: '+head)
        cards=x.get('sourceLagAuditByTargetMonth',[])
        need(isinstance(cards,list) and len(cards)==18 and
             [c.get('targetMonth') for c in cards]==TARGET_MONTHS,
             '18 chronological training/calibration/comparison month receipts: '+head)
        prevn=preve=0
        for c in cards:
            m=c['targetMonth']
            last=c.get('latestEligibleSourceMonth')
            need(last in MONTHS[:15] and
                 end_of(last) < date.fromisoformat(m+'-01')-timedelta(days=120) and
                 c.get('sourceReleaseLagDaysProxy')==120 and
                 c.get('excludedCalibrationAndComparisonLabels') is True,
                 'completed-month outcome as-of lag '+head+'/'+m)
            n=whole(c.get('knownPriorRows'),'known older source rows',1)
            e=whole(c.get('knownPriorEvents'),'known older source events')
            need(0<e<n and n>=prevn and e>=preve and
                 whole(c.get('targetSchedules'),'target schedules',1)==95238,
                 'prior-only monotonically accumulating source outcomes')
            prevn,preve=n,e
        need(x.get('addedFeatureNames')==list(FEATURES),
             'fixed eleven new feature names/order')
        models=x.get('models',{})
        need(set(models)=={BASE,CHALLENGE},
             'one 23 control and one 34 challenger for target')
        for variant,ncols in ((BASE,23),(CHALLENGE,34)):
            m=models[variant]
            cols=m.get('featureColumns')
            need(isinstance(cols,list) and len(cols)==ncols and
                 len(cols)==len(set(cols)) and
                 m.get('featureCount')==ncols and
                 (cols[-11:]==list(FEATURES) if variant==CHALLENGE
                  else not any(z in FEATURES for z in cols)) and
                 models[BASE].get('featureColumns')==cols[:23],
                 'same 23 original features and 11 add-ons')
            need(m.get('knownTrainRows')==original['rows']['train'] and
                 m.get('knownCalibrationRows')==original['rows']['calibration'] and
                 m.get('knownComparisonRows')==original['rows']['comparison'] and
                 m.get('customerReady') is False,
                 'identical original fit/calibration/comparison populations')
            number(m.get('modelFitSecondsMeasured'),'actually fitted seconds',0.000001)
            need(isinstance(m.get('modelStringSha256Ephemeral'),str) and
                 HEX64.fullmatch(m['modelStringSha256Ephemeral']),
                 'actual fitted model string sha')
            metric(m.get('q1CalibrationRaw'), original['rows']['calibration'],
                   original['events']['calibration'],head+'/'+variant+'/cal')
            metric(m.get('q2Raw'),original['rows']['comparison'],
                   original['events']['comparison'],head+'/'+variant+'/raw')
            metric(m.get('q2InterceptCalibrated'),
                   original['rows']['comparison'],original['events']['comparison'],
                   head+'/'+variant+'/calibrated')
        paired=x.get('laggedMinusFrozenPairedDayBootstrap',{})
        need(set(paired)=={'RAW','Q1_INTERCEPT'},
             'matched paired-day 23-vs-34 comparisons')
        for variant,stat in paired.items():
            need(stat.get('dateBlocks')==91 and stat.get('replicates')==320 and
                 stat.get('notProspective') is True and stat.get('noPromotion') is True and
                 len(stat.get('interval95',[]))==2,
                 'descriptive only daily paired bootstrap')
            a='q2Raw' if variant=='RAW' else 'q2InterceptCalibrated'
            difference=models[CHALLENGE][a]['brier']-models[BASE][a]['brier']
            number(stat.get('catboostMinusNodeBrierPoint'),'paired difference',-1,1)
            need(math.isclose(stat['catboostMinusNodeBrierPoint'],
                              difference,abs_tol=1e-10),
                 'same-cohort paired Brier must equal all-row score delta')
        review=x.get('allScheduledDailyAdvisorReviews',{})
        need(review.get('status')=='RETROSPECTIVE_ALL_SCHEDULED_REVIEW_NOT_CUSTOMER_READY' and
             review.get('noAutomaticModelPromotion') is True and
             review.get('selectedUsingLabels') is False,
             'review all scheduled not just observed outcomes')
        caps=review.get('capacities',{})
        need(set(caps)=={'0.05','0.1','0.2'},'5/10/20% review capacities')
        for key,c in caps.items():
            need(c.get('scheduledFlights')==285714 and c.get('dailyDates')==91 and
                 c.get('knownPositiveEvents')==original['events']['comparison'] and
                 c.get('unknownOutcomes')==original['unknown'] and
                 0<c.get('reviewSlots',0)<285714,
                 'review includes every original schedule and known/unknown')
            rank=c.get('models',{})
            need(set(rank)=={BASE+'_RAW',BASE+'_Q1_INTERCEPT',
                             CHALLENGE+'_RAW',CHALLENGE+'_Q1_INTERCEPT'},
                 'all four raw and calibrated alternatives in same review pool')
            for name,item in rank.items():
                caught=whole(item.get('caughtKnownEvents'),'captured known events')
                missed=whole(item.get('missedKnownEvents'),'missed known events')
                false=whole(item.get('knownFalseReviews'),'known negative reviews')
                unknown=whole(item.get('unknownOutcomeReviews'),'unknown reviews')
                need(caught+missed==original['events']['comparison'] and
                     caught+false+unknown==c['reviewSlots'] and
                     unknown<=original['unknown'],
                     'review-slot accounting '+head+'/'+name)
        baseline=models[BASE]['q2Raw'];trial=models[CHALLENGE]['q2Raw']
        brier=trial['brier']-baseline['brier']
        auc=trial['rocAuc']-baseline['rocAuc']
        ap=trial['averagePrecision']-baseline['averagePrecision']
        bcap=caps['0.1']['models'][BASE+'_RAW']['caughtKnownEvents']
        tcap=caps['0.1']['models'][CHALLENGE+'_RAW']['caughtKnownEvents']
        outcomes[head]={
            'rawBrierChallengerMinusBaseline':brier,
            'rawAucChallengerMinusBaseline':auc,
            'rawAveragePrecisionChallengerMinusBaseline':ap,
            '10PctSamePoolKnownCaptureBaseline':bcap,
            '10PctSamePoolKnownCaptureChallenger':tcap,
            '10PctCatchChange':tcap-bcap,
            'rawBaselineBrier':baseline['brier'],
            'rawChallengerBrier':trial['brier'],
            'calibrationQualifiedForDeployment':False,
            'decision':'RETROSPECTIVE_ONLY_NO_PROMOTION',
            'additionalDynamicSourcesUsed':False,
        }
    return dict(status='ORIGINAL_BTS_LAGGED_FOUR_FIT_AGGREGATE_VERIFIED_NO_PROMOTION',
                originalCodeSha=sha,fitCount=4,heads=outcomes,
                sourceReceiptsQualified=False,customerReady=False)


def main():
    p=argparse.ArgumentParser()
    p.add_argument('report',type=Path)
    p.add_argument('--source-sha',required=True)
    p.add_argument('--sha256',required=True,help='Original report JSON byte hash')
    a=p.parse_args()
    need(HEX64.fullmatch(a.sha256) is not None,'exact immutable aggregate hash')
    blob=a.report.read_bytes()
    need(hashlib.sha256(blob).hexdigest()==a.sha256,
         'actual original report bytes fail SHA256 readback')
    result=audit(json.loads(blob),a.source_sha)
    print(json.dumps(result,sort_keys=True,indent=2,allow_nan=False))


if __name__=='__main__': main()
