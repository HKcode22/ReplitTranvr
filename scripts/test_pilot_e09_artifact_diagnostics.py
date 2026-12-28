import unittest
from pilot_e09_artifact_diagnostics import capacity,paired
class E09Tests(unittest.TestCase):
    def test_capacity_keeps_unknown_slots(self):
        x={'denominator':'ALL_SCHEDULED_INCLUDING_UNKNOWN_LABELS','selectedUsingLabels':False,'capacities':{'0.1':{'scheduledFlights':100,'reviewSlots':10,'knownPositiveEvents':8,'unknownOutcomes':5,'models':{'A':{'caughtKnownEvents':3,'knownFalseReviews':5,'unknownOutcomeReviews':2,'missedKnownEvents':5}}}}}
        self.assertEqual(capacity(x)['models']['A']['unknownReviews'],2)
        x['capacities']['0.1']['models']['A']['unknownOutcomeReviews']=1
        with self.assertRaises(ValueError):capacity(x)
    def test_interval_direction_and_boundary(self):
        v={'catboostMinusNodeBrierPoint':-.001,'interval95':[-.002,.001],'dateBlocks':40,'notProspective':True,'noPromotion':True}
        self.assertEqual(paired({'A':v})['A']['descriptiveDirection'],'CROSSES_ZERO')
        v['interval95']=[-.003,-.001];self.assertEqual(paired({'A':v})['A']['descriptiveDirection'],'LOWER')
        v['notProspective']=False
        with self.assertRaises(ValueError):paired({'A':v})
if __name__=='__main__':unittest.main()
