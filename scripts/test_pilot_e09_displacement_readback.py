import copy,unittest
from pilot_e09_displacement_readback import audit_capacity,unknown_capture_bounds
class ReadbackTest(unittest.TestCase):
    def case(self):
        p={'both':{'scheduled':1,'knownEvents':1,'knownNonEvents':0,'unknownOutcomes':0},
           'baselineOnly':{'scheduled':1,'knownEvents':0,'knownNonEvents':0,'unknownOutcomes':1},
           'challengerOnly':{'scheduled':1,'knownEvents':1,'knownNonEvents':0,'unknownOutcomes':0},
           'neither':{'scheduled':1,'knownEvents':0,'knownNonEvents':1,'unknownOutcomes':0}}
        g={'partitions':p,'netKnownEventsCaptured':1,'netKnownFalseReviews':0,'netUnknownReviews':-1}
        v={'total':g,'reviewSlotsEach':2,'reviewOverlap':1,'replacedSlotsEach':1,
           'slices':{k:{'group':copy.deepcopy(g)} for k in ('origin','carrier','month')}}
        ref={'reviewSlots':2,'scheduledFlights':4,'knownPositiveEvents':2,'unknownOutcomes':1,
             'models':{'SIX_HUB':{'caughtKnownEvents':1,'knownFalseReviews':0,'unknownOutcomeReviews':1},
             'ORIGIN_ROUTED':{'caughtKnownEvents':2,'knownFalseReviews':0,'unknownOutcomeReviews':0}}}
        return v,ref
    def test_exact_partition_and_unknown(self):
        v,r=self.case();a=audit_capacity(v,r,'ORIGIN_ROUTED')
        self.assertEqual(a['netKnownEventsCaptured'],1)
        self.assertEqual(a['netUnknownReviews'],-1)
    def test_unknown_outcome_capture_sensitivity(self):
        v,r=self.case();a=audit_capacity(v,r,'ORIGIN_ROUTED')
        b=a['unknownCaptureBounds']
        self.assertEqual((b['possibleTrueEventDeltaMin'],b['possibleTrueEventDeltaMax']),(0,1))
        self.assertEqual((b['ungradedBaselineOnly'],b['ungradedChallengerOnly']),(1,0))
        self.assertFalse(b['strictlyPositiveForAllUnknownResolutions'])
        self.assertEqual(a['slices']['origin']['group']['unknownCaptureBounds'],b)
    def test_sharp_bounds_on_replaced_unknown_slots(self):
        p={'baselineOnly':{'knownEvents':3,'unknownOutcomes':2},
           'challengerOnly':{'knownEvents':4,'unknownOutcomes':5}}
        b=unknown_capture_bounds(p)
        self.assertEqual((b['knownEventDelta'],b['possibleTrueEventDeltaMin'],b['possibleTrueEventDeltaMax']),(1,-1,6))
        self.assertFalse(b['strictlyPositiveForAllUnknownResolutions'])
        self.assertFalse(b['strictlyNegativeForAllUnknownResolutions'])
        p['baselineOnly']['unknownOutcomes']=0;p['challengerOnly']['unknownOutcomes']=0
        b=unknown_capture_bounds(p)
        self.assertEqual((b['possibleTrueEventDeltaMin'],b['possibleTrueEventDeltaMax']),(1,1))
        self.assertTrue(b['strictlyPositiveForAllUnknownResolutions'])
    def test_uncertain_negative_capture_requires_strict_bound(self):
        b=unknown_capture_bounds({'baselineOnly':{'knownEvents':4,'unknownOutcomes':2},
           'challengerOnly':{'knownEvents':1,'unknownOutcomes':1}})
        self.assertEqual((b['possibleTrueEventDeltaMin'],b['possibleTrueEventDeltaMax']),(-5,-2))
        self.assertTrue(b['strictlyNegativeForAllUnknownResolutions'])
    def test_refuse_drift(self):
        for kind in ('slot','subgroup','reference'):
            v,r=self.case()
            if kind=='slot':v['reviewSlotsEach']=3
            elif kind=='subgroup':v['slices']['origin']['group']['partitions']['both']['knownEvents']=0
            else:r['models']['ORIGIN_ROUTED']['caughtKnownEvents']=1
            with self.assertRaises(ValueError):audit_capacity(v,r,'ORIGIN_ROUTED')
if __name__=='__main__':unittest.main()
