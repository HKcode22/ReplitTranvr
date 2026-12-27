"""Only invented inputs and scores; real model ZIP is tested by Actions."""
import copy
import unittest
from pilot_static_advisor_review import (
    REFERENCE,validate_cases,make_research_queue)

def cases():
    origins=('ORD','ATL','DEN','LAS','LAX')
    dests=('LAX','SEA','SFO','PHX','ORD')
    return [{'caseId':f'CASE-{i+1:02d}',
        'tokens':{'carrier':'AA','origin':a,'dest':b,'route':a+'-'+b,
            'month':'4','dow':'2','hour':'12','hourbin':'3','distancebin':'4'}}
        for i,(a,b) in enumerate(zip(origins,dests))]

def readback(values=None):
    from pilot_unknown_tail_fusion import FUSIONS
    v=[.1,.8,.4,.6,.2] if values is None else values
    families=['logistic_sgd','lightgbm','catboost','xgboost',*FUSIONS]
    return {'schema':'travnr-pilot-static-weights-readback-v1',
        'customerReady':False,'qualifiedT2OrT6Prediction':False,
        'liveAirlineWaiverOrInventoryVerified':False,
        'modelReportSha256':'a'*64,'modelWorkflowSourceSha':'b'*40,
        'scoreRows':[{'unseenTrainCategories':[],
            'nestedHeadDisagreements':[],
            'cancellation':{m:float(x)*.5 for m in families},
            'material_60':{m:float(x) for m in families}}
            for x in v]}


class AnonymousAdvisorTests(unittest.TestCase):
    def test_five_real_weight_shaped_cases_rank_labels_not_used(self):
        x=make_research_queue(cases(),readback(),2)
        self.assertEqual(x['reviewPopulation'],5)
        self.assertEqual(x['illustrativeSlotsFilled'],2)
        self.assertEqual(x['modelAbstainedCases'],0)
        self.assertEqual(x['referenceModelFamily'],REFERENCE)
        self.assertFalse(x['sourceQualifiedT2T6'])
        self.assertFalse(x['customerReady'])
        self.assertFalse(x['actualTravelerContactApproved'])
        chosen=[r['caseId'] for r in x['cases']
            if r['selectedForIllustrativeResearchReview']]
        self.assertEqual(chosen,['CASE-02','CASE-04'])
        for fam,selected in x['familyTopCaseIds'].items():
            self.assertEqual(selected,['CASE-02','CASE-04'])
            self.assertTrue(fam)
        self.assertTrue(all(not row['travelerMessageAllowed']
            and not row['realTimeRiskOrWaiverVerified'] for row in x['cases']))

    def test_unknown_airline_and_conflict_abstain_not_false_low_risk(self):
        x=readback()
        x['scoreRows'][1]['unseenTrainCategories']=['carrier','route']
        x['scoreRows'][3]['nestedHeadDisagreements']=['xgboost']
        y=make_research_queue(cases(),x,2)
        self.assertEqual(y['modelAbstainedCases'],2)
        self.assertEqual(y['researchRankableCases'],3)
        self.assertEqual([z['caseId'] for z in y['cases']
            if z['selectedForIllustrativeResearchReview']],['CASE-03','CASE-05'])
        self.assertEqual(y['cases'][1]['manualVerificationReasons'],
            ['UNSEEN_TRAIN_CARRIER'])
        self.assertIsNone(y['cases'][1]['historicalMaterial60Probability'])
        self.assertIsNone(y['cases'][3]['historicalCancellationProbability'])
        self.assertEqual(y['cases'][3]['manualVerificationReasons'],
            ['CONTRADICTORY_NESTED_TARGET_HEADS'])

    def test_no_passenger_data_or_customer_identifier_ever_accepted(self):
        for update in ({'name':'Alex'},{'PNR':'123ABC'},
                       {'ticket':'001'},{'flightStatus':'cancelled'}):
            c=cases();c[0].update(update)
            with self.subTest(update=update),self.assertRaises(ValueError):
                validate_cases(c)
        c=cases();c[0]['tokens']['tail']='N123'
        with self.assertRaises(ValueError):validate_cases(c)
        c=cases();c[1]['caseId']=c[0]['caseId']
        with self.assertRaises(ValueError):validate_cases(c)
        for count in ([],cases()[:3],cases()*2):
            with self.assertRaises(ValueError):validate_cases(count)

    def test_refuse_fake_provenance_or_score_contract_and_invalid_slots(self):
        v=readback()
        for key,value in [('customerReady',True),('qualifiedT2OrT6Prediction',True),
                          ('liveAirlineWaiverOrInventoryVerified',True),
                          ('scoreRows',[])]:
            x=copy.deepcopy(v);x[key]=value
            with self.subTest(key=key),self.assertRaises(ValueError):
                make_research_queue(cases(),x)
        for slots in (0,6,-1,True):
            if slots is True:
                # bool is not a valid integer reviewer capacity.
                with self.assertRaises(ValueError):make_research_queue(cases(),v,slots)
            else:
                with self.assertRaises(ValueError):make_research_queue(cases(),v,slots)

    def test_reordering_cases_cannot_use_later_outcome_labels(self):
        c=cases();r=readback()
        original=make_research_queue(c,r,2)
        order=[4,1,0,3,2]
        swapped=make_research_queue([c[i] for i in order],
            dict(r,scoreRows=[r['scoreRows'][i] for i in order]),2)
        self.assertEqual(original['familyTopCaseIds'],swapped['familyTopCaseIds'])
        self.assertEqual(sorted(z['caseId'] for z in original['cases']
            if z['selectedForIllustrativeResearchReview']),
            sorted(z['caseId'] for z in swapped['cases']
            if z['selectedForIllustrativeResearchReview']))


if __name__=='__main__':unittest.main()
