import importlib.util
import hashlib
import io
import json
import pathlib
import sys
import tempfile
import unittest
import zipfile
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
        with patch.object(sys, "argv", ["download_bts.py", "--year", "2024", "--months", "1", "1"]), \
                patch.object(MODULE, "fetch", side_effect=AssertionError("network attempted")):
            with self.assertRaisesRegex(ValueError, "Duplicate selected BTS month"):
                MODULE.main()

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

    def test_manifest_does_not_retain_unverified_unselected_month(self):
        with tempfile.TemporaryDirectory() as d:
            out = pathlib.Path(d)
            entries = []
            for month in (1, 2):
                csv = out / f"bts_2024_{month:02d}.csv"
                csv.write_bytes(f"month,{month}\n".encode())
                entries.append({
                    "month": f"2024-{month:02d}",
                    "source_url": MODULE.BASE + MODULE.PREFIX + f"2024_{month}.zip",
                    "zip_sha256": "a" * 64,
                    "csv_file": csv.name,
                    "csv_sha256": MODULE.sha_file(csv),
                    "csv_size_bytes": csv.stat().st_size,
                })
            manifest = out / "download-manifest.json"
            original = json.dumps({
                "schema": MODULE.MANIFEST_SCHEMA, "source": MODULE.BASE,
                "sources": entries,
            })
            manifest.write_text(original)
            args = ["download_bts.py", "--start", "2024-01", "--end", "2024-01",
                    "--out", str(out)]
            with patch.object(sys, "argv", args), \
                    patch.object(MODULE, "fetch", side_effect=AssertionError("network attempted")):
                MODULE.main()
            self.assertEqual(len(json.loads(manifest.read_text())["sources"]), 2)

            previous = manifest.read_text()
            (out / "bts_2024_02.csv").write_bytes(b"changed\n")
            with patch.object(sys, "argv", args), \
                    patch.object(MODULE, "fetch", side_effect=AssertionError("network attempted")):
                with self.assertRaisesRegex(ValueError, "Unselected BTS cache is missing or changed for 2024-02"):
                    MODULE.main()
            self.assertEqual(manifest.read_text(), previous)

            (out / "bts_2024_02.csv").unlink()
            with patch.object(sys, "argv", args), \
                    patch.object(MODULE, "fetch", side_effect=AssertionError("network attempted")):
                with self.assertRaisesRegex(ValueError, "Unselected BTS cache is missing or changed for 2024-02"):
                    MODULE.main()
            self.assertEqual(manifest.read_text(), previous)

    def test_only_selected_csv_is_extracted_and_its_crc_is_required(self):
        csv_bytes = b"FlightDate,Cancelled\n2024-01-01,0\n"
        archive = io.BytesIO()
        with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_STORED) as z:
            z.writestr("nested/month.csv", csv_bytes)
            z.writestr("unused-large-member.bin", b"x" * (2 * 1024 * 1024))
        data = archive.getvalue()
        with tempfile.TemporaryDirectory() as d:
            out = pathlib.Path(d)
            with patch.object(MODULE.urllib.request, "urlopen", side_effect=lambda *_args, **_kw: io.BytesIO(data)), \
                    patch.object(MODULE.zipfile.ZipFile, "testzip", side_effect=AssertionError("unrelated member read")):
                result = MODULE.fetch(2024, 1, out)
            self.assertEqual((out / "bts_2024_01.csv").read_bytes(), csv_bytes)
            self.assertEqual(result["csv_sha256"], hashlib.sha256(csv_bytes).hexdigest())
            self.assertEqual(result["zip_sha256"], hashlib.sha256(data).hexdigest())

            corrupted = bytearray(data)
            position = corrupted.find(csv_bytes)
            self.assertGreater(position, 0)
            corrupted[position] ^= 1
            with patch.object(MODULE.urllib.request, "urlopen", side_effect=lambda *_args, **_kw: io.BytesIO(corrupted)), \
                    patch.object(MODULE.time, "sleep", return_value=None):
                with self.assertRaises(RuntimeError):
                    MODULE.fetch(2024, 1, out)
            self.assertEqual((out / "bts_2024_01.csv").read_bytes(), csv_bytes)


if __name__ == "__main__":
    unittest.main()
