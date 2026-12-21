#!/usr/bin/env python3
"""Single bounded public IEM TAF issuance archive read for Apr 1-7 2026.
This is historical source research only: source ISSUE != live RECEIPT.
No provider token, no personal data, no cron, no paid source or model fitting.
"""
import argparse,json
from pathlib import Path
from urllib.parse import urlencode,urlsplit
from urllib.request import Request,urlopen
from probe_iem_taf_archive import inspect
from iem_taf_asof_candidates import archive
START="2026-03-30T00:00Z"
END="2026-04-09T12:00Z"
BASE="https://mesonet.agron.iastate.edu/cgi-bin/request/taf.py"
MAX_BYTES=2_000_000

def verify_archive(original):
 result=inspect(original)
 products,parsed=archive(original)
 if parsed["originalSha256"]!=result["originalSha256"]:
  raise ValueError("IEM original source integrity mismatch")
 return {
  "schema":"travnr-pilot-iem-taf-2026-apr-week-original-source-v1",
  "status":"HISTORICAL_ARCHIVED_ISSUED_PRODUCT_ORIGINAL_NOT_RECEIVER",
  "sourceOriginalSha256":result["originalSha256"],
  "sourceOriginalBytes":result["bytes"],
  "archiveSegmentRows":result["rows"],
  "archiveProductGroups":parsed["validProducts"],
  "sourceInvalidSegmentCounts":parsed["invalid"],
  "sourceFieldNames":result["schemaColumns"],
  "requestedIssuanceWindowUtc":[START,END],
  "pastBtsServiceDates":["2026-04-01","2026-04-07"],
  "flightMatched":False,
  "historicalReceiverOrDurableAtCutoffVerified":False,
  "commercialUseApproved":False,
  "trainPerformed":False,
  "customerReady":False,
 }
def main():
 p=argparse.ArgumentParser()
 p.add_argument("--private-dir",type=Path,required=True)
 p.add_argument("--aggregate-out",type=Path,required=True)
 a=p.parse_args()
 if a.private_dir.exists() or a.aggregate_out.exists() or not a.aggregate_out.parent.is_dir():
  raise SystemExit("Refuse overwrite or missing aggregation location")
 q=urlencode({"station":"STL,ORD,ATL","sts":START,"ets":END,"fmt":"csv","tz":"UTC"})
 url=BASE+"?"+q
 t=urlsplit(url)
 if t.scheme!="https" or t.hostname!="mesonet.agron.iastate.edu":
  raise SystemExit("Only established IEM public archive origin")
 req=Request(url,headers={"User-Agent":"Travnr pilot one-time historical source quality research"})
 with urlopen(req,timeout=35) as resp:
  if resp.status!=200:raise ValueError("IEM public archive response not 200")
  final=urlsplit(resp.geturl())
  if final.scheme!="https" or final.hostname!="mesonet.agron.iastate.edu":
   raise ValueError("Non-IEM redirect rejected")
  data=resp.read(MAX_BYTES+1)
 result=verify_archive(data)
 a.private_dir.mkdir(mode=0o700)
 (a.private_dir/"source.csv").write_bytes(data)
 a.aggregate_out.write_text(json.dumps(result,indent=2)+"\n")
 print("OFFICIAL_BTS_WEEK_PUBLIC_IEM_TAF_ORIGINAL_ARCHIVE",json.dumps({
  "sha256":result["sourceOriginalSha256"],
  "bytes":result["sourceOriginalBytes"],
  "archiveProducts":result["archiveProductGroups"],
  "receiverAtHistoricalCutoffProven":False,"customerReady":False}))
if __name__=="__main__":main()
