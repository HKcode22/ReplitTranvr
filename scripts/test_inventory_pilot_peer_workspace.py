import json
import tempfile
import unittest
from pathlib import Path
from inventory_pilot_peer_workspace import inventory

class OwnerWorkspaceInventoryTests(unittest.TestCase):
    def test_absent_root_does_not_claim_deleted_data(self):
        with tempfile.TemporaryDirectory() as d:
            a=inventory(Path(d)/"not-same-machine")
            self.assertFalse(a["workspacePresent"])
            self.assertTrue(a["missingHereDoesNotProveAnyDeletion"])
            self.assertTrue(a["otherWorkstationMayContainFiles"])
            self.assertEqual(a["files"],[])
    def test_real_original_local_elapsed_seconds_and_raw_data_never_logged(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            p=root/"out/prod_v2/c2/result.json";p.parent.mkdir(parents=True)
            p.write_text(json.dumps({"seconds":730.5,"heads":{"dot":{"private":"should_not_print"}},
                                     "db_password":"SHOULD_NOT_APPEAR",
                                     "sourceUrl":"https://example.invalid/token=secret"}))
            x=root/"data/raw_all.parquet";x.parent.mkdir(parents=True)
            x.write_bytes(b"RAW_PRIVATE_FLIGHT_DATA_DO_NOT_PRINT")
            a=inventory(root)
            text=json.dumps(a)
            self.assertNotIn("SHOULD_NOT_APPEAR",text)
            self.assertNotIn("RAW_PRIVATE_FLIGHT_DATA",text)
            self.assertNotIn("token=secret",text)
            self.assertEqual(next(z for z in a["files"]
                if z["relativePath"]=="out/prod_v2/c2/result.json")[
                "originalTeammateLocalTrainingStudySeconds"],730.5)
            self.assertFalse(a["sourceFileContentsReleased"])
            self.assertFalse(a["sourceOriginalReceiverClockProved"])
            self.assertFalse(a["commercialRightsProved"])
    def test_source_symlinks_and_secret_unknowns_refused(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            (root/"data").mkdir()
            (root/"data/raw_all.parquet").symlink_to("/etc/passwd")
            a=inventory(root)
            f=next(z for z in a["files"] if z["relativePath"]=="data/raw_all.parquet")
            self.assertEqual(f["status"],"SYMLINK_OR_UNSAFE_REFUSED")
            self.assertTrue(a["missingHereDoesNotProveAnyDeletion"])
if __name__=="__main__":unittest.main()
