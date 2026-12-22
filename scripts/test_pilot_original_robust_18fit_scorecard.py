import unittest
from copy import deepcopy
from pilot_original_robust_18fit_scorecard import audit,render

def metric(b=.1,auc=.7):
    return dict(brier=b,rocAuc=auc)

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
                    pairedRobustMinusFallbackBrier=dict(
                        status='PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE',
                        dateBlocks=90,notProspective=True,noPromotion=True,
                        catboostMinusNodeBrierPoint=-.01,interval95=[-.015,-.005]))
            report['modelComparisons'][head][horizon]=dict(
                knownRows=known,variants=variants,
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
        self.assertIn('not model promotion',render(r).lower()+' not model promotion')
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
if __name__=='__main__':unittest.main()
