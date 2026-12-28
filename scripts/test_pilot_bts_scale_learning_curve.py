import unittest
from unittest.mock import patch
from pathlib import Path
from pilot_bts_scale_learning_curve import build,require_legacy_scope
import pandas as pd
from pilot_bts_scale_learning_curve import MONTHS,CONFIGS,KEYS,FIELDS,quotas,choose,categorical_views
class ScaleTests(unittest.TestCase):
 def test_nested_month_quota_and_calendar(self):
  self.assertEqual(len(MONTHS),39);self.assertEqual(MONTHS[-1],'2026-03')
  months=[m for m in MONTHS if '2024'<=m[:4]<='2025']
  for n in (100000,500000,1000000,3000000):
   a=quotas(months,n);self.assertEqual(sum(a.values()),n);self.assertLessEqual(max(a.values()),125000)
  self.assertTrue(all(a<=b for a,b in zip(quotas(months,100000).values(),quotas(months,500000).values())))
  with self.assertRaises(ValueError):quotas(['2026-04'],100)
 def test_identity_selection_ignores_labels_and_order(self):
  d=pd.DataFrame([['2025-01-01',format(i,'064x'),*['A']*len(FIELDS),i%2,i%2] for i in range(8)],columns=KEYS)
  x=choose(d,'2025-01',3);y=choose(d.iloc[::-1].assign(cancellation=1-d.iloc[::-1].cancellation),'2025-01',5)
  self.assertEqual(x.identity.tolist(),y.identity.iloc[:3].tolist())
  with self.assertRaises(ValueError):choose(pd.concat([d,d.iloc[:1]]),'2025-01',3)
  with self.assertRaises(ValueError):choose(d,'2026-04',3)
 def test_categories_fit_only_on_training(self):
  a=pd.DataFrame({k:['a','b'] for k in FIELDS});b=pd.DataFrame({k:['new'] for k in FIELDS})
  _,x,y,d=categorical_views(a,b,b)
  self.assertTrue(x.isna().all().all());self.assertTrue(y.isna().all().all())
  self.assertEqual(d[FIELDS[0]],['a','b'])

 def test_disputed_legacy_run_refuses_before_fetch(self):
  with patch('pilot_bts_scale_learning_curve.fetch') as fetch:
   with self.assertRaisesRegex(ValueError,'April 2024'):require_legacy_scope()
   with self.assertRaisesRegex(ValueError,'April 2024'):build(Path('.'),Path('.'))
   fetch.assert_not_called()
