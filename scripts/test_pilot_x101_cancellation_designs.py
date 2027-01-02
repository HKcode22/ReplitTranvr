import unittest
import pilot_x101_cancellation_designs as x101
class X101Tests(unittest.TestCase):
    def test_small_model_is_smaller_than_base(self):
        base=x101.be.CAT_PARAMS
        self.assertLess(x101.SMALL["iterations"],base["iterations"]);self.assertGreater(x101.SMALL["l2_leaf_reg"],base.get("l2_leaf_reg",3))
if __name__=="__main__":unittest.main()
