import unittest
from pilot_awc_original_source_age_audit import analyze,STATIONS

T=1798012776752
def valid():
    entries={}
    for station in STATIONS:
        entries[station]={
            'metarObserved3h':True,'metarObservedAt':T-10*60000,
            'metarState':'VFR','metarConflict':False,
            'tafIssuedAndExplicitlyValidAtPlus2h':True,
            'tafIssuedAndExplicitlyValidAtPlus6h':True,'tafIssueTime':T-70*60000,
            'tafFutureOrAmbiguous':False,
            'noAirlineAssignmentVerified':True,'noHistoricalReceiptEvidence':True}
    return {'schema':'travnr-public-awc-six-hub-original-current-issue-vs-receipt-v1',
       'status':'CURRENT_PUBLIC_SOURCE_RECEIVED_FOR_SIX_HUBS',
       'startedAt':T-5000,'receiverCutoff':T,
       'stationNamesOnly':True,'noPaidAPI':True,
       'sourceAccessAtThisCurrentProbe':True,'customerReady':False,
       'modelPromotion':False,
       'historicalT2T6IssuedReceivedDurablyQualified':False,
       'airlineFlightAndTailAssignmentQualified':False,
       'commercialRightsAndPartnerConsentQualified':False,
       'originalPublicFetches':[
          {'family':'METAR','httpCode':200,'startedAt':T-5000,
           'receivedAt':T-4000,'returnedArray':True,'returnedRows':24},
          {'family':'TAF','httpCode':200,'startedAt':T-2500,
           'receivedAt':T,'returnedArray':True,'returnedRows':6}],
       'coverage':{'testedAirports':6,'metarObserved3h':6,
          'tafValidTPlus2h':6,'tafValidTPlus6h':6,'perStation':entries}}

class OriginalSixHubSourceAgeTests(unittest.TestCase):
    def test_exact_six_stations_reconcile_and_abstain_from_customer_use(self):
        a=analyze(valid())
        self.assertEqual(a['sampleSizeAirports'],6)
        self.assertEqual(a['metar']['countsWithinMinutes']['30'],6)
        self.assertEqual(a['taf']['countsWithinMinutes']['60'],0)
        self.assertFalse(a['historicalActualFlightT2T6Proven'])
        self.assertFalse(a['commercialRightsProven'])
    def test_source_event_after_own_http_receipt_refused(self):
        a=valid();a['coverage']['perStation']['KATL']['metarObservedAt']=T
        with self.assertRaisesRegex(ValueError,'HTTP receipt'):analyze(a)
    def test_wrong_or_nonserial_http_receipts_rejected(self):
        for fault in ('bad_http','reverse','wrong_family'):
            a=valid()
            if fault=='bad_http':a['originalPublicFetches'][0]['httpCode']=429
            if fault=='reverse':a['originalPublicFetches'][1]['startedAt']=T-4500
            if fault=='wrong_family':a['originalPublicFetches'][0]['family']='TAF'
            with self.subTest(fault=fault):
                with self.assertRaises(ValueError):analyze(a)
    def test_missing_station_or_fabricated_all_six_coverage_rejected(self):
        for fault in ('missing','coverage'):
            a=valid()
            if fault=='missing':del a['coverage']['perStation']['KORD']
            else:a['coverage']['tafValidTPlus6h']=5
            with self.subTest(fault=fault):
                with self.assertRaises(ValueError):analyze(a)
    def test_customer_or_paid_source_promotion_cannot_enter_research_card(self):
        for field in ('customerReady','commercialRightsAndPartnerConsentQualified',
                      'historicalT2T6IssuedReceivedDurablyQualified'):
            a=valid();a[field]=True
            with self.subTest(field=field):
                with self.assertRaises(ValueError):analyze(a)
    def test_stale_metar_observation_beyond_3h_and_future_taf_rejected(self):
        for field,age in [('metarObservedAt',200),('tafIssueTime',-10)]:
            a=valid();a['coverage']['perStation']['KDEN'][field]=T-age*60000
            with self.subTest(field=field):
                with self.assertRaises(ValueError):analyze(a)

if __name__=='__main__':
    unittest.main()
