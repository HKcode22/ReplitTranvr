import unittest,pandas as pd
from pilot_original_faa_census import audit_frame,asof_programs,report,TARGETS
class OriginalFaaSourceTests(unittest.TestCase):
 def originals(self):
  e=pd.DataFrame([
   {'apt':'LAX','fam':'GS','kind':'on','sig':'2026-04-02T17:00:00Z',
    'start':'2026-04-02T17:00:00Z','end':'2026-04-02T23:00:00Z',
    'avg':20,'mx':35,'staff':0,'wx':1,'vol':0},
   {'apt':'LAX','fam':'GDP','kind':'prop','sig':'2026-04-02T19:31:00Z',
    'start':'2026-04-02T18:00:00Z','end':'2026-04-03T01:00:00Z',
    'avg':40,'mx':50,'staff':0,'wx':1,'vol':0}])
  p=pd.DataFrame([{'sig':'2026-04-02T14:00:00Z',
    'apt':'LAX','lvl':1,'after':1800}])
  return e,p
 def test_bound_source_and_no_latest_future_event(self):
  ev,pl=self.originals()
  x=asof_programs(ev,'LAX','2026-04-02T19:30:00Z','2026-04-02T21:00:00Z')
  self.assertEqual(x['family'],'GS')
  self.assertEqual(x['programActive'],1.)
  self.assertEqual(x['minutesSinceLatestSignature'],150.)
  self.assertFalse(x['receiverCustodyEstablished'])
  y=asof_programs(ev,'LAX','2026-04-02T16:00:00Z','2026-04-02T21:00:00Z')
  self.assertIsNone(y['programActive'])
  self.assertEqual(y['status'],'UNKNOWN_NO_RETAINED_PROGRAM')
  with self.assertRaisesRegex(ValueError,'timezone-aware'):
   asof_programs(ev,'LAX','2026-04-02T19:30:00','2026-04-02T21:00:00Z')
 def test_reject_missing_schema_and_keep_missing_as_unknown(self):
  ev,pl=self.originals()
  valid,report_ev=audit_frame(ev,'events')
  self.assertEqual(report_ev['rawRows'],2)
  self.assertFalse(report_ev['sourceReceiptIndependentlyMeasured'])
  r=report(ev,pl)
  self.assertFalse(r['modelTrained'])
  self.assertTrue(r['cannotInterpretNoArchiveEventAsNoFAARestriction'])
  self.assertEqual(r['originalSavedModelSourceFaaColumns'],33)
  with self.assertRaisesRegex(ValueError,'source schema'):
   audit_frame(ev.drop(columns='sig'),'events')
  with self.assertRaisesRegex(ValueError,'Unrecognized'):
   asof_programs(ev,'FAKE','2026-04-02T16:00:00Z','2026-04-02T21:00:00Z')
if __name__=='__main__':unittest.main()
