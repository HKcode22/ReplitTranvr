"""Source-family outage controls; no BTS source network, final tail or real traveler."""
import unittest,copy
from pilot_weekly_source_outage import (
 OUTAGES,mask_original_source_families,source_outage_census,
 validation_only_source_fallback_audit)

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


def _fitted_candidate(algorithm, group, validation, test, caught):
    review={'nominalSlots':10,'reviewed':10,'knownDisruptionsCaught':caught,
      'knownFalseReviews':10-caught,'unknownOutcomeReviews':0}
    return {'algorithm':algorithm,'featureGroup':group,'commerciallyDeployable':False,
      'validationRaw':{'brier':validation},'testRaw':{'brier':test},
      'reviewCapacityOnAllScheduled':{'10pct':review},
      'sameFrozenModelPostFitSourceOutages':{
        outage:{'originalFeatureFamilyWasNotUsed':group=='STATIC' or
          (group=='FAA_ONLY' and outage=='TAF_UNAVAILABLE') or
          (group=='TAF_ONLY' and outage=='FAA_UNAVAILABLE'),
         'fitOrCalibrationRepeatedForOutage':False,
         'outageTestRaw':{'brier':test},
         'outageTop10pctAllScheduled':review}
        for outage in OUTAGES}}


class ValidationOnlyFallbackTests(unittest.TestCase):
    def setUp(self):
        self.candidates=[
          _fitted_candidate('A','FAA_TAF',.1,.1,9),
          _fitted_candidate('A','STATIC',.4,.4,2),
          _fitted_candidate('A','FAA_ONLY',.3,.3,5),
          _fitted_candidate('A','TAF_ONLY',.2,.2,6)]

    def test_frozen_validated_source_compatible_router(self):
        report=validation_only_source_fallback_audit(self.candidates)
        self.assertEqual(report['fullSourceValidationChampion']['featureGroup'],'FAA_TAF')
        self.assertEqual({k:v['chosenFeatureGroup'] for k,v in report['scenarios'].items()},
          {'FAA_UNAVAILABLE':'TAF_ONLY','TAF_UNAVAILABLE':'FAA_ONLY',
           'BOTH_UNAVAILABLE':'STATIC'})
        self.assertEqual(report['scenarios']['FAA_UNAVAILABLE']['fallbackKnownCaught'],6)
        self.assertFalse(report['customerReady'])
        self.assertFalse(report['selectionUsedApril6To7Outcomes'])

    def test_historical_evaluation_labels_never_choose_fallback(self):
        before=validation_only_source_fallback_audit(self.candidates)
        poisoned=copy.deepcopy(self.candidates)
        for i,c in enumerate(poisoned):
            c['testRaw']['brier']=(i+1)*.02
            for grade in c['sameFrozenModelPostFitSourceOutages'].values():
                grade['outageTestRaw']['brier']=c['testRaw']['brier']
        after=validation_only_source_fallback_audit(poisoned)
        self.assertEqual({k:v['chosenFeatureGroup'] for k,v in before['scenarios'].items()},
          {k:v['chosenFeatureGroup'] for k,v in after['scenarios'].items()})

    def test_missing_invariance_duplicate_deployable_or_capacity_refused(self):
        with self.assertRaisesRegex(ValueError,'REFUSED'):
            validation_only_source_fallback_audit([self.candidates[0]])
        with self.assertRaisesRegex(ValueError,'REFUSED'):
            validation_only_source_fallback_audit(self.candidates+[copy.deepcopy(self.candidates[0])])
        bad=copy.deepcopy(self.candidates)
        bad[1]['commerciallyDeployable']=True
        with self.assertRaisesRegex(ValueError,'REFUSED'):
            validation_only_source_fallback_audit(bad)
        bad=copy.deepcopy(self.candidates)
        bad[3]['sameFrozenModelPostFitSourceOutages']['FAA_UNAVAILABLE']['originalFeatureFamilyWasNotUsed']=False
        with self.assertRaisesRegex(ValueError,'REFUSED'):
            validation_only_source_fallback_audit(bad)
        bad=copy.deepcopy(self.candidates)
        bad[3]['sameFrozenModelPostFitSourceOutages']['FAA_UNAVAILABLE']['outageTestRaw']['brier']=.9
        with self.assertRaisesRegex(ValueError,'REFUSED'):
            validation_only_source_fallback_audit(bad)
        bad=copy.deepcopy(self.candidates)
        bad[3]['reviewCapacityOnAllScheduled']['10pct']['nominalSlots']=11
        with self.assertRaisesRegex(ValueError,'REFUSED'):
            validation_only_source_fallback_audit(bad)

if __name__=='__main__':unittest.main()
