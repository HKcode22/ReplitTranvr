import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from reconcile_faa_original_to_derived import reconcile

class ReconcileFAATests(unittest.TestCase):
    def test_original_signature_not_proof_of_receiver_or_joined_training(self):
        try: import pandas as pd
        except ImportError: self.skipTest("Run real parquet cross-check in source CI")
        original={"status":"REAL_FAA_ARCHIVE_ORIGINALS_RETRIEVED_NOW_NOT_ASOF_RECEIPTS",
                  "originals":[{"advisoryNumber":113,"controlElement":"SAN",
                    "family":"GROUND_DELAY_PROGRAM","sourceClaimedIssueUtc":"2026-07-23T22:02:00Z",
                    "originalHtmlSha256":"a"*64},
                    {"advisoryNumber":114,"controlElement":"AUS","family":"GROUND_DELAY_PROGRAM",
                     "sourceClaimedIssueUtc":"2026-07-23T22:16:00Z","originalHtmlSha256":"b"*64},
                    {"advisoryNumber":118,"controlElement":"DCC","family":"OPERATIONS_PLAN",
                     "sourceClaimedIssueUtc":"2026-07-23T23:31:00Z","originalHtmlSha256":"c"*64}]}
        E=pd.DataFrame([{"sig":"2026-07-23 22:16:00","apt":"AUS","fam":"GDP","kind":"cnx"}])
        P=pd.DataFrame([{"sig":"2026-07-23 23:31:00","apt":"LAS","lvl":2}])
        with tempfile.TemporaryDirectory() as d:
            e=Path(d)/"faa_events.parquet";p=Path(d)/"faa_plans.parquet"
            e.write_bytes(b"pretend event parquet source")
            p.write_bytes(b"pretend plans parquet source")
            r=reconcile(original,E,P,e,p)
        self.assertEqual(r["committedPeerDerivedFAAEvents"]["rows"],1)
        self.assertEqual(r["sourceComparisons"][1]["derivedRowsSameIssueTimeAndAirport"],1)
        self.assertEqual(r["sourceComparisons"][2]["derivedRowsSameIssueTimeAndAirport"],1)
        self.assertEqual(r["sourceComparisons"][0]["derivedRowsSameIssueTimeAndAirport"],0)
        self.assertFalse(r["historicalOriginalNetworkReceivedAtCutoff"])
        self.assertFalse(r["historicalArchiveBodyToTrainingFeatureJoinReproducibleFromCommittedRepo"])
        self.assertFalse(r["customerReady"])

if __name__=="__main__":
    unittest.main()
