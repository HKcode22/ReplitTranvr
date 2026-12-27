import csv,hashlib,io,json,tempfile,unittest
from pathlib import Path
import pandas as pd
from pilot_weekly_aviation_source_census import evaluate
from probe_iem_taf_week import verify_archive
from iem_taf_asof_candidates import FIELDS

def synthetic_taf():
 buffer=io.StringIO();writer=csv.DictWriter(buffer,fieldnames=FIELDS)
 writer.writeheader()
 for apt in ("KSTL","KORD","KATL"):
  row=dict.fromkeys(FIELDS,"")
  row.update(station=apt,valid="2026-03-31 12:00",
   fx_valid="2026-03-31 12:00",fx_valid_end="2026-04-02 12:00",
   raw="FM test",is_tempo="False",sknt="12.0",drct="120",gust="0",
   visibility="6.0",presentwx="[]",skyc="['BKN']",skyl="[1500]",
   product_id="202603311200-"+apt+"-TAF",
   ftype="Forecast",is_amendment="False")
  writer.writerow(row)
 return buffer.getvalue().encode()

class SevenDayTrueSourceCohortContractTests(unittest.TestCase):
 def setUp(self):
  self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
  self.root=Path(self.temp.name)
  self.schedule=self.root/"private-schedules.jsonl"
  self.manifest=self.root/"manifest.json"
  self.events=self.root/"faa-events.parquet";self.plans=self.root/"faa-plans.parquet"
  rows=[dict(flightDate=f"2026-04-{day:02d}",origin=apt,
          scheduledLocalMinute=570) for day in range(1,8)
        for apt in ("STL","ORD","ATL") for _ in range(5)]
  text="".join(json.dumps(r)+"\n" for r in rows)
  self.schedule.write_text(text)
  byDate={f"2026-04-{day:02d}":15 for day in range(1,8)}
  self.meta={
   "schema":"travnr-pilot-bts-2026-apr-seven-service-day-source-proxy-v1",
   "status":"ENTIRE_SOURCE_MONTH_STREAMED_NO_OUTCOME_OR_IDENTITY_EXPORTED",
   "selectedDateWindowUtcLabels":["2026-04-01","2026-04-07"],
   "selectedOriginAirports":["STL","ORD","ATL"],
   "didNotLimitRowsTo120kSample":True,
   "noFlightIdentityCarrierTailOutcomesOrTravelerField":True,
   "finalPublishedBtsScheduleIsNotTrueAirlineIssueTime":True,
   "actualOriginalAirlineScheduleAvailabilityProven":False,
   "customerReady":False,
   "privateSelectedProxySha256":hashlib.sha256(text.encode()).hexdigest(),
   "eligibleThreeAirportSevenServiceDaySchedules":105,
   "eligibleByAirport":{"STL":35,"ORD":35,"ATL":35},
   "eligibleByServiceDate":byDate,
   "excludedSelectedAirportRowsByReason":{},
   "originalBtsCsvSha256":"a"*64,
   "originalSourceCsvRowsRead":700000}
  self.manifest.write_text(json.dumps(self.meta))
  E=pd.DataFrame([dict(apt="ORD",fam="GDP",kind="on",
   sig="2026-04-01T10:00:00Z",start="2026-04-01T11:00:00Z",
   end="2026-04-02T12:00:00Z"),
   dict(apt="ORD",fam="GS",kind="on",sig="2026-04-01T11:00:00Z",
   start=None,end=None)])
  P=pd.DataFrame([dict(sig="2026-04-01T08:00:00Z",apt="ORD",lvl=1)])
  E.to_parquet(self.events);P.to_parquet(self.plans)
 def test_actual_cohort_source_three_way_all_four_times_and_no_labels(self):
  raw=synthetic_taf()
  r=evaluate(self.schedule,self.manifest,raw,self.events,self.plans)
  self.assertEqual(r["finalSourceScheduleProxyPopulation"],105)
  self.assertEqual(r["wholeOriginalBtsMonthRowsRead"],700000)
  self.assertEqual(set(r["horizons"]),{"1440","360","120","90"})
  self.assertEqual(len(r["originalServiceDateCounts"]),7)
  # Five different source rows have the same local airport/date/minute.
  # We must count all source rows but query identical original FAA/TAF
  # issue-time clocks only once for each airport/UTC/horizon.
  self.assertEqual(r["distinctAirportScheduledUtcAndHorizonSourceSelections"],84)
  self.assertEqual(r["reusedSourceSelectionCountNotAdditionalIndependentFlights"],336)
  self.assertEqual(r["originalAirportCounts"],{"STL":35,"ORD":35,"ATL":35})
  self.assertTrue(r["fullOriginalAprilMonthWasStreamedBeforeSelection"])
  self.assertTrue(r["missingOriginalFAAProgramBoundsNeverImputedAsThreeHours"])
  self.assertTrue(r["ambiguousFAAOriginalMinuteNotChosenArbitrarily"])
  self.assertTrue(r["archiveForecastSelectionUsesIndexedLatestIssuePreservingConflicts"])
  self.assertFalse(r["trainingPerformed"])
  self.assertFalse(r["actualFlightOutcomeLabelsRead"])
  self.assertFalse(r["realReceiverDurableOrCommercialSourceRightsVerified"])
  self.assertFalse(r["customerReady"])
  for h,x in r["horizons"].items():
   self.assertEqual(sum(x["sourceIntersections"].values()),105)
   self.assertEqual(sum(x["operationsPlanStates"].values()),105)
   self.assertEqual(sum(x["tafSourceStatuses"].values()),105)
   self.assertEqual(sum(x["faaLatestOriginalByFamily"].values()),420)
   self.assertEqual(sum(x["featureMissingAndPresent"].values())%105,0)
   self.assertEqual(sum(v["rows"] for v in x["byServiceDate"].values()),105)
 def test_four_horizon_private_numerical_feature_rows_are_built_from_same_source_cohort(self):
  import collections
  output=self.root/"private-feature-vectors.jsonl"
  result=evaluate(self.schedule,self.manifest,synthetic_taf(),self.events,self.plans,
                  private_features_out=output)
  meta=result["privateSourceFeatureVectors"]
  self.assertTrue(meta["generated"])
  self.assertEqual(meta["rows"],420)
  self.assertEqual(meta["uniqueOriginalScheduleProxyRows"],105)
  self.assertEqual(meta["numericFeatureColumns"],26)
  self.assertEqual(meta["sha256"],hashlib.sha256(output.read_bytes()).hexdigest())
  self.assertFalse(meta["originalBtsOutcomesOrFlightIdentityIncluded"])
  self.assertFalse(meta["modelTrainedOnTheseRows"])
  count=collections.Counter()
  for text in output.read_text().splitlines():
   row=json.loads(text)
   self.assertEqual(set(row),{"sampleOrdinal","horizonMinutes","features"})
   self.assertEqual(len(row["features"]),26)
   self.assertTrue(all(type(v) in (int,float) or v is None for v in row["features"].values()))
   self.assertNotIn("tail",row)
   self.assertNotIn("Cancelled",row)
   self.assertNotIn("flightDate",row)
   count[row["horizonMinutes"]]+=1
  self.assertEqual(dict(count),{1440:105,360:105,120:105,90:105})
  with self.assertRaisesRegex(ValueError,"must be NEW"):
   evaluate(self.schedule,self.manifest,synthetic_taf(),self.events,self.plans,
            private_features_out=output)

 def test_unexpected_postflight_source_field_is_refused_even_when_hashed(self):
  lines=self.schedule.read_text().splitlines()
  obj=json.loads(lines[0]);obj["Cancelled"]=1
  lines[0]=json.dumps(obj)
  content="\n".join(lines)+"\n"
  self.schedule.write_text(content)
  self.meta["privateSelectedProxySha256"]=hashlib.sha256(content.encode()).hexdigest()
  self.manifest.write_text(json.dumps(self.meta))
  with self.assertRaisesRegex(ValueError,"ONLY 3 schedule keys"):
   evaluate(self.schedule,self.manifest,synthetic_taf(),self.events,self.plans)
 def test_historical_taf_provenance_never_becomes_live_received(self):
  d=verify_archive(synthetic_taf())
  self.assertEqual(d["archiveProductGroups"],3)
  self.assertFalse(d["historicalReceiverOrDurableAtCutoffVerified"])
  self.assertFalse(d["customerReady"])
if __name__=="__main__":unittest.main()
