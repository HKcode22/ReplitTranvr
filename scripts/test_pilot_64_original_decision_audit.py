"""Falsification tests on synthetic aggregate evidence; original artifact tested separately."""
import copy
import math
import unittest
from pilot_64_original_decision_audit import audit,render,require

HOURS=('120','360')
HEADS=('cancel','material')
ALGORITHMS=('LOGREG_L2','LOGREG_BALANCED','LGBM_REGULARIZED','EXTRA_TREES')
GROUPS=('STATIC','FAA_ONLY','TAF_ONLY','FAA_TAF')

def fixture():
    sha=lambda c:c*64
    fit=['2026-04-01','2026-04-02','2026-04-03','2026-04-04']
    cohort=dict(originalSourceCsvRowsRead=597919,
      eligibleThreeAirportSevenServiceDaySchedules=14764,
      didNotLimitRowsTo120kSample=True,customerReady=False,
      originalBtsCsvSha256=sha('a'),privateSelectedProxySha256=sha('b'))
    source=dict(finalSourceScheduleProxyPopulation=14764,
      realReceiverDurableOrCommercialSourceRightsVerified=False,
      scheduledVersionNotProvenAtRealHistoricalFlightCutoff=True,
      originalBtsMonthSha256=sha('a'),btsLocalOnly7dScheduleProxySha256=sha('b'),
      originalTeamFAAEventsSha256=sha('c'),originalTeamFAAPlansSha256=sha('d'),
      originalArchivedIEMTAFBytesSha256=sha('e'))
    original=dict(schema='travnr-pilot-weekly-exploratory-matched-LightGBM-v1',
      originalDistinctBtsReportRows=14764,trainDates=fit,validationDate='2026-04-05',
      historicalTestDates=['2026-04-06','2026-04-07'],customerReady=False,
      promotionAllowed=False,originalSourceMonthSha256=sha('a'),
      originalJoinedPrivateSha256=sha('f'),outcomes={h:{} for h in (*HOURS,'90','1440')})
    variants=dict(schema='travnr-pilot-seven-day-alternative-model-and-source-ablation-v1',
      role='RETROSPECTIVE_EXPLORATORY_EXPOSED_APRIL_EVALUATION_ONLY',
      sourceOriginalPopulation=14764,sourceFeatureColumns=26,
      fitDates=fit,calibrationDate='2026-04-05',
      evaluationDates=['2026-04-06','2026-04-07'],
      evaluationAlreadySeenDuringPriorDevelopment=True,
      automaticModelPromotion=False,customerReady=False,
      originalTeamV2V3ModelsReplaced=False,
      sourceOriginalReceiptTimeQualified=False,
      finalPublishedScheduleIssueTimeQualified=False,
      individualModelWeightsOrPerFlightOutputsUploaded=False,
      sameOriginalFlightAcrossHorizonIsNotFourIndependentFlights=True,
      originalBtsSha256=sha('a'),originalPrivateJoinedSourceSha256=sha('f'),
      experiments={})
    for h in HOURS:
      variants['experiments'][h]={}
      for head in HEADS:
        events=52 if head=='cancel' else 256
        ref=dict(status='EXPLORATORY_MODELS_FITTED_SOURCE_ONLY',
          trainKnownRows=8325,validationKnownRows=2173,testKnownRows=4266,
          validationEvents=80,testEvents=events,
          trainPrevalenceConstantBaseline=dict(
            testMetrics=dict(rows=4266,events=events,brier=.12)))
        original['outcomes'][h][head]=ref
        candidates=[]
        for j,(g,a) in enumerate((g,a) for g in GROUPS for a in ALGORITHMS):
          def metric(rows,ev,b):
            return dict(rows=rows,events=ev,prevalence=ev/rows,
              brier=b,logLoss=.3,rocAuc=.65,averagePrecision=.2)
          budgets={}
          for name,fraction,slots in [('5pct',.05,214),('10pct',.1,428),('20pct',.2,854)]:
            tp=min(2+j//5,events,slots)
            budgets[name]=dict(reviewed=slots,nominalSlots=slots,
              knownDisruptionsCaught=tp,knownFalseReviews=slots-tp,
              unknownOutcomeReviews=0,knownEventsInAllScheduledTestDays=events,
              precisionAmongKnownReviews=tp/slots,recallOfAllKnownEvents=tp/events,
              uniformRandomExpectedKnownCapture=slots*events/4266,
              reviewCapacityFractionOfAllScheduled=fraction,
              incumbentFlightAwareOrTravelPlexStatusFeedCompared=False,
              measuredPreventedDisruptions=False,actionEffectNeverMeasured=True)
          candidates.append(dict(algorithm=a,featureGroup=g,fittedTrainRows=8325,
            validationRows=2173,evaluationKnownRows=4266,evaluationAllScheduledRows=4266,
            actualOriginalProviderReceiveTimeQualified=False,commerciallyDeployable=False,
            fitSecondsMeasured=.5+j*.1,
            validationRaw=metric(2173,80,.02+j*.001),
            testRaw=metric(4266,events,.03+(15-j)*.001),
            testValidationIsotonic=metric(4266,events,.04+j*.0001),
            reviewCapacityOnAllScheduled=budgets))
        variants['experiments'][h][head]=dict(labelCounts=dict(EVENT=events,NONEVENT=14764-events),
           candidateCount=16,candidates=candidates,
           validationOnlySelection=dict(algorithm='LOGREG_L2',featureGroup='STATIC',
             validationBrier=.02,evaluationAlreadyPreviouslySeen=True,notPromoted=True))
    return variants,original,cohort,source

class SourceBackedDecisionTests(unittest.TestCase):
    def test_fully_formed_genuine_four_family_64_fit_cohort(self):
        result=audit(*fixture());self.assertEqual(result['modelFitted'],64)
        self.assertEqual(len(result['summaries']),4)
        self.assertEqual(result['summaries'][0]['validationSelectedCaughtAt10pct'],2)
        self.assertTrue(result['noNewTrainingOrSourceDownload'])
        self.assertFalse(result['customerReady'])
        self.assertIn('T−2h',render(result))
        self.assertIn('not** a fair alternative',render(result).lower())
    def test_no_silent_model_selection_from_evaluation_period(self):
        values=list(fixture());cand=values[0]['experiments']['120']['cancel']
        cand['validationOnlySelection']['algorithm']='EXTRA_TREES'
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(*values)
    def test_no_different_bts_join_cohort_or_late_original_provider_clocks(self):
        values=list(fixture());values[2]['originalBtsCsvSha256']='1'*64
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(*values)
        values=list(fixture());values[0]['sourceOriginalReceiptTimeQualified']=True
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(*values)
    def test_reviewer_false_alarm_unknown_denominator_is_not_hidable(self):
        values=list(fixture())
        card=values[0]['experiments']['120']['material']['candidates'][0]['reviewCapacityOnAllScheduled']['10pct']
        card['knownFalseReviews']-=2
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(*values)
        values=list(fixture())
        card=values[0]['experiments']['120']['material']['candidates'][0]['reviewCapacityOnAllScheduled']['10pct']
        card['unknownOutcomeReviews']=2;card['knownFalseReviews']-=2
        card['precisionAmongKnownReviews']=card['knownDisruptionsCaught']/(card['knownDisruptionsCaught']+card['knownFalseReviews'])
        result=audit(*values)
        self.assertEqual(result['candidates'][16]['review']['10pct']['unknown'],2)
    def test_cannot_duplicate_candidate_or_show_future_as_past_validation(self):
        values=list(fixture());c=values[0]['experiments']['360']['cancel']['candidates']
        c[-1]['algorithm']=c[0]['algorithm'];c[-1]['featureGroup']=c[0]['featureGroup']
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(*values)
        values=list(fixture());values[1]['historicalTestDates']=['2026-04-07','2026-04-08']
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(*values)
    def test_cannot_claim_customer_model_release_or_duplicate_horizons_as_flights(self):
        values=list(fixture());values[0]['customerReady']=True
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(*values)
        values=list(fixture());values[0]['sameOriginalFlightAcrossHorizonIsNotFourIndependentFlights']=False
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(*values)
    def test_original_fit_metrics_and_actual_class_rates_reconcile(self):
        values=list(fixture());values[0]['experiments']['120']['cancel']['candidates'][0]['testRaw']['events']=0
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(*values)
        values=list(fixture());values[0]['experiments']['120']['cancel']['candidates'][0]['testRaw']['brier']=float('nan')
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(*values)

if __name__=='__main__':unittest.main()
