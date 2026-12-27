#!/usr/bin/env python3
"""Research: independently match ORIGINAL later BTS labels to already-frozen,
outcome-blind FAA/TAF proxy features by original schedule-only row ordinal.
No later outcome enters any source feature; private JSONL never uploaded.
"""
import argparse,csv,hashlib,json,math,os,re
from collections import Counter
from datetime import date
from pathlib import Path
from pilot_weekly_bts_schedule_cohort import START,END,AIRPORTS,digest,require
from weather_archive_probe import local_schedule_utc
HORIZONS=(1440,360,120,90)
def binary(x):
 # Official BTS PREZIP represents indicator fields as decimal floats: 0.00/1.00.
 # A brittle text equality quietly made ALL 14,764 real labels UNKNOWN in CI
 # 50771611980, despite the source actually having valid outcome information.
 v=finite(x)
 return int(v) if v in (0.0,1.0) else None
def finite(x):
 try:
  v=float((x or "").strip())
  return v if math.isfinite(v) else None
 except (ValueError,TypeError):return None
def truth(row):
 c=binary(row.get("Cancelled"));div=binary(row.get("Diverted"));arr=binary(row.get("ArrDel15"))
 delay=finite(row.get("DepDelay"))
 return {"cancel":c,
   "material":1 if c==1 else int(delay>=60) if c==0 and delay is not None else None,
   "dot":1 if 1 in (c,div,arr) else 0 if (c,div,arr)==(0,0,0) else None}
def static(row,day,minute):
 carrier=(row.get("Reporting_Airline") or row.get("IATA_CODE_Reporting_Airline") or "").strip()
 dest=(row.get("Dest") or "").strip();distance=finite(row.get("Distance"))
 return {"carrier":carrier if re.fullmatch("[A-Z0-9]{2,3}",carrier) else None,
  "destination":dest if re.fullmatch("[A-Z]{3}",dest) else None,
  "distanceMiles":distance if distance is not None and 0<distance<10000 else None,
  "scheduledLocalHour":minute//60,"dayOfWeek":date.fromisoformat(day).isoweekday(),
  "month":date.fromisoformat(day).month}
def join(bts,down_path,schedule_path,schedule_meta_path,feature_path,feature_meta_path,out):
 require(out.parent.is_dir() and not out.exists() and not out.is_symlink(),"New private labeled output")
 d=json.loads(down_path.read_text());m=json.loads(schedule_meta_path.read_text())
 fm=json.loads(feature_meta_path.read_text());pv=fm.get("privateSourceFeatureVectors",{})
 sha=digest(bts)
 original=[x for x in d.get("sources",[]) if x.get("month")=="2026-04"]
 require(bts.name=="bts_2026_04.csv" and len(original)==1 and sha==
   original[0].get("csv_sha256")==m.get("originalBtsCsvSha256")==fm.get("originalBtsMonthSha256"),
   "Official entire-month source fingerprint")
 require(m.get("schema")=="travnr-pilot-bts-2026-apr-seven-service-day-source-proxy-v1" and
   m.get("noFlightIdentityCarrierTailOutcomesOrTravelerField") is True and
   m.get("customerReady") is False and fm.get("actualFlightOutcomeLabelsRead") is False,
   "Unchanged original outcome-blind cohort")
 require(digest(schedule_path)==m.get("privateSelectedProxySha256")==
         fm.get("btsLocalOnly7dScheduleProxySha256"),"Original schedule SHA")
 schedules=[json.loads(x) for x in schedule_path.read_text().splitlines() if x]
 n=len(schedules)
 require(n>=100 and n==m.get("eligibleThreeAirportSevenServiceDaySchedules")==
       fm.get("finalSourceScheduleProxyPopulation") and
       pv.get("generated") is True and pv.get("numericFeatureColumns")==26 and
       pv.get("rows")==n*4 and digest(feature_path)==pv.get("sha256"),
       "Original source matrix SHA and full population")
 labelrows=[];stats=[];seen_month=0
 with bts.open(newline="",encoding="utf-8-sig") as handle:
  reader=csv.DictReader(handle)
  require(reader.fieldnames is not None and
    {"FlightDate","Origin","CRSDepTime","Cancelled","DepDelay","Diverted","ArrDel15"}.issubset(reader.fieldnames)
    and len(set(reader.fieldnames))==len(reader.fieldnames),"Original BTS outcome schema")
  for row in reader:
   seen_month+=1;require(seen_month<=3000000,"One original BTS month only")
   day,apt=row.get("FlightDate",""),row.get("Origin","")
   if day<START or day>END or apt not in AIRPORTS:continue
   raw=(row.get("CRSDepTime") or "").strip()
   if not re.fullmatch(r"\d{1,4}",raw):continue
   h,minute=int(raw)//100,int(raw)%100
   if h>23 or minute>59 or local_schedule_utc(day,f"{h:02d}{minute:02d}",apt) is None:continue
   index=len(labelrows)
   require(index<n and schedules[index]=={"flightDate":day,"origin":apt,
       "scheduledLocalMinute":h*60+minute},"Original selected flight row order differs")
   labelrows.append(truth(row));stats.append(static(row,day,h*60+minute))
 require(seen_month==m.get("originalSourceCsvRowsRead") and len(labelrows)==n,
       "Original entire-month EOF and no outcome-conditioned cohort exclusion")
 resultsha=hashlib.sha256();count=0;part=out.with_suffix(out.suffix+".partial")
 require(not part.exists(),"No old partial output")
 try:
  with feature_path.open(encoding="utf-8") as inp,part.open("x",encoding="utf-8") as dest:
   os.chmod(part,0o600)
   for raw in inp:
    feature=json.loads(raw);ordinal=count//4;h=HORIZONS[count%4]
    require(ordinal<n and type(feature)==dict and
      set(feature)=={"sampleOrdinal","horizonMinutes","features"} and
      feature["sampleOrdinal"]==ordinal and feature["horizonMinutes"]==h and
      type(feature["features"])==dict and len(feature["features"])==26 and
      all(v is None or type(v) in (int,float) and math.isfinite(v)
          for v in feature["features"].values()),
      "Original four-horizon source-vector sequence/schema mismatch")
    encoded=json.dumps({"sampleOrdinal":ordinal,"horizonMinutes":h,
       "scheduleStatic":stats[ordinal],"sourceFeatures":feature["features"],
       "outcomes":labelrows[ordinal]},separators=(",",":"),allow_nan=False)+"\n"
    dest.write(encoded);resultsha.update(encoded.encode());count+=1
  require(count==n*4,"All four source horizons must retain every original flight")
  part.replace(out)
 except BaseException:
  if part.exists():part.unlink()
  raise
 counts={t:Counter("EVENT" if row[t]==1 else "NONEVENT" if row[t]==0 else "UNKNOWN"
  for row in labelrows) for t in ("cancel","material","dot")}
 # Do not let a technically green source join silently masquerade as usable
 # supervised training inputs when official outcome fields were all unparsed.
 require(all(counts[t]["EVENT"]+counts[t]["NONEVENT"]>0 for t in counts),
   "All real BTS labels are unknown: inspect original source decimal schema")
 return {"schema":"travnr-pilot-private-seven-day-BTS-labeled-source-v1",
  "sourceRole":"RETROSPECTIVE_FUTURE_OUTCOME_NOT_PREDICTOR","originalBtsSha256":sha,
  "privateSchedulesSha256":digest(schedule_path),"privateSourceVectorSha256":digest(feature_path),
  "privateJoinedVectorSha256":resultsha.hexdigest(),"originalBtsMonthlyRows":seen_month,
  "distinctBtsSelectedFlightReportRows":n,"privateFourHorizonRows":count,
  "horizonCopiesNotIndependentFlights":True,
  "targetClassCounts":{t:dict(v) for t,v in counts.items()},
  "staticFeatureColumns":["carrier","destination","distanceMiles","scheduledLocalHour","dayOfWeek","month"],
  "originalSourceReceiptProven":False,"originalAirlineScheduleIssueTimeProven":False,
  "privateLabeledRowsNotUploaded":True,"trainedModel":False,"measuredModelLift":False,"customerReady":False}
def main():
 p=argparse.ArgumentParser()
 for key in ("bts","download-manifest","private-schedules","schedule-manifest",
             "private-features","feature-manifest","private-out","aggregate-out"):
  p.add_argument("--"+key,required=True,type=Path)
 a=p.parse_args()
 require(a.aggregate_out.parent.is_dir() and not a.aggregate_out.exists(),"New aggregate destination")
 r=join(a.bts,a.download_manifest,a.private_schedules,a.schedule_manifest,
       a.private_features,a.feature_manifest,a.private_out)
 a.aggregate_out.write_text(json.dumps(r,indent=2,sort_keys=True)+"\n")
 print("PILOT_ORIGINAL_BTS_LABELS_MATCHED_TO_PRIVATE_SOURCE_VECTORS",json.dumps({
  "originalFlightRows":r["distinctBtsSelectedFlightReportRows"],
  "horizonRows":r["privateFourHorizonRows"],"targetCounts":r["targetClassCounts"],
  "customerReady":False}))
if __name__=="__main__":main()
