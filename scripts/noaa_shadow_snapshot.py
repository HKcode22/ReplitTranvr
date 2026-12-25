#!/usr/bin/env python3
"""Two-station real NOAA AWC source originals, not a historical BTS or flight model.

A one-shot, manually/CI-triggered public NOAA data acquisition. Only original
public JSON + provenance inventory are written to temporary CI/local storage.
Never call a source observation time an independently authenticated issue time.
"""
import argparse
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import urllib.error
import urllib.request

from noaa_current_probe import BASE, STATIONS, MAX_BYTES

SCHEMA = "travnr-pilot-noaa-research-originals-v1"
EXPANDED_SCHEMA = "travnr-pilot-noaa-research-originals-v2"
EXPANDED_STATIONS = ("KSTL", "KBOS", "KORD", "KATL", "KDEN", "KDFW", "KLAX")

def station_scope(stations):
    if tuple(stations) not in (STATIONS, EXPANDED_STATIONS):
        raise ValueError("Unapproved exact NOAA station scope")
    return tuple(stations)
PRODUCTS = ("taf", "metar")
STAMP = re.compile(r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|\+00:00)$")
SHA = re.compile(r"^[0-9a-f]{64}$")


def clock_utc():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def iso_utc(value):
    """Only clocks explicitly marked UTC, never infer zone from a naive field."""
    if not isinstance(value, str):
        return None
    s = value.strip().replace(" ", "T", 1)
    if not STAMP.fullmatch(s):
        return None
    try:
        date = dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
        if date.utcoffset() != dt.timedelta(0):
            return None
        return date.isoformat(timespec="milliseconds").replace("+00:00", "Z")
    except ValueError:
        return None


def source_clock(value, *, allow_epoch=False):
    """AWC obsTime/TAF validity use documented integer Unix seconds.

    No float, millisecond guess, boolean or broad date conversion is admitted.
    The derived UTC is a format conversion, not an independent source signature.
    """
    if allow_epoch and type(value) is int and 1577836800 <= value <= 2082758400:
        return dt.datetime.fromtimestamp(value, tz=dt.timezone.utc).isoformat(
            timespec="milliseconds").replace("+00:00", "Z")
    return iso_utc(value)


def ordered(a, b):
    return a is not None and b is not None and a <= b


def sha256(raw):
    return hashlib.sha256(raw).hexdigest()


def source_row_metadata(product, r, began, stations):
    station = r.get("icaoId")
    if station is None:
        station = r.get("stationId")
    valid_station = isinstance(station, str) and station in stations
    issued = iso_utc(r.get("issueTime")) if product == "taf" else None
    observed = source_clock(r.get("obsTime"), allow_epoch=True) if product == "metar" else None
    upstream_receipt = iso_utc(r.get("receiptTime")) if product == "metar" else None
    start = source_clock(r.get("validTimeFrom"), allow_epoch=True) if product == "taf" else None
    end = source_clock(r.get("validTimeTo"), allow_epoch=True) if product == "taf" else None
    if product == "taf":
        chronology = valid_station and ordered(issued, began) and ordered(start, end) and start != end
        state = "TAF_BOUNDED_PROVIDER_CLOCK_CANDIDATE" if chronology else "TAF_UNQUALIFIED_CLOCK_OR_STATION"
    else:
        chronology = valid_station and ordered(observed, upstream_receipt) and ordered(upstream_receipt, began)
        state = "METAR_OBSERVATION_AND_UPSTREAM_RECEIPT_CANDIDATE" if chronology else "METAR_UNQUALIFIED_CLOCK_OR_STATION"
    serial = json.dumps(r, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    return {"stationIcao": station if valid_station else None,
            "sourceIssuedUtc": issued, "observedAtUtc": observed,
            "upstreamReceiptUtc": upstream_receipt,
            "validFromUtc": start, "validUntilUtc": end,
            "originalRowSha256": sha256(serial),
            "clockAssessment": state, "clockCandidate": bool(chronology),
            "asOfFlightEligible": False, "airlineScheduleAuthenticated": False,
            "externalPayloadAuthenticationVerified": False, "sourceRightsCommercialVerified": False}


def capture_product(product, fetcher=urllib.request.urlopen, clock=clock_utc, *, stations=STATIONS):
    stations = station_scope(stations)
    if product not in PRODUCTS:
        raise ValueError("Unsupported weather product")
    url = BASE + "/" + product + "?ids=" + ",".join(stations) + "&format=json"
    req = urllib.request.Request(url, headers={
        "Accept": "application/json",
        "User-Agent": "TravnrPilot-Research/0.1 (two-station public-source provenance)"
    })
    began = clock()
    if not iso_utc(began):
        raise ValueError("Non-UTC collection start")
    with fetcher(req, timeout=25) as response:
        status = getattr(response, "status", 200)
        raw = response.read(MAX_BYTES + 1)
    finished = clock()
    if not iso_utc(finished) or finished < began:
        raise ValueError("Reversed or invalid acquisition clocks")
    if len(raw) > MAX_BYTES:
        raise ValueError("Oversized original weather source")
    if status not in (200, 204) or (status == 200 and not raw):
        raise ValueError("Invalid NOAA response status/body")
    if status == 204:
        if raw:
            raise ValueError("Unexpected body for NOAA empty response")
        return {"product": product, "status": "NO_SOURCE_ROWS",
                "httpStatus": status, "fetchedStartedUtc": began,
                "fetchedFinishedUtc": finished, "rows": [],
                "originalBodySha256": None, "originalBytes": 0}, None
    data = json.loads(raw)
    if not isinstance(data, list) or len(data) > 400 or any(not isinstance(x, dict) for x in data):
        raise ValueError("Invalid NOAA JSON list/limit")
    rows = [source_row_metadata(product, r, began, stations) for r in data]
    return {
        "product": product, "status": "ORIGINAL_FETCHED_RESEARCH_ONLY",
        "httpStatus": status, "fetchedStartedUtc": began,
        "fetchedFinishedUtc": finished, "rows": rows,
        "observedFieldNames": sorted({k for r in data for k in r}),
        "originalBodySha256": sha256(raw), "originalBytes": len(raw),
        "clockCandidateCount": sum(r["clockCandidate"] for r in rows),
        "sourceIssuedClockAndReceiptIndependentlyVerified": False,
        "customerReady": False
    }, raw


ATTEMPT_CLOCK_POLICY = "LOCAL_ATTEMPT_CLOCKS_V1"


def capture_attempt(product, fetcher=urllib.request.urlopen, clock=clock_utc, *, stations=STATIONS):
    # Observe failed attempt boundaries locally. These are NOT provider issue
    # clocks or an original HTTP payload. Never reconstruct them after the fact.
    began = clock()
    if iso_utc(began) != began:
        raise ValueError("Invalid attempt start")
    try:
        return capture_product(product, fetcher, clock, stations=stations)
    except (urllib.error.URLError, TimeoutError, ValueError, OSError) as err:
        finished = clock()
        if iso_utc(finished) != finished or finished < began:
            raise ValueError("Invalid failure attempt chronology") from err
        return {"product": product, "status": "SOURCE_UNAVAILABLE",
                "errorType": type(err).__name__, "rows": [], "originalFile": None,
                "fetchedStartedUtc": began, "fetchedFinishedUtc": finished,
                "originalBodySha256": None, "originalBytes": 0}, None


def validate_attempt_clock(record):
    start, end = record.get("fetchedStartedUtc"), record.get("fetchedFinishedUtc")
    if not start or not end or iso_utc(start) != start or iso_utc(end) != end or start > end:
        raise ValueError("Attempt clock invalid")
    if record.get("status") in ("SOURCE_UNAVAILABLE", "NO_SOURCE_ROWS"):
        if record.get("originalBodySha256") is not None or record.get("originalBytes") != 0:
            raise ValueError("Missing attempt cannot claim source bytes")
        if record["status"] == "NO_SOURCE_ROWS" and record.get("httpStatus") != 204:
            raise ValueError("Empty response must be HTTP 204")


def _private_original(path, body):
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    if path.exists() or path.is_symlink():
        raise ValueError("Original weather file already exists; never overwrite evidence")
    fd = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    try:
        with os.fdopen(fd, "wb", closefd=False) as f:
            f.write(body)
            f.flush()
            os.fsync(f.fileno())
    finally:
        os.close(fd)
    if sha256(path.read_bytes()) != sha256(body):
        raise ValueError("Original weather bytes failed immutable readback")


def write_bundle(results, original_bodies, out, originals, clock=clock_utc, *, stations=STATIONS, ordered_attempts=False):
    stations = station_scope(stations)
    out, originals = Path(out), Path(originals)
    if len(results) != len(PRODUCTS) or len(set(p["product"] for p in results)) != len(PRODUCTS):
        raise ValueError("Two distinct original source products required")
    if out.exists() or out.is_symlink():
        raise ValueError("Manifest must be created once, not overwritten")
    if ordered_attempts:
        for r in results:
            validate_attempt_clock(r)
    receipts = []
    for r in results:
        e = dict(r)
        raw = original_bodies.get(r["product"])
        if raw is not None:
            if sha256(raw) != r["originalBodySha256"] or len(raw) != r["originalBytes"]:
                raise ValueError("Source raw-body checksum/count mismatch")
            p = originals / (r["product"] + ".json")
            _private_original(p, raw)
            persisted = clock()
            if not iso_utc(persisted) or persisted < r["fetchedFinishedUtc"]:
                raise ValueError("Invalid original durable readback time")
            e["durableReadbackUtc"] = persisted
            e["originalFile"] = r["product"] + ".json"
            e["originalBytesVerifiedAfterFsync"] = True
        else:
            if r["status"] not in ("NO_SOURCE_ROWS", "SOURCE_UNAVAILABLE"):
                raise ValueError("Missing required source original")
            e["durableReadbackUtc"] = None
            e["originalFile"] = None
            e["originalBytesVerifiedAfterFsync"] = False
        receipts.append(e)
    report = {
        "schema": EXPANDED_SCHEMA if stations == EXPANDED_STATIONS else SCHEMA, "status": "PROSPECTIVE_PUBLIC_SOURCE_CUSTODY_ONLY_NO_MODEL",
        "provider": "NOAA_AWC_EXISTING_PUBLIC_SOURCE",
        "products": receipts, "sourceProductsRequested": list(PRODUCTS),
        "flightRecordsBound": 0, "qualifiedTMinusPredictions": 0,
        "rawProviderPayloadsPresentOnlyInTemporaryOriginals": True,
        "sourceIssueClocksAuthenticatedIndependently": False,
        "operatingFlightAssociationVerified": False,
        "customerReady": False, "promotionAllowed": False,
        "researchOnly": True
    }
    if stations == EXPANDED_STATIONS:
        report["requestedStations"] = list(stations)
    if ordered_attempts:
        report["attemptClockPolicy"] = ATTEMPT_CLOCK_POLICY
    out.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    with out.open("x", encoding="utf-8") as fp:
        json.dump(report, fp, sort_keys=True, indent=2)
        fp.write("\n")
        fp.flush()
        os.fsync(fp.fileno())
    verify_bundle(out, originals)
    return report


def verify_bundle(path, originals):
    manifest = json.loads(Path(path).read_text(encoding="utf-8"))
    schema = manifest.get("schema")
    if schema == EXPANDED_SCHEMA:
        if manifest.get("requestedStations") != list(EXPANDED_STATIONS):
            raise ValueError("Expanded station scope mismatch")
    elif schema != SCHEMA or "requestedStations" in manifest:
        raise ValueError("Unrecognized original station scope")
    if (manifest.get("status") != "PROSPECTIVE_PUBLIC_SOURCE_CUSTODY_ONLY_NO_MODEL" or
        manifest.get("provider") != "NOAA_AWC_EXISTING_PUBLIC_SOURCE" or
        manifest.get("customerReady") is not False or
        manifest.get("promotionAllowed") is not False or
        manifest.get("flightRecordsBound") != 0 or
        manifest.get("qualifiedTMinusPredictions") != 0 or
        manifest.get("sourceIssueClocksAuthenticatedIndependently") is not False or
        manifest.get("operatingFlightAssociationVerified") is not False or
        manifest.get("researchOnly") is not True or
        sorted(p.get("product") for p in manifest.get("products", []) if isinstance(p, dict)) != list(sorted(PRODUCTS))):
        raise ValueError("Research-only source inventory invalid")
    policy = manifest.get("attemptClockPolicy")
    if "attemptClockPolicy" in manifest and policy != ATTEMPT_CLOCK_POLICY:
        raise ValueError("Unknown attempt clock policy")
    n = 0
    for r in manifest["products"]:
        if policy == ATTEMPT_CLOCK_POLICY:
            validate_attempt_clock(r)
            if r["status"] in ("NO_SOURCE_ROWS", "SOURCE_UNAVAILABLE") and r.get("durableReadbackUtc") is not None:
                raise ValueError("Missing attempt cannot claim durable original")
        if r.get("status") == "ORIGINAL_FETCHED_RESEARCH_ONLY":
            if (r.get("httpStatus") != 200 or r.get("customerReady") is not False or
                r.get("sourceIssuedClockAndReceiptIndependentlyVerified") is not False or
                any(iso_utc(r.get(k)) != r.get(k) for k in
                    ("fetchedStartedUtc", "fetchedFinishedUtc", "durableReadbackUtc")) or
                not (r["fetchedStartedUtc"] <= r["fetchedFinishedUtc"] <= r["durableReadbackUtc"])):
                raise ValueError("Original product clock or research-only flags invalid")
            name = r.get("originalFile")
            if name != r["product"] + ".json" or not SHA.fullmatch(r.get("originalBodySha256", "")) or \
               r.get("originalBytesVerifiedAfterFsync") is not True:
                raise ValueError("Original custody record invalid")
            file = Path(originals) / name
            if file.is_symlink() or not file.is_file() or file.stat().st_size > MAX_BYTES or \
               sha256(file.read_bytes()) != r["originalBodySha256"] or \
               file.stat().st_size != r["originalBytes"]:
                raise ValueError("Original readback fingerprint/size mismatch")
            contents = json.loads(file.read_text(encoding="utf-8"))
            if (not isinstance(contents, list) or len(contents) > 400 or
                not all(isinstance(row, dict) for row in contents) or
                len(contents) != len(r.get("rows", []))):
                raise ValueError("Original source row denominator mismatch")
            for original, safe in zip(contents, r["rows"]):
                expected = source_row_metadata(r["product"], original,
                                               r["fetchedStartedUtc"], station_scope(
                                                   manifest.get("requestedStations", STATIONS)))
                if not isinstance(safe, dict) or any(safe.get(k) != v for k, v in expected.items()):
                    raise ValueError("Source row SHA, reconstructed clock or research-only flags invalid")
            if (r.get("clockCandidateCount") != sum(x["clockCandidate"] for x in r["rows"]) or
                r.get("observedFieldNames") != sorted({k for item in contents for k in item})):
                raise ValueError("Original source coverage or field inventory mismatch")
            n += len(contents)
        elif r.get("status") in ("NO_SOURCE_ROWS", "SOURCE_UNAVAILABLE"):
            if r.get("originalFile") is not None or r.get("originalBytesVerifiedAfterFsync") is not False:
                raise ValueError("Missing original claimed present")
        else:
            raise ValueError("Unknown original fetch status")
    return {"status": "NOAA_ORIGINALS_LOCAL_HASH_READBACK_OK_NOT_FLIGHT_QUALIFIED",
            "sourceRows": n, "verifiedOriginalFiles": sum(r.get("originalBytesVerifiedAfterFsync") is True
            for r in manifest["products"]), "customerReady": False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--originals-dir", type=Path, required=True)
    parser.add_argument("--verify-only", action="store_true")
    parser.add_argument("--six-hub-scope", action="store_true", help="Six study hubs plus legacy BOS")
    args = parser.parse_args()
    stations = EXPANDED_STATIONS if args.six_hub_scope else STATIONS
    if args.verify_only:
        print(json.dumps(verify_bundle(args.out, args.originals_dir), sort_keys=True))
        return
    results, originals = [], {}
    for product in PRODUCTS:
        record, raw = capture_attempt(product, stations=stations)
        results.append(record)
        if raw is not None:
            originals[product] = raw
    report = write_bundle(results, originals, args.out, args.originals_dir,
                          stations=stations, ordered_attempts=True)
    print(json.dumps({"status": report["status"],
        "perProduct": [{
            "product": r["product"], "status": r["status"],
            "rows": len(r["rows"]), "clockCandidates": r.get("clockCandidateCount", 0)}
            for r in report["products"]], "customerReady": False}, sort_keys=True))


if __name__ == "__main__":
    main()
