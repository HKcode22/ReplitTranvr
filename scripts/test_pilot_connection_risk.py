import tempfile,unittest
from pathlib import Path
import numpy as np,pandas as pd
import pilot_connection_risk as cr
def rows(n,dest,delay,cancel=0,date="2025-03-01"):
    return [dict(FlightDate=date,Reporting_Airline="AA",Origin="STL",Dest=dest,CRSArrTime=1300,ArrDelay=None if cancel else delay,Cancelled=cancel,Diverted=0)]*n
class ConnectionTests(unittest.TestCase):
    def setUp(self):self.table=cr.build_table(cr.prepare(pd.DataFrame(rows(40,"ORD",0)+rows(10,"ORD",100)+rows(10,"ORD",0,1)+rows(100,"ATL",0))))
    def test_estimates_back_off_when_a_group_is_small_and_refuse_impossible_layovers(self):
        r=cr.risk(self.table,"AA","STL","ORD",3,60)
        self.assertEqual((r["level"],r["flights"]),(0,60));self.assertAlmostEqual(r["probability"],20/60)
        self.assertAlmostEqual(cr.risk(self.table,"AA","STL","ORD",3,180)["probability"],10/60)
        self.assertEqual(cr.risk(self.table,"UA","JFK","SFO",0,60)["level"],3)
        self.assertEqual(cr.risk(self.table,"AA","STL","ORD",3,20)["status"],"NO_SCORE")
    def test_saved_table_gives_the_same_answers(self):
        with tempfile.TemporaryDirectory() as t:
            cr.save_table(self.table,Path(t)/"t.json");back=cr.load_table(Path(t)/"t.json")
        for args in (("AA","STL","ORD",3,60),("UA","JFK","ATL",3,90),("UA","JFK","SFO",0,60)):self.assertEqual(cr.risk(back,*args),cr.risk(self.table,*args))
    def test_evaluation_compares_with_one_flat_rate(self):
        test=cr.prepare(pd.DataFrame(sum((rows(20,"ORD",100,date=f"2025-07-{d:02d}")+rows(20,"ATL",0,date=f"2025-07-{d:02d}") for d in range(1,29)),[])))
        out=cr.evaluate(self.table,test)["60"];self.assertLess(out["brierTable"],out["brierFlat"]);self.assertEqual(out["arrivals"],1120)
if __name__=="__main__":unittest.main()
