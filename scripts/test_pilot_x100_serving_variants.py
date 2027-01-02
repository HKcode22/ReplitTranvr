import math,unittest
from datetime import datetime,timedelta,timezone
import pilot_live_features as live
import pilot_scoring_service as svc
import pilot_x100_serving_variants as x100
import pilot_x101_cancellation_designs as x101
DEPARTURE=datetime(2025,9,15,18,0,tzinfo=timezone.utc)
def leg(minutes_before,late):
    sched=DEPARTURE-timedelta(minutes=minutes_before)
    return {"carrier":"WN","flight":1,"origin":"STL","dest":"DEN","schedDep":sched.isoformat(),"actualDep":(sched+timedelta(minutes=late)).isoformat(),"cancelled":False,"notDeparted":False}
class HorizonTests(unittest.TestCase):
    flight={"date":"2025-09-15","carrier":"WN","flight":2,"origin":"STL","dest":"DEN","schedDep":DEPARTURE.isoformat()}
    def test_early_horizon_reads_only_older_departures(self):
        # 300 minutes before: visible to the 2.5 hour model, not yet knowable 6.5 hours ahead.
        rows=[leg(300,90)]
        self.assertEqual(live.same_day(self.flight,rows,["STL"])["today_origin_n"],1.)
        self.assertEqual(live.same_day(self.flight,rows,["STL"],390)["today_origin_n"],0.)
        self.assertEqual(live.same_day(self.flight,[leg(500,90)],["STL"],390)["today_origin_material_60_share"],1.)
    def test_later_look_ranks_before_early_one(self):
        self.assertEqual(live.HORIZONS,{"T150":150,"T390":390})
    def test_mixed_horizons_are_refused(self):
        class M:
            def __init__(s,h):s.m={"categoricalFields":[],"horizon":h,"referenceColumns":[],"candidateColumns":[]}
        out=svc.score({"a":M("T150"),"b":M("T390")},{"flight":self.flight,"base":{},"asOf":(DEPARTURE-timedelta(hours=8)).isoformat()})
        self.assertIn("different horizons",out["reason"])
    def test_variants_name_only_real_columns(self):
        cols=["carrier","retained_x","net_faa_y","origin_full_taf_available","wx_wind","today_origin_n"]
        self.assertEqual(x100.families(cols,"FAA_NOTICES"),["retained_x","net_faa_y"])
        self.assertLess(x101.SMALL["depth"],6)
if __name__=="__main__":unittest.main()
