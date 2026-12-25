import datetime as dt
import io
import json
from pathlib import Path
import tempfile
import unittest

from noaa_shadow_snapshot import (SCHEMA, capture_product, clock_utc,
                                  iso_utc, source_clock, verify_bundle, write_bundle,
                                  capture_attempt, ATTEMPT_CLOCK_POLICY)


class Http(io.BytesIO):
    status = 200


def response(data):
    return lambda req, timeout: Http(json.dumps(data).encode("utf-8"))


class OriginalSnapshotTests(unittest.TestCase):
    def setUp(self):
        self.now = "2026-12-19T12:00:00.000Z"

    def test_strict_utc_civil_and_naive_clock_rejection(self):
        self.assertIsNone(iso_utc("2026-02-30T10:00:00Z"))
        self.assertIsNone(iso_utc("2026-12-19T24:00:00Z"))
        self.assertIsNone(iso_utc("2026-12-19 10:00:00"))
        self.assertIsNone(iso_utc("2026-12-19T10:00:00.1234Z"))
        self.assertEqual(iso_utc("2026-12-19 10:00:00.123Z"),
                         "2026-12-19T10:00:00.123Z")

    def test_original_file_and_row_hash_and_no_flight_prediction(self):
        taf = [{"icaoId": "KSTL", "issueTime": "2026-12-19T11:00:00Z",
                "validTimeFrom": "2026-12-19T11:30:00Z",
                "validTimeTo": "2026-12-20T11:30:00Z",
                "rawTAF": "TAF KSTL authentic-like TEST ONLY"}]
        metar = [{"icaoId": "KBOS", "obsTime": "2026-12-19T10:59:00Z",
                  "receiptTime": "2026-12-19T11:02:00Z",
                  "rawOb": "KBOS realistic-like TEST ONLY"}]
        times = ["2026-12-19T11:59:59.000Z", self.now]
        a, raw_a = capture_product("taf", response(taf), lambda: times.pop(0))
        times = ["2026-12-19T11:59:59.000Z", self.now]
        b, raw_b = capture_product("metar", response(metar), lambda: times.pop(0))
        self.assertTrue(a["rows"][0]["clockCandidate"])
        self.assertTrue(b["rows"][0]["clockCandidate"])
        self.assertFalse(b["rows"][0]["sourceIssuedUtc"])
        with tempfile.TemporaryDirectory() as d:
            manifest = Path(d) / "study" / "source.json"
            originals = Path(d) / "originals"
            report = write_bundle([a, b], {"taf": raw_a, "metar": raw_b},
                                  manifest, originals,
                                  lambda: "2026-12-19T12:00:00.050Z")
            self.assertEqual(report["schema"], SCHEMA)
            self.assertFalse(report["customerReady"])
            self.assertEqual(verify_bundle(manifest, originals)["sourceRows"], 2)
            self.assertNotIn("TEST ONLY", manifest.read_text())
            with self.assertRaises(ValueError):
                write_bundle([a, b], {"taf": raw_a, "metar": raw_b},
                             manifest, originals)
            (originals / "taf.json").write_bytes(b'[]')
            with self.assertRaisesRegex(ValueError, "fingerprint"):
                verify_bundle(manifest, originals)

    def test_bad_station_missing_zone_and_future_issue_are_not_features(self):
        rows = [{"icaoId": "KORD", "issueTime": "2026-12-19T11:00:00Z",
                 "validTimeFrom": "2026-12-19T11:20:00Z",
                 "validTimeTo": "2026-12-20T11:00:00Z"},
                {"icaoId": "KBOS", "issueTime": "2026-12-19T13:00:00Z",
                 "validTimeFrom": "2026-12-19T11:20:00Z",
                 "validTimeTo": "2026-12-20T11:00:00Z"},
                {"icaoId": "KSTL", "issueTime": "2026-12-19 11:00:00",
                 "validTimeFrom": "2026-12-19T11:20:00Z",
                 "validTimeTo": "2026-12-20T11:00:00Z"}]
        times = ["2026-12-19T11:59:59.000Z", self.now]
        a, raw = capture_product("taf", response(rows), lambda: times.pop(0))
        self.assertEqual(len(a["rows"]), 3)
        self.assertEqual(a["clockCandidateCount"], 0)
        self.assertTrue(all(not x["asOfFlightEligible"] for x in a["rows"]))
        self.assertEqual(len(raw) > 0, True)

    def test_real_observed_awc_unix_seconds_and_validity_are_not_guessed_milliseconds(self):
        # Exact original KSTL/KBOS AWC source JSON actually observed in
        # GitHub Actions 50580474439: obsTime integer seconds, not ISO text.
        observed = 1797738840
        self.assertEqual(source_clock(observed, allow_epoch=True),
                         "2026-12-20T03:54:00.000Z")
        self.assertIsNone(source_clock(observed))
        self.assertIsNone(source_clock(True, allow_epoch=True))
        self.assertIsNone(source_clock(float(observed), allow_epoch=True))
        self.assertIsNone(source_clock(observed * 1000, allow_epoch=True))
        self.assertIsNone(source_clock(1, allow_epoch=True))
        rows = [{"icaoId": "KBOS", "obsTime": observed,
                 "receiptTime": "2026-12-20T03:58:30.921Z"}]
        times = ["2026-12-20T04:23:30.000Z", "2026-12-20T04:23:31.000Z"]
        actual, raw = capture_product("metar", response(rows), lambda: times.pop(0))
        self.assertEqual(actual["clockCandidateCount"], 1)
        self.assertEqual(actual["rows"][0]["observedAtUtc"],
                         "2026-12-20T03:54:00.000Z")
        self.assertFalse(actual["rows"][0]["asOfFlightEligible"])

    def test_documented_epoch_taf_valid_period_still_requires_explicit_issued_utc(self):
        bounds = [{"icaoId": "KSTL",
                   "issueTime": "2026-12-20T03:00:00Z",
                   "validTimeFrom": 1797735600,
                   "validTimeTo": 1797822000}]
        times = ["2026-12-20T04:23:30.000Z", "2026-12-20T04:23:31.000Z"]
        actual, _ = capture_product("taf", response(bounds), lambda: times.pop(0))
        self.assertTrue(actual["rows"][0]["clockCandidate"])
        self.assertEqual(actual["clockCandidateCount"], 1)
        self.assertTrue(actual["rows"][0]["validFromUtc"].endswith("Z"))
        self.assertFalse(actual["rows"][0]["sourceRightsCommercialVerified"])

    def test_schema_bounds_and_reversed_receipt_fail(self):
        times = ["2026-12-19T12:00:00Z", "2026-12-19T11:00:00Z"]
        with self.assertRaisesRegex(ValueError, "Reversed"):
            capture_product("taf", response([]), lambda: times.pop(0))
        times = ["2026-12-19T11:00:00Z", "2026-12-19T12:00:00Z"]
        with self.assertRaisesRegex(ValueError, "list"):
            capture_product("metar", response({"wrong": "shape"}), lambda: times.pop(0))
        with self.assertRaisesRegex(ValueError, "Unsupported"):
            capture_product("other")

    def test_missing_provider_is_not_manufactured_as_source(self):
        a = {"product": "taf", "status": "SOURCE_UNAVAILABLE", "rows": []}
        b = {"product": "metar", "status": "SOURCE_UNAVAILABLE", "rows": []}
        with tempfile.TemporaryDirectory() as d:
            report = write_bundle([a, b], {}, Path(d) / "out.json",
                                  Path(d) / "raw")
            self.assertEqual(report["flightRecordsBound"], 0)
            self.assertFalse(report["sourceIssueClocksAuthenticatedIndependently"])
            self.assertEqual(verify_bundle(Path(d) / "out.json", Path(d) / "raw")
                             ["sourceRows"], 0)


class ExpandedScopeTests(unittest.TestCase):
    def test_original_scope_version_and_exact_requested_stations(self):
        from noaa_shadow_snapshot import EXPANDED_STATIONS, EXPANDED_SCHEMA
        rows = [{"icaoId":"KORD","obsTime":"2026-12-19T10:59:00Z","receiptTime":"2026-12-19T11:02:00Z"},
                {"icaoId":"KJFK","obsTime":"2026-12-19T10:59:00Z","receiptTime":"2026-12-19T11:02:00Z"}]
        now = "2026-12-19T12:00:00.000Z"
        def fetch(req, timeout):
            self.assertIn("ids="+",".join(EXPANDED_STATIONS), req.full_url)
            return Http(json.dumps(rows).encode())
        a,raw = capture_product("metar",fetch,lambda:now,stations=EXPANDED_STATIONS)
        self.assertEqual([r["stationIcao"] for r in a["rows"]],["KORD",None])
        self.assertEqual(a["clockCandidateCount"],1)
        with self.assertRaises(ValueError):
            capture_product("metar",fetch,lambda:now,stations=("KORD",))
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/"manifest.json"; originals=Path(d)/"originals"
            report=write_bundle([a,{"product":"taf","status":"SOURCE_UNAVAILABLE","rows":[]}],
                {"metar":raw},path,originals,lambda:now,stations=EXPANDED_STATIONS)
            self.assertEqual(report["schema"],EXPANDED_SCHEMA)
            self.assertEqual(verify_bundle(path,originals)["sourceRows"],2)
            report["requestedStations"].append("KJFK")
            path.write_text(json.dumps(report))
            with self.assertRaises(ValueError):verify_bundle(path,originals)

class OrderedAttemptTests(unittest.TestCase):
    def test_failed_attempt_preserves_observed_bounds_without_original(self):
        times = iter(["2026-12-19T12:00:00.000Z", "2026-12-19T12:00:00.001Z",
                      "2026-12-19T12:00:01.000Z"])
        def fail(req, timeout):
            raise TimeoutError("test fixture")
        record, raw = capture_attempt("taf", fail, lambda: next(times))
        self.assertIsNone(raw)
        self.assertEqual(record["status"], "SOURCE_UNAVAILABLE")
        self.assertEqual(record["fetchedStartedUtc"], "2026-12-19T12:00:00.000Z")
        self.assertEqual(record["fetchedFinishedUtc"], "2026-12-19T12:00:01.000Z")
        self.assertEqual(record["originalBytes"], 0)
        with tempfile.TemporaryDirectory() as d:
            manifest = Path(d) / "report.json"
            metar = dict(record, product="metar")
            report = write_bundle([record, metar], {}, manifest, Path(d)/"raw", ordered_attempts=True)
            self.assertEqual(report["attemptClockPolicy"], ATTEMPT_CLOCK_POLICY)
            self.assertIsNone(report["products"][0]["durableReadbackUtc"])
            self.assertEqual(verify_bundle(manifest, Path(d)/"raw")["sourceRows"], 0)
            report["products"][0]["fetchedFinishedUtc"] = "2026-12-19T11:00:00.000Z"
            manifest.write_text(json.dumps(report))
            with self.assertRaisesRegex(ValueError, "Attempt clock"):
                verify_bundle(manifest, Path(d)/"raw")

    def test_ordered_policy_requires_actual_clock_and_no_fake_empty_body(self):
        a = {"product":"taf", "status":"SOURCE_UNAVAILABLE", "rows":[]}
        b = dict(a, product="metar")
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaisesRegex(ValueError, "Attempt clock"):
                write_bundle([a,b], {}, Path(d)/"report", Path(d)/"raw", ordered_attempts=True)
        class Empty(Http):
            status=204
        clock=lambda:"2026-12-19T12:00:00.000Z"
        e,raw=capture_attempt("taf",lambda req,timeout:Empty(b""),clock)
        self.assertEqual(e["httpStatus"],204)
        self.assertEqual(e["status"],"NO_SOURCE_ROWS")
        self.assertIsNone(raw)
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaisesRegex(ValueError, "HTTP 204"):
                write_bundle([dict(e,httpStatus=200),dict(e,product="metar")],{},
                    Path(d)/"report",Path(d)/"raw",ordered_attempts=True)

if __name__ == "__main__":
    unittest.main()

class IndependentReverifyTamperTests(unittest.TestCase):
    def test_verify_rebuilds_original_clocks_and_fails_closed_on_forged_rights(self):
        from noaa_shadow_snapshot import EXPANDED_STATIONS
        record = {"icaoId":"KSTL","obsTime":1797738840,
                  "receiptTime":"2026-12-20T03:58:30Z","rawOb":"NOAA fixture"}
        now = "2026-12-20T04:23:30.000Z"
        a, raw = capture_product("metar", response([record]), lambda:now, stations=EXPANDED_STATIONS)
        b = {"product":"taf","status":"SOURCE_UNAVAILABLE","rows":[],
             "fetchedStartedUtc":now,"fetchedFinishedUtc":now,
             "originalBodySha256":None,"originalBytes":0}
        with tempfile.TemporaryDirectory() as d:
            manifest=Path(d)/"report.json"; originals=Path(d)/"originals"
            report=write_bundle([a,b],{"metar":raw},manifest,originals,lambda:now,
                                stations=EXPANDED_STATIONS,ordered_attempts=True)
            self.assertEqual(verify_bundle(manifest,originals)["sourceRows"],1)
            for field, bad in [("sourceRightsCommercialVerified",True),
                               ("airlineScheduleAuthenticated",True),
                               ("observedAtUtc","2026-12-20T00:00:00.000Z"),
                               ("clockCandidate",False)]:
                changed=json.loads(json.dumps(report))
                changed["products"][0]["rows"][0][field]=bad
                manifest.write_text(json.dumps(changed))
                with self.assertRaisesRegex(ValueError,"reconstructed clock or research-only flags"):
                    verify_bundle(manifest,originals)
            for field,bad in [("qualifiedTMinusPredictions",1),
                              ("operatingFlightAssociationVerified",True)]:
                changed=json.loads(json.dumps(report));changed[field]=bad
                manifest.write_text(json.dumps(changed))
                with self.assertRaisesRegex(ValueError,"Research-only source inventory invalid"):
                    verify_bundle(manifest,originals)
            changed=json.loads(json.dumps(report));changed["products"].append(changed["products"][0])
            manifest.write_text(json.dumps(changed))
            with self.assertRaisesRegex(ValueError,"Research-only source inventory invalid"):
                verify_bundle(manifest,originals)
