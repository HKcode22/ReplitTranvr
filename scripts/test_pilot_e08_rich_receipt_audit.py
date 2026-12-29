import hashlib
import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from pilot_e08_rich_receipt_audit import inspect, ALGORITHMS, HEADS


class AuditTest(unittest.TestCase):
    def make_archive(self, path, mutate=None):
        report = {'schema': 'travnr-e08-coherent-rich-v1', 'status': 'MATCHED_HISTORICAL_RESEARCH',
                  'actualModelFitCount': 8, 'exactOriginalBtsAndMetarBytesVerified': True,
                  'originalFaaAggregateMetricsReproduced': True, 'fits': {},
                  'nestedProbabilityViolations': {a: {s: {'CONDITIONAL': 0, 'JOINT': 0, 'COHERENT_MEAN': 0}
                    for s in ('RAW', 'CALIBRATED')} for a in (*ALGORITHMS, 'ALGORITHM_MEAN')}}
        for k in ('protectedMonthsOpened', 'independentHoldoutEvaluated', 'developmentUsedForSelection',
                  'historicalReceiverReceiptVerified', 'historicalScheduleAsOfVerified', 'customerReady', 'promotionAllowed'):
            report[k] = False
        with zipfile.ZipFile(path, 'w') as z:
            for a in ALGORITHMS:
                report['fits'][a] = []
                for h in HEADS:
                    data = (a + h).encode()
                    name = a + '/' + h + ('.txt' if a == 'LightGBM' else '.cbm')
                    z.writestr(name, data)
                    report['fits'][a].append({'algorithm': a, 'target': h, 'nativeReloadParity': True,
                                              'modelSha256': hashlib.sha256(data).hexdigest()})
            if mutate:
                mutate(report)
            z.writestr('report.json', json.dumps(report))
        return hashlib.sha256(path.read_bytes()).hexdigest()

    def test_all_eight_hashes_and_zip_pin(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / 'data.zip'
            digest = self.make_archive(p)
            self.assertEqual(len(inspect(p, digest)['verifiedNativeWeights']), 8)
            with self.assertRaises(ValueError):
                inspect(p, '0' * 64)

    def test_refuses_wrong_model_or_scientific_boundary(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / 'data.zip'
            digest = self.make_archive(p, lambda r: r['fits']['LightGBM'][0].update(modelSha256='0' * 64))
            with self.assertRaises(ValueError):
                inspect(p, digest)
            digest = self.make_archive(p, lambda r: r.update(promotionAllowed=True))
            with self.assertRaises(ValueError):
                inspect(p, digest)
            digest = self.make_archive(p, lambda r: r['nestedProbabilityViolations']['CatBoost']['RAW'].update(JOINT=1))
            with self.assertRaises(ValueError):
                inspect(p, digest)


if __name__ == '__main__':
    unittest.main()
