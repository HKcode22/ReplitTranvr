import unittest
from pilot_x10_catboost_grid import choose,GRID
def b(**o):
    v={k:.05 for k in GRID};v.update(o);return v
class X10Tests(unittest.TestCase):
    def test_default_kept_unless_one_percent_better(self):
        self.assertEqual(choose(b()),"DEFAULT_D6_LR035")
        self.assertEqual(choose(b(D4_LR035=.0496)),"DEFAULT_D6_LR035")   # 0.8% better: keep default
        self.assertEqual(choose(b(D4_LR035=.0495)),"D4_LR035")           # exactly 1%: replace
        self.assertEqual(choose(b(D4_LR035=.049,D8_LR035=.048)),"D8_LR035")
    def test_ties_are_deterministic_and_inputs_validated(self):
        self.assertEqual(choose(b(D4_LR035=.04,D4_LR070=.04)),"D4_LR035")
        with self.assertRaises(ValueError):choose({"DEFAULT_D6_LR035":.05})
        with self.assertRaises(ValueError):choose(b(D4_LR035=float("nan")))
if __name__=="__main__":unittest.main()
