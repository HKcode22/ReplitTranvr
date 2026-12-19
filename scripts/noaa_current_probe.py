#!/usr/bin/env python3
"""Bounded current NOAA aviation weather receipt research, no flight joins or live alerts.

Current data cannot backfill a historical T-24/T-6/T-90 source receipt.
Only aggregate source metadata is exported; no private data or bulk archive.
"""
import argparse,datetime,hashlib,json,urllib.request,urllib.error
from pathlib import Path

BASE="https://aviationweather.gov/api/site"
STATIONS=("KSTL","KBOS")
MAX_BYTES=1024*1024

def utc():
    return datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00","Z")

def collect(product,fetcher=urllib.request.urlopen,clock=utc):
    if product not in ("taf","metar"):raise ValueError("Unknown product")
    url=BASE+"/"+product+"?ids="+",".join(STATIONS)+"&format=json"
    req=urllib.request.Request(url,headers={
        "User-Agent":"TravnrPilot-Research/0.1 (bounded public weather receipt)",
        "Accept":"application/json"})
    began=clock()
    with fetcher(req,timeout=25) as response:
        status=getattr(response,"status",200)
        raw=response.read(MAX_BYTES+1)
    ended=clock()
    if len(raw)>MAX_BYTES:raise ValueError("Weather JSON too large")
    if status==204 or not raw:return {"product":product,"stations":STATIONS,"http_status":status,"row_count":0,
      "started_receipt_utc":began,"finished_receipt_utc":ended,"available_at_research_only":True}
    if status!=200:raise ValueError("Unexpected HTTP status "+str(status))
    data=json.loads(raw)
    if not isinstance(data,list) or len(data)>400 or any(not isinstance(x,dict) for x in data):
        raise ValueError("Unexpected NOAA product schema")
    # Research inventory only. No individual forecasts exported or turned into
    # fake BTS features. Explicit source-issued field must be mapped/tested later.
    keys=sorted({key for row in data for key in row})
    return {"product":product,"stations":STATIONS,"http_status":status,"row_count":len(data),
      "raw_sha256":hashlib.sha256(raw).hexdigest(),"observed_field_names":keys,
      "started_receipt_utc":began,"finished_receipt_utc":ended,
      "availability_basis":"ACTUAL_BOUNDED_FETCH_TIME_NOT_ISSUE_UTC",
      "as_of_flight_snapshot_qualified":False}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out",type=Path,required=True);args=parser.parse_args()
    rows=[]
    for product in ("taf","metar"):
        try:rows.append(collect(product))
        except (urllib.error.URLError,urllib.error.HTTPError,TimeoutError,ValueError,json.JSONDecodeError) as e:
            rows.append({"product":product,"error_type":type(e).__name__,
                         "status":"SOURCE_UNAVAILABLE_NOT_A_VALID_FEATURE"})
    args.out.parent.mkdir(parents=True,exist_ok=True)
    report={"schema":"travnr-noaa-current-receipt-probe-v1","status":"SOURCE_RESEARCH_NO_FLIGHT_PREDICTIONS",
            "results":rows,"constraints":["No weather-to-flight join","No as-of schedule or original tail",
                 "Fetched now only; cannot create historical receipts","Source-issued timestamp unqualified",
                 "No additional collection provider or private data"]}
    args.out.write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps({x["product"]:{k:x[k] for k in ("row_count","error_type","status") if k in x} for x in rows}))

if __name__=="__main__":main()
