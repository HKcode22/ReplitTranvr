import unittest
from datetime import datetime,timedelta,timezone
from tail_chain_audit import flight,qualify,local_utc,integer_time,analyze,flag
class TailStudy(unittest.TestCase):
 def test_same_aircraft_prior_arrival_known_at_cutoff(self):
    a={"FlightDate":"2026-04-01","Reporting_Airline":"AA","Flight_Number_Reporting_Airline":"101","Origin":"ATL","Dest":"ORD","CRSDepTime":"0700","CRSArrTime":"0815","CRSElapsedTime":"135","Tail_Number":"N1234","Cancelled":"0","Diverted":"0","ArrDelay":"20","DepDelay":"5"}
    b={"FlightDate":"2026-04-01","Reporting_Airline":"AA","Flight_Number_Reporting_Airline":"102","Origin":"ORD","Dest":"ATL","CRSDepTime":"1800","CRSArrTime":"2050","CRSElapsedTime":"110","Tail_Number":"N1234","Cancelled":"0","Diverted":"0","ArrDelay":"0","DepDelay":"70"}
    prev,cur=flight(a),flight(b)
    self.assertIsNotNone(prev);self.assertIsNotNone(cur)
    self.assertTrue(qualify(prev,cur,timedelta(hours=6)))
    self.assertTrue(qualify(prev,cur,timedelta(minutes=90)))
    self.assertFalse(qualify(prev,cur,timedelta(hours=24)))
    self.assertFalse(qualify(prev,{**cur,"tail":"N5678"},timedelta(hours=6)))
    self.assertFalse(qualify(prev,{**cur,"origin":"ATL"},timedelta(hours=6)))
    report=analyze([a,b])
    self.assertEqual(report["cutoff_like_groups"]["T6"]["prior_leg_matched"],1)
 def test_bts_decimal_outcome_flags(self):
    self.assertEqual(flag('0.00'),0)
    self.assertEqual(flag('1.00'),1)
    self.assertIsNone(flag(''))
    a={'FlightDate':'2026-04-01','Reporting_Airline':'AA','Flight_Number_Reporting_Airline':'103','Origin':'ATL','Dest':'ORD','CRSDepTime':'0700','CRSArrTime':'0815','CRSElapsedTime':'135','Tail_Number':'N1234','Cancelled':'0.00','Diverted':'0.00','ArrDelay':'20.00','DepDelay':'65.00'}
    f=flight(a)
    self.assertEqual(f['outcome'],1)
    self.assertIsNotNone(f['actual_arrival'])
 def test_timezone_and_missing_outcomes(self):
    self.assertEqual(local_utc("2026-04-01",600,"ORD").isoformat(),"2026-04-01T15:00:00+00:00")
    self.assertIsNone(local_utc("2026-11-01",90,"ORD"))
    self.assertIsNone(integer_time("2400"))
    self.assertIsNone(flight({"FlightDate":"2026-04-01","Origin":"ORD","Dest":"JFK","CRSDepTime":"0800","CRSArrTime":"1000","CRSElapsedTime":"30"}))
if __name__=="__main__":unittest.main()
