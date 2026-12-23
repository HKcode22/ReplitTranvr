import unittest
from pilot_original_bts_reliability_card import bins

def good():
    return {'rows':12,'positives':2,'ece':(10*abs(.05-.1)+2*abs(.15-.5))/12,
            'reliabilityBins':[{'bin':0,'rows':10,'predicted':.05,'observed':.1},
              {'bin':1,'rows':2,'predicted':.15,'observed':.5}]}

class OriginalBTSReliabilityAuditTests(unittest.TestCase):
    def test_genuine_probability_bin_reconstruction(self):
        x=bins(good());self.assertEqual(x['knownEvents'],2)
        self.assertEqual(x['highProbabilityRows'],2)
        self.assertEqual(x['highProbabilityEvents'],1)
    def test_refuses_duplicate_or_out_of_range_bins(self):
        for index in (0,-1,10):
            with self.subTest(index=index):
                m=good();m['reliabilityBins'][1]['bin']=index
                with self.assertRaises(ValueError):bins(m)
    def test_refuses_fabricated_original_known_event_denominator(self):
        m=good();m['positives']=3
        with self.assertRaises(ValueError):bins(m)
    def test_refuses_fractional_fabricated_bucket_events(self):
        m=good();m['reliabilityBins'][0]['observed']=.123
        with self.assertRaises(ValueError):bins(m)
    def test_refuses_out_of_bucket_prediction_or_source_ece(self):
        for fault in ('predicted','ece','rows'):
            m=good()
            if fault=='predicted':m['reliabilityBins'][1]['predicted']=.8
            if fault=='ece':m['ece']+=.01
            if fault=='rows':m['rows']+=1
            with self.subTest(fault=fault):
                with self.assertRaises(ValueError):bins(m)

if __name__=='__main__':unittest.main()
