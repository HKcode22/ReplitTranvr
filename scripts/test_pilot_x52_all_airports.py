import tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np,pandas as pd
import pilot_x52_all_airports as x52
def leg(date,flight,origin,dest,dep,arr,delay=0,tail="N1",cancel=0):
    return dict(FlightDate=date,Reporting_Airline="HA",Flight_Number_Reporting_Airline=flight,Tail_Number=tail,Origin=origin,Dest=dest,OriginState="HI",DestState="HI",
        CRSDepTime=dep,CRSArrTime=arr,CRSElapsedTime=90,DepDelay=None if cancel else delay,ArrDelay=None if cancel else delay,Cancelled=cancel,Diverted=0,Distance=100)
class X52Tests(unittest.TestCase):
    def test_features_use_only_earlier_information(self):
        def day(i,late,own):return [leg(f"2025-03-0{i}",10,"OGG","HNL",1130,1300,late),leg(f"2025-03-0{i}",11,"HNL","LIH",900,1030,90,tail="N2"),
                                    leg(f"2025-03-0{i}",20,"HNL","KOA",1800,1930,own)]
        rows=sum((day(i,0,0) for i in (1,2,3)),[])+day(4,90,0)
        m=x52.build([pd.DataFrame(rows)],modulus=1)
        hit=m[(m.date=="2025-03-04")&(m.route=="HNL-KOA")].iloc[0]
        self.assertEqual((hit.usual_found,hit.usual_known_delay,hit.today_origin_n,hit.today_origin_share),(1.,90.,1.,1.))
        self.assertTrue(hit.hawaii);self.assertEqual((hit.material_30,hit.arrival_45),(0.,0.))
        changed=sum((day(i,0,0) for i in (1,2,3)),[])+day(4,90,500)
        other=x52.build([pd.DataFrame(changed)],modulus=1);again=other[(other.date=="2025-03-04")&(other.route=="HNL-KOA")].iloc[0]
        for k in (*x52.TODAY,*x52.INBOUND):self.assertEqual(str(hit[k]),str(again[k]),k)
        self.assertEqual(m[m.date=="2025-03-01"].usual_found.sum(),0)
    def test_the_protected_month_is_never_fetched(self):
        asked=[]
        def fake(year,month,folder):
            asked.append(f"{year}-{month:02d}");(folder/"m.csv").write_text(",".join(x52.RAW)+"\n");return {"csv_file":"m.csv"}
        with mock.patch.object(x52,"fetch",fake):list(x52.months())
        self.assertNotIn("2024-04",asked);self.assertEqual(len(asked),23)
    def test_study_runs_on_synthetic_rows(self):
        rng=np.random.default_rng(0);dates=[d.strftime("%Y-%m-%d") for d in pd.date_range("2024-01-01","2025-12-31")];n=len(dates)*12
        m=pd.DataFrame({"date":np.repeat(dates,12),"identity":[str(i) for i in range(n)],"hawaii":rng.random(n)<.1})
        for k in x52.FIELDS:m[k]=rng.choice(["a","b","c"],n)
        m["origin"]=rng.choice(["ORD","HNL"],n)
        for k in (*x52.TODAY,*x52.INBOUND):m[k]=rng.random(n)
        m["material_60"]=(rng.random(n)<.25).astype(float)
        with mock.patch.dict(x52.be.CAT_PARAMS,iterations=10,depth=3,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            r=x52.study(m,"material_60",Path(t))
        self.assertGreater(r["fitRows"]["LIVE_2024"],r["fitRows"]["LIVE"]);self.assertIn("hawaii",r["slices"]["LATER"])
if __name__=="__main__":unittest.main()
