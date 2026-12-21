import hashlib,json,tempfile,unittest
from pathlib import Path
from pilot_weekly_bts_schedule_cohort import extract

class WholeWeekBTSResearchTests(unittest.TestCase):
 def test_entire_month_stream_not_first_120k_and_no_outcome_export(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);csv=p/'bts_2026_04.csv';m=p/'download-manifest.json';out=p/'private.jsonl'
   with csv.open('w') as f:
    f.write('FlightDate,Origin,CRSDepTime,Cancelled,DepDelay,TailNum,PassengerName\n')
    # A large earlier section must NOT exhaust the old first-120k row sample
    # and must not become a research original label/input.
    for _ in range(120001):f.write('2026-04-20,SFO,800,1,999,N12345,PRIVATE_PERSON\n')
    for day in range(1,8):
     for airport in ('STL','ORD','ATL'):
      for _ in range(5):
       f.write(f'2026-04-{day:02d},{airport},930,1,999,N12345,PRIVATE_PERSON\n')
    f.write('2026-04-03,ORD,2400,1,999,N12345,PRIVATE_PERSON\n')
   sha=hashlib.sha256(csv.read_bytes()).hexdigest()
   m.write_text(json.dumps({'sources':[{'month':'2026-04','csv_sha256':sha}]}))
   result=extract(csv,m,out)
   self.assertEqual(result['eligibleThreeAirportSevenServiceDaySchedules'],105)
   self.assertGreater(result['originalSourceCsvRowsRead'],120000)
   self.assertEqual(result['excludedSelectedAirportRowsByReason']['INVALID_HHMM'],1)
   self.assertEqual(len(result['eligibleByServiceDate']),7)
   self.assertTrue(result['didNotLimitRowsTo120kSample'])
   self.assertFalse(result['customerReady'])
   selected=out.read_text()
   for private in ('Cancelled','DepDelay','TailNum','PRIVATE_PERSON','N12345'):
    self.assertNotIn(private,selected)
   self.assertEqual(len(selected.splitlines()),105)
   self.assertEqual(hashlib.sha256(out.read_bytes()).hexdigest(),result['privateSelectedProxySha256'])
   # Mutating the official original invalidates provenance, never silently reuses
   with csv.open('a') as f:f.write('2026-04-01,ATL,800,0,0,PRIVATE,LEAK\n')
   with self.assertRaisesRegex(ValueError,'archive SHA mismatch'):
    extract(csv,m,p/'new.jsonl')
 def test_no_outcome_can_be_selected_when_missing_bts_original_manifest(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);csv=p/'bts_2026_04.csv';csv.write_text('FlightDate,Origin,CRSDepTime\n')
   m=p/'meta';m.write_text(json.dumps({'sources':[]}))
   with self.assertRaisesRegex(ValueError,'Unique official BTS manifest SHA'):
    extract(csv,m,p/'new.jsonl')
if __name__=="__main__":unittest.main()
