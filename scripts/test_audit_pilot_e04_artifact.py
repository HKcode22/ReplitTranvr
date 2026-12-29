import unittest
import tempfile
from pathlib import Path
from zipfile import ZipFile
from audit_pilot_e04_artifact import audit_zip, ensure, NAMES, MONTHS, HUBS, TARGETS, VARIANTS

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
    def test_required_report_scope_is_frozen(self):
        self.assertEqual(len(MONTHS),15)
        self.assertEqual(len(HUBS),6)
        self.assertEqual(len(NAMES),15)
        self.assertEqual(len(TARGETS)*len(VARIANTS),8)
        with self.assertRaisesRegex(ValueError,'scope'):
            ensure(False,'scope proof not present')

if __name__=='__main__':unittest.main()
