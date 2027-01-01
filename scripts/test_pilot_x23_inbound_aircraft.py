import math,tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np,pandas as pd
import pilot_x23_inbound_aircraft as x23,pilot_bank_matrix as bm,pilot_bank_experiments as be
from test_pilot_x14_weather_ablation_audit import synth
def leg(origin,dest,dep,arr,elapsed,depd,arrd,cancel=0):
    return dict(FlightDate="2025-03-01",Reporting_Airline="AA",Tail_Number="N100",Origin=origin,Dest=dest,CRSDepTime=dep,CRSArrTime=arr,CRSElapsedTime=elapsed,DepDelay=depd,ArrDelay=arrd,Cancelled=cancel)
class X23Tests(unittest.TestCase):
    def feat(self,depd,arrd):
        # inbound lands at ORD 13:00 local (90 min flight); outbound leaves ORD 14:00, cutoff 11:30
        raw=pd.DataFrame([leg("MSN","ORD",1130,1300,90,depd,arrd),leg("ORD","ATL",1400,1700,120,0,0)])
        return x23.inbound_features(raw).iloc[0]
    def test_only_what_is_observable_at_cutoff(self):
        on_time=self.feat(0,0);late=self.feat(100,100)
        self.assertEqual(on_time.inbound_state,1.);self.assertEqual(on_time.inbound_known_delay,0)   # departed 11:30, airborne
        self.assertEqual(late.inbound_state,2.);self.assertEqual(late.inbound_known_delay,0)          # due 11:30, not departed yet
        self.assertEqual(self.feat(-10,-10).inbound_turn_min,60)
        # what happens after the cutoff cannot change the inputs
        pd.testing.assert_series_equal(self.feat(40,40),self.feat(200,200))
    def test_no_inbound_and_cancelled_outbound(self):
        raw=pd.DataFrame([leg("ORD","ATL",1400,1700,120,0,0),leg("ORD","ATL",1800,2100,120,np.nan,np.nan,1)])
        f=x23.inbound_features(raw);self.assertEqual(len(f),1);self.assertEqual(f.inbound_found.iloc[0],0.)
    def test_end_to_end(self):
        d,f,w=synth(250);m,g=bm.assemble(d,f,w);m["localMinute"]=np.tile([360,600,900,1200],len(m))[:len(m)]
        rng=np.random.default_rng(1);inb=pd.DataFrame(rng.normal(size=(len(m),5)),columns=list(x23.COLS),index=m.index)
        with mock.patch.dict(be.CAT_PARAMS,iterations=15,depth=3,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            r=x23.study(m,g,inb,Path(t))
        self.assertIn("addsValueOverSameDay",r);self.assertLess(r["rows"],len(m)+1)
if __name__=="__main__":unittest.main()
