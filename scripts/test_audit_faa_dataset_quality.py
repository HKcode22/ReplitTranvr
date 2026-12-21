import tempfile,unittest
from pathlib import Path
from audit_faa_dataset_quality import audit
class TeamFAADataQualityTests(unittest.TestCase):
 def test_real_derived_archive_semantics_preserve_unknown_bounds_and_families(self):
    try: import pandas as pd
    except ImportError: self.skipTest('Source workflow installs pandas and pyarrow')
    E=pd.DataFrame([
      dict(apt='AUS',fam='GDP',kind='on',sig='2026-07-23 22:16:00',
        start=None,end=None,avg=None,mx=None,staff=1,wx=1,vol=0),
      dict(apt='SAN',fam='GS',kind='cnx',sig='2026-07-23 22:16:00',
        start='2026-07-23 22:00:00',end='2026-07-23 23:00:00',
        avg=60,mx=80,staff=0,wx=0,vol=0)])
    P=pd.DataFrame([dict(sig='2026-07-23 23:31:00',apt='LAX',lvl=1,after=0)])
    with tempfile.TemporaryDirectory() as d:
       x=Path(d)/'event';y=Path(d)/'plan'
       x.write_bytes(b'fake-original-derived-bytes')
       y.write_bytes(b'fake-plan-derived-bytes')
       r=audit(E,P,x,y)
    self.assertEqual(r['events']['rows'],2)
    self.assertEqual(r['events']['families']['GDP'],1)
    self.assertEqual(r['events']['missingEitherOriginalProgramBound'],1)
    self.assertEqual(r['events']['missingAverageDelay'],1)
    self.assertTrue(r['missingEventIsNotProofOfNoNASConstraint'])
    self.assertFalse(r['historicalOriginalReceptionBeforePredictionTimeProved'])
    self.assertFalse(r['modelQualityLiftCalculated'])
 def test_empty_original_or_schema_refuses(self):
    try: import pandas as pd
    except ImportError: self.skipTest('Source workflow installs pandas')
    with tempfile.TemporaryDirectory() as d:
       x=Path(d)/'event';y=Path(d)/'plan'
       x.write_bytes(b'x');y.write_bytes(b'y')
       with self.assertRaisesRegex(ValueError,'columns missing'):
         audit(pd.DataFrame({'apt':['SFO']}),pd.DataFrame(),x,y)
if __name__=='__main__':unittest.main()
