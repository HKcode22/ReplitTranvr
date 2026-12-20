import unittest
from datetime import datetime,timezone
from metar_history_study import parse_observations,select_observation,recent_trends,proxy_cutoff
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
    def test_trends_never_read_later_observations_or_impute_missing(self):
        d=HEADER+b'STL,2026-04-01 13:00,99,30,99,1,90\nSTL,2026-04-01 14:00,40,30,10,8,M\nSTL,2026-04-01 16:00,45,31,20,5,M\nSTL,2026-04-01 16:31,90,60,99,1,90\n'
        idx,_=parse_observations(d,'STL')
        x=recent_trends(idx,datetime(2026,4,1,23,tzinfo=timezone.utc))
        self.assertEqual(x['obs_count'],2)
        self.assertEqual(x['max_wind'],20);self.assertEqual(x['min_visibility'],5)
        self.assertEqual(x['temp_change'],5);self.assertEqual(x['visibility_change'],-3)
        self.assertIsNone(x['max_gust']);self.assertEqual(x['span_minutes'],120)
    def test_trends_abstain_on_conflicting_latest(self):
        d=HEADER+b'STL,2026-04-01 15:30,40,30,10,8,M\nSTL,2026-04-01 16:00,80,60,99,2,30\nSTL,2026-04-01 16:00,81,60,99,2,30\n'
        idx,_=parse_observations(d,'STL')
        self.assertIsNone(recent_trends(idx,datetime(2026,4,1,23,tzinfo=timezone.utc)))
    def test_four_distinct_horizon_cutoffs_and_later_observation_exclusion(self):
        d=HEADER+b'STL,2026-03-31 22:00,10,5,1,8,M\nSTL,2026-04-01 16:00,40,30,2,8,M\nSTL,2026-04-01 20:00,50,30,3,8,M\nSTL,2026-04-01 21:00,60,30,4,8,M\nSTL,2026-04-01 21:01,90,60,99,2,30\n'
        idx,_=parse_observations(d,'STL')
        scheduled=datetime(2026,4,1,23,tzinfo=timezone.utc)
        self.assertEqual([select_observation(idx,scheduled,h)[0]['sknt'] for h in (1440,360,120,90)],[1,2,3,4])
        for h in (1440,360,120,90):
            self.assertLessEqual(recent_trends(idx,scheduled,h)['max_wind'],4)
        with self.assertRaises(ValueError):proxy_cutoff(scheduled,105)
        with self.assertRaises(ValueError):proxy_cutoff(datetime(2026,4,1,23),90)
if __name__=='__main__':unittest.main()
