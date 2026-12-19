#!/usr/bin/env python3
"""Bounded, archive-only TAF coverage research. Never certifies real-time availability."""
import argparse
import csv
import hashlib
import io
import json
import re
import urllib.parse
import urllib.request
import urllib.error
import http.client
import time
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

AIRPORTS={"STL":("KSTL","America/Chicago"),"ORD":("KORD","America/Chicago"),"ATL":("KATL","America/New_York")}
START="2026-03-29T00:00Z"
END="2026-04-09T00:00Z"
BUFFER=timedelta(minutes=30)
MAX_BYTES=16*1024*1024
FIELDS={"station","valid","fx_valid","ftype","product_id","sknt","visibility"}

def parse_utc(s):
    if not isinstance(s,str) or not s.strip():return None
    try:
        t=datetime.fromisoformat(s.strip().replace("Z","+00:00"))
        # The archive request explicitly uses tz=UTC; reject non-UTC offsets.
        if t.tzinfo is None:t=t.replace(tzinfo=timezone.utc)
        if t.utcoffset()!=timedelta(0):return None
        return t.astimezone(timezone.utc)
    except ValueError:return None

def local_schedule_utc(date,hhmm,airport):
    if airport not in AIRPORTS or not isinstance(hhmm,str) or not re.fullmatch(r"\d{1,4}",hhmm.strip()):return None
    try:
        local=datetime.strptime(date+" "+hhmm.strip().zfill(4),"%Y-%m-%d %H%M")
        zone=ZoneInfo(AIRPORTS[airport][1])
        # Round-trip both folds; missing or ambiguous wall-clock times fail closed.
        candidates={local.replace(tzinfo=zone,fold=f).astimezone(timezone.utc) for f in (0,1)}
        candidates={t for t in candidates if t.astimezone(zone).replace(tzinfo=None)==local}
        return next(iter(candidates)) if len(candidates)==1 else None
    except ValueError:return None

def parse_archive(data,station):
    reader=csv.DictReader(io.StringIO(data.decode("utf-8-sig")))
    names=set(reader.fieldnames or [])
    ends=names.intersection({"fx_end_valid","fx_valid_end"})
    if not FIELDS.issubset(names) or len(ends)!=1:raise ValueError("Unexpected or ambiguous archive schema: "+str(reader.fieldnames))
    end_field=next(iter(ends))
    groups=defaultdict(list);errors=Counter()
    for row in reader:
        row["fx_end_valid"]=row.get(end_field)
        if row["station"]!=station:
            errors["wrong_station"]+=1;continue
        issued=parse_utc(row["valid"])
        if issued is None:
            errors["unknown_issue"]+=1;continue
        if not row.get("product_id"):
            errors["missing_product_id"]+=1;continue
        groups[issued].append(row)
    return dict(groups),dict(errors)

def select_forecast(groups,scheduled):
    cutoff=scheduled-timedelta(hours=6)
    # Archive issuance + conservative fixed buffer is a proxy, NOT receipt time.
    available=[t for t in groups if t+BUFFER<=cutoff]
    if not available:return None,"NO_ELIGIBLE_ISSUANCE"
    issued=max(available)
    if cutoff-issued>timedelta(hours=24):return None,"STALE_ISSUANCE"
    rows=groups[issued]
    if len({r["product_id"] for r in rows})!=1:return None,"AMBIGUOUS_LATEST_PRODUCT"
    # Conservative first pass: only explicit FM intervals. Do not turn TEMPO,
    # PROB, BECMG, initial segments or absent end times into prevailing forecasts.
    eligible=[]
    for r in rows:
        start,end=parse_utc(r["fx_valid"]),parse_utc(r["fx_end_valid"])
        if r["ftype"]=="FM" and start is not None and end is not None and start<=scheduled<end:
            eligible.append(r)
    if len(eligible)!=1:return None,"NO_UNAMBIGUOUS_FM_INTERVAL"
    r=eligible[0]
    try:
        wind,visibility=float(r["sknt"]),float(r["visibility"])
        if not 0<=wind<=200 or not 0<=visibility<=100:return None,"INVALID_WEATHER_VALUES"
    except (ValueError,TypeError):return None,"MISSING_WEATHER_VALUES"
    return {"wind_kt":wind,"visibility_miles":visibility,"issued_utc":issued.isoformat(),
            "product_id":r["product_id"],"archive_only":True},"MATCHED_ARCHIVE_PROXY"

def diagnose_bounded_forecast(groups,scheduled):
    """Research-only bounded adjacent Forecast segments, not verified forecast validity."""
    cutoff=scheduled-timedelta(hours=6)
    issued=[t for t in groups if t+BUFFER<=cutoff]
    if not issued:return "NO_ELIGIBLE_ISSUANCE"
    last=max(issued)
    rows=groups[last]
    if len({r["product_id"] for r in rows})!=1:return "MULTIPLE_PRODUCTS"
    starts=sorted({t for r in rows if r["ftype"]=="Forecast"
        if (t:=parse_utc(r.get("fx_valid"))) is not None})
    # A segment has a provable *next segment start* inside the same source
    # product. Last/unbounded intervals remain unknown; no actual weather used.
    if len(starts)<2:return "NO_ADJACENT_FORECAST_STARTS"
    bounded=[(a,b) for a,b in zip(starts,starts[1:]) if a<=scheduled<b]
    return "ADJACENT_FORECAST_BOUNDARY_ONLY" if len(bounded)==1 else "OUTSIDE_BOUNDED_FORECAST_SEGMENTS"

def retrieve(req, opener=urllib.request.urlopen, sleeper=time.sleep):
    # At most three requests; never retry a permanent HTTP/client/schema error.
    for attempt in range(3):
        try:
            with opener(req,timeout=60) as response:
                data=response.read(MAX_BYTES+1)
            if len(data)>MAX_BYTES:raise ValueError("TAF size limit exceeded")
            return data
        except urllib.error.HTTPError as exc:
            if exc.code not in (408,429,500,502,503,504) or attempt==2:raise
            # Respect explicit Retry-After. Do not exceed the probe's bounded wait.
            header=exc.headers.get("Retry-After") if exc.headers else None
            if header is not None and (not header.isdigit() or int(header)>30):raise
            delay=max(5*(attempt+1),int(header or 0))
        except (urllib.error.URLError,http.client.RemoteDisconnected,TimeoutError,ConnectionError):
            if attempt==2:raise
            delay=5*(attempt+1)
        sleeper(delay)

def fetch(station,out):
    params={"station":station[1:],"sts":START,"ets":END,"fmt":"csv","tz":"UTC"}
    url="https://mesonet.agron.iastate.edu/cgi-bin/request/taf.py?"+urllib.parse.urlencode(params)
    req=urllib.request.Request(url,headers={"User-Agent":"Travnr historical research coverage check"})
    data=retrieve(req)
    groups,errors=parse_archive(data,station)
    if not groups:raise ValueError("No valid TAF issuance groups for "+station)
    dest=out/(station+".csv");dest.write_bytes(data)
    all_rows=[r for rows in groups.values() for r in rows]
    type_counts=Counter(str(r.get("ftype")) for r in all_rows)
    type_with_end=Counter(str(r.get("ftype")) for r in all_rows if parse_utc(r.get("fx_end_valid")) is not None)
    return groups,{"station":station,"forecast_type_counts":dict(type_counts),"type_with_explicit_end":dict(type_with_end),"url":url,"bytes":len(data),"sha256":hashlib.sha256(data).hexdigest(),
                   "issuance_groups":len(groups),"parse_errors":errors}

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("bts",type=Path);p.add_argument("out",type=Path)
    a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    groups={};source=[]
    for code,(station,_) in AIRPORTS.items():
        groups[code],receipt=fetch(station,a.out);source.append(receipt)
    counts={code:Counter() for code in AIRPORTS}
    diagnostics={code:Counter() for code in AIRPORTS}
    with a.bts.open(newline="",encoding="utf-8-sig") as f:
        reader=csv.DictReader(f)
        if not {"FlightDate","Origin","CRSDepTime"}.issubset(reader.fieldnames or []):raise ValueError("BTS schema mismatch")
        for row in reader:
            code=row["Origin"];date=row["FlightDate"]
            if code not in AIRPORTS or not "2026-04-01"<=date<="2026-04-07":continue
            counts[code]["population"]+=1
            scheduled=local_schedule_utc(date,row["CRSDepTime"],code)
            if scheduled is None:counts[code]["INVALID_OR_AMBIGUOUS_SCHEDULE"]+=1;continue
            _,status=select_forecast(groups[code],scheduled)
            counts[code][status]+=1
            diagnostics[code][diagnose_bounded_forecast(groups[code],scheduled)]+=1
    if any(c["population"]==0 for c in counts.values()):raise ValueError("Missing selected airport flight population")
    report={"status":"ARCHIVE_COVERAGE_ONLY_NOT_A_MODEL","window":"2026-04-01..07",
            "horizon_hours":6,"assumed_archive_buffer_minutes":30,"receipt_verified":False,
            "source":source,"airports":{k:dict(v) for k,v in counts.items()},
            "bounded_adjacent_forecast_diagnostics_not_eligible":{k:dict(v) for k,v in diagnostics.items()},
            "limits":["Bounded adjacent Forecast starts are a research diagnostic, NOT validated TAF end-time, receipt, or a model feature","Retrospective schedule is not frozen as-of schedule","Issuance plus assumed buffer does not prove actual receipt",
                      "FM intervals only; no TEMPO or probability groups or latest-product fallback",
                      "No labels, fitted model, provider activation or live prediction"]}
    (a.out/"weather-coverage.json").write_text(json.dumps(report,indent=2)+"\n")
    print("# Historical weather archive coverage (not live evidence)")
    for k,v in counts.items():print(k,dict(v))
if __name__=="__main__":main()
