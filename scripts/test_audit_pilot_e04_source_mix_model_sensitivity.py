#!/usr/bin/env python3
"""No new labels: tamper detection for exposed E04 model source-mix audit."""
import copy
import json
import os
import unittest
from pathlib import Path
from zipfile import ZipFile

from audit_pilot_e04_sample_transport import audit_archives
from audit_pilot_e04_source_mix_model_sensitivity import (
    TARGETS, MODELS, reconcile, run, validate_frame, axis_audit
)

CENSUS='reports/PILOT_E04_ORIGINAL_BTS_SIX_HUB_CENSUS_15M_2026_12_29.json'

class ModelSourceMixTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source=os.environ.get('E04_RICH_ZIP')
        if not cls.source:
            raise unittest.SkipTest('pinned source ZIP must be available for positive/tamper suite')
        cls.frame=audit_archives(cls.source,CENSUS)
        with ZipFile(cls.source) as z:
            cls.root=json.loads(z.read('report.json'))

    def test_positive_two_axes_are_not_one_fake_joint_population(self):
        report=run(self.source,CENSUS)
        self.assertEqual(report['retainedKnownDevelopmentSchedules'],51878)
        self.assertEqual(report['originalEligibleDevelopmentSourceIdentities'],244425)
        self.assertEqual(report['sourceOriginMonthStrataValidated'],90)
        self.assertEqual(set(report['targets']),set(TARGETS))
        self.assertIs(report['twoAxisJointOutcomeAdjustmentAvailable'],False)
        self.assertIs(report['sourceMixEstimatesAreObservedOriginalPopulationMetrics'],False)
        self.assertIs(report['independentProspectiveValidation'],False)
        self.assertIs(report['promotionAllowed'],False)
        self.assertIs(report['modelWeightsChanged'],False)
        for target in TARGETS:
            axes=report['targets'][target]['oneAxisSourceMixSensitivity']
            self.assertEqual(set(axes),{'origin','month'})
            for axis in axes:
                self.assertEqual(axes[axis]['knownExposedDevelopmentSchedules'],51878)
                self.assertEqual(axes[axis]['originalBtsSourceScheduleIdentities'],244425)
                for model in MODELS:
                    a=axes[axis]['models'][model]
                    self.assertAlmostEqual(a['originalSampleBrier'],
                      report['targets'][target]['sampledAggregateBrier'][model],places=11)
                    self.assertTrue(0<a['sourceCountStandardizedBrier']<1)
            # Same underlying real original source labels, different ONE-AXIS
            # standardizations: never invent origin-by-month errors.
            a=axes['origin']['models']['JOINT']['sourceCountStandardizedBrier']
            b=axes['month']['models']['JOINT']['sourceCountStandardizedBrier']
            self.assertNotAlmostEqual(a,b,places=4)
            self.assertLess(axes['origin']['comparisons']['JOINT_MINUS_FAA']['sourceMixBrierDifference'],0)
            self.assertLess(axes['month']['comparisons']['JOINT_MINUS_FAA']['sourceMixBrierDifference'],0)

    def test_source_counts_or_frozen_fit_role_changes_fail(self):
        for action in (
            lambda r,f:r.update(promotionAllowed=True),
            lambda r,f:r.update(historicalReceiverReceiptVerified=True),
            lambda r,f:r.update(status='CUSTOMER_READY'),
            lambda r,f:r.update(actualModelFitCount=9),
            lambda r,f:r['targets']['cancellation']['knownRowsByRole'].update(development=51877),
            lambda r,f:f['perStratum'][0].update(originalEligible=0),
            lambda r,f:f['perStratum'][0].update(role='development'),
            lambda r,f:f['perStratum'][0].update(retainedShare=0.7),
            lambda r,f:f['perStratum'][0].update(descriptiveExpansionWeight=1.0),
            lambda r,f:f['perStratum'][-1].update(retained=0),
            lambda r,f:f.update(originalEligible=1892036),
        ):
            original=copy.deepcopy(self.root);frame=copy.deepcopy(self.frame)
            action(original,frame)
            with self.assertRaisesRegex(ValueError,'E04_EXPOSED_SOURCE_MIX_HOLD'):
                reconcile(original,frame)

    def test_exposed_event_and_metric_tampering_fails(self):
        for action in (
            lambda r:r['targets']['cancellation']['errorSlices']['origin']['ATL'].update(events=253),
            lambda r:r['targets']['material_60']['errorSlices']['month']['2026-02'].update(known=1),
            lambda r:r['targets']['cancellation']['errorSlices']['month']['2026-03']['metrics']['JOINT'].update(brier=1.1),
            lambda r:r['targets']['cancellation']['errorSlices']['origin']['ORD']['metrics']['JOINT'].update(brier=0.0),
            lambda r:r['targets']['material_60']['metrics']['JOINT']['calibrated'].update(brier=0.0),
            lambda r:r['targets']['material_60']['errorSlices']['month'].update({'2026-04':{}}),
        ):
            original=copy.deepcopy(self.root);action(original)
            with self.assertRaisesRegex(ValueError,'E04_EXPOSED_SOURCE_MIX_HOLD'):
                reconcile(original,copy.deepcopy(self.frame))

    def test_no_fake_original_carrier_or_joint_cross_tabulation(self):
        report=run(self.source,CENSUS)
        for target in TARGETS:
            result=report['targets'][target]['oneAxisSourceMixSensitivity']
            self.assertNotIn('carrier',result)
            self.assertNotIn('originMonth',result)
            self.assertNotIn('joint',result)
            self.assertEqual(len(result['origin']['groupDetails']),6)
            self.assertEqual(len(result['month']['groupDetails']),2)
            self.assertEqual(result['origin']['knownExposedEvents'],
                             result['month']['knownExposedEvents'])

if __name__=='__main__': unittest.main()
