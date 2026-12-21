#!/usr/bin/env python3
"""Complete seven-service-day *outcome-blind* official BTS schedule-only cohort.
Stream original April 2026 official monthly CSV to avoid prior 120k-record cap.
Never save outcome, flight number, carrier, tail, name, airport route or PNR.
Local files only; upload MANIFEST + aggregated FAA/TAF report, never JSONL.
Published final BTS CRSDepTime is NOT a historically issued airline schedule.
"""
import argparse,csv,hashlib,json,re
from collections import Counter
from pathlib import Path
from weather_archive_probe import local_schedule_utc
START="2026-04-01";END="2026-04-07"
AIRPORTS=("STL","ORD","ATL")

def require(ok,msg):
 if not ok:raise ValueError("PILOT_WEEKLY_BTS_SOURCE_REFUSED: "+msg)

def digest(path):
 h=hashlib.sha256()
 with path.open("rb") as inp:
  for part in iter(lambda:inp.read(2*1024*1024),b""):h.update(part)
 return h.hexdigest()

def extract(source,download_manifest,out):
 require(source.is_file() and source.name=="bts_2026_04.csv","Original April 2026 BTS file required")
 require(out.suffix==".jsonl" and not out.exists() and out.parent.is_dir(),"New private JSONL destination")
 m=json.loads(download_manifest.read_text())
 candidates=[v for v in m.get("sources",[]) if v.get("month")=="2026-04"]
 require(len(candidates)==1 and re.fullmatch("[0-9a-f]{64}",candidates[0].get("csv_sha256","")),"Unique official BTS manifest SHA")
 sha=digest(source)
 require(sha==candidates[0]["csv_sha256"],"Original BTS archive SHA mismatch")
 counts=Counter();daycounts=Counter();rejected=Counter();total=0;eligible=0;h=hashlib.sha256()
 # A partial source population must NEVER look like a completed cohort file.
 # Write to a private temporary path and atomically rename only after source
 # SHA, full-month EOF, all seven dates and population checks are satisfied.
 temporary=out.with_suffix(out.suffix+".partial")
 require(not temporary.exists(),"No old incomplete source cohort")
 with source.open("r",newline="",encoding="utf-8-sig") as f, temporary.open("x",encoding="utf-8") as result:
  reader=csv.DictReader(f)
  require(reader.fieldnames is not None and
   {"FlightDate","Origin","CRSDepTime"}.issubset(reader.fieldnames) and
   len(reader.fieldnames)==len(set(reader.fieldnames)),"Official BTS schedule column schema")
  for r in reader:
   total+=1
   require(total<=3_000_000,"Bounded single-month source rows")
   d=r.get("FlightDate","");apt=r.get("Origin","")
   if d<START or d>END or apt not in AIRPORTS:continue
   raw=(r.get("CRSDepTime") or "").strip()
   if not re.fullmatch(r"\d{1,4}",raw):
    rejected["MISSING_OR_MALFORMED_LOCAL_SCHEDULE"]+=1;continue
   minute=int(raw)//100*60+int(raw)%100
   if int(raw)//100>23 or int(raw)%100>59:
    rejected["INVALID_HHMM"]+=1;continue
   time=local_schedule_utc(d,f"{minute//60:02d}{minute%60:02d}",apt)
   if time is None:
    rejected["DST_AMBIGUOUS_OR_UNSUPPORTED_TIME"]+=1;continue
   safe={"flightDate":d,"origin":apt,"scheduledLocalMinute":minute}
   encoded=json.dumps(safe,separators=(",",":"))+"\n"
   result.write(encoded);h.update(encoded.encode("utf-8"))
   eligible+=1;counts[apt]+=1;daycounts[d]+=1
 require(total>10000 and eligible>=100 and all(counts[a]>0 for a in AIRPORTS)
         and len(daycounts)==7,"Original entire month and seven-day three-airport coverage")
 temporary.replace(out)
 return {
  "schema":"travnr-pilot-bts-2026-apr-seven-service-day-source-proxy-v1",
  "status":"ENTIRE_SOURCE_MONTH_STREAMED_NO_OUTCOME_OR_IDENTITY_EXPORTED",
  "sourceArchive":"official BTS April 2026",
  "originalBtsCsvSha256":sha,
  "originalSourceCsvRowsRead":total,
  "selectedDateWindowUtcLabels":[START,END],
  "localTimeZoneResolvedByAirport":True,
  "selectedOriginAirports":list(AIRPORTS),
  "eligibleThreeAirportSevenServiceDaySchedules":eligible,
  "eligibleByAirport":dict(sorted(counts.items())),
  "eligibleByServiceDate":dict(sorted(daycounts.items())),
  "excludedSelectedAirportRowsByReason":dict(sorted(rejected.items())),
  "privateSelectedProxySha256":h.hexdigest(),
  "privateJSONLHasOnlyDateOriginMinute":True,
  "noFlightIdentityCarrierTailOutcomesOrTravelerField":True,
  "didNotLimitRowsTo120kSample":True,
  "finalPublishedBtsScheduleIsNotTrueAirlineIssueTime":True,
  "actualOriginalAirlineScheduleAvailabilityProven":False,
  "forecastSourceOriginalReceiptVerified":False,
  "commercialUsageApproved":False,
  "customerReady":False,"trainPerformed":False,
 }
def main():
 p=argparse.ArgumentParser()
 p.add_argument("--bts",type=Path,required=True)
 p.add_argument("--download-manifest",type=Path,required=True)
 p.add_argument("--private-out",type=Path,required=True)
 p.add_argument("--aggregate-out",type=Path,required=True)
 a=p.parse_args()
 require(a.aggregate_out.parent.is_dir() and not a.aggregate_out.exists(),"New aggregate report only")
 result=extract(a.bts,a.download_manifest,a.private_out)
 a.aggregate_out.write_text(json.dumps(result,indent=2)+"\n")
 print("COMPLETE_BTS_2026_APR_SOURCE_7DAY_RESEARCH_COHORT",json.dumps({
  "readOriginalCsvRows":result["originalSourceCsvRowsRead"],
  "eligible":result["eligibleThreeAirportSevenServiceDaySchedules"],
  "airports":result["eligibleByAirport"],
  "dates":result["eligibleByServiceDate"],
  "firstFlightOriginalAirlineScheduleVersionProven":False,
  "customerReady":False}))
if __name__=="__main__":main()
