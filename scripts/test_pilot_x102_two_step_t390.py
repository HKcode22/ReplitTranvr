import unittest
import pilot_x102_two_step_t390 as x102
class X102Tests(unittest.TestCase):
    def test_uses_longer_horizon(self):
        src=open(x102.__file__).read();self.assertIn('"T390"',src);self.assertNotIn('"T150"',src)
if __name__=="__main__":unittest.main()
