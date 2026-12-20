#!/usr/bin/env python3
"""Reproducible, bounded downloader for official BTS monthly flight-level CSV archives.

The files are kept LOCAL in pilot-data, NOT stored in PostgreSQL, committed to Git,
or uploaded as GitHub Actions artifacts. Standard-library only, no provider key.
"""
from __future__ import annotations
import argparse
import hashlib
import io
import json
import pathlib
import re
import time
import urllib.error
import urllib.request
import zipfile
from datetime import date, datetime, timezone

BASE = "https://transtats.bts.gov/PREZIP/"
PREFIX = "On_Time_Reporting_Carrier_On_Time_Performance_1987_present_"
MAX_ZIP = 120 * 1024 * 1024
MAX_CSV = 800 * 1024 * 1024
MANIFEST_SCHEMA = "travnr-bts-official-source-manifest-v1"
SHA256_RE = re.compile(r"[0-9a-f]{64}\Z")


def months_inclusive(start: str, end: str):
    """Produce calendar months, not implicit forecasts of unpublished BTS data."""
    def decode(text):
        year, month = map(int, text.split("-"))
        date(year, month, 1)
        return year, month
    a = decode(start)
    b = decode(end)
    if a > b:
        raise ValueError("start must be <= end")
    if (b[0] - a[0]) * 12 + (b[1] - a[1]) >= 48:
        raise ValueError("At most 48 monthly archives per bounded run")
    year, month = a
    while (year, month) <= b:
        yield (year, month)
        if month == 12:
            year, month = year + 1, 1
        else:
            month += 1


def sha_file(path: pathlib.Path):
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def validate_cached_source(entry: dict, year: int, month: int):
    """Refuse a cache whose metadata no longer identifies the official archive."""
    if not (1987 <= year <= 2100 and 1 <= month <= 12):
        raise ValueError("Invalid BTS cache month")
    key = f"{year}-{month:02d}"
    expected_url = BASE + f"{PREFIX}{year}_{month}.zip"
    expected_csv = f"bts_{year}_{month:02d}.csv"
    if not isinstance(entry, dict) or entry.get("month") != key \
            or entry.get("source_url") != expected_url \
            or entry.get("csv_file") != expected_csv \
            or not isinstance(entry.get("zip_sha256"), str) \
            or not SHA256_RE.fullmatch(entry["zip_sha256"]) \
            or not isinstance(entry.get("csv_sha256"), str) \
            or not SHA256_RE.fullmatch(entry["csv_sha256"]) \
            or type(entry.get("csv_size_bytes")) is not int \
            or not 0 < entry["csv_size_bytes"] <= MAX_CSV:
        raise ValueError(f"Invalid official BTS cache provenance for {key}")


def cached_csv_matches(entry: dict, out: pathlib.Path):
    target = out / entry["csv_file"]
    return target.is_file() and entry["csv_size_bytes"] == target.stat().st_size \
        and entry["csv_sha256"] == sha_file(target)


def fetch(year: int, month: int, out: pathlib.Path):
    if not (1987 <= year <= 2100 and 1 <= month <= 12):
        raise ValueError("Invalid month")
    filename = f"{PREFIX}{year}_{month}.zip"
    url = BASE + filename
    request = urllib.request.Request(url, headers={"User-Agent": "TravnrPilot/0.2 BTS research"})
    error = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=90) as response:
                data = response.read(MAX_ZIP + 1)
            if len(data) > MAX_ZIP:
                raise ValueError("BTS ZIP exceeded bounded download size")
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                csvs = [x for x in archive.infolist()
                        if x.filename.lower().endswith(".csv") and not x.is_dir()]
                if len(csvs) != 1 or not 0 < csvs[0].file_size <= MAX_CSV:
                    raise ValueError("BTS ZIP missing unique valid-sized CSV")
                out.mkdir(parents=True, exist_ok=True)
                target = out / f"bts_{year}_{month:02d}.csv"
                tmp = target.with_suffix(".csv.part")
                try:
                    with archive.open(csvs[0]) as original, tmp.open("wb") as output:
                        written = 0
                        for chunk in iter(lambda: original.read(1024 * 1024), b""):
                            written += len(chunk)
                            if written > MAX_CSV:
                                raise ValueError("BTS CSV exceeded bounded extraction size")
                            output.write(chunk)
                        # Reading the selected entry to EOF verifies its ZIP CRC.
                        if written != csvs[0].file_size:
                            raise ValueError("BTS CSV size differs from ZIP metadata")
                    tmp.replace(target)
                finally:
                    tmp.unlink(missing_ok=True)
            return {
                "month": f"{year}-{month:02d}", "source_url": url,
                "zip_sha256": hashlib.sha256(data).hexdigest(),
                "csv_file": target.name, "csv_sha256": sha_file(target),
                "csv_size_bytes": target.stat().st_size,
            }
        except (OSError, urllib.error.HTTPError, urllib.error.URLError, zipfile.BadZipFile, TimeoutError) as exc:
            error = exc
            if attempt < 2:
                time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"Download failed for {year}-{month:02d}: {error}") from error


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--start", help="First month YYYY-MM, inclusive")
    parser.add_argument("--end", help="Last already-published month YYYY-MM, inclusive")
    parser.add_argument("--year", type=int, default=2026, help="Legacy single-year mode")
    parser.add_argument("--months", type=int, nargs="+", default=[6, 7, 8, 9, 10],
                        help="Legacy single-year mode")
    parser.add_argument("--out", type=pathlib.Path, default=pathlib.Path("pilot-data"))
    parser.add_argument("--list-months", action="store_true", help="Print planned months without downloading")
    args = parser.parse_args()
    if bool(args.start) != bool(args.end):
        parser.error("--start and --end must be supplied together")
    selected = list(months_inclusive(args.start, args.end)) if args.start else [
        (args.year, month) for month in args.months
    ]
    if len(set(selected)) != len(selected):
        raise ValueError("Duplicate selected BTS month")
    if args.list_months:
        print("\n".join(f"{year}-{month:02d}" for year, month in selected))
        return
    out = args.out
    out.mkdir(parents=True, exist_ok=True)
    manifest_path = out / "download-manifest.json"
    old = {}
    if manifest_path.is_file():
        previous = json.loads(manifest_path.read_text())
        if previous.get("schema") != MANIFEST_SCHEMA or previous.get("source") != BASE \
                or not isinstance(previous.get("sources"), list):
            raise ValueError("Invalid official BTS source manifest")
        for item in previous["sources"]:
            if not isinstance(item, dict) or not re.fullmatch(r"\d{4}-\d{2}", str(item.get("month"))):
                raise ValueError("Invalid BTS source month in manifest")
            year, month = map(int, item["month"].split("-"))
            validate_cached_source(item, year, month)
            if item["month"] in old:
                raise ValueError(f"Duplicate BTS source month {item['month']}")
            old[item["month"]] = item
    selected_keys = {f"{year}-{month:02d}" for year, month in selected}
    # Every retained manifest entry must still describe local bytes. A selected
    # stale entry is re-fetched below; an unselected one cannot be repaired here.
    for key, entry in old.items():
        if key not in selected_keys and not cached_csv_matches(entry, out):
            raise ValueError(f"Unselected BTS cache is missing or changed for {key}")
    sources = []
    for year, month in selected:
        key = f"{year}-{month:02d}"
        target = out / f"bts_{year}_{month:02d}.csv"
        entry = old.get(key)
        if entry and cached_csv_matches(entry, out):
            print(f"VERIFIED_CACHE {key}: {target}", flush=True)
            sources.append(entry)
        else:
            result = fetch(year, month, out)
            print(f"DOWNLOADED {key}: {target}", flush=True)
            sources.append(result)
        # Write metadata atomically after every confirmed month, allowing verified resume.
        tmp = manifest_path.with_suffix(".json.part")
        tmp.write_text(json.dumps({
            "schema": MANIFEST_SCHEMA,
            "updated_at_utc": datetime.now(timezone.utc).isoformat(),
            "source": BASE, "sources": sorted(sources + [
                x for k, x in old.items() if k not in {s["month"] for s in sources}
            ], key=lambda x: x["month"])
        }, indent=2) + "\n")
        tmp.replace(manifest_path)
    print(f"BTS_SOURCE_MANIFEST={manifest_path} VERIFIED_MONTHS={len(selected)}")


if __name__ == "__main__":
    main()
