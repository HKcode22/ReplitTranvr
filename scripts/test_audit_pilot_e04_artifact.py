import unittest
import tempfile
from pathlib import Path
from zipfile import ZipFile
from audit_pilot_e04_artifact import audit_zip, audit_capacity, ensure, NAMES, MONTHS, HUBS, TARGETS, VARIANTS

class E04PinnedEvidenceTests(unittest.TestCase):
    def test_refuse_missing_artifact_without_network(self):
        with self.assertRaisesRegex(ValueError,'ZIP unavailable'):
            audit_zip(Path('/unavailable/e04.zip'),'a'*64)
    def test_refuse_unpinned_artifact_without_network(self):
        with self.assertRaisesRegex(ValueError,'pinned SHA'):
            audit_zip(Path('/unavailable/e04.zip'),'notsha')
    def test_refuse_unknown_member_even_if_zip_hash_matches(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t)/'bad.zip'
            with ZipFile(p,'w') as z:z.writestr('not-a-model.txt','unsafe')
            import hashlib
            with self.assertRaisesRegex(ValueError,'missing, duplicate or unexpected'):
                audit_zip(p,hashlib.sha256(p.read_bytes()).hexdigest())
    def test_fixed_reviewer_slots_and_known_events_must_conserve(self):
        models={name:{'caughtKnownEvents':3,'knownFalseReviews':7,
                      'unknownOutcomeReviews':0,'missedKnownEvents':2}
                for name in (*VARIANTS,'TRAIN_PREVALENCE')}
        cap={'selectedUsingLabels':False,'unverifiedSourceClocks':True,
             'noAutomaticModelPromotion':True,
             'capacities':{k:{'reviewSlots':10,'knownPositiveEvents':5,
                              'scheduledFlights':100,'fraction':float(k),
                              'models':models}
                           for k in ('0.05','0.1','0.2')}}
        good={'capacity':cap}
        self.assertEqual(audit_capacity(good,100)['0.1']['models']['JOINT']['caught'],3)
        changed={**models,'JOINT':{**models['JOINT'],'knownFalseReviews':6}}
        tampered={**good,'capacity':{**cap,'capacities':{
            **cap['capacities'],'0.1':{**cap['capacities']['0.1'],'models':changed}}}}
        with self.assertRaisesRegex(ValueError,'review slots/event conservation'):
            audit_capacity(tampered,100)
        with self.assertRaisesRegex(ValueError,'review budget is not historical-only'):
            audit_capacity({'capacity':{**cap,'noAutomaticModelPromotion':False}},100)
    def test_required_report_scope_is_frozen(self):
        self.assertEqual(len(MONTHS),15)
        self.assertEqual(len(HUBS),6)
        self.assertEqual(len(NAMES),15)
        self.assertEqual(len(TARGETS)*len(VARIANTS),8)
        with self.assertRaisesRegex(ValueError,'scope'):
            ensure(False,'scope proof not present')

if __name__=='__main__':unittest.main()
