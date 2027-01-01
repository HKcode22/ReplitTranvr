import unittest
import pandas as pd
import pilot_x46_usual_inbound as x46
def leg(date,flight,origin,dest,dep,arr,depd=0,arrd=0,tail="N1",cancel=0):
    return dict(FlightDate=date,Reporting_Airline="AA",Flight_Number_Reporting_Airline=flight,Tail_Number=tail,Origin=origin,Dest=dest,CRSDepTime=dep,CRSArrTime=arr,CRSElapsedTime=90,DepDelay=depd,ArrDelay=arrd,Cancelled=cancel)
def day(d,tail="N1",depd=0):
    return [leg(d,10,"MSN","ORD",1130,1300,depd,depd,tail),leg(d,20,"ORD","ATL",1500,1800,tail=tail)]
class X46Tests(unittest.TestCase):
    def run_build(self,last):
        rows=sum((day(f"2025-03-0{i}") for i in (1,2,3)),[])+last
        f=x46.build([pd.DataFrame(rows)])
        return f[(f.date=="2025-03-04")&(f.origin=="ORD")].iloc[0]
    def test_usual_flight_is_used_and_todays_tail_is_not(self):
        late=self.run_build(day("2025-03-04",depd=200))
        swapped=self.run_build([leg("2025-03-04",10,"MSN","ORD",1130,1300,200,200,"N1"),leg("2025-03-04",20,"ORD","ATL",1500,1800,tail="N999")])
        self.assertEqual((late.usual_found,late.usual_state),(1.,2.))   # due 11:30, cutoff 12:30, not departed
        self.assertEqual(late.usual_known_delay,60)
        pd.testing.assert_series_equal(late,swapped)
    def test_first_days_have_no_history(self):
        f=x46.build([pd.DataFrame(day("2025-03-01")+day("2025-03-02"))])
        self.assertTrue((f[f.origin=="ORD"].usual_found==0).all())
if __name__=="__main__":unittest.main()
