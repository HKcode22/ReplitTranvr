"""No-source synthetic property tests; NOT genuine model skill evidence."""
import unittest
import numpy as np
from pilot_unknown_tail_fusion import BASE_FAMILIES,FUSIONS,fixed_fusions

class FixedFusionTests(unittest.TestCase):
    def scores(self):
        return {'logistic_sgd':np.array([.01,.5,.3,.9]),
                'lightgbm':np.array([.02,.7,.2,.8]),
                'catboost':np.array([.03,.6,.1,.7]),
                'xgboost':np.array([.04,.2,.8,.6])}
    def test_all_four_predeclared_no_fit_and_unmodified_components(self):
        s=self.scores();before={k:v.copy() for k,v in s.items()}
        blends=fixed_fusions(s)
        self.assertEqual(set(blends),set(FUSIONS))
        self.assertEqual(len(BASE_FAMILIES),4)
        for key,components in FUSIONS.items():
            np.testing.assert_allclose(blends[key],sum(s[c] for c in components)/len(components))
        for k in s:np.testing.assert_array_equal(s[k],before[k])
        self.assertAlmostEqual(blends['all_four_equal'][0],.025)
    def test_matching_flight_permutation_preserves_exact_output_permutation(self):
        s=self.scores();permutation=np.array([2,0,3,1])
        a=fixed_fusions(s);b=fixed_fusions({k:v[permutation] for k,v in s.items()})
        for k in FUSIONS:np.testing.assert_allclose(a[k][permutation],b[k])
    def test_invalid_unmatched_or_nonfinite_probabilities_fail_closed(self):
        for key,value in [
            ('logistic_sgd',np.array([])),('lightgbm',np.array([.2,.4])),
            ('catboost',np.array([.1,np.nan,.2,.4])),
            ('xgboost',np.array([.1,np.inf,.2,.4])),
            ('xgboost',np.array([.1,-.01,.2,.4])),
            ('catboost',np.array([.1,1.01,.2,.4])),
            ('lightgbm',np.ones((4,1)))]:
            with self.subTest(key=key):
                s=self.scores();s[key]=value
                with self.assertRaises(ValueError):fixed_fusions(s)
        s=self.scores();s.pop('catboost')
        with self.assertRaisesRegex(ValueError,'MISSING_FITTED'):fixed_fusions(s)
    def test_never_uses_outcomes_unknown_tail_or_future_labels(self):
        s=self.scores()
        s['outcomes_after_departure']=[None,0,1,None]
        s['actual_aircraft_tail']=['UNKNOWN']*4
        self.assertEqual(set(fixed_fusions(s)),set(FUSIONS))
if __name__=='__main__':unittest.main()
