import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from audit_pilot_e07_early_individual_catboost import paired,audit
class AuditTests(unittest.TestCase):
    def test_paired_arithmetic_and_scope(self):
        v={"status":"PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE","dateBlocks":62,"replicates":320,"notProspective":True,"noPromotion":True,"catboostMinusNodeBrierPoint":-.001,"interval95":[-.002,.0001]}
        paired(v,-.001)
        for bad in ({**v,"dateBlocks":61},{**v,"noPromotion":False},{**v,"catboostMinusNodeBrierPoint":.001},{**v,"interval95":[.01,-.01]}):
            with self.assertRaises(ValueError):paired(bad,-.001)
    def test_reject_unpinned_bytes_before_parse(self):
        with TemporaryDirectory() as d:
            p=Path(d)/"x.zip";p.write_bytes(b"not pinned")
            with self.assertRaises(ValueError):audit(p,p)
if __name__=="__main__":unittest.main()
