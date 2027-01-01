import tempfile,unittest
from pathlib import Path
from unittest import mock
from test_pilot_x14_weather_ablation_audit import synth
import numpy as np,pandas as pd
import pilot_x59_early_warning as x59
def leg(date,flight,origin,dest,dep,arr,delay=0):
    return dict(FlightDate=date,Reporting_Airline="AA",Flight_Number_Reporting_Airline=flight,Tail_Number="N1",Origin=origin,Dest=dest,CRSDepTime=dep,CRSArrTime=arr,CRSElapsedTime=90,DepDelay=delay,ArrDelay=delay,Cancelled=0)
class X59Tests(unittest.TestCase):
    def test_earlier_cutoff_sees_less(self):
        rows=[leg(f"2025-03-0{i}",n,o,d,t,a,90 if (i,n)==(4,10) else 0) for i in (1,2,3,4) for n,o,d,t,a in ((10,"MSN","ORD",1130,1300),(20,"ORD","ATL",1800,2100))]
        usual=x59.usual_tables([pd.DataFrame(rows)])
        pick=lambda h:usual[h][(usual[h].date=="2025-03-04")&(usual[h].origin=="ORD")].iloc[0]
        # 11:30 departure left at 13:00; the ORD flight at 18:00 has cutoffs 15:30 (T150) and 11:30 (T390).
        self.assertEqual(pick("T150").usual_known_delay,90);self.assertEqual((pick("T390").usual_state,pick("T390").usual_known_delay),(2.,0.))
        census=pd.DataFrame([{"date":"2025-03-04","carrier":"AA","origin":"ORD","dest":"DEN","localMinute":600,"cancellation":0.,"material_60":1.},
                             {"date":"2025-03-04","carrier":"AA","origin":"ORD","dest":"ATL","localMinute":1080,"cancellation":0.,"material_60":0.}])
        live=x59.live_frames(census.iloc[[1]],census,usual)
        self.assertEqual((live["T150"].today_origin_n.iloc[0],live["T390"].today_origin_n.iloc[0]),(1.,1.))
        self.assertEqual(len(live["T150"].columns),8+len(x59.x46.COLS));self.assertFalse(np.isnan(live["T150"].today_origin_material_60_share.iloc[0]))
    def test_study_runs_end_to_end_on_synthetic_rows(self):
        d,f,w=synth(150);rng=np.random.default_rng(1)
        frame=lambda cols:pd.DataFrame(rng.normal(size=(len(d),len(cols))),columns=cols)
        observed={h:(f,w) for h in x59.CUTOFFS};forecast={h:frame(list(x59.x30.COLS)) for h in x59.CUTOFFS};live={h:frame(["today_a",*x59.x46.COLS]) for h in x59.CUTOFFS}
        with mock.patch.dict(x59.x14.CAT_PARAMS,iterations=10,depth=3,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            r=x59.study(d,observed,forecast,live,"material_60",Path(t)/"o")
        self.assertEqual(set(r["verdict"]),{"T150","T390"});self.assertIn("TAF_LIVE_T390-minus-OBS_T390",r["periods"]["LATER"]["paired"])
if __name__=="__main__":unittest.main()
