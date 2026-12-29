import copy
import unittest
from pilot_e04_origin_census import MONTHS,HUBS,SOURCE_SHA,role,review_month,summary

def receipt(month='2025-01'):
    by={h:{'eligibleOriginalRows':0,'distinctOriginalIdentities':0,'repeatedOriginalRows':0}
        for h in HUBS}
    by['STL']={'eligibleOriginalRows':4,'distinctOriginalIdentities':3,'repeatedOriginalRows':1}
    return {
      'schema':'travnr-e04-full-original-bts-origin-hub-census-v1',
      'month':month,'split':role(month),'sourceSha256':SOURCE_SHA[month],
      'originalSourceRowsScanned':20,'nationallyEligibleSourceRows':10,
      'sourceSelectionUsesLabels':False,
      'originalBtsSourceIdentityCensusEstablished':True,
      'fullAllProviderScheduleCensusEstablished':False,
      'historicalReceiverClockVerified':False,
      'independentOutcomeVerified':False,'customerReady':False,'promotionAllowed':False,
      'originHubCensus':{
       'scope':'ALL_ORIGINAL_ELIGIBLE_SCHEDULE_IDENTITIES_BEFORE_RESERVOIR',
       'countedBeforeSampling':True,'sourceOutcomeSelectionPerformed':False,
       'originHubs':list(HUBS),'sourceAsOfReceiptVerified':False,
       'allProviderSourcesCovered':False,'byHub':by,
       'eligibleOriginalHubRows':4,'distinctOriginalHubIdentities':3,
       'repeatedOriginalHubRows':1,
      },
    }

class CensusTests(unittest.TestCase):
    def test_original_month_allowlist_and_source_shas(self):
        self.assertEqual(len(MONTHS),15)
        self.assertEqual(len(SOURCE_SHA),15)
        for x in ('2024-04','2026-04','2026-10'):
            with self.assertRaises(ValueError):role(x)
    def test_good_fixture_and_partial_hold(self):
        r=receipt()
        self.assertEqual(review_month('2025-01',r)['distinctOriginalHubIdentities'],3)
        out=summary([r])
        self.assertEqual(out['status'],'PARTIAL_ORIGINAL_BTS_SOURCE_CENSUS_HOLD')
        self.assertEqual(out['perOrigin']['STL']['repeatedOriginalRows'],1)
        self.assertFalse(out['customerReady'])
    def test_invalid_source_identity_and_count_conservation_refused(self):
        for field, val in [('sourceSha256','0'*64),('customerReady',True)]:
            r=receipt();r[field]=val
            with self.assertRaises(ValueError):review_month('2025-01',r)
        r=receipt();r['originHubCensus']['byHub']['STL']['distinctOriginalIdentities']=4
        with self.assertRaisesRegex(ValueError,'denominator/dedup'):
            review_month('2025-01',r)
        r=receipt();r['originHubCensus']['eligibleOriginalHubRows']=5
        with self.assertRaisesRegex(ValueError,'aggregate'):
            review_month('2025-01',r)
        r=receipt();r['originHubCensus']['sourceAsOfReceiptVerified']=True
        with self.assertRaises(ValueError):review_month('2025-01',r)
    def test_month_reordering_or_duplicates_refused(self):
        with self.assertRaisesRegex(ValueError,'sequence'):
            summary([receipt('2025-02')])
        with self.assertRaisesRegex(ValueError,'sequence'):
            summary([receipt(),receipt()])

if __name__=='__main__':unittest.main()
