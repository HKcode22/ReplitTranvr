import unittest
from probe_iem_taf_archive import inspect
class Probe(unittest.TestCase):
 def test_bounded_original_and_schema(self):
  r=inspect(b'station,issued,raw_text\nSTL,2026-04-01T01:00Z,TAF KSTL\n')
  self.assertEqual(r['rows'],1)
  self.assertFalse(r['forecastSegmentQualified'])
  self.assertFalse(r['licenseApprovedForCommercialUse'])
  self.assertFalse(r['customerReady'])
 def test_fail_closed(self):
  for raw in (b'',b'<html>error</html>',b'station,station\nSTL,STL\n',
   b'x,y\n1,2,3\n',b'x,y\n'):
   with self.assertRaises(ValueError):inspect(raw)
if __name__=='__main__':unittest.main()
