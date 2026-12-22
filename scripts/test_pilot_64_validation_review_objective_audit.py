"""Source-only falsification of original 64-model reviewer policy comparison."""
import unittest
from copy import deepcopy
from pilot_64_validation_review_objective_audit import audit,render,ALGORITHMS,FAMILIES,validation_pareto

def review(slots,events,hits):
    return dict(nominalSlots=slots,reviewed=slots,knownDisruptionsCaught=hits,
        knownFalseReviews=slots-hits,unknownOutcomeReviews=0,
        knownEventsInAllScheduledTestDays=events,
        measuredPreventedDisruptions=False,incumbentFlightAwareOrTravelPlexStatusFeedCompared=False)

def fake_pair():
    original=dict(schema='travnr-pilot-seven-day-alternative-model-and-source-ablation-v1',
      sourceOriginalPopulation=14764,sourceFeatureColumns=26,customerReady=False,
      automaticModelPromotion=False,sourceOriginalReceiptTimeQualified=False,
      finalPublishedScheduleIssueTimeQualified=False,evaluationAlreadySeenDuringPriorDevelopment=True,
      fitDates=['2026-04-01','2026-04-02','2026-04-03','2026-04-04'],
      calibrationDate='2026-04-05',evaluationDates=['2026-04-06','2026-04-07'],
      originalBtsSha256='a'*64,originalPrivateJoinedSourceSha256='b'*64,experiments={})
    for h in ('120','360'):
        original['experiments'][h]={}
        for head in ('cancel','material'):
            candidates=[]
            for index,(alg,group) in enumerate((a,g) for a in sorted(ALGORITHMS) for g in sorted(FAMILIES)):
                hit=5 if alg=='EXTRA_TREES' and group=='TAF_ONLY' else 1
                brier=.01 if alg=='LOGREG_L2' and group=='STATIC' else .05+index*.001
                candidates.append(dict(algorithm=alg,featureGroup=group,commerciallyDeployable=False,
                  actualOriginalProviderReceiveTimeQualified=False,
                  validationRaw={'brier':brier},
                  testRaw={'brier':.1},testValidationIsotonic={'brier':.1},
                  reviewCapacityOnAllScheduled={'10pct':review(428,52 if head=='cancel' else 256,hit)},
                  validationDayReview10pct=review(218,55 if head=='cancel' else 176,hit),
                  fittedTrainRows=5000,validationRows=2100,evaluationKnownRows=4200,
                  evaluationAllScheduledRows=4266,encodedColumns=17))
            b=next(x for x in candidates if x['algorithm']=='LOGREG_L2' and x['featureGroup']=='STATIC')
            origselect=dict(algorithm=b['algorithm'],featureGroup=b['featureGroup'],validationBrier=b['validationRaw']['brier'])
            original['experiments'][h][head]=dict(candidateCount=16,candidates=candidates,
              validationOnlySelection=origselect)
    fresh=deepcopy(original)
    for h in ('120','360'):
      for head in ('cancel','material'):
        d=fresh['experiments'][h][head]
        v=next(x for x in d['candidates'] if x['algorithm']=='EXTRA_TREES' and x['featureGroup']=='TAF_ONLY')
        d['validationReviewerSelectionResearchOnly']=dict(algorithm=v['algorithm'],featureGroup=v['featureGroup'],
          validationCaught10pct=5,validationFalseReviews10pct=213,validationUnknownReviews10pct=0,
          evaluationCaught10pctForDiagnosticOnly=5,evaluationFalseReviews10pctForDiagnosticOnly=423,
          selectionUsedEvaluationOutcomes=False,postHocResearchQuestionNotProspectivelyPrecommitted=True,
          evaluationAlreadyExposed=True,customerReady=False,notPromoted=True)
    # Old artifact did not contain validation review; original source still has
    # all its Brier/test/reviewer metrics and source identity, but lacks new field.
    for h in ('120','360'):
      for head in ('cancel','material'):
        for candidate in original['experiments'][h][head]['candidates']:
          del candidate['validationDayReview10pct']
    return fresh,original

class NoFutureSelectionOrFakeReviewTests(unittest.TestCase):
    def test_real_original_64_candidate_shapes_and_research_only(self):
        n,o=fake_pair();result=audit(n,o)
        self.assertEqual(len(result['summaries']),4)
        self.assertTrue(result['actualOriginalAlgorithmAndSourcePredictionsPreservedExactly'])
        self.assertEqual([x['differenceDiagnosticCaught'] for x in result['summaries']],[4,4,4,4])
        self.assertIn('64-model',render(result))
        self.assertFalse(result['customerReady'])
    def test_experimenter_cannot_select_outcomes_from_future_test(self):
        n,o=fake_pair()
        n['experiments']['360']['cancel']['validationReviewerSelectionResearchOnly']['algorithm']='LOGREG_L2'
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(n,o)
        n,o=fake_pair()
        n['experiments']['360']['cancel']['validationReviewerSelectionResearchOnly']['selectionUsedEvaluationOutcomes']=True
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(n,o)
    def test_tampered_new_source_or_old_frozen_comparison_refused(self):
        n,o=fake_pair();n['originalBtsSha256']='z'*64
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(n,o)
        n,o=fake_pair();n['experiments']['120']['cancel']['candidates'][0]['testRaw']['brier']=.0001
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(n,o)
    def test_unknown_review_labels_cannot_be_hidden_from_capacity(self):
        n,o=fake_pair()
        n['experiments']['120']['material']['candidates'][0]['validationDayReview10pct']['knownFalseReviews']=100
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(n,o)
    def test_duplicate_model_or_product_releases_rejected(self):
        n,o=fake_pair();n['experiments']['360']['material']['candidates'][0]['featureGroup']='STATIC'
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(n,o)
        n,o=fake_pair();n['automaticModelPromotion']=True
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(n,o)
    def test_wrong_clock_role_or_target_populations_rejected(self):
        n,o=fake_pair();n['calibrationDate']='2026-04-07'
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(n,o)
        n,o=fake_pair();n['experiments']['360']['cancel']['candidates'][0]['reviewCapacityOnAllScheduled']['10pct']['knownEventsInAllScheduledTestDays']=77
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(n,o)

class ValidationOnlyParetoTests(unittest.TestCase):
 def test_validation_only_pareto_cannot_cherry_pick_exposed_test_events(self):
  def c(name,brier,hits,unknown,test):
   return dict(algorithm=name,featureGroup='STATIC',validationRaw={'brier':brier},
    testRaw={'brier':test},validationDayReview10pct={'knownDisruptionsCaught':hits,
    'unknownOutcomeReviews':unknown})
  a=[c('A',.1,1,0,.9),c('B',.2,3,0,.1),c('C',.3,0,0,.001)]
  self.assertEqual([x['algorithm'] for x in validation_pareto(a)],['A','B'])
  a[2]['testRaw']['brier']=.999
  a[2]['reviewCapacityOnAllScheduled']={'10pct':{'knownDisruptionsCaught':999}}
  self.assertEqual([x['algorithm'] for x in validation_pareto(a)],['A','B'])
 def test_invalid_probabilities_fail_closed(self):
  c=dict(algorithm='A',featureGroup='STATIC',validationRaw={'brier':float('nan')},
   validationDayReview10pct={'knownDisruptionsCaught':1,'unknownOutcomeReviews':0})
  with self.assertRaisesRegex(ValueError,'REFUSED'):validation_pareto([c])

if __name__=='__main__':unittest.main()
