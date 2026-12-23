import unittest
from copy import deepcopy
import numpy as np
import pandas as pd
from pilot_lagged_history_experiment import lagged_history_features, need

KEYS = ('carrier','origin','dest','route','month','dow','hour','hourbin','distancebin')

def row(date, split, y, carrier='WN'):
    return dict(date=date, split=split, carrier=carrier, origin='STL',
                dest='DEN', route='STL-DEN', month=date[5:7], dow='2',
                hour='14', hourbin='3', distancebin='2',
                cancellation=y, material_60=y)

def cohort():
    history = pd.DataFrame([
        row('2024-01-12','history',0),
        row('2024-02-12','history',1),
        row('2024-03-12','history',0),
    ])
    dev = pd.DataFrame([
        row('2025-01-12','train',1),
        row('2025-02-12','train',0),
        row('2025-06-12','train',1),
        row('2025-08-12','train',0),
        row('2025-11-12','train',1),
        row('2025-12-12','train',0),
        row('2026-01-12','calibration',1),
        row('2026-03-12','calibration',0),
        row('2026-04-12','comparison',1),
        row('2026-06-12','comparison',0),
    ])
    return history,dev

class LaggedSourceTests(unittest.TestCase):
    def test_earlier_2025_outcomes_enter_only_after_complete_month_120day_lag(self):
        old,dev=cohort()
        feat,audit=lagged_history_features(old,dev,'cancellation')
        cards={z['targetMonth']:z for z in audit}
        self.assertEqual(cards['2025-05']['latestEligibleSourceMonth'],'2024-03')
        self.assertEqual(cards['2025-06']['latestEligibleSourceMonth'],'2025-01')
        self.assertEqual(cards['2025-05']['knownPriorRows'],3)
        self.assertEqual(cards['2025-06']['knownPriorRows'],4)
        self.assertEqual(cards['2026-04']['latestEligibleSourceMonth'],'2025-11')
        self.assertEqual(cards['2026-04']['knownPriorRows'],8)
        self.assertEqual(len(feat.columns),11)
        self.assertEqual(feat.shape,(10,11))
        self.assertTrue(np.isfinite(feat.to_numpy()).all())

    def test_q1_q2_labels_never_enter_prior_features_and_future_train_label_does_not(self):
        old,dev=cohort()
        before,audit=lagged_history_features(old,dev,'material_60')
        future=dev.copy()
        future.loc[future.split != 'train','material_60'] = 1-future.loc[
            future.split != 'train','material_60']
        q1_mutated,_=lagged_history_features(old,future,'material_60')
        pd.testing.assert_frame_equal(before,q1_mutated)
        december=dev.copy()
        december.loc[december.date == '2025-12-12','material_60']=1
        after,_=lagged_history_features(old,december,'material_60')
        for month in ('2025-12','2026-01','2026-04'):
            sel=dev.date.str.startswith(month)
            pd.testing.assert_frame_equal(before.loc[sel],after.loc[sel])
        self.assertGreater(after.loc[9,'lag_global_prior'],
                           before.loc[9,'lag_global_prior'])

    def test_missing_target_excluded_from_history_but_flight_stays_in_matrix(self):
        old,dev=cohort()
        missing=dev.copy()
        missing.loc[missing.date.eq('2025-08-12'),'material_60']=np.nan
        features,audit=lagged_history_features(old,missing,'material_60')
        self.assertEqual(len(features),len(dev))
        apr=[m for m in audit if m['targetMonth']=='2026-04'][0]
        self.assertEqual(apr['knownPriorRows'],7)
        self.assertTrue(np.isfinite(features.to_numpy()).all())

    def test_reject_bad_role_head_or_2026_history(self):
        old,dev=cohort()
        with self.assertRaisesRegex(ValueError,'unknown independent binary target'):
            lagged_history_features(old,dev,'dot')
        wrong=dev.copy()
        wrong.loc[wrong.split=='train','date']='2026-01-12'
        with self.assertRaisesRegex(ValueError,'original chronological'):
            lagged_history_features(old,wrong,'cancellation')
        corrupted=old.copy()
        corrupted.loc[0,'split']='comparison'
        with self.assertRaisesRegex(ValueError,'frozen 2024-Q1'):
            lagged_history_features(corrupted,dev,'cancellation')

if __name__=='__main__':
    unittest.main()
