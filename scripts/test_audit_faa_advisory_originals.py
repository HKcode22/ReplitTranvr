import datetime as dt
import unittest
from audit_faa_advisory_originals import (
    archive_links, parse_detail, research_audit, extract_text, FIXED_DATE,
)

class OriginalFAASourceTests(unittest.TestCase):
    def test_faa_index_requires_actual_date_and_original_detail_links(self):
        body = b'<h2>ATCSCC ADVISORIES FOR 2026-07-23</h2>' \
               b'<a href="/adv/adv_otherdis?adv_date=07232026&amp;advn=114">114</a>' \
               b'<a href="/adv/adv_otherdis?adv_date=07232026&advn=118">118</a>' \
               b'<a href="/adv/adv_otherdis?adv_date=07232026&advn=113">113</a>'
        self.assertEqual(archive_links(body, FIXED_DATE), {113,114,118})
        with self.assertRaisesRegex(ValueError, 'requested archive date'):
            archive_links(body, dt.date(2026, 7, 22))

    def test_genuine_source_structure_issue_time_ground_delay(self):
        body = (b'<h2>ATCSCC Advisory</h2><p>ATCSCC&nbsp;ADVZY 114 AUS/ZHU '
                b'07/23/2026 CDM GROUND DELAY PROGRAM CNX</p>'
                b'<p>MESSAGE: GDP CNX PERIOD: 23/2214Z</p>'
                b'<p>SIGNATURE: 26/07/23 22:16</p>')
        r = parse_detail(body, FIXED_DATE, 114)
        self.assertEqual(r['sourceClaimedIssueUtc'], '2026-07-23T22:16:00Z')
        self.assertEqual(r['family'], 'GROUND_DELAY_PROGRAM')
        self.assertEqual(r['controlElement'], 'AUS')
        self.assertFalse(r['historicalOriginalReceivedByForecastCutoffVerified'])
        self.assertEqual(len(r['originalHtmlSha256']), 64)
        with self.assertRaisesRegex(ValueError, 'identity/date mismatch'):
            parse_detail(body, FIXED_DATE, 113)

    def test_operations_plan_original_signature(self):
        b = b'<p>ATCSCC ADVZY 118 DCC 07/23/2026 OPERATIONS PLAN</p>' \
            b'<p>RAW TEXT: TERMINAL PLANNED LAS GDP</p>' \
            b'<p>26/07/23 23:31 DCCOPS.lxstn35</p>'
        r = parse_detail(b, FIXED_DATE, 118)
        self.assertEqual(r['family'], 'OPERATIONS_PLAN')
        self.assertEqual(r['sourceClaimedIssueUtc'], '2026-07-23T23:31:00Z')

    def test_disallow_missing_invalid_and_early_asof_claims(self):
        b = b'<p>ATCSCC ADVZY 114 AUS/ZHU 07/23/2026 CDM GROUND DELAY PROGRAM</p>' \
            b'<p>SIGNATURE: 26/07/23 22:16</p>'
        with self.assertRaisesRegex(ValueError, 'signature clock'):
            parse_detail(b.replace(b'22:16', b'25:16'), FIXED_DATE, 114)
        with self.assertRaisesRegex(ValueError, 'No FAA original'):
            parse_detail(b'<html>Access denied; no FAA advisory source body. ' +
                         b'Refuse any forged advisories and keep source unknown.</html>', FIXED_DATE, 114)
        with self.assertRaisesRegex(ValueError, 'Strict fixed'):
            research_audit(dt.date(2026,7,22), [114])
        with self.assertRaisesRegex(ValueError, 'Strict fixed'):
            research_audit(FIXED_DATE, [114])

    def test_mock_full_acquisition_readback_never_forecasts(self):
        index = (b'<h2>ATCSCC ADVISORIES FOR 2026-07-23</h2>' +
                 b''.join(f'<a href="/adv/adv_otherdis?adv_date=07232026&advn={n}">go</a>'.encode()
                          for n in [113,114,118]))
        def fetch(url):
            if '/adv/adv_list?' in url: return index, "2026-12-20T00:00:00+00:00"
            from urllib.parse import parse_qs,urlsplit
            n=int(parse_qs(urlsplit(url).query)['advn'][0])
            title='OPERATIONS PLAN' if n==118 else 'CDM GROUND DELAY PROGRAM'
            control='DCC' if n==118 else 'AUS/ZHU'
            sig='26/07/23 23:31 DCCOPS.testing' if n==118 else 'SIGNATURE: 26/07/23 22:16'
            html=(f'<h2>ATCSCC ADVZY {n} {control} 07/23/2026 {title}</h2>'
                  f'<p>RAW TEXT: {sig}</p>').encode()
            return html,None
        result=research_audit(FIXED_DATE, (113,114,118), fetch)
        self.assertEqual(result['sourceOriginalsParsed'],3)
        self.assertFalse(result['actualIssueTimeNetworkReceivedAtHistoricalCutoff'])
        self.assertFalse(result['actualTrainingPerformed'])
        self.assertFalse(result['sourceRightsForCommercialUseApproved'])
        self.assertFalse(result['customerReady'])

if __name__ == '__main__':
    unittest.main()
