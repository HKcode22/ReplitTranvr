import unittest
from copy import deepcopy
from pilot_original_robust_18fit_scorecard import audit,render

def metric(b=.1,auc=.7):
    return dict(brier=b,rocAuc=auc)

def reviewer(r=.1,events=60,review=30,robustHits=8,fallbackHits=6):
    rankers={}
    for key,hits in [('DROPOUT_ROBUST',robustHits),('FITTED_FALLBACK',fallbackHits)]:
        rankers[key]=dict(captured=hits,missed=events-hits,
           false_reviews=review-hits,precision=hits/review,recall=hits/events)
    return dict(eligible_rows=300,material_outcomes=events,reviews=review,rankers=rankers)

def fixture():
    known=dict(train=1200,calibration=300,comparison=300)
    report=dict(schema='travnr-pilot-original-six-hub-joint-faa-metar-v2',
        status='ARCHIVED_ORIGINAL_SOURCES_ONLY_NOT_LIVE',modelFitCount=18,
        customerReady=False,customerModelReleased=False,originalSourceReceiverReceiptVerified=False,
        independentNewFutureHoldoutEvaluated=False,
        actualAirlineScheduleVersionAvailableAtRealCutoffVerified=False,
        originalSourceFlightRowsOrModelWeightsUploaded=False,
        sourceOriginalFlightCohortSha256='a'*64,
        originalIem60StationMonthSha256=['b'*64]*60,
        actualSixHubFlightRows=1800,
        sourceRoleCounts=dict(train=1200,calibration=300,comparison=300),
        historicalProxyHorizonMinutes=[360,120],modelComparisons={})
    for head in ('cancellation','material_60'):
        report['modelComparisons'][head]={}
        for horizon in ('360','120'):
            variants={v:dict(inputFeatures=n,customerReady=False,
                actualCpuFitSeconds=1.5,calibrated=metric()) for v,n in
                [('STATIC',9),('FAA',21),('METAR',27),('JOINT',39)]}
            scenarios={}
            for missing,source in [('FULL','JOINT'),('FAA','METAR'),
                ('METAR','FAA'),('BOTH','STATIC')]:
                scenarios[missing]=dict(
                    fallbackVariant=source,calibrationRows=300,comparisonRows=300,
                    calibrated=metric(.09,.71),
                    independentlyFittedFallback=metric(),
                    advisorDailyCapacities=dict(
                        status='RETROSPECTIVE_MATERIAL_EVENT_PROXY_NOT_ADVISOR_UTILITY',
                        same_population=True,days=90,
                        rates={'0.05':reviewer(review=30),'0.1':reviewer(),
                               '0.2':reviewer(review=30)}),
                    pairedRobustMinusFallbackBrier=dict(
                        status='PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE',
                        dateBlocks=90,notProspective=True,noPromotion=True,
                        catboostMinusNodeBrierPoint=-.01,interval95=[-.015,-.005]))
            report['modelComparisons'][head][horizon]=dict(
                knownRows=known,events=dict(train=60,calibration=60,comparison=60),
                sourceNullCells=dict(FAA=dict(train=10,calibration=2,comparison=7),
                                     METAR=dict(train=30,calibration=5,comparison=11)),
                variants=variants,
                availabilityRobustJoint=dict(candidate='AVAILABILITY_ROBUST_JOINT_RESEARCH_ONLY',
                    inputFeatures=39,customerReady=False,actualSourceReceiptsQualified=False,
                    scenarioCalibrationsFittedOnlyOnHistoricalCalibration=True,
                    fixedOutageMix=dict(FULL=.4,FAA=.2,METAR=.2,BOTH=.2),
                    trainingSourceOutageCounts=dict(FULL=480,FAA=240,METAR=240,BOTH=240),
                    actualCpuFitSeconds=2.5,scenarios=scenarios))
    return report

class ActualSourceAuditTests(unittest.TestCase):
    def test_four_targets_sixteen_scenarios_and_only_eighteen_real_fits(self):
        r=audit(fixture())
        self.assertEqual(len(r['researchScenarios']),16)
        self.assertEqual(r['originalModelFits'],18)
        self.assertAlmostEqual(r['measuredSumIndividualFitSeconds'],31)
        self.assertEqual(r['brierRobustLower'],16)
        self.assertEqual(r['researchScenarios'][0]['advisorReview10pct']['robustFalseReviews'],22)
        self.assertIn('Same-flights advisor 10% daily review burden',render(r))
        self.assertFalse(r['customerReady'])
    def test_fabricated_future_model_release_or_source_receipt_refused(self):
        for key in ['customerReady','customerModelReleased',
            'originalSourceReceiverReceiptVerified',
            'independentNewFutureHoldoutEvaluated',
            'actualAirlineScheduleVersionAvailableAtRealCutoffVerified']:
            r=fixture();r[key]=True
            with self.assertRaisesRegex(ValueError,'REFUSED'):audit(r)
    def test_mismatched_independently_fitted_fallback_and_paired_difference_refused(self):
        r=fixture();z=r['modelComparisons']['cancellation']['120']['availabilityRobustJoint']['scenarios']['FAA']
        z['independentlyFittedFallback']['brier']=.04
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(r)
        r=fixture();z=r['modelComparisons']['cancellation']['120']['availabilityRobustJoint']['scenarios']['FAA']
        z['pairedRobustMinusFallbackBrier']['catboostMinusNodeBrierPoint']=.3
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(r)
    def test_incomplete_source_role_scope_or_new_horizon_refused(self):
        r=fixture();r['modelComparisons']['cancellation']['90']={}
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(r)
        r=fixture();r['sourceRoleCounts']['train']+=2
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(r)
    def test_enforces_research_training_mask_and_date_block_uncertainty(self):
        r=fixture();r['modelComparisons']['material_60']['360']['availabilityRobustJoint']['trainingSourceOutageCounts']['BOTH']=0
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(r)
        r=fixture();p=r['modelComparisons']['material_60']['120']['availabilityRobustJoint']['scenarios']['BOTH']
        p['pairedRobustMinusFallbackBrier']['noPromotion']=False
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(r)
    def test_false_review_tamper_and_absent_original_weather_cells_refused(self):
        r=fixture()
        z=r['modelComparisons']['cancellation']['120']['availabilityRobustJoint']['scenarios']['FULL']
        z['advisorDailyCapacities']['rates']['0.1']['rankers']['FITTED_FALLBACK']['false_reviews']+=2
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(r)
        r=fixture()
        r['modelComparisons']['cancellation']['120']['sourceNullCells']['FAA']['comparison']=999999
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(r)
if __name__=='__main__':unittest.main()
