#!/usr/bin/env python3
"""One-week complete-source original BTS × teammate FAA × public IEM issued TAF.
Actual 7-day source eligibility/feature *coverage* only: NO MODEL OR LABEL.
BTS final schedule is a retrospective proxy, FAA/TAF claimed issued clocks
are NOT independently verified historical receiver or durable clocks.
Only an aggregated JSON is saved/uploaded; no source rows, routes or PNR.
"""
import argparse,hashlib,json,os
from collections import Counter,defaultdict
from datetime import timedelta
from pathlib import Path
import pandas as pd
from bts_faa_horizon_join import (
  AIRPORTS,FAMILIES,HORIZONS,BUFFER,prepare,event_state,plan_state,require
)
from materialize_pilot_multisource_proxy_features import numeric_features
from iem_taf_asof_candidates import archive,select,index_archive_issues
from weather_archive_probe import local_schedule_utc
CODE={"STL":"KSTL","ORD":"KORD","ATL":"KATL"}

def digest(path):
 h=hashlib.sha256()
 with path.open("rb") as f:
  for part in iter(lambda:f.read(1024*1024),b""):h.update(part)
 return h.hexdigest()

def evaluate(private_schedule,manifest_path,taf_bytes,events_path,plans_path,private_features_out=None):
 m=json.loads(manifest_path.read_text())
 require(m.get("schema")=="travnr-pilot-bts-2026-apr-seven-service-day-source-proxy-v1"
   and m.get("status")=="ENTIRE_SOURCE_MONTH_STREAMED_NO_OUTCOME_OR_IDENTITY_EXPORTED"
   and m.get("selectedDateWindowUtcLabels")==["2026-04-01","2026-04-07"]
   and m.get("selectedOriginAirports")==list(AIRPORTS)
   and m.get("didNotLimitRowsTo120kSample") is True
   and m.get("noFlightIdentityCarrierTailOutcomesOrTravelerField") is True
   and m.get("finalPublishedBtsScheduleIsNotTrueAirlineIssueTime") is True
   and m.get("actualOriginalAirlineScheduleAvailabilityProven") is False
   and m.get("customerReady") is False,"Unqualified/cohort source role")
 require(private_schedule.is_file() and
   digest(private_schedule)==m["privateSelectedProxySha256"],
   "Selected schedule-only original cohort SHA/source mismatch")
 require(events_path.is_file() and plans_path.is_file(),
   "Missing actual original teammate derived FAA Parquet")
 events=pd.read_parquet(events_path);plans=pd.read_parquet(plans_path)
 e,p,plan_times,anomalies=prepare(events,plans)
 taf,original=archive(taf_bytes)
 taf_issue_index=index_archive_issues(taf)
 counters={str(h):{
   "tafSourceStatuses":Counter(),
   "faaLatestOriginalByFamily":Counter(),
   "operationsPlanStates":Counter(),
   "sourceIntersections":Counter(),
   "featureMissingAndPresent":Counter(),
   "byOriginAirport":defaultdict(Counter),
   "byServiceDate":defaultdict(Counter)
   } for h in HORIZONS}
 n=0;airport=Counter();dates=Counter();source_cache={}
 # This is a *local ephemeral* numerical source matrix for later research,
 # not a training target or an uploaded source flight dataset. It uses a
 # synthetic ordinal, never actual flight IDs, carrier, route, tail or label.
 private_output=None;feature_digest=hashlib.sha256();vectors=0
 if private_features_out is not None:
  private_features_out=Path(private_features_out)
  require(private_features_out.parent.is_dir() and
          not private_features_out.exists() and not private_features_out.is_symlink(),
          "Private feature output must be NEW in an existing local folder")
  private_output=private_features_out.open("x",encoding="utf-8")
  os.chmod(private_features_out,0o600)
 with private_schedule.open("r",encoding="utf-8") as f:
  for line in f:
   obj=json.loads(line)
   require(type(obj)==dict and set(obj)=={
      "flightDate","origin","scheduledLocalMinute"},
      "Flight field leakage: private source rows must have ONLY 3 schedule keys")
   day,origin,minute=obj["flightDate"],obj["origin"],obj["scheduledLocalMinute"]
   require(type(day)==str and "2026-04-01"<=day<="2026-04-07"
      and origin in AIRPORTS and type(minute) is int and 0<=minute<1440,
      "Unapproved original service date/origin/scheduled minute")
   dep=local_schedule_utc(day,f"{minute//60:02d}{minute%60:02d}",origin)
   require(dep is not None,"Unresolvable local original scheduled time")
   n+=1;airport[origin]+=1;dates[day]+=1
   for h in HORIZONS:
    hs=counters[str(h)]
    # No feature here depends on carrier, flight identity, eventual outcomes or
    # tail: two BTS source rows with the SAME airport + schedule UTC + horizon
    # must use identical FAA/TAF historical issue-time proxy features.
    # Cache only those canonical source decisions, NOT flight rows or labels.
    cache_key=(origin,dep,h)
    selected=source_cache.get(cache_key)
    if selected is None:
     cutoff=dep-timedelta(minutes=h)-BUFFER
     states={fam:event_state(e.get((origin,fam),[]),cutoff,dep)
             for fam in FAMILIES}
     active=any(v=="SIGNED_ACTIVE_EXPLICIT_ORIGINAL_BOUNDS_PROXY_ONLY" for v in states.values())
     unknown=any(v in ("UNKNOWN_ORIGINAL_PROGRAM_BOUNDS",
                       "INVALID_ORIGINAL_PROGRAM_BOUNDS") for v in states.values())
     conflict=any(v=="CONFLICTING_LATEST_SIGNED_ADVISORIES" for v in states.values())
     plan=plan_state(p,plan_times,origin,cutoff)
     t=select(taf,CODE[origin],dep,h,issued_index=taf_issue_index)
     bounded=t["status"]=="HISTORICAL_ISSUE_TIME_AND_SEGMENT_PROXY_ONLY"
     v=numeric_features(states,plan,t)
     selected=(states,active,unknown,conflict,plan,t["status"],bounded,v)
     source_cache[cache_key]=selected
    states,active,unknown,conflict,plan,taf_status,bounded,v=selected
    if private_output is not None:
     # Only the 26 computed pre-outcome FAA/TAF source-only numerical columns.
     # For one real BTS schedule row, all four horizons share sampleOrdinal.
     require(len(v)==26 and all(value is None or
                  (type(value) in (int,float) and value==value)
                  for value in v.values()),
             "Source feature vector must contain 26 finite-or-missing values")
     raw_row=json.dumps({"sampleOrdinal":n-1,"horizonMinutes":h,
                        "features":v},separators=(",",":"),allow_nan=False)+"\n"
     private_output.write(raw_row)
     feature_digest.update(raw_row.encode("utf-8"));vectors+=1
    for fam,state in states.items():hs["faaLatestOriginalByFamily"][fam+":"+state]+=1
    hs["operationsPlanStates"][plan]+=1
    hs["tafSourceStatuses"][taf_status]+=1
    key=("TAF_ISSUE_BOUNDED" if bounded else "TAF_UNKNOWN_OR_AMBIGUOUS")+(
      ":FAA_EXPLICIT_ACTIVE" if active else ":FAA_CONFLICTING_SIGNED" if conflict
      else ":FAA_UNKNOWN_PROGRAM_BOUNDS" if unknown else ":FAA_NO_EXPLICIT_ACTIVE")
    hs["sourceIntersections"][key]+=1
    for k,value in v.items():
     hs["featureMissingAndPresent"][k+":PRESENT" if value is not None else k+":MISSING"]+=1
    for group in (hs["byOriginAirport"][origin],hs["byServiceDate"][day]):
     group["rows"]+=1
     group["strictArchivedTAFCandidate"]+=int(bounded)
     group["explicitFAAActive"]+=int(active)
     group["FAAUnknownOriginalBounds"]+=int(unknown)
     group["FAAConflictingSameMinuteOriginal"]+=int(conflict)
     group["explicitFAAbutNoStrictTAF"]+=int(active and not bounded)
     group["latestFAAPlanNamesAirport"]+=int(plan=="PLAN_NAMES_AIRPORT")
 if private_output is not None:
  private_output.close()
  require(vectors==n*len(HORIZONS),"Local original feature-vector denominator")
 require(n>=100 and n==m["eligibleThreeAirportSevenServiceDaySchedules"],
    "Wrong original whole-week schedule population")
 require(dict(airport)==m["eligibleByAirport"] and
    dict(dates)==m["eligibleByServiceDate"] and len(dates)==7,
    "Original weekly schedule airport/date census mismatch")
 for key,data in counters.items():
  require(sum(data["tafSourceStatuses"].values())==n and
     sum(data["faaLatestOriginalByFamily"].values())==4*n and
     sum(data["sourceIntersections"].values())==n and
     sum(data["operationsPlanStates"].values())==n,
     "Source union/horizon denominators mismatch")
  features=data["featureMissingAndPresent"]
  for feature in set(k.rsplit(":",1)[0] for k in features):
   require(features.get(feature+":PRESENT",0)+features.get(feature+":MISSING",0)==n,
      "Real original feature missingness denominator mismatch: "+feature)
  require(sum(v["rows"] for v in data["byServiceDate"].values())==n,
      "Full-week day grain denominator mismatch")
 report={
  "schema":"travnr-pilot-2026-apr-seven-day-complete-source-bts-faa-iem-taf-v1",
  "status":"COMPLETE_SEVEN_DAY_SCHEDULE_THREE_REAL_SOURCES_PROXY_ONLY_NO_TRAINING",
  "originalBtsMonthSha256":m["originalBtsCsvSha256"],
  "wholeOriginalBtsMonthRowsRead":m["originalSourceCsvRowsRead"],
  "btsLocalOnly7dScheduleProxySha256":m["privateSelectedProxySha256"],
  "originalTeamFAAEventsSha256":digest(events_path),
  "originalTeamFAAPlansSha256":digest(plans_path),
  "originalArchivedIEMTAFBytesSha256":original["originalSha256"],
  "totalOriginalFAADerivedEvents":len(events),"totalOriginalFAAPlans":len(plans),
  "tafValidOriginalProductGroups":original["validProducts"],
  "sourceParseAnomalies":anomalies,
  "completeServiceDateWindow":["2026-04-01","2026-04-07"],
  "finalSourceScheduleProxyPopulation":n,
  "distinctAirportScheduledUtcAndHorizonSourceSelections":len(source_cache),
  "reusedSourceSelectionCountNotAdditionalIndependentFlights":n*len(HORIZONS)-len(source_cache),
  "originalServiceDateCounts":dict(sorted(dates.items())),
  "originalAirportCounts":dict(sorted(airport.items())),
  "excludedScheduleSourceRowsByReason":m["excludedSelectedAirportRowsByReason"],
  "horizons":{h:{
      k:({key:dict(sorted(value.items())) for key,value in sorted(c.items())}
          if k in ("byOriginAirport","byServiceDate") else dict(sorted(c.items())))
      for k,c in data.items()} for h,data in counters.items()},
  "fullOriginalAprilMonthWasStreamedBeforeSelection":True,
  "notSmall120kEarlierBtsSample":True,
  "rowsAreFullSevenDayThreeAirportEligiblePopulationNotAllFlights":True,
  "allWeatherAndFAASignatureClocksOnlyArchivalIssueProxies":True,
  "realReceiverDurableOrCommercialSourceRightsVerified":False,
  "scheduledVersionNotProvenAtRealHistoricalFlightCutoff":True,
  "ambiguousFAAOriginalMinuteNotChosenArbitrarily":True,
  "missingOriginalFAAProgramBoundsNeverImputedAsThreeHours":True,
  "strictTAFUnknownIsNotClearWeather":True,
  "archiveForecastSelectionUsesIndexedLatestIssuePreservingConflicts":True,
  "absenceOfFAAAdvisoryDoesNotMeanNoNAS":True,
  "actualFlightOutcomeLabelsRead":False,
  "perFlightFeaturesOrOriginalSourceRecordsExported":False,
  "privateSourceFeatureVectors":{
    "generated":private_features_out is not None,
    "rows":vectors,
    "uniqueOriginalScheduleProxyRows":n if private_features_out is not None else 0,
    "fourHorizonRowsNotIndependentFlights":True,
    "numericFeatureColumns":26 if private_features_out is not None else 0,
    "sha256":feature_digest.hexdigest() if private_features_out is not None else None,
    "originalBtsOutcomesOrFlightIdentityIncluded":False,
    "notUploadedByWorkflow":True,
    "modelTrainedOnTheseRows":False
  },
  "trainingPerformed":False,
  "modelComparedOrLiftMeasured":False,
  "customerReady":False,
 }
 return report
def main():
 p=argparse.ArgumentParser()
 p.add_argument("--private-schedules",required=True,type=Path)
 p.add_argument("--source-manifest",required=True,type=Path)
 p.add_argument("--taf",required=True,type=Path)
 p.add_argument("--out",required=True,type=Path)
 p.add_argument("--private-feature-out",type=Path,default=None)
 a=p.parse_args()
 require(a.out.parent.is_dir() and not a.out.exists(),"New aggregate only")
 root=Path("research/model-showdown/round2/data")
 r=evaluate(a.private_schedules,a.source_manifest,a.taf.read_bytes(),
           root/"faa_events.parquet",root/"faa_plans.parquet",
           private_features_out=a.private_feature_out)
 a.out.write_text(json.dumps(r,indent=2)+"\n")
 print("COMPLETE_7DAY_REAL_BTS_TEAM_FAA_IEM_TAF_SOURCE_FEATURE_CENSUS",
  json.dumps({"population":r["finalSourceScheduleProxyPopulation"],
   "originalFAAEvents":r["totalOriginalFAADerivedEvents"],
   "originalFAAPlans":r["totalOriginalFAAPlans"],
   "missingness":{h:{"sourceIntersections":x["sourceIntersections"],
                    "byAirport":x["byOriginAirport"]}
             for h,x in r["horizons"].items()},
   "localPrivateSourceVectors":r["privateSourceFeatureVectors"]["rows"],
   "allTrainLabelsRead":False,"modelFitted":False,"customerReady":False}))
if __name__=="__main__":main()
