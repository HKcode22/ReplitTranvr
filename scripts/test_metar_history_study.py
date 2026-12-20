import unittest
from datetime import datetime,timezone
from metar_history_study import parse_observations,select_observation
HEADER=b'station,valid,tmpf,dwpf,sknt,vsby,gust\n'
class MetarTests(unittest.TestCase):
    def test_pre_cutoff_only_and_missing_not_zero(self):
        d=HEADER+b'STL,2026-04-01 15:30,40,30,10,8,M\nSTL,2026-04-01 16:45,80,60,99,2,30\n'
        idx,stats=parse_observations(d,'STL')
        pred,status=select_observation(idx,datetime(2026,4,1,23,tzinfo=timezone.utc))
        self.assertEqual(status,'MATCHED_ARCHIVE_OBSERVATION_PROXY')
        self.assertEqual(pred['sknt'],10);self.assertIsNone(pred['gust'])
        self.assertEqual(pred['age_minutes'],60)
    def test_ambiguous_latest_never_falls_back(self):
        d=HEADER+b'STL,2026-04-01 15:30,40,30,10,8,M\nSTL,2026-04-01 16:00,80,60,99,2,30\nSTL,2026-04-01 16:00,81,60,99,2,30\n'
        idx,stats=parse_observations(d,'STL')
        self.assertEqual(stats['ambiguousTimestamps'],1)
        self.assertEqual(select_observation(idx,datetime(2026,4,1,23,tzinfo=timezone.utc)),(None,'AMBIGUOUS_LATEST_OBSERVATION'))
    def test_stale_and_bad_source(self):
        idx,_=parse_observations(HEADER+b'STL,2026-04-01 10:00,40,30,10,8,M\n','STL')
        self.assertEqual(select_observation(idx,datetime(2026,4,1,23,tzinfo=timezone.utc)),(None,'STALE_OBSERVATION'))
        with self.assertRaises(ValueError):parse_observations(HEADER+b'ORD,2026-04-01 15:30,40,30,10,8,M\n','STL')
if __name__=='__main__':unittest.main()
