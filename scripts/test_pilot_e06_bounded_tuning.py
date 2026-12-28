import unittest
import numpy as np,pandas as pd
from pilot_e06_bounded_tuning import inner_masks,choose_config,fit_native,CONFIGS

class E06Tests(unittest.TestCase):
    def setUp(self):
        self.d=pd.DataFrame({'date':['2025-01-01','2025-06-01','2025-07-01','2025-08-01','2025-09-01','2025-10-01','2025-12-01','2026-01-01','2026-03-01'],
            'split':['train']*7+['calibration','development'],'identity':list('abcdefghi'),'cancellation':[0,1,0,1,0,1,0,1,0]})
    def test_forward_folds_exclude_january_and_exposed(self):
        folds=inner_masks(self.d)
        self.assertEqual(np.flatnonzero(folds[0][0]).tolist(),[0,1])
        self.assertEqual(np.flatnonzero(folds[0][1]).tolist(),[2,3])
        self.assertEqual(np.flatnonzero(folds[1][0]).tolist(),[0,1,2,3])
        self.assertEqual(np.flatnonzero(folds[1][1]).tolist(),[4,5])
        d=self.d.copy();d.loc[0,'date']='2024-04-01'
        with self.assertRaises(ValueError):inner_masks(d)
    def test_fixed_margin_and_deterministic_tie(self):
        self.assertEqual(choose_config({'BASELINE':.1,'COMPACT':.09999,'RICHER':.11}),'BASELINE')
        self.assertEqual(choose_config({'BASELINE':.1,'COMPACT':.09,'RICHER':.09}),'COMPACT')
        with self.assertRaises(ValueError):choose_config({'BASELINE':.1,'COMPACT':.09,'RICHER':float('nan')})
        with self.assertRaises(ValueError):choose_config({'BASELINE':.1,'COMPACT':.09})
    def test_refuse_fit_on_calibration_or_development(self):
        x=pd.DataFrame(index=self.d.index)
        with self.assertRaisesRegex(ValueError,'only known 2025'):
            fit_native(x,self.d,'cancellation',np.ones(len(x),dtype=bool),{},'BASELINE',None)
if __name__=='__main__':unittest.main()
