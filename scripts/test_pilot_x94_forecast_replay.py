import unittest
import pilot_x94_forecast_replay as x94,pilot_x30_full_forecast as x30
from test_pilot_x30_full_forecast import BODY
class X94Tests(unittest.TestCase):
    def test_only_recent_forecast_rows_are_sent(self):
        got=x94.recent_rows(BODY,"2025-03-04");products,_=x30.parse(got.encode(),"ORD")
        self.assertEqual([t.strftime("%d %H") for t in sorted(products)],["02 12"])
    def test_next_day_forecasts_are_sent_for_evening_departures(self):
        text="station,valid\nKORD,2025-11-29 12:00\nKORD,2025-12-01 00:00\nKORD,2025-12-02 00:00\n"
        self.assertEqual(x94.recent_rows(text,"2025-11-30").splitlines()[1:],["KORD,2025-11-29 12:00","KORD,2025-12-01 00:00"])
if __name__=="__main__":unittest.main()
