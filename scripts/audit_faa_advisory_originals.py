#!/usr/bin/env python3
"""Read-only, bounded replay of EXISTING team's public FAA ATCSCC original source.

A research original retrieved today is NOT proof it was received at the old
prediction cutoff. This fetch does not train or qualify forecasts. No paid API.
It intentionally does not upload raw advisory text, user data, or credentials.
"""
import argparse
import datetime as dt
import email.utils
import hashlib
import html
import json
import re
import urllib.parse
import urllib.request
from pathlib import Path

FAA_ORIGIN = "https://www.fly.faa.gov"
MAX_BYTES = 900_000
ALLOWED_NUMBERS = (113, 114, 118)
FIXED_DATE = dt.date(2026, 7, 23)
HEAD = re.compile(
    r"ATCSCC\s+ADVZY\s+(\d{1,3})\s+([A-Z]{3}(?:/[A-Z]{3})?)\s+"
    r"(\d{2}/\d{2}/\d{4})\s+(.+?)(?=\s+(?:MESSAGE:|RAW TEXT:|CTL ELEMENT:|EVENT TIME:|SIGNATURE:|$))",
    re.I | re.S,
)
SIGN = re.compile(r"SIGNATURE:\s*(\d{2})/(\d{2})/(\d{2})\s+(\d{2}):(\d{2})", re.I)
PLAN_SIGN = re.compile(r"(\d{2})/(\d{2})/(\d{2})\s+(\d{2}):(\d{2})\s+DCCOPS", re.I)


def utc_now():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def extract_text(original):
    if not isinstance(original, (bytes, bytearray)) or len(original) < 40 or len(original) > MAX_BYTES:
        raise ValueError("FAA source document size/body invalid")
    body = original.decode("utf-8", "replace")
    # Convert original HTML to text for parsing without executing scripts.
    body = re.sub(r"<(?:script|style)\b[^>]*>.*?</(?:script|style)\s*>", " ", body, flags=re.I | re.S)
    body = re.sub(r"<[^>]+>", " ", body)
    return " ".join(html.unescape(body).replace("\xa0", " ").split())


def archive_links(original, day):
    s = original.decode("utf-8", "replace")
    requested = day.strftime("%m%d%Y")
    if not re.search(r"ATCSCC\s+ADVISORIES\s+FOR\s+" + re.escape(day.isoformat()), extract_text(original), re.I):
        raise ValueError("FAA page does not identify the requested archive date")
    links = set()
    for match in re.finditer(r"/adv/adv_otherdis\?adv_date=(\d{8})&(?:amp;)?advn=(\d{1,3})", s, re.I):
        if match.group(1) == requested:
            links.add(int(match.group(2)))
    if not links:
        raise ValueError("FAA index has no original dated advisory links")
    return links


def parse_detail(original, day, number):
    text = extract_text(original)
    header = HEAD.search(text)
    if not header:
        raise ValueError("No FAA original ATCSCC ADVZY header; refuse invented advisory")
    n, control, head_date, title = header.groups()
    if int(n) != number or dt.datetime.strptime(head_date, "%m/%d/%Y").date() != day:
        raise ValueError("FAA advisory identity/date mismatch")
    sign = SIGN.search(text) or PLAN_SIGN.search(text)
    if sign is None:
        raise ValueError("No original FAA issue/signature clock")
    yy, mm, dd, hour, minute = map(int, sign.groups())
    try:
        issued = dt.datetime(2000 + yy, mm, dd, hour, minute, tzinfo=dt.timezone.utc)
    except ValueError as e:
        raise ValueError("Invalid original FAA signature clock") from e
    if issued.date() != day:
        raise ValueError("FAA issue date differs from archived document date")
    title = " ".join(title.split())[:140]
    up = title.upper()
    family = ("GROUND_STOP" if "GROUND STOP" in up else
              "GROUND_DELAY_PROGRAM" if "GROUND DELAY" in up else
              "OPERATIONS_PLAN" if "OPERATIONS PLAN" in up else
              "OTHER_ATCSCC_ADVISORY")
    ctl = control.split("/")[0]
    return {
        "advisoryNumber": number, "controlElement": ctl, "family": family,
        "title": title, "sourceClaimedIssueUtc": issued.isoformat().replace("+00:00", "Z"),
        "originalHtmlSha256": hashlib.sha256(original).hexdigest(),
        "originalHtmlBytes": len(original),
        "originalSourceBodyParsed": True,
        "sourceClaimedIssueNotIndependentNetworkReceipt": True,
        "historicalOriginalReceivedByForecastCutoffVerified": False,
        "aircraftTailAssignmentVerified": False,
        "flightLevelEffectKnown": False,
        "sourceRightsForCommercialCustomerUseVerified": False,
    }


def fetch(url):
    u = urllib.parse.urlsplit(url)
    if u.scheme != "https" or u.hostname != "www.fly.faa.gov" or u.username or u.password:
        raise ValueError("Only official FAA https archive origin allowed")
    req = urllib.request.Request(url, headers={
        "User-Agent": "TravnrPilotResearchFeasibility/1.0 (single-day archival audit)",
        "Accept": "text/html",
    })
    with urllib.request.urlopen(req, timeout=20) as resp:
        final = urllib.parse.urlsplit(resp.geturl())
        if final.scheme != "https" or final.hostname != "www.fly.faa.gov":
            raise ValueError("Unexpected non-FAA HTTP redirect")
        content_type = resp.headers.get("Content-Type", "")
        if "html" not in content_type.lower():
            raise ValueError("Not an original FAA HTML source")
        raw = resp.read(MAX_BYTES + 1)
        if len(raw) > MAX_BYTES:
            raise ValueError("Oversized FAA response")
        date_hdr = resp.headers.get("Date")
        try:
            server_time = email.utils.parsedate_to_datetime(date_hdr).isoformat() if date_hdr else None
        except (TypeError, ValueError):
            server_time = None
        return raw, server_time


def research_audit(day, numbers, fetcher=fetch):
    if day != FIXED_DATE or tuple(numbers) != ALLOWED_NUMBERS:
        raise ValueError("Strict fixed 2026-07-23 FAA research pilot sample; no bulk scraper")
    params = urllib.parse.urlencode({
        "whichAdvisories": "ATCSCC", "advisoryCategory": "All",
        "date": day.isoformat(),
    })
    index_url = FAA_ORIGIN + "/adv/adv_list?" + params
    index, server_time = fetcher(index_url)
    found = archive_links(index, day)
    rows = []
    for number in numbers:
        if number not in found:
            raise ValueError("Expected archive advisory not in real FAA dated index " + str(number))
        detail_url = (FAA_ORIGIN + "/adv/adv_otherdis?" +
                      urllib.parse.urlencode({"adv_date": day.strftime("%m%d%Y"), "advn": number}))
        original, _ = fetcher(detail_url)
        data = parse_detail(original, day, number)
        data["originalUrl"] = detail_url
        rows.append(data)
    return {
        "schema": "travnr-pilot-original-faa-atcscc-archive-feasibility-v1",
        "status": "REAL_FAA_ARCHIVE_ORIGINALS_RETRIEVED_NOW_NOT_ASOF_RECEIPTS",
        "source": "FAA ATCSCC official public archive, existing teammate research source",
        "archiveDateUtc": day.isoformat(), "retrievedAtUtc": utc_now(),
        "sourceListUrl": index_url, "sourceIndexSha256": hashlib.sha256(index).hexdigest(),
        "sourceIndexBytes": len(index), "sourceIndexListedAdvisories": len(found),
        "httpServerDateOfArchiveIndex": server_time,
        "sourceOriginalsParsed": len(rows), "originals": rows,
        "originalSendClocksDerivedFromArchivedSource": True,
        "actualIssueTimeNetworkReceivedAtHistoricalCutoff": False,
        "sourceRightsForCommercialUseApproved": False,
        "usedAsActualPredepartureModelFeatures": False,
        "allActualFlightOutcomeLabelsMatched": False,
        "actualTrainingPerformed": False,
        "productionOrPaidProviderTouched": False,
        "customerReady": False, "modelPromotionAllowed": False,
    }


def main():
    ap = argparse.ArgumentParser(description="Bounded, existing-team FAA archival original source research")
    ap.add_argument("--out", required=True, type=Path)
    args = ap.parse_args()
    if args.out.exists() or ".." in args.out.parts or args.out.suffix != ".json":
        raise SystemExit("Refuse overwrite/unsafe or non-JSON result path")
    try:
        result = research_audit(FIXED_DATE, ALLOWED_NUMBERS)
    except Exception as e:
        # Exit nonzero. No archived data does NOT qualify as real source success.
        print("FAA_ORIGINAL_RESEARCH_PROBE_REFUSED", str(e))
        raise SystemExit(2) from None
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(result, indent=2) + "\n")
    for r in result["originals"]:
        print("REAL_FAA_ADVISORY_ORIGINAL_SHA_AND_ISSUE", json.dumps({
            "advisory": r["advisoryNumber"], "family": r["family"],
            "originalSha256": r["originalHtmlSha256"],
            "claimedIssueUtc": r["sourceClaimedIssueUtc"],
            "historicalReceiverProof": False,
            "modelFeatureQualified": False,
        }))
    print("FAA_PUBLIC_SOURCE_READBACK_PASS_NO_HISTORICAL_RECEIPT", result["sourceIndexSha256"])


if __name__ == "__main__":
    main()
