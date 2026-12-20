import unittest,json,hashlib,tempfile
from pathlib import Path
from bts_taf_join import audit
from test_iem_taf_asof_candidates import row,data
def original():
 return data(row('2026-04-01 00:59','2026-04-01 00:59',kind='Observation')+
  row('2026-04-01 00:59','2026-04-02 08:00'))
def fixture(rows):
 raw=''.join(json.dumps(r)+'\n' for r in rows).encode()
 manifest={'schema':'travnr-pilot-bts-taf-schedule-proxy-export-v1',
  'status':'FINAL_PUBLISHED_BTS_SCHEDULE_PROXY_NOT_AUTHENTIC_ISSUE_TIME',
  'selectedDays':['2026-04-01','2026-04-02'],'sourceArchiveTailOrOutcomeExported':False,
  'flightIdentifiersExported':False,'selectionBeforeOutcomeInspection':True,
  'sourceScheduleIssueTimeProven':False,'customerReady':False,
  'selectedTwoDayThreeAirportRows':len(rows),'originalSourceSha256':'a'*64,
  'dataSha256':hashlib.sha256(raw).hexdigest(),
  'byAirport':{'STL':len(rows),'ORD':0,'ATL':0}}
 return raw,manifest
class ActualJoin(unittest.TestCase):
 def run_join(self,rows,transform=None):
  raw,meta=fixture(rows)
  if transform:raw,meta=transform(raw,meta)
  with tempfile.TemporaryDirectory() as root:
   source=Path(root)/'schedule-proxies.jsonl';source.write_bytes(raw)
   manifest=Path(root)/'manifest.json';manifest.write_text(json.dumps(meta))
   return audit(source,original(),manifest)
 def test_identical_sample_denominators_without_postflight_labels(self):
  rows=[{'flightDate':'2026-04-01','origin':'STL','scheduledLocalMinute':600} for _ in range(10)]
  r=self.run_join(rows)
  self.assertEqual(r['scheduleSampleRows'],10)
  self.assertEqual(set(r['horizons']),{'1440','360','120','90'})
  self.assertTrue(all(sum(x.values())==10 for x in r['horizons'].values()))
  self.assertFalse(r['modelTrained']);self.assertFalse(r['originalSourceReceiptProven'])
  self.assertFalse(r['materialOutcomesInspected'])
 def test_forbid_future_label_private_id_forged_provenance_and_bad_clock(self):
  rows=[{'flightDate':'2026-04-01','origin':'STL','scheduledLocalMinute':600} for _ in range(10)]
  a=[{**row,'ActualDelay':120} for row in rows]
  with self.assertRaises(ValueError):self.run_join(a)
  with self.assertRaises(ValueError):self.run_join(rows,
   lambda raw,m:(raw,{**m,'dataSha256':'b'*64}))
  b=[{**row,'scheduledLocalMinute':1440} for row in rows]
  with self.assertRaises(ValueError):self.run_join(b)
  c=[{**row,'origin':'XXX'} for row in rows]
  with self.assertRaises(ValueError):self.run_join(c)
if __name__=='__main__':unittest.main()
