import copy,json,os,unittest,zipfile
from audit_pilot_e07_source_regime_case_mix import summarize,run

class SourceRegimeCaseMixTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.path=os.environ['E07_AGGREGATE_ZIP']
        with zipfile.ZipFile(cls.path) as z:
            cls.original=json.loads(z.read('report.json'))
    def test_pinned_report_exact_aggregate_and_case_mix(self):
        out=summarize(copy.deepcopy(self.original))
        self.assertEqual(out['scheduled'],51878)
        self.assertEqual(out['bothFaaSupportScheduled'],6224)
        self.assertAlmostEqual(out['bothFaaSupportCancellationEventShare'],532/1124)
        self.assertAlmostEqual(out['bothFaaSupportMaterial60EventShare'],1714/5584)
        self.assertFalse(out['modelSelectedOrPromoted'])
    def test_refuse_tampered_events_brier_or_source_role(self):
        for method in ('events','brier','newMonth','promotion','support'):
            x=copy.deepcopy(self.original)
            if method=='events': x['targets']['cancellation']['sourceRegimeSlices']['BOTH']['events']+=1
            if method=='brier': x['targets']['material_60']['sourceRegimeSlices']['PEER_ONLY']['metrics']['PLATT_LOGIT']['brier']+=.002
            if method=='newMonth':x['sourceMonths'].append('2026-04')
            if method=='promotion':x['promotionAllowed']=True
            if method=='support':x['targets']['material_60']['sourceRegimeSlices']['BOTH']['known']-=100
            with self.assertRaisesRegex(ValueError,'E09_REGIME_AUDIT_REFUSED'):
                summarize(x)
    def test_refuse_wrong_original_zip_digest(self):
        import tempfile,pathlib
        with tempfile.TemporaryDirectory() as root:
            path=pathlib.Path(root)/'tampered.zip'
            path.write_bytes(pathlib.Path(self.path).read_bytes()+b'altered')
            with self.assertRaisesRegex(ValueError,'E09_REGIME_AUDIT_REFUSED'):
                run(path,pathlib.Path(root)/'output.json')
if __name__=='__main__':unittest.main()
