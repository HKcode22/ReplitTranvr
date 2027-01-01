import unittest
import pilot_x32_pilot_size as x32
class X32Tests(unittest.TestCase):
    def test_binomial_and_monotonic(self):
        self.assertAlmostEqual(x32.at_most(2,.5,0),.25);self.assertAlmostEqual(x32.at_most(2,.5,2),1.)
        r=x32.PERIODS["autumn (Sep-Dec)"];a=x32.row(20,r);b=x32.row(100,r)
        self.assertLess(a["expectedEvents"],b["expectedEvents"]);self.assertGreater(a["chanceFiveOrFewerEvents"],b["chanceFiveOrFewerEvents"])
        self.assertGreater(x32.legs_to_measure_recall(r,.05)["legs"],x32.legs_to_measure_recall(r,.10)["legs"])
if __name__=="__main__":unittest.main()
