import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from copy import deepcopy
from pilot_recency_label_census import count_month, verify_head
import numpy as np
from pilot_fixed_recency_experiment import training_weights, weight_card


class RecencyProtocolTests(unittest.TestCase):
    def test_uniform_and_fixed_half_life(self):
        d = ['2025-07-04', '2025-10-02', '2025-12-31']
        np.testing.assert_array_equal(training_weights(d, 'UNIFORM'), [1, 1, 1])
        # Each adjacent pair is exactly 90 days apart. A 45-day half-life
        # therefore spans two half-lives across this gap (a 4x ratio).
        for mode, half_life_days in [('HALF_LIFE_45D', 45), ('HALF_LIFE_90D', 90),
                                     ('HALF_LIFE_180D', 180)]:
            w = training_weights(d, mode)
            expected = 2 ** (90 / half_life_days)
            self.assertAlmostEqual(w[2]/w[1], expected)
            self.assertAlmostEqual(w[1]/w[0], expected)
            self.assertAlmostEqual(w.mean(), 1)
            self.assertLess(weight_card(d, [0, 1, 0], w)['effectiveSampleSizeKish'], 3)

    def test_input_order_and_label_blind_assignment(self):
        d = ['2025-01-01', '2025-06-01', '2025-12-31']
        for mode in ('UNIFORM', 'HALF_LIFE_45D', 'HALF_LIFE_90D', 'HALF_LIFE_180D'):
            w = training_weights(d, mode)
            np.testing.assert_allclose(w, training_weights(d[::-1], mode)[::-1])
            a, b = weight_card(d, [0, 1, 0], w), weight_card(d, [1, 0, 1], w)
            self.assertEqual(a['monthlyWeightShares'], b['monthlyWeightShares'])
            self.assertEqual(a['effectiveSampleSizeKish'], b['effectiveSampleSizeKish'])
            self.assertAlmostEqual(sum(a['monthlyWeightShares'].values()), 1)

    def test_refuse_nonfit_dates_or_unknown_policy(self):
        for d in ([], ['2024-12-31'], ['2026-01-01'], ['2025-02-30'],
                  ['2025-01-01T00:00:00'], ['not-a-date']):
            with self.subTest(d=d), self.assertRaises(ValueError):
                training_weights(d, 'HALF_LIFE_90D')
        with self.assertRaises(ValueError):
            training_weights(['2025-01-01'], 'TUNE_ON_TEST')

    def test_weight_card_refuses_invalid_labels_and_weights(self):
        for y, w in [([0, 2], [1, 1]), ([0, 1], [1, 0]), ([0], [1, 1]),
                     ([0, 1], [1, np.nan])]:
            with self.assertRaises(ValueError):
                weight_card(['2025-01-01', '2025-02-01'], y, w)


    def test_independent_census_preserves_unknown_material_labels(self):
        with TemporaryDirectory() as d:
            p = Path(d)/'tiny.csv'
            p.write_text('split,date,cancellation,material_60\n'
                         'train,2025-01-01,0,0\n'
                         'train,2025-01-02,0,\n'
                         'train,2025-01-03,1,1\n')
            c = count_month(p, '2025-01', 'train')
            self.assertEqual(c['cancellation'], dict(scheduled=3, known=3, unknown=0, events=1))
            self.assertEqual(c['material_60'], dict(scheduled=3, known=2, unknown=1, events=1))
            with self.assertRaises(ValueError):
                count_month(p, '2026-01', 'calibration')
            p.write_text('split,date,cancellation,material_60\ntrain,2025-01-01,0,2\n')
            with self.assertRaises(ValueError):
                count_month(p, '2025-01', 'train')

    def test_independent_head_census_rejects_claimed_fit_or_metric_counts(self):
        c = dict(scheduled=4, known=3, unknown=1, events=1)
        counts = {p: dict(c) for p in ('history', 'train', 'calibration', 'comparison')}
        monthly = {m: dict(c) for m in ('2026-04', '2026-05', '2026-06')}
        metric = dict(rows=3, positives=1)
        model = dict(weightAudit=dict(uniqueFitRows=3, fitEvents=1),
                     validationRawBeforeIntercept=dict(metric),
                     comparisonRaw=dict(metric), comparisonCalibrated=dict(metric),
                     comparisonMonthlyCalibrated={m: dict(metric) for m in monthly})
        r = dict(knownRows={p: 3 for p in ('train', 'calibration', 'comparison')},
                 events={p: 1 for p in ('train', 'calibration', 'comparison')},
                 frozenReferenceRows=3, allComparisonSchedules=4, unknownComparisonLabels=1,
                 models={'UNIFORM': model})
        verify_head(r, counts, monthly, 'material_60')
        for mutate in (
            lambda x: x['knownRows'].update(train=4),
            lambda x: x['events'].update(calibration=2),
            lambda x: x.update(unknownComparisonLabels=0),
            lambda x: x['models']['UNIFORM']['weightAudit'].update(uniqueFitRows=4),
            lambda x: x['models']['UNIFORM']['comparisonRaw'].update(positives=2),
            lambda x: x['models']['UNIFORM']['comparisonMonthlyCalibrated']['2026-04'].update(rows=4),
        ):
            wrong = deepcopy(r)
            mutate(wrong)
            with self.assertRaises(ValueError):
                verify_head(wrong, counts, monthly, 'material_60')


if __name__ == '__main__':
    unittest.main()
