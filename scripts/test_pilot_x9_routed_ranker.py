import unittest
import numpy as np,pandas as pd
from pilot_x9_routed_ranker import route_decision,roles9,capture,grouped
def frame():
    rows=[]
    for m in range(1,9):
        for day in (1,15):
            for i in range(4):
                dt=f"2025-{m:02d}-{day:02d}";rows.append({"date":dt,"identity":f"{m:02d}{day:02d}{i}".ljust(64,"a")})
    return pd.DataFrame(rows)
class X9Tests(unittest.TestCase):
    def test_route_rule_is_exact_and_conservative(self):
        self.assertEqual(route_decision(100,110,200),"RANK")
        self.assertEqual(route_decision(100,109,200),"BINARY")
        self.assertEqual(route_decision(100,500,99),"BINARY")   # too few selection events
        self.assertEqual(route_decision(0,0,200),"BINARY")      # degenerate zero tie never routes to the ranker
        self.assertEqual(route_decision(0,1,200),"RANK")
        with self.assertRaises(ValueError):route_decision(-1,1,200)
        with self.assertRaises(ValueError):route_decision(1.5,2,200)
    def test_roles_disjoint_chronological_and_selection_is_april_only(self):
        d=frame();tr,sel,ca,ev=roles9(d)
        self.assertEqual(set(d.date[tr].str[:7]),{"2025-01","2025-02","2025-03"});self.assertEqual(set(d.date[sel].str[:7]),{"2025-04"})
        self.assertEqual(set(d.date[ca].str[:7]),{"2025-05","2025-06"});self.assertEqual(set(d.date[ev].str[:7]),{"2025-07","2025-08"})
        self.assertTrue((tr.astype(int)+sel+ca+ev==1).all())
        with self.assertRaises(ValueError):roles9(d[~d.date.str.startswith("2025-08")])
    def test_fit_grouping_refuses_selection_or_later_rows(self):
        d=frame();tr,sel,ca,ev=roles9(d)
        ix,g,_=grouped(d,tr);self.assertEqual(g.sum(),tr.sum())
        with self.assertRaises(ValueError):grouped(d,tr|sel)
    def test_capture_counts_known_events_only(self):
        ids=[("%064x"%i) for i in range(10)];dates=["2025-04-01"]*10
        labels=[1,0,None,1,0,0,0,0,0,0];p=np.linspace(.9,.1,10)
        self.assertEqual(capture(dates,ids,labels,p,.2),1)  # top 2 slots = rows 0,1 -> one known event
if __name__=="__main__":unittest.main()
