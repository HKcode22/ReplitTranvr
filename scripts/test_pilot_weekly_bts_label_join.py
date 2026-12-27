import hashlib,json,tempfile,unittest
from pathlib import Path
from pilot_weekly_bts_schedule_cohort import extract
from pilot_weekly_bts_label_join import join,binary,truth
class PrivateBTSLabelAlignmentTests(unittest.TestCase):
 def test_official_bts_decimal_binary_indicators_never_turn_all_unknown(self):
  for v in ("0","0.0","0.00","0.000"," 0.00 "):
   self.assertEqual(binary(v),0)
  for v in ("1","1.0","1.00","1.000"," 1.00 "):
   self.assertEqual(binary(v),1)
  for v in ("","NA","2","-1","nan","inf","0.1"):
   self.assertIsNone(binary(v))
  self.assertEqual(truth({'Cancelled':'1.00','Diverted':'','ArrDel15':'','DepDelay':''}),
    {'cancel':1,'material':1,'dot':1})
  self.assertEqual(truth({'Cancelled':'0.00','Diverted':'0.00','ArrDel15':'0.00','DepDelay':'0.00'}),
    {'cancel':0,'material':0,'dot':0})

 def setUp(self):
  d=tempfile.TemporaryDirectory();self.addCleanup(d.cleanup);self.root=Path(d.name)
  p=self.root;self.bts=p/'bts_2026_04.csv'
  with self.bts.open('w') as f:
   f.write('FlightDate,Origin,CRSDepTime,Cancelled,DepDelay,ArrDel15,Diverted,Reporting_Airline,Dest,Distance,TailNum\n')
   for _ in range(10001):f.write('2026-04-20,SFO,900,0,0,0,0,AA,LAX,300,SECRET_TAIL\n')
   for day in range(1,8):
    for apt in ('STL','ORD','ATL'):
     for i in range(5):
      values=('1,,,','0,65,1,0','0,0,0,0','0,,,','0,-5,0,0')[i]
      f.write(f'2026-04-{day:02d},{apt},930,{values},AA,SEA,900,SECRET_TAIL\n')
  sha=hashlib.sha256(self.bts.read_bytes()).hexdigest()
  self.down=p/'down.json';self.down.write_text(json.dumps({'sources':[{'month':'2026-04','csv_sha256':sha}]}))
  self.sch=p/'schedules.jsonl';self.sm=p/'schedule-manifest.json'
  cohort=extract(self.bts,self.down,self.sch);self.sm.write_text(json.dumps(cohort))
  raw=''.join(json.dumps({'sampleOrdinal':i,'horizonMinutes':h,
      'features':{f'foo_{k}':None for k in range(26)}},separators=(',',':'))+'\n'
      for i in range(105) for h in (1440,360,120,90))
  self.vec=p/'private-vectors.jsonl';self.vec.write_text(raw)
  self.fm=p/'feature-manifest.json';self.fm.write_text(json.dumps({
   'originalBtsMonthSha256':sha,'actualFlightOutcomeLabelsRead':False,
   'btsLocalOnly7dScheduleProxySha256':cohort['privateSelectedProxySha256'],
   'finalSourceScheduleProxyPopulation':105,
   'privateSourceFeatureVectors':{'generated':True,'numericFeatureColumns':26,
      'rows':420,'sha256':hashlib.sha256(raw.encode()).hexdigest()}}))
 def do_join(self):
  return join(self.bts,self.down,self.sch,self.sm,self.vec,self.fm,self.root/'joined.jsonl')
 def test_real_targets_and_exact_ordinal_horizons_without_leaking_tail(self):
  x=self.do_join();self.assertEqual(x['distinctBtsSelectedFlightReportRows'],105)
  self.assertEqual(x['privateFourHorizonRows'],420)
  self.assertEqual(x['targetClassCounts']['cancel']['EVENT'],21)
  self.assertEqual(x['targetClassCounts']['material']['EVENT'],42)
  self.assertEqual(x['targetClassCounts']['material']['UNKNOWN'],21)
  self.assertEqual(x['targetClassCounts']['dot']['UNKNOWN'],21)
  self.assertFalse(x['trainedModel'])
  raw=(self.root/'joined.jsonl').read_text();self.assertNotIn('SECRET_TAIL',raw)
  self.assertEqual(hashlib.sha256(raw.encode()).hexdigest(),x['privateJoinedVectorSha256'])
  rows=[json.loads(l) for l in raw.splitlines()]
  self.assertEqual([a['horizonMinutes'] for a in rows[:4]],[1440,360,120,90])
  self.assertEqual(rows[0]['outcomes'],{'cancel':1,'material':1,'dot':1})
  self.assertEqual(rows[8]['outcomes'],{'cancel':0,'material':0,'dot':0})
  self.assertEqual(rows[0]['scheduleStatic']['destination'],'SEA')
 def test_wrong_original_source_or_matrix_SHA_is_not_silently_joined(self):
  self.vec.write_text(self.vec.read_text().replace('foo_0','foo_z',1))
  with self.assertRaisesRegex(ValueError,'matrix SHA'):
   self.do_join()
  self.bts.write_text(self.bts.read_text().replace('2026-04-01,STL,930','2026-04-01,STL,1000',1))
  with self.assertRaisesRegex(ValueError,'source fingerprint'):
   self.do_join()
if __name__=='__main__':unittest.main()
