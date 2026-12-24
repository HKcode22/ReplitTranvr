"""Shared exact-outcome admission across preserved original-source research.

This fast regression blocks int8-before-validation in the five affected
research runners without fetching historical source data or altering weights.
"""
import ast
import unittest
from pathlib import Path
import numpy as np
import pandas as pd
from compare_family_catboost import binary_labels

SCRIPTS=(
 'pilot_source_evolution_models.py','pilot_six_hub_methistory.py',
 'pilot_six_hub_joint_faa_metar.py','pilot_six_hub_faa.py',
 'diagnose_catboost_calibration.py',
)
HERE=Path(__file__).resolve().parent

class SourceLabelIntegrity(unittest.TestCase):
 def test_all_historical_fit_runners_validate_before_int8_narrowing(self):
  for path in SCRIPTS:
   with self.subTest(source=path):
    code=(HERE/path).read_text()
    mod=ast.parse(code,filename=path)
    imports=[n for n in mod.body if isinstance(n,ast.ImportFrom)
       and n.module=='compare_family_catboost']
    self.assertTrue(any(any(a.name=='binary_labels' for a in n.names) for n in imports))
    calls=[n for n in ast.walk(mod) if isinstance(n,ast.Call)]
    # A regression of int8 casts at source ingestion is the same silent
    # negative-label corruption that was fixed in shared metrics.
    for call in calls:
     for kw in call.keywords:
      if kw.arg=='dtype':
       self.assertNotIn('np.int8',ast.unparse(kw.value),path)
    self.assertIn('binary_labels(',code)
 def test_exact_known_labels_stay_exact_and_reject_out_of_domain_inputs(self):
  for arr in ([0,.9],[0,256],[1,-256],[0,np.nan],[0,None],
      [0,np.inf],['0','1'],[[0],[1]]):
   with self.subTest(bad=arr),self.assertRaises(ValueError):
    binary_labels(arr)
  good=binary_labels(pd.Series([0.,1.,0.,1.]).to_numpy())
  self.assertEqual(good.tolist(),[0,1,0,1])
  self.assertEqual(str(good.dtype),'int8')
 def test_unknown_outcomes_require_explicit_mask_not_negative_conversion(self):
  a=pd.Series([0.,1.,np.nan,1.])
  known=a.notna()
  self.assertEqual(binary_labels(a.loc[known].to_numpy()).tolist(),[0,1,1])
  with self.assertRaises(ValueError):binary_labels(a.to_numpy())

if __name__=='__main__':
 unittest.main()
