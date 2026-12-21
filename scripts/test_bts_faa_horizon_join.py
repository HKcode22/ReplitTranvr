import hashlib
import json
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
import pandas as pd
from bts_faa_horizon_join import event_state,plan_state,prepare,audit,HORIZONS

T=lambda s:datetime.fromisoformat(s.replace("Z","+00:00"))

class HistoricalFAAFeatureCoverageTests(unittest.TestCase):
  def test_missing_program_bounds_never_turned_into_3_hour_live_flag(self):
    t=T("2026-04-01T22:00:00Z")
    row=[(T("2026-04-01T18:00:00Z"),"on",None,None)]
    self.assertEqual(event_state(row,t,t),
                     "UNKNOWN_ORIGINAL_PROGRAM_BOUNDS")
    explicit=[(T("2026-04-01T18:00:00Z"),"on",
               T("2026-04-01T21:00:00Z"),T("2026-04-01T23:00:00Z"))]
    self.assertEqual(event_state(explicit,t,t),
                     "SIGNED_ACTIVE_EXPLICIT_ORIGINAL_BOUNDS_PROXY_ONLY")
    self.assertEqual(event_state(explicit,t,T("2026-04-02T02:00:00Z")),
                     "SIGNED_PROGRAM_NOT_APPLICABLE_AT_DEPARTURE")
    cancel=explicit+[(T("2026-04-01T21:30:00Z"),"cnx",None,None)]
    self.assertEqual(event_state(cancel,t,t),"LATEST_SIGNED_CANCELLATION_ADVISORY")
    proposed=[(T("2026-04-01T18:00:00Z"),"prop",
               T("2026-04-01T21:00:00Z"),T("2026-04-01T23:00:00Z"))]
    self.assertEqual(event_state(proposed,t,t),"PROPOSED_NOT_CONFIRMED_ACTIVE")
  def test_same_minute_original_faa_contradiction_refused_instead_of_parquet_order(self):
    cutoff=T("2026-04-01T20:00:00Z")
    depart=T("2026-04-01T22:00:00Z")
    on=(T("2026-04-01T19:00:00Z"),"on",
        T("2026-04-01T21:00:00Z"),T("2026-04-01T23:00:00Z"))
    cancel=(T("2026-04-01T19:00:00Z"),"cnx",None,None)
    conflict="CONFLICTING_LATEST_SIGNED_ADVISORIES"
    self.assertEqual(event_state([on,cancel],cutoff,depart),conflict)
    self.assertEqual(event_state([cancel,on],cutoff,depart),conflict)
    self.assertEqual(event_state([on,on],cutoff,depart),
                     "SIGNED_ACTIVE_EXPLICIT_ORIGINAL_BOUNDS_PROXY_ONLY")
    future_cancel=(T("2026-04-01T21:00:00Z"),"cnx",None,None)
    self.assertEqual(event_state([on,future_cancel],cutoff,depart),
                     "SIGNED_ACTIVE_EXPLICIT_ORIGINAL_BOUNDS_PROXY_ONLY")
    earlier=(T("2026-04-01T18:00:00Z"),"cnx",None,None)
    self.assertEqual(event_state([earlier,on],cutoff,depart),
                     "SIGNED_ACTIVE_EXPLICIT_ORIGINAL_BOUNDS_PROXY_ONLY")

  def test_future_advisory_or_unknown_archive_not_false_no_restriction(self):
    future=[(T("2026-04-01T23:00:00Z"),"on",
             T("2026-04-01T22:00:00Z"),T("2026-04-01T23:30:00Z"))]
    self.assertEqual(event_state(future,T("2026-04-01T22:00:00Z"),T("2026-04-01T22:40:00Z")),
                     "NO_RECORDED_SIGNED_ADVISORY_IN_36H")
    self.assertEqual(plan_state({},[], "ORD",T("2026-04-01T22:00:00Z")),
                     "NO_PUBLISHED_PLAN_IN_18H_PROXY")
  def test_one_flight_four_horizon_actual_schema_aggregation_no_outcomes(self):
    events=pd.DataFrame([
      dict(apt="ORD",fam="GS",kind="on",
        sig="2026-04-01T14:00:00Z",start="2026-04-01T20:00:00Z",end="2026-04-02T00:00:00Z"),
      dict(apt="ORD",fam="GDP",kind="on",
        sig="2026-04-01T15:00:00Z",start=None,end=None),
      dict(apt="STL",fam="GDP",kind="cnx",
        sig="2026-04-01T17:00:00Z",start=None,end=None),
      dict(apt="ATL",fam="ARR",kind="prop",
        sig="2026-04-01T17:00:00Z",start="2026-04-01T21:00:00Z",end="2026-04-01T23:00:00Z"),
      dict(apt="ATL",fam="ARR",kind="on",
        sig="2026-04-01T17:00:00Z",start="2026-04-01T21:00:00Z",end="2026-04-01T23:00:00Z"),
    ])
    plans=pd.DataFrame([
      dict(apt="ORD",sig="2026-04-01T12:00:00Z",lvl=2),
      dict(apt="STL",sig="2026-04-01T12:00:00Z",lvl=1),
    ])
    groups,pgroup,times,invalid=prepare(events,plans)
    self.assertFalse(invalid)
    self.assertEqual(event_state(groups[("ORD","GDP")],T("2026-04-01T19:00:00Z"),
                                 T("2026-04-01T22:00:00Z")),"UNKNOWN_ORIGINAL_PROGRAM_BOUNDS")
    self.assertEqual(plan_state(pgroup,times,"ORD",T("2026-04-01T16:00:00Z")),
                     "PLAN_NAMES_AIRPORT")
    with tempfile.TemporaryDirectory() as temp:
      path=Path(temp)
      schedule=path/"schedule.jsonl";manifest=path/"manifest.json"
      # Use 12 safe source-proxy rows. Sample source is FINAL-PUBLISHED not true original schedule.
      content="".join(json.dumps({"flightDate":"2026-04-01","origin":airport,
            "scheduledLocalMinute":900})+"\n" for airport in ("STL","ORD","ATL") for _ in range(4))
      schedule.write_text(content)
      details={"schema":"travnr-pilot-bts-taf-schedule-proxy-export-v1",
               "status":"FINAL_PUBLISHED_BTS_SCHEDULE_PROXY_NOT_AUTHENTIC_ISSUE_TIME",
               "selectedDays":["2026-04-01","2026-04-02"],
               "sourceScheduleIssueTimeProven":False,
               "sourceArchiveTailOrOutcomeExported":False,
               "flightIdentifiersExported":False,
               "customerReady":False,
               "selectionBeforeOutcomeInspection":True,
               "sourceRowsParsed":12,
               "selectedTwoDayThreeAirportRows":12,
               "byAirport":{"STL":4,"ORD":4,"ATL":4},
               "dataSha256":hashlib.sha256(content.encode()).hexdigest(),
               "originalSourceSha256":"a"*64}
      manifest.write_text(json.dumps(details))
      ev=path/"faa_events.parquet"; pl=path/"faa_plans.parquet"
      events.to_parquet(ev);plans.to_parquet(pl)
      r=audit(schedule,manifest,ev,pl)
      self.assertEqual(r["chosenSampleRows"],12)
      self.assertEqual(set(r["horizons"]),{"1440","360","120","90"})
      self.assertTrue(all(sum(h["programStates"].values())==48 for h in r["horizons"].values()))
      self.assertTrue(all(sum(h["planStates"].values())==12 for h in r["horizons"].values()))
      self.assertFalse(r["sourceCommercialUseRightsVerified"])
      self.assertFalse(r["modelTrainingPerformed"])
      self.assertFalse(r["customerReady"])
      self.assertTrue(r["unknownBoundsNeverImputedAsRealThreeHourFAAProgram"])
      self.assertTrue(r["sameMinuteConflictingFAAAdvisoryStateIsUnknown"])
      self.assertEqual(r["horizons"]["90"]["airport"]["ATL"]["anyConflictingLatestSignedAdvisories"],4)
      self.assertEqual(r["horizons"]["90"]["airport"]["ATL"]["anyUnknownOriginalProgramBounds"],0)
      self.assertEqual(r["horizons"]["90"]["programStates"]["ARR:CONFLICTING_LATEST_SIGNED_ADVISORIES"],4)
  def test_unsafe_postflight_fields_and_wrong_digest_rejected(self):
    with tempfile.TemporaryDirectory() as temp:
      path=Path(temp);schedule=path/"proxy";meta=path/"meta"
      schedule.write_text(json.dumps({"flightDate":"2026-04-01","origin":"STL",
                        "scheduledLocalMinute":100,"Cancelled":1})+"\n")
      meta.write_text(json.dumps({"schema":"travnr-pilot-bts-taf-schedule-proxy-export-v1",
          "status":"FINAL_PUBLISHED_BTS_SCHEDULE_PROXY_NOT_AUTHENTIC_ISSUE_TIME",
          "selectedDays":["2026-04-01","2026-04-02"],
          "sourceScheduleIssueTimeProven":False,"sourceArchiveTailOrOutcomeExported":False,
          "flightIdentifiersExported":False,"customerReady":False,
          "selectionBeforeOutcomeInspection":True,
          "dataSha256":"a"*64}))
      with self.assertRaisesRegex(ValueError,"Schedule proxy digest"):
        audit(schedule,meta,path/"missing-events",path/"missing-plans")

if __name__=="__main__":unittest.main()
