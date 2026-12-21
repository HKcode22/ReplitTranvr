import unittest,math
from datetime import datetime,timezone
from pilot_six_hub_methistory import HUBS,MONTHS,HORIZONS,COLUMNS,source_local_to_utc,weather_features,original_station
from metar_history_study import parse_observations
HEADER=b'station,valid,tmpf,dwpf,sknt,vsby,gust\n'
class SixHubWeatherSourceTests(unittest.TestCase):
 def test_six_new_and_original_airport_timezones_and_dst(self):
  self.assertEqual(len(HUBS),6)
  self.assertEqual(len(MONTHS),10)
  self.assertEqual(len(COLUMNS),18)
  self.assertEqual(HORIZONS,(360,120))
  self.assertEqual(source_local_to_utc('2026-04-01','1500','LAX'),
   datetime(2026,4,1,22,tzinfo=timezone.utc))
  self.assertEqual(source_local_to_utc('2026-04-01','1500','DFW'),
   datetime(2026,4,1,20,tzinfo=timezone.utc))
  self.assertEqual(source_local_to_utc('2026-04-01','1500','DEN'),
   datetime(2026,4,1,21,tzinfo=timezone.utc))
  self.assertIsNone(source_local_to_utc('2026-11-01','0130','LAX'))
  with self.assertRaisesRegex(ValueError,'Only six'):
   source_local_to_utc('2026-04-01','1500','FAKE')
  with self.assertRaisesRegex(ValueError,'Unknown original'):
   original_station('2026-11','LAX')
 def test_horizon_difference_never_uses_future_weather_and_missing_is_nan(self):
  source=HEADER+b'LAX,2026-04-01 14:00,50,40,8,10,M\n'+(
   b'LAX,2026-04-01 18:00,52,41,12,5,20\n')+(
   b'LAX,2026-04-01 19:05,90,60,99,0.2,70\n')
  index,stats=parse_observations(source,'LAX')
  scheduled=datetime(2026,4,1,22,tzinfo=timezone.utc)
  x,reason=weather_features(index,scheduled,360)
  self.assertEqual(reason,'MATCHED_ARCHIVE_OBSERVATION_PROXY')
  self.assertEqual(x[list(COLUMNS).index('wx_sknt')],8)
  y,reason=weather_features(index,scheduled,120)
  self.assertEqual(reason,'MATCHED_ARCHIVE_OBSERVATION_PROXY')
  self.assertEqual(y[list(COLUMNS).index('wx_sknt')],12)
  self.assertEqual(y[list(COLUMNS).index('wx_visibility_under_1mi')],0)
  self.assertTrue(math.isnan(y[list(COLUMNS).index('wx_gust_excess')]) is False)
  z,reason=weather_features(index,None,360)
  self.assertEqual(len(z),18)
  self.assertTrue(all(math.isnan(v) for v in z))
  self.assertEqual(reason,'INVALID_OR_AMBIGUOUS_LOCAL_SCHEDULE')
 def test_explicit_cancellation_delay_outcome_never_in_weather_feature_signature(self):
  self.assertEqual(len(COLUMNS),len(set(COLUMNS)))
  self.assertFalse(any('cancel' in k or 'delay' in k or 'actual_departure' in k
   for k in COLUMNS))
if __name__=='__main__':unittest.main()
