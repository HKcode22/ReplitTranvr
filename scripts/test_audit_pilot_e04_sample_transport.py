#!/usr/bin/env python3
"""Adversarial, source-free tests for exact six-hub E04 sampling frame."""
import copy
import json
import os
import unittest
from pathlib import Path
from audit_pilot_e04_sample_transport import (
    HUBS, MONTHS, RICH_ZIP_SHA256, audit_archives,
    original_and_sample_counts, require, pinned
)

class E04SourceTransportTests(unittest.TestCase):
    def test_original_source_pins_and_month_contract(self):
        self.assertEqual(len(MONTHS),15)
        self.assertEqual(len(HUBS),6)
        self.assertEqual(len(RICH_ZIP_SHA256),64)
        with self.assertRaisesRegex(ValueError,'missing or oversized'):
            pinned('/no-such-private-external-file',RICH_ZIP_SHA256)
        with self.assertRaisesRegex(ValueError,'source-only'):
            require(False,'source-only refusal')

    def test_source_role_and_authority_changes_fail_closed(self):
        # The archived positive receipt below is NEVER synthesized from label
        # values; CI supplies it only from the pinned original GitHub artifact.
        zip_file=os.environ.get('E04_RICH_ZIP')
        if not zip_file:
            self.skipTest('positive authentic pinned archive passed in source-only workflow')
        from zipfile import ZipFile
        with ZipFile(zip_file) as z:
            sample=json.loads(z.read('bts-receipts.json'))
        report=json.loads(Path('reports/PILOT_E04_ORIGINAL_BTS_SIX_HUB_CENSUS_15M_2026_12_29.json').read_text())
        self.assertEqual(len(original_and_sample_counts(sample,report)),90)
        for flip in [
           lambda a,b:a['records'][0].update(sourceSelectionUsesLabels=True),
           lambda a,b:a['records'][0].update(split='development'),
           lambda a,b:a['records'][0].update(sourceSha256='0'*64),
           lambda a,b:a['records'][0]['hubCounts'].update(ATL=9999999),
           lambda a,b:a['records'][0].update(sixHubEligibleCensusEstablished=True),
           lambda a,b:b['monthlyEvidence'][0]['perOriginDistinct'].update(ATL=0),
           lambda a,b:b.update(customerReady=True),
           lambda a,b:b.update(historicalScheduleAsOfVerified=True),
        ]:
            s,c=copy.deepcopy(sample),copy.deepcopy(report)
            flip(s,c)
            with self.assertRaisesRegex(ValueError,'E04_SOURCE_SAMPLE_TRANSPORT_HOLD'):
                original_and_sample_counts(s,c)

    def test_exact_source_transport_sample_weighting_no_promotion(self):
        zip_file=os.environ.get('E04_RICH_ZIP')
        if not zip_file:
            self.skipTest('no authenticated archived source receipts supplied')
        report=audit_archives(zip_file,'reports/PILOT_E04_ORIGINAL_BTS_SIX_HUB_CENSUS_15M_2026_12_29.json')
        self.assertEqual(report['originMonthStrata'],90)
        self.assertEqual(report['originalEligible'],1892037)
        self.assertEqual(report['retained'],392054)
        self.assertAlmostEqual(report['nominalStratumExpansionEffectiveN'],390468.08337382827,places=4)
        self.assertAlmostEqual(report['sampleVsOriginalStratumTotalVariation'],.02685454573335744,places=9)
        self.assertEqual(report['minRetentionCell']['month'],'2025-07')
        self.assertEqual(report['minRetentionCell']['origin'],'DEN')
        self.assertEqual(report['maxRetentionCell']['month'],'2026-02')
        self.assertEqual(report['maxRetentionCell']['origin'],'STL')
        for name in ('weightsAppliedToModel','originalOutcomeGeneralizationEstablished',
                     'asIssuedScheduleVerified','sourceReceiptClockVerified',
                     'independentProspectiveValidation','customerReady','promotionAllowed'):
            self.assertIs(report[name],False)

if __name__=='__main__':
    unittest.main()
