import unittest
import pandas as pd
from pilot_e09_novdec_frozen_cancel_bank import month_roles,MONTHS,TRANSFER_MONTHS
class FrozenTests(unittest.TestCase):
 def test_exact_chronological_roles(self):
    d=pd.DataFrame({"date":[m+"-01" for m in MONTHS+TRANSFER_MONTHS],"identity":list(range(12)),"split":"train"})
    self.assertEqual([int(a.sum()) for a in month_roles(d)],[8,2,2])
    with self.assertRaises(ValueError):month_roles(d.assign(date=d.date.replace("2025-12-01","2026-01-01")))
    with self.assertRaises(ValueError):month_roles(d.assign(identity=0))
    with self.assertRaises(ValueError):month_roles(d.assign(split="test"))
if __name__=="__main__":unittest.main()
