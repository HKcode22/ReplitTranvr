#!/usr/bin/env python3
import copy
import unittest

from audit_pilot_lagged_history_aggregate import audit, need, HEADS, FEATURES, \
    MONTHS, TARGET_MONTHS, BASE, CHALLENGE

SHA='3'*40

def fake_report():
    source={
        'codeSha':SHA,'capPerMonth':95238,'months':MONTHS,
        'holdoutExported':False,'customerReady':False,
        'parts':{'history':285714,'train':1142856,'calibration':285714,
                 'comparison':285714},
        'sources':[{'month':m,'role':('history' if m[:4]=='2024'
                   else 'train' if m[:4]=='2025' else 'calibration'
                   if m<='2026-03' else 'comparison'),
                   'sampledRows':95238,'sha256':'a'*64}
                   for m in MONTHS],
    }
    def metric(n,e,brier):
        return {'rows':n,'positives':e,'prevalence':e/n,'brier':brier,
                'logLoss':0.1,'rocAuc':0.7,'averagePrecision':0.2,
                'ece':0.01,'reliabilityBins':[{'rows':n}]}
    res={'schema':'travnr-pilot-lagged-120-day-operating-history-four-fits-v1',
         'status':'HISTORICAL_DEVELOPMENT_ONLY_NOT_CUSTOMER_READY',
         'fitCount':4,'customerReady':False,'promotionAllowed':False,
         '2026LabelsReadForLaggedFeatureConstruction':False,
         'protectedApril2024OrLater2026HoldoutRead':False,
         'sourceReceiptsAndOriginalScheduleIssueClocksQualified':False,
         'evaluationUsedForModelSelection':False,'sourceManifestSha256':'b'*64,
         'source':source,'heads':{}}
    for h,x in HEADS.items():
        e=x['events']['comparison']
        caps={}
        for key,slots in [('0.05',14500),('0.1',28608),('0.2',57240)]:
            ranks={}
            for name in (BASE,CHALLENGE):
                for mode in ('RAW','Q1_INTERCEPT'):
                    ranks[name+'_'+mode]={
                        'caughtKnownEvents': min(e,500),
                        'missedKnownEvents':max(e-500,0),
                        'knownFalseReviews':slots-min(e,500),
                        'unknownOutcomeReviews':0}
            caps[key]={'scheduledFlights':285714,'dailyDates':91,
                      'knownPositiveEvents':e,
                      'unknownOutcomes':x['unknown'],
                      'reviewSlots':slots,'models':ranks}
        models={}
        for name,ncols,b in [(BASE,23,0.09),(CHALLENGE,34,0.08)]:
            models[name]={
                'featureColumns':[f'base{i}' for i in range(23)]+
                    (list(FEATURES) if ncols==34 else []),
                'featureCount':ncols,
                'knownTrainRows':x['rows']['train'],
                'knownCalibrationRows':x['rows']['calibration'],
                'knownComparisonRows':x['rows']['comparison'],
                'customerReady':False,'modelFitSecondsMeasured':15.,
                'modelStringSha256Ephemeral':'c'*64,
                'q1CalibrationRaw':metric(x['rows']['calibration'],x['events']['calibration'],b),
                'q2Raw':metric(x['rows']['comparison'],e,b),
                'q2InterceptCalibrated':metric(x['rows']['comparison'],e,b)}
        cards=[]
        for month in TARGET_MONTHS:
            from datetime import date,timedelta
            from audit_pilot_lagged_history_aggregate import end_of
            cutoff=date.fromisoformat(month+'-01')-timedelta(days=120)
            eligible=[m for m in MONTHS[:15] if end_of(m)<cutoff]
            cards.append({'targetMonth':month,
              'latestEligibleSourceMonth':eligible[-1],
              'sourceReleaseLagDaysProxy':120,'excludedCalibrationAndComparisonLabels':True,
              'knownPriorRows':len(eligible)*1000,
              'knownPriorEvents':len(eligible)*100,
              'targetSchedules':95238})
        res['heads'][h]={'knownRows':copy.deepcopy(x['rows']),'events':copy.deepcopy(x['events']),
                        'allComparisonSchedules':285714,
                        'unknownComparisonLabels':x['unknown'],
                        'sourceLagAuditByTargetMonth':cards,
                        'addedFeatureNames':list(FEATURES),
                        'models':models,
                        'laggedMinusFrozenPairedDayBootstrap':{
                            mode:{'dateBlocks':91,'replicates':320,
                                  'notProspective':True,'noPromotion':True,
                                  'interval95':[-0.02,0.01],
                                  'catboostMinusNodeBrierPoint':-0.01}
                            for mode in ('RAW','Q1_INTERCEPT')},
                        'allScheduledDailyAdvisorReviews':{
                            'status':'RETROSPECTIVE_ALL_SCHEDULED_REVIEW_NOT_CUSTOMER_READY',
                            'noAutomaticModelPromotion':True,'selectedUsingLabels':False,
                            'capacities':caps}}
    return res


class OriginalBtsReportAuditTests(unittest.TestCase):
    def test_matched_four_fits_are_detected_without_promoting_or_inventing(self):
        r=audit(fake_report(),SHA)
        self.assertEqual(r['fitCount'],4)
        self.assertFalse(r['customerReady'])
        self.assertAlmostEqual(r['heads']['cancellation']['rawBrierChallengerMinusBaseline'],-0.01)

    def test_known_label_census_must_match_independent_original_source(self):
        r=fake_report()
        r['heads']['material_60']['events']['train']+=1
        with self.assertRaisesRegex(ValueError,'independently established labels'):
            audit(r,SHA)

    def test_future_2026_source_month_must_not_become_prior(self):
        r=fake_report()
        r['heads']['cancellation']['sourceLagAuditByTargetMonth'][-1][
            'latestEligibleSourceMonth']='2026-04'
        with self.assertRaisesRegex(ValueError,'completed-month'):
            audit(r,SHA)

    def test_calibration_vs_development_brier_must_be_on_same_rows(self):
        r=fake_report()
        r['heads']['cancellation']['models'][CHALLENGE]['q2Raw']['brier']=.07
        with self.assertRaisesRegex(ValueError,'paired Brier'):
            audit(r,SHA)

    def test_unknown_label_cannot_occupy_two_review_slots(self):
        r=fake_report()
        r['heads']['material_60']['allScheduledDailyAdvisorReviews']['capacities'][
            '0.1']['models'][BASE+'_RAW']['unknownOutcomeReviews']=2
        with self.assertRaisesRegex(ValueError,'review-slot accounting'):
            audit(r,SHA)

    def test_model_weights_are_sha_bound_and_fit_elapsed(self):
        r=fake_report()
        r['heads']['cancellation']['models'][CHALLENGE]['modelFitSecondsMeasured']=0
        with self.assertRaisesRegex(ValueError,'actually fitted seconds'):
            audit(r,SHA)
        r=fake_report()
        r['heads']['cancellation']['models'][CHALLENGE]['modelStringSha256Ephemeral']='not hash'
        with self.assertRaisesRegex(ValueError,'actual fitted model string sha'):
            audit(r,SHA)

if __name__=='__main__': unittest.main()
