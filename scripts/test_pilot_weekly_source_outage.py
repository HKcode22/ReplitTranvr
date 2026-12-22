"""Source-family outage controls; no BTS source network, final tail or real traveler."""
import unittest,copy
from pilot_weekly_source_outage import (
 OUTAGES,mask_original_source_families,source_outage_census)

def row():
    return {'date':'2026-04-06','ordinal':1,
      'schedule':{'origin':'ATL','flightDate':'2026-04-06'},
      'source':{'scheduleStatic':{'carrier':'DL','destination':'SFO',
         'dayOfWeek':1,'month':4,'scheduledLocalHour':11,'distanceMiles':1000},
        'sourceFeatures':{**{'faa_'+str(i):float(i) for i in range(21)},
                          **{'taf_'+str(i):float(i) for i in range(5)}},
        'outcomes':{'cancel':1,'material':1,'dot':0}},
      'labels':{'cancel':1,'material':1,'dot':0}}

class SourceOutageTests(unittest.TestCase):
    def test_single_and_double_original_source_family_outage_stays_null_not_zero(self):
        original=row()
        frozen=copy.deepcopy(original)
        for outage in OUTAGES:
            x=mask_original_source_families(original,outage)
            self.assertEqual(x['source']['scheduleStatic'],frozen['source']['scheduleStatic'])
            self.assertEqual(x['schedule'],frozen['schedule'])
            self.assertEqual(x['labels'],frozen['labels'])
            self.assertEqual(x['source']['outcomes'],frozen['source']['outcomes'])
            self.assertEqual(x['ordinal'],1)
            for key,val in x['source']['sourceFeatures'].items():
                absent=(key.startswith('faa_') and outage in ('FAA_UNAVAILABLE','BOTH_UNAVAILABLE')) or (
                    key.startswith('taf_') and outage in ('TAF_UNAVAILABLE','BOTH_UNAVAILABLE'))
                self.assertIsNone(val) if absent else self.assertEqual(val,frozen['source']['sourceFeatures'][key])
            self.assertEqual(original,frozen)
        self.assertIsNot(original['source'],x['source'])

    def test_no_unapproved_source_name_row_or_partial_schema(self):
        with self.assertRaisesRegex(ValueError,'REFUSED'):
            mask_original_source_families(row(),'UNKNOWN')
        bad=row();bad['source']['sourceFeatures']['actualTail']='N12345'
        with self.assertRaisesRegex(ValueError,'REFUSED'):
            mask_original_source_families(bad,'FAA_UNAVAILABLE')
        bad=row();bad['source']['sourceFeatures'].pop('faa_0')
        with self.assertRaisesRegex(ValueError,'REFUSED'):
            mask_original_source_families(bad,'BOTH_UNAVAILABLE')
        bad=row();bad.pop('schedule')
        with self.assertRaisesRegex(ValueError,'REFUSED'):
            mask_original_source_families(bad,'TAF_UNAVAILABLE')

    def test_availability_census_does_not_reinterpret_original_unknown(self):
        a=row();a['source']['sourceFeatures']['faa_1']=None
        b=row();b['source']['sourceFeatures']['taf_4']=None
        c=source_outage_census([a,b])
        self.assertEqual(c['originalTestScheduleRows'],2)
        self.assertEqual(c['originalSourceNonNullFeatureCellsByFamily']['faa'],41)
        self.assertEqual(c['originalSourceNonNullFeatureCellsByFamily']['taf'],9)
        self.assertFalse(c['sourceAvailabilityAtActualCutoffVerified'])

if __name__=='__main__':unittest.main()
