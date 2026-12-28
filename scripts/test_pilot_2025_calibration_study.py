import unittest
from unittest.mock import patch
from pathlib import Path
import numpy as np
from pilot_2025_calibration_study import MONTHS,role,build_month,choose_maps,apply_map,fit_map,METHODS,split_january

class E07Tests(unittest.TestCase):
    def test_fixed_source_scope_before_network(self):
        self.assertEqual(len(MONTHS),15)
        self.assertEqual(role('2025-12'),'train')
        self.assertEqual(role('2026-01'),'calibration')
        self.assertEqual(role('2026-03'),'development')
        with patch('pilot_2025_calibration_study.fetch') as fetch:
            for m in ('2024-04','2023-01','2026-04','2026-10'):
                with self.assertRaises(ValueError):build_month(m,Path('.'),Path('.'))
            fetch.assert_not_called()
    def test_january_roles(self):
        early,late=split_january(['2026-01-15','2026-01-16'])
        self.assertEqual(early.tolist(),[True,False]);self.assertEqual(late.tolist(),[False,True])
        with self.assertRaises(ValueError):split_january(['2026-01-15','2026-02-01'])
        with self.assertRaises(ValueError):split_january(['2026-01-15'])
    def test_calibration_maps_monotone_and_selection_only_january(self):
        rng=np.random.default_rng(19)
        p=rng.uniform(.1,.9,4000);y=(rng.random(4000)<p).astype(int)
        dates=np.array(['2026-01-10']*2000+['2026-01-20']*2000)
        result=choose_maps(p,y,dates)
        self.assertIn(result['selected'],METHODS)
        self.assertFalse(result['developmentLabelsUsedForSelection'])
        grid=np.linspace(0,1,101)
        for m in result['fullJanuaryMaps'].values():
            v=apply_map(grid,m)
            self.assertTrue(np.isfinite(v).all() and (np.diff(v)>=-1e-12).all())
            self.assertTrue(((v>=0)&(v<=1)).all())
        with self.assertRaises(ValueError):choose_maps(p,y,np.array(['2026-02-10']*4000))
    def test_invalid_support_and_map(self):
        with self.assertRaises(ValueError):fit_map('beta',np.full(200,.2),np.zeros(200))
        with self.assertRaises(ValueError):apply_map([.2],{'method':'beta','coefficients':[0,-1,1]})

if __name__=='__main__':unittest.main()
