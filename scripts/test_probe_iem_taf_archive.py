import unittest
from probe_iem_taf_archive import inspect,WINDOW_START,WINDOW_END
from datetime import datetime,timedelta,timezone
from zoneinfo import ZoneInfo
class Probe(unittest.TestCase):
 def test_bounded_original_and_schema(self):
  r=inspect(b'station,issued,raw_text\nSTL,2026-04-01T01:00Z,TAF KSTL\n')
  self.assertEqual(r['rows'],1)
  self.assertFalse(r['forecastSegmentQualified'])
  self.assertFalse(r['licenseApprovedForCommercialUse'])
  self.assertFalse(r['customerReady'])
 def test_public_original_window_covers_previous_day_t24_cutoffs(self):
  parse=lambda value:datetime.strptime(value,'%Y-%m-%dT%H:%MZ').replace(tzinfo=timezone.utc)
  earliest=datetime(2026,4,1,0,0,tzinfo=ZoneInfo('America/New_York')).astimezone(timezone.utc)
  self.assertLessEqual(parse(WINDOW_START),earliest-timedelta(hours=24,minutes=30))
  self.assertGreaterEqual(parse(WINDOW_END),datetime(2026,4,3,4,tzinfo=timezone.utc))
 def test_fail_closed(self):
  for raw in (b'',b'<html>error</html>',b'station,station\nSTL,STL\n',
   b'x,y\n1,2,3\n',b'x,y\n'):
   with self.assertRaises(ValueError):inspect(raw)
if __name__=='__main__':unittest.main()
