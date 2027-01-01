import unittest
import numpy as np,pandas as pd
import pilot_x33_data_truth as x33
def raw(cancel,delay,dest="ATL",state="GA",origin="ORD",time=900):
    return dict(FlightDate="2025-01-02",Reporting_Airline="AA",Origin=origin,Dest=dest,CRSDepTime=time,Cancelled=cancel,Diverted=0,DepDelay=delay,DestState=state)
class X33Tests(unittest.TestCase):
    def test_labels_mismatch_and_coverage(self):
        r=pd.DataFrame([raw(0,75),raw(1,np.nan,time=1000),raw(0,5,dest="HNL",state="HI",origin="MSN")])
        m=pd.DataFrame({"date":["2025-01-02"]*2,"carrier":["AA"]*2,"origin":["ORD"]*2,"dest":["ATL"]*2,"localMinute":[540,600],"cancellation":[0.,1.],"material_60":[0.,1.]})
        a,c=x33.month_audit(m,r)
        self.assertEqual((a["joined"],a["cancellationMismatch"],a["material60Mismatch"]),(2,0,1))
        self.assertEqual((a["hawaiiFlights"],a["hawaiiFromHubs"]),(1,0));self.assertEqual(c["all"]["all"]["m60"],2.)
        rates=x33.compare(m,[c]);self.assertEqual(rates["all:all:material_60"]["census"],1.)
if __name__=="__main__":unittest.main()
