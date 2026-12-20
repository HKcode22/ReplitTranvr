import importlib.util
import hashlib
import json
import pathlib
import sys
import tempfile
import unittest
from unittest.mock import patch

SOURCE = pathlib.Path(__file__).resolve().parents[1] / "scripts" / "download_bts.py"
SPEC = importlib.util.spec_from_file_location("bts_downloader", SOURCE)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class BTSCatalogTests(unittest.TestCase):
    def test_month_range_covers_three_seasons_and_year_end(self):
        months = list(MODULE.months_inclusive("2024-01", "2026-10"))
        self.assertEqual(len(months), 34)
        self.assertEqual(months[0], (2024, 1))
        self.assertIn((2024, 12), months)
        self.assertIn((2025, 1), months)
        self.assertEqual(months[-1], (2026, 10))

    def test_invalid_and_unbounded_months_fail_without_network(self):
        for start, end in [("2025-13", "2026-01"), ("2026-10", "2026-01"), ("2023-01", "2027-01")]:
            with self.assertRaises(ValueError):
                list(MODULE.months_inclusive(start, end))

    def test_sha_has_stable_bytes(self):
        with tempfile.TemporaryDirectory() as d:
            p = pathlib.Path(d) / "source.csv"
            p.write_bytes(b"abc")
            self.assertEqual(MODULE.sha_file(p), hashlib.sha256(b"abc").hexdigest())

    def test_cache_requires_official_manifest_provenance_before_reuse(self):
        with tempfile.TemporaryDirectory() as d:
            out = pathlib.Path(d)
            csv = out / "bts_2024_01.csv"
            csv.write_bytes(b"valid local csv\n")
            entry = {
                "month": "2024-01",
                "source_url": MODULE.BASE + MODULE.PREFIX + "2024_1.zip",
                "zip_sha256": "a" * 64,
                "csv_file": csv.name,
                "csv_sha256": MODULE.sha_file(csv),
                "csv_size_bytes": csv.stat().st_size,
            }
            manifest = out / "download-manifest.json"
            def run_with(entries, source=MODULE.BASE):
                manifest.write_text(json.dumps({
                    "schema": MODULE.MANIFEST_SCHEMA, "source": source, "sources": entries,
                }))
                with patch.object(sys, "argv", ["download_bts.py", "--start", "2024-01",
                                                "--end", "2024-01", "--out", str(out)]), \
                        patch.object(MODULE, "fetch", side_effect=AssertionError("network attempted")):
                    MODULE.main()
            run_with([entry])
            self.assertEqual(csv.read_bytes(), b"valid local csv\n")
            for changed in (
                {**entry, "source_url": "https://example.invalid/fake.zip"},
                {**entry, "zip_sha256": "unknown"},
                {**entry, "csv_file": "other.csv"},
                {**entry, "csv_size_bytes": True},
            ):
                with self.assertRaises(ValueError):
                    run_with([changed])
            with self.assertRaises(ValueError):
                run_with([entry, entry])
            with self.assertRaises(ValueError):
                run_with([entry], source="https://example.invalid/")
            self.assertEqual(csv.read_bytes(), b"valid local csv\n")


if __name__ == "__main__":
    unittest.main()
