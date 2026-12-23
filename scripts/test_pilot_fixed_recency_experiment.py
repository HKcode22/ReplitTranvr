import unittest
import numpy as np
from pilot_fixed_recency_experiment import training_weights, weight_card


class RecencyProtocolTests(unittest.TestCase):
    def test_uniform_and_fixed_half_life(self):
        d = ['2025-07-04', '2025-10-02', '2025-12-31']
        np.testing.assert_array_equal(training_weights(d, 'UNIFORM'), [1, 1, 1])
        for mode, expected in [('HALF_LIFE_90D', 2), ('HALF_LIFE_180D', np.sqrt(2))]:
            w = training_weights(d, mode)
            self.assertAlmostEqual(w[2]/w[1], expected)
            self.assertAlmostEqual(w[1]/w[0], expected)
            self.assertAlmostEqual(w.mean(), 1)
            self.assertLess(weight_card(d, [0, 1, 0], w)['effectiveSampleSizeKish'], 3)

    def test_input_order_and_label_blind_assignment(self):
        d = ['2025-01-01', '2025-06-01', '2025-12-31']
        for mode in ('UNIFORM', 'HALF_LIFE_90D', 'HALF_LIFE_180D'):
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


if __name__ == '__main__':
    unittest.main()
