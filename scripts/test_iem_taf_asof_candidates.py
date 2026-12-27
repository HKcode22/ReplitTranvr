import unittest
from datetime import datetime,timezone
from iem_taf_asof_candidates import archive,select,report,index_archive_issues
HEADER='station,valid,fx_valid,raw,is_tempo,fx_valid_end,sknt,drct,gust,visibility,presentwx,skyc,skyl,ws_level,ws_drct,ws_sknt,product_id,ftype,is_amendment\n'
def row(issue,start,kind='Forecast',pid=None,end='',wind='6.0',sky="['BKN']",height='[1000]'):
 pid=pid or issue.replace('-','').replace(' ','').replace(':','')+'-KL-TAF'
 items=['KSTL',issue,start,'FM test','False',end,wind,'120','0','6.01','[]',sky,height,'','','',pid,kind,'False']
 return ','.join(['"'+x.replace('"','""')+'"' for x in items])+'\n'
def data(rows):return (HEADER+rows).encode()
class TAFTests(unittest.TestCase):
 def test_latest_issue_controls_four_horizons_without_later_leakage(self):
  early='2026-03-31 21:00';mid='2026-04-01 15:00';late='2026-04-01 20:00'
  records= row(early,early,'Observation')+row(early,'2026-04-02 08:00')+row(mid,mid,'Observation')+row(mid,'2026-04-02 08:00')+row(late,late,'Observation')+row(late,'2026-04-02 08:00')
  g,s=archive(data(records))
  depart=datetime(2026,4,1,23,tzinfo=timezone.utc)
  samples=[select(g,'KSTL',depart,h) for h in (1440,360,120,90)]
  self.assertTrue(all(x['status']=='HISTORICAL_ISSUE_TIME_AND_SEGMENT_PROXY_ONLY' for x in samples))
  self.assertEqual([x['selectedIssuanceUtc'][11:16] for x in samples],['21:00','15:00','20:00','20:00'])
  self.assertTrue(all(not x['sourceReceiptProven'] for x in samples))
 def test_later_overlay_and_last_forecast_abstain(self):
  t='2026-04-01 15:00'
  rows=row(t,t,'Observation')+row(t,'2026-04-01 22:00')
  p=t.replace('-','').replace(' ','').replace(':','')+'-KL-TAF'
  overlay=row(t,'2026-04-01 21:00','Temporary',p,'2026-04-02 01:00')
  depart=datetime(2026,4,1,23,tzinfo=timezone.utc)
  g,_=archive(data(rows+overlay))
  self.assertEqual(select(g,'KSTL',depart,360)['status'],'ACTIVE_TEMPORARY_OR_PROBABILITY_OVERLAY_UNRESOLVED')
  g,_=archive(data(rows))
  self.assertEqual(select(g,'KSTL',depart,360)['status'],'NO_EXPLICIT_SEGMENT_END_NO_BACKFILL')
 def test_indexed_weather_lookup_matches_original_all_horizons_and_source_conflicts(self):
  A='2026-03-30 12:00';B='2026-03-31 12:00';C='2026-04-01 15:00'
  rec=(row(A,A,end='2026-04-02 00:00')+
       row(B,B,end='2026-04-02 00:00')+
       row(C,C,end='2026-04-02 00:00'))
  groups,_=archive(data(rec));index=index_archive_issues(groups)
  self.assertIn('KSTL',index)
  departures=[
   datetime(2026,3,31,9,tzinfo=timezone.utc),
   datetime(2026,4,1,9,tzinfo=timezone.utc),
   datetime(2026,4,1,23,tzinfo=timezone.utc),
   datetime(2026,4,2,6,tzinfo=timezone.utc),
  ]
  for dep in departures:
   for H in (1440,360,120,90):
    self.assertEqual(select(groups,'KSTL',dep,H),
      select(groups,'KSTL',dep,H,issued_index=index))
    self.assertEqual(select(groups,'KORD',dep,H),
      select(groups,'KORD',dep,H,issued_index=index))
  # Two genuine archived products at one issuance share the latest clock;
  # index MUST refuse both, not select one arbitrarily.
  conflict=row(C,C,pid='202604011500-OTHER-TAF',end='2026-04-02 00:00')
  with_conflict,_=archive(data(rec+conflict))
  both=index_archive_issues(with_conflict)
  dep=datetime(2026,4,1,23,tzinfo=timezone.utc)
  for H in (120,90):
   actual=select(with_conflict,'KSTL',dep,H,issued_index=both)
   self.assertEqual(actual['status'],'CONFLICTING_LATEST_PRODUCT')
   self.assertEqual(actual,select(with_conflict,'KSTL',dep,H))
  # An overlay on the selected issued product remains UNKNOWN, not clear sky.
  p='202604011500-KL-TAF'
  overlay=row(C,'2026-04-01 21:00','Temporary',p,
              end='2026-04-02 00:00')
  overlay_groups,_=archive(data(rec+overlay))
  self.assertEqual(select(overlay_groups,'KSTL',dep,120,issued_index=index_archive_issues(overlay_groups)),
                   select(overlay_groups,'KSTL',dep,120))
  self.assertEqual(select(overlay_groups,'KSTL',dep,120)['status'],
                   'ACTIVE_TEMPORARY_OR_PROBABILITY_OVERLAY_UNRESOLVED')

 def test_unbounded_temporary_or_probability_overlays_fail_closed(self):
  issue='2026-04-01 15:00'
  dep=datetime(2026,4,1,23,tzinfo=timezone.utc)
  # Without the overlay, an explicitly bounded prevailing forecast is usable.
  prev=row(issue,'2026-04-01 15:00',end='2026-04-02 05:00')
  base,_=archive(data(prev))
  self.assertEqual(select(base,'KSTL',dep,360)['status'],
                   'HISTORICAL_ISSUE_TIME_AND_SEGMENT_PROXY_ONLY')
  pid='202604011500-KL-TAF'
  for kind in ('Temporary','Probability 30'):
   original,_=archive(data(prev+row(issue,'2026-04-01 22:00',
                                     kind,pid,end='')))
   idx=index_archive_issues(original)
   for selector in (select(original,'KSTL',dep,360),
                    select(original,'KSTL',dep,360,issued_index=idx)):
    self.assertEqual(selector['status'],
                     'UNBOUNDED_TEMPORARY_OR_PROBABILITY_OVERLAY_UNRESOLVED')
    self.assertEqual(selector['overlayKinds'],[kind])
    self.assertFalse(selector['sourceReceiptProven'])
  # When an uncertain overlay starts after the target time it cannot be active.
  future,_=archive(data(prev+row(issue,'2026-04-02 02:00',
                                  'Temporary',pid,end='')))
  self.assertEqual(select(future,'KSTL',dep,360)['status'],
                   'HISTORICAL_ISSUE_TIME_AND_SEGMENT_PROXY_ONLY')

 def test_unknown_columns_and_outside_source_are_rejected(self):
  with self.assertRaises(ValueError):archive(data('').replace(b'product_id',b'PASSENGER_ID'))
  with self.assertRaises(ValueError):select({},'KSTL',datetime(2026,4,1,23,tzinfo=timezone.utc),105)
if __name__=='__main__':unittest.main()
