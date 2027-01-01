import tempfile,unittest
from pathlib import Path
from datetime import datetime,timezone
import pandas as pd
import pilot_x75_rehearsal as x75
def leg(flight,origin,dest,dep,arr,delay):
    return dict(FlightDate="2025-09-15",Reporting_Airline="AA",Flight_Number_Reporting_Airline=flight,Tail_Number="N1",Origin=origin,Dest=dest,CRSDepTime=dep,CRSArrTime=arr,CRSElapsedTime=90,DepDelay=delay,ArrDelay=delay,Cancelled=0)
class X75Tests(unittest.TestCase):
    def test_records_are_utc_and_future_times_are_hidden(self):
        legs=x75.records(pd.DataFrame([leg(10,"MSN","ORD",1130,1300,120),leg(20,"ORD","ATL",1500,1800,0)]),["2025-09-15"])
        inbound=next(r for r in legs if r["flight"]==10);self.assertEqual(inbound["schedArr"],"2025-09-15T18:00:00+00:00")
        seen=x75.as_of_view(legs,datetime(2025,9,15,17,30,tzinfo=timezone.utc))
        again=next(r for r in seen if r["flight"]==10);self.assertEqual((again["actualArr"],again["cancelled"]),("",False))
        self.assertEqual(again["actualDep"],"")   # due 16:30Z, really left 18:30Z
    def test_a_record_that_arrived_without_a_departure_time_is_not_called_waiting(self):
        view=x75.as_of_view([{"actualDep":"","actualArr":"2025-09-15T10:00:00+00:00"}],datetime(2025,9,15,12,tzinfo=timezone.utc))
        self.assertFalse(view[0]["notDeparted"])
    def test_replay_scores_logs_and_compares(self):
        legs=x75.records(pd.DataFrame([leg(20,"ORD","ATL",1500,1800,75),leg(30,"ORD","DFW",1700,2000,0)]),["2025-09-15"])
        fields=["carrier","origin","dest","route"]
        class Fake:
            m={"categoricalFields":fields,"referenceColumns":fields,"candidateColumns":fields,"categories":{k:["AA","ORD","ATL","ORD-ATL"] for k in fields}}
            cat=None
            def score(self,rows):return pd.DataFrame({"probability":[.4],"model":["REFERENCE_NO_LIVE_STATUS"]},index=rows.index)
        rows=pd.DataFrame([{"carrier":"AA","origin":"ORD","dest":"ATL","route":"ORD-ATL","localMinute":900}],index=[7])
        with tempfile.TemporaryDirectory() as t:
            log=Path(t)/"l.jsonl"
            diffs,skipped=x75.replay_day("2025-09-15",rows,legs,{"historyThrough":"2025-09-14","table":{}},{"material_60":Fake()},{"material_60":pd.Series([.4],index=[7])},log)
            frozen=x75.shadow.read(log)
        self.assertEqual((diffs["material_60"],skipped),([0.0],0));self.assertEqual([r["kind"] for r in frozen],["prediction","outcome"]);self.assertEqual(frozen[1]["material_60"],1)
    def test_acceptance_never_passes_on_nothing(self):
        good={"scored":400,"within001":1.}
        self.assertTrue(x75.accept({"flights":400,"parity":{"a":good}},["a"]))
        for day in ({"flights":400,"parity":{}},{"flights":0,"parity":{"a":{"scored":0,"within001":1.}}},{"flights":400,"parity":{"a":{"scored":379,"within001":1.}}},
                    {"flights":400,"parity":{"a":{"scored":400,"within001":.98}}}):
            self.assertFalse(x75.accept(day,["a"]),day)
if __name__=="__main__":unittest.main()
