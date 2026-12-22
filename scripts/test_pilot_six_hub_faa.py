import unittest,math
import pandas as pd
from datetime import datetime,timezone
from pilot_six_hub_faa import FEATURES,HORIZONS,signed_airport_features,original_faa_index
class SixHubFaaResearchTests(unittest.TestCase):
 def originals(self,*,raw=False):
  ev=pd.DataFrame([
   dict(apt='LAX',fam='GS',kind='on',sig='2026-04-01T15:00:00Z',
    start='2026-04-01T10:00:00Z',end='2026-04-01T23:00:00Z',
    avg=20,mx=35,staff=0,wx=1,vol=0),
   dict(apt='LAX',fam='GS',kind='cnx',sig='2026-04-01T19:45:00Z',
    start='2026-04-01T10:00:00Z',end='2026-04-01T23:00:00Z',
    avg=20,mx=35,staff=0,wx=1,vol=0),
   dict(apt='LAX',fam='GDP',kind='on',sig='2026-04-01T20:05:00Z',
    start='2026-04-01T14:00:00Z',end='2026-04-02T03:00:00Z',
    avg=55,mx=75,staff=0,wx=1,vol=0)])
  plan=pd.DataFrame([dict(sig='2026-04-01T17:00:00Z',apt='LAX',lvl=2,after=1800)])
  return (ev,plan) if raw else original_faa_index(ev,plan)[0]
 def test_pre_cutoff_notice_and_proposed_or_future_missing(self):
  index=self.originals()
  schedule=datetime(2026,4,1,22,tzinfo=timezone.utc)
  a,signed=signed_airport_features(index,'LAX',schedule,360)
  self.assertEqual(len(a),12)
  self.assertEqual(a[FEATURES.index('faa_active_valid_gs_proxy')],1.)
  b,signed=signed_airport_features(index,'LAX',schedule,120)
  self.assertEqual(b[FEATURES.index('faa_active_valid_gs_proxy')],1.)
  self.assertTrue(math.isnan(b[FEATURES.index('faa_active_valid_gdp_proxy')]))
  # Flight at 22UTC: T2 minus 30min ->19:30. 19:45 cancellation
  # and 20:05 GDP must not be admitted to T2 feature inputs.
  self.assertEqual(b[FEATURES.index('faa_signed_all_events24')],1.)
  self.assertEqual(b[FEATURES.index('faa_latest_signed_plan_level')],2.)
  self.assertEqual(HORIZONS,(360,120))
 def test_missing_original_faa_is_unknown_not_no_faa(self):
  index=self.originals()
  unknown,s=signed_airport_features(index,'LAX',
    datetime(2026,3,1,22,tzinfo=timezone.utc),120)
  self.assertTrue(math.isnan(unknown[FEATURES.index('faa_active_valid_gs_proxy')]))
  self.assertEqual(s,'NO_RECENT_ARCHIVED_NOTICE_UNKNOWN_RESTRICTIONS')
  with self.assertRaisesRegex(ValueError,'Unknown source'):
   signed_airport_features(index,'FAKE',datetime(2026,3,1,22,tzinfo=timezone.utc),120)

 def test_missing_original_validity_end_is_unknown_not_a_fake_date(self):
  ev=pd.DataFrame([
   dict(apt='LAX',fam='GS',kind='on',sig='2026-04-01T15:00:00Z',
    start='2026-04-01T10:00:00Z',end=None,
    avg=30,mx=50,staff=0,wx=0,vol=0)])
  pl=pd.DataFrame([dict(apt='LAX',sig='2026-04-01T12:00:00Z',lvl=1,after=0)])
  index,census=original_faa_index(ev,pl)
  values,status=signed_airport_features(index,'LAX',
    datetime(2026,4,1,22,tzinfo=timezone.utc),360)
  self.assertEqual(status,'SIGNED_ARCHIVE_NOTICE_WITHIN_24H')
  self.assertEqual(values[FEATURES.index('faa_signed_gs24')],1.)
  self.assertTrue(math.isnan(values[FEATURES.index('faa_active_valid_gs_proxy')]))
  self.assertTrue(math.isnan(values[FEATURES.index('faa_latest_valid_avg_delay_minutes')]))
  # A missing interval cannot justify an active stop nor an observed no-stop.
 def test_aware_source_clock_only(self):
  from pilot_six_hub_faa import epoch
  self.assertIsNone(epoch(pd.NaT))
  self.assertIsNone(epoch(None))
  self.assertEqual(epoch(pd.Timestamp('2026-04-01T15:00:00Z')),
   datetime(2026,4,1,15,tzinfo=timezone.utc).timestamp())
  with self.assertRaisesRegex(ValueError,'tz-aware'):
   epoch(datetime(2026,4,1,15))
 def test_original_same_minute_conflicting_airport_actions_are_unknown(self):
  ev,pl=self.originals(raw=True)
  ev=pd.concat([ev,pd.DataFrame([dict(
   apt='LAX',fam='GS',kind='cnx',sig='2026-04-01T15:00:00Z',
   start='2026-04-01T10:00:00Z',end='2026-04-01T23:00:00Z',
   avg=20,mx=35,staff=0,wx=1,vol=0)])],ignore_index=True)
  original,census=original_faa_index(ev,pl)
  self.assertEqual(census['originalSignedMinuteConflictingGroups'],1)
  self.assertEqual(census['originalSignedMinuteConflictingSixHubGroups'],1)
  for horizon in (360,120):
   vals,status=signed_airport_features(original,'LAX',
    datetime(2026,4,1,22,tzinfo=timezone.utc),horizon)
   self.assertEqual(status,'AMBIGUOUS_FAA_SIGNATURE_MINUTE_QUARANTINED')
   self.assertTrue(all(math.isnan(v) for v in vals))
  before,status=signed_airport_features(original,'LAX',
   datetime(2026,4,1,15,tzinfo=timezone.utc),360)
  self.assertEqual(status,'NO_RECENT_ARCHIVED_NOTICE_UNKNOWN_RESTRICTIONS')
 def test_original_exact_repeated_event_is_not_a_second_signed_notice(self):
  ev,pl=self.originals(raw=True)
  repeated=pd.concat([ev,ev.iloc[[0]]],ignore_index=True)
  idx,census=original_faa_index(repeated,pl)
  self.assertEqual(census['originalSignedMinuteConflictingGroups'],0)
  self.assertEqual(census['originalSourceRowsExcludedOrDeduplicated'],1)
  vals,status=signed_airport_features(idx,'LAX',
   datetime(2026,4,1,22,tzinfo=timezone.utc),360)
  self.assertEqual(vals[FEATURES.index('faa_signed_all_events24')],1.)
  self.assertEqual(vals[FEATURES.index('faa_active_valid_gs_proxy')],1.)
 def test_source_census_includes_two_dicts_and_extra_integer_audit_metadata(self):
  ev,pl=self.originals(raw=True)
  _,counts=original_faa_index(ev,pl)
  self.assertIsInstance(counts['events'],dict)
  self.assertIsInstance(counts['plans'],dict)
  self.assertIsInstance(counts['originalSignedMinuteConflictingGroups'],int)
  self.assertEqual(set(k for k,v in counts.items() if isinstance(v,dict)),{'events','plans'})
if __name__=='__main__':unittest.main()
