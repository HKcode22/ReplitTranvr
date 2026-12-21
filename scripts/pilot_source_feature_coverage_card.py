#!/usr/bin/env python3
"""Public original-source feature completeness report; aggregate only.

Read only the validated seven-day BTS/FAA/IEM source density aggregate, never
raw or individual flight rows, labels, tails, traveler data, or provider keys.
Provides beginner-friendly feature missingness percentages and emits no score,
new model, live source qualification, or claimed accuracy improvement.
"""
import argparse,json,re
from pathlib import Path

HORIZONS=(("1440","T-24h"),("360","T-6h"),("120","T-2h"),("90","T-90m"))
SHA_KEYS=("originalBtsMonthSha256","originalTeamFAAEventsSha256",
          "originalTeamFAAPlansSha256","originalArchivedIEMTAFBytesSha256")

def check(value,reason):
 if not value:raise ValueError("PILOT_SOURCE_COVERAGE_CARD_REFUSED: "+reason)

def audit(r):
 check(isinstance(r,dict) and
   r.get("schema")=="travnr-pilot-2026-apr-seven-day-complete-source-bts-faa-iem-taf-v1"
   and r.get("status")=="COMPLETE_SEVEN_DAY_SCHEDULE_THREE_REAL_SOURCES_PROXY_ONLY_NO_TRAINING"
   and r.get("actualFlightOutcomeLabelsRead") is False
   and r.get("perFlightFeaturesOrOriginalSourceRecordsExported") is False
   and r.get("trainingPerformed") is False
   and r.get("modelComparedOrLiftMeasured") is False
   and r.get("customerReady") is False
   and r.get("realReceiverDurableOrCommercialSourceRightsVerified") is False
   and r.get("scheduledVersionNotProvenAtRealHistoricalFlightCutoff") is True,
   "Only complete original no-outcome/no-customer seven-day source audit")
 n=r.get("finalSourceScheduleProxyPopulation")
 check(type(n) is int and n>=100,"Original report-row denominator")
 for k in SHA_KEYS:
  check(isinstance(r.get(k),str) and re.fullmatch("[a-f0-9]{64}",r[k]),
    "Actual source digest "+k)
 h=r.get("horizons")
 check(isinstance(h,dict) and set(h)=={key for key,_ in HORIZONS},
       "Exactly four original source horizons")
 result={}
 all_features=set()
 for k,label in HORIZONS:
  item=h[k]
  counts=item.get("featureMissingAndPresent")
  groups=[("TAF",item.get("tafSourceStatuses"),1),
          ("FAA",item.get("faaLatestOriginalByFamily"),4),
          ("plan",item.get("operationsPlanStates"),1),
          ("sourceIntersection",item.get("sourceIntersections"),1)]
  for group,x,weight in groups:
   check(isinstance(x,dict) and all(type(v) is int and v>=0 for v in x.values())
     and sum(x.values())==n*weight,group+" origin population "+k)
  day=item.get("byServiceDate")
  apt=item.get("byOriginAirport")
  check(isinstance(day,dict) and len(day)==7
        and isinstance(apt,dict) and set(apt)=={"ATL","ORD","STL"}
        and sum(x["rows"] for x in day.values())==n
        and sum(x["rows"] for x in apt.values())==n,
        "Original day and airport denominator "+k)
  check(isinstance(counts,dict) and counts,
        "Original numeric feature availability "+k)
  f={}
  for key,val in counts.items():
   check(isinstance(key,str) and type(val) is int and val>=0
      and re.fullmatch(r"(?:faa|taf)_[a-z0-9_]+:(?:PRESENT|MISSING)",key),
      "No raw, postflight or personally identifying feature key")
   name,status=key.rsplit(":",1)
   f.setdefault(name,{})[status]=val
  for feature,vals in f.items():
   check(vals.get("PRESENT",0)+vals.get("MISSING",0)==n,
         "Source feature missingness denominator "+feature)
  all_features.update(f)
  strict=sum(v for key,v in item["sourceIntersections"].items()
         if key.startswith("TAF_ISSUE_BOUNDED:"))
  signed=sum(v for key,v in item["sourceIntersections"].items()
         if key.endswith(":FAA_EXPLICIT_ACTIVE"))
  unknown=sum(x["FAAUnknownOriginalBounds"] for x in apt.values())
  result[k]={
    "label":label,"rows":n,
    "strictTAFResearchCandidate":strict,
    "FAAOriginalExplicitSignedActive":signed,
    "FAAOriginalIntervalUnknown":unknown,
    "sourceFAAOnlyWhileStrictTAFUnknown":item["sourceIntersections"].get(
         "TAF_UNKNOWN_OR_AMBIGUOUS:FAA_EXPLICIT_ACTIVE",0),
    "featurePresent":{key:vals.get("PRESENT",0) for key,vals in sorted(f.items())}}
 check(all(set(x["featurePresent"])==all_features for x in result.values()),
       "Source features must be same schema across horizons")
 return {"schema":"travnr-pilot-readable-original-source-feature-coverage-v1",
   "status":"SOURCE_MISSINGNESS_AND_DENSITY_ONLY_NO_MODEL",
   "officialBtsAprilMonthRowsRead":r["wholeOriginalBtsMonthRowsRead"],
   "completeApril1To7ThreeAirportScheduleReportRows":n,
   "sourceOriginalSHA256":{k:r[k] for k in SHA_KEYS},
   "features":sorted(all_features),"horizons":result,
   "actualOutcomesRead":False,"modelTrainingPerformed":False,
   "originalSourceReceiverDurableRightsVerified":False,
   "customerReady":False}

def as_markdown(card):
 n=card["completeApril1To7ThreeAirportScheduleReportRows"]
 lines=["# Travnr — observed FAA and TAF features from real aviation source data",
 "",f"**Data population:** {n:,} original BTS published schedule report rows",
 f"from 597,919 April 2026 official monthly source rows; April 1–7,",
 "three origins (ATL/ORD/STL). Four horizon versions of the same row",
 "are NOT separate flights or new independent training examples.",
 "",
 "**Research-only:** FAA advisory signed timestamp and IEM TAF issuance are",
 "not genuine historical Travnr receiver/durable proof, and the final BTS",
 "published schedule is not an original airline-issued timetable.",
 "No flight label was read, no model was fitted, and no improvement in",
 "cancellation/material delay prediction was calculated.",
 "",
 "| Horizon | Strict archived TAF candidate | Signed FAA active source |",
 "| --- | ---: | ---: |"]
 for k,_ in HORIZONS:
  x=card["horizons"][k]
  lines.append("| "+x["label"]+" | "+
               f"{x['strictTAFResearchCandidate']:,}/{n:,} | "+
               f"{x['FAAOriginalExplicitSignedActive']:,}/{n:,} |")
 lines+=["","## Actual research source-feature column population",
 "",
 "Percent present is NOT percent disrupted, NOT accuracy, and NOT proof",
 "the original source was available in a real system at T-minus cutoff.",
 "Missing original evidence is NULL, never assumed normal operation.",
 "",
 "| Engineered numeric feature | T-24h present | T-6h present | T-2h present | T-90m present |",
 "| --- | ---: | ---: | ---: | ---: |"]
 for feature in card["features"]:
  cells=[f"{round(100*card['horizons'][k]['featurePresent'][feature]/n,1)}%"
         for k,_ in HORIZONS]
  lines.append("| "+feature+" | "+" | ".join(cells)+" |")
 lines+=["","**What is still open:** original airline schedule version, aircraft",
 "assignment as actually known at prediction cutoff, original FAA/TAF",
 "receiver/durable clocks and commercial source rights, enough seasons and",
 "airports to establish transportability, and independent label-based",
 "training/calibration/test results for actual cancellation and >=60-min delay.",
 ""]
 return "\n".join(lines)

def main():
 p=argparse.ArgumentParser()
 p.add_argument("--source",type=Path,required=True)
 p.add_argument("--out-md",type=Path,required=True)
 p.add_argument("--out-json",type=Path,required=True)
 a=p.parse_args()
 for target in (a.out_md,a.out_json):
  check(target.parent.is_dir() and not target.exists() and ".." not in target.parts,
        "Only brand new aggregate-only output files")
 card=audit(json.loads(a.source.read_text()))
 a.out_md.write_text(as_markdown(card))
 a.out_json.write_text(json.dumps(card,indent=2)+"\n")
 print("REAL_PUBLIC_BTS_FAA_TAF_FEATURE_MISSINGNESS_CARD_PASS",
       json.dumps({"scheduleRows":card["completeApril1To7ThreeAirportScheduleReportRows"],
        "originalFeatureColumns":len(card["features"]),
        "customerReady":False,"trainedOrGraded":False}))
if __name__=="__main__":main()
