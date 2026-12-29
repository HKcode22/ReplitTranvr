import unittest
from audit_pilot_e04_original_census_archive import verify_month,require,ARTIFACT_SHA,HUBS,MONTHS

class OriginalBtsEvidenceRefusal(unittest.TestCase):
    def test_fixed_census_limits(self):
        self.assertEqual(len(MONTHS),15)
        self.assertEqual(len(HUBS),6)
        self.assertEqual(len(ARTIFACT_SHA),64)
        with self.assertRaisesRegex(ValueError,'original source'):
            require(False,'original source identity mismatch')
    def test_monthly_source_and_hub_counter_integrity(self):
        d={h:{'eligibleOriginalRows':0,'distinctOriginalIdentities':0,
               'repeatedOriginalRows':0} for h in HUBS}
        d['STL']={'eligibleOriginalRows':3,'distinctOriginalIdentities':2,
                 'repeatedOriginalRows':1}
        c={'scope':'ALL_ORIGINAL_ELIGIBLE_SCHEDULE_IDENTITIES_BEFORE_RESERVOIR',
           'countedBeforeSampling':True,'sourceOutcomeSelectionPerformed':False,
           'sourceAsOfReceiptVerified':False,'allProviderSourcesCovered':False,
           'byHub':d,'eligibleOriginalHubRows':3,
           'distinctOriginalHubIdentities':2,'repeatedOriginalHubRows':1}
        rec={'month':'2025-01','sourceSha256':'a'*64,
             'sourceSelectionUsesLabels':False,
             'originalBtsSourceIdentityCensusEstablished':True,
             'fullAllProviderScheduleCensusEstablished':False,
             'historicalReceiverClockVerified':False,'customerReady':False,
             'promotionAllowed':False,'originHubCensus':c,
             'nationallyEligibleSourceRows':10,'originalSourceRowsScanned':20}
        stored={'month':'2025-01','btsCsvSha256':'a'*64,
                'perOriginDistinct':{h:(2 if h=='STL' else 0) for h in HUBS},
                'originalEligibleOriginRows':3,'distinctOriginalOriginIdentities':2,
                'repeatedOriginalOriginRows':1}
        self.assertEqual(verify_month(rec,stored),(3,2,1))
        from copy import deepcopy
        bad=deepcopy(rec);bad['originHubCensus']['byHub']['STL']['repeatedOriginalRows']=0
        with self.assertRaisesRegex(ValueError,'conservation'):
            verify_month(bad,stored)
        bad=deepcopy(stored);bad['btsCsvSha256']='b'*64
        with self.assertRaisesRegex(ValueError,'source approval'):
            verify_month(rec,bad)
        bad=deepcopy(rec);bad['originHubCensus']['sourceAsOfReceiptVerified']=True
        with self.assertRaisesRegex(ValueError,'scope'):
            verify_month(bad,stored)

if __name__=='__main__':unittest.main()
