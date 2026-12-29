import unittest
import numpy as np
from pilot_e09_latest_routing import route
class RoutingTest(unittest.TestCase):
    def test_fixed_routing_and_refusals(self):
        np.testing.assert_array_equal(route(['STL','JFK'],[.1,.2],[.3,.4]),[.1,.4])
        with self.assertRaises(ValueError):route(['SJC'],[.1],[.2])
        with self.assertRaises(ValueError):route(['STL'],[np.nan],[.2])
        with self.assertRaises(ValueError):route(['STL'],[.1],[1.1])
if __name__=='__main__':unittest.main()
