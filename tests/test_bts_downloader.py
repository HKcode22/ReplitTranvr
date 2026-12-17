import importlib.util
import pathlib
import tempfile
import unittest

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
        import hashlib
        with tempfile.TemporaryDirectory() as d:
            p = pathlib.Path(d) / "source.csv"
            p.write_bytes(b"abc")
            self.assertEqual(MODULE.sha_file(p), hashlib.sha256(b"abc").hexdigest())


if __name__ == "__main__":
    unittest.main()
