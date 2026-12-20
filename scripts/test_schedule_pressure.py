import unittest
from schedule_pressure import census_rows,features,FIELDS
class PressureTests(unittest.TestCase):
    def row(self,n,time,carrier='AA',dest='BOS',day='2025-01-01'):
        return dict(zip(FIELDS,[day,carrier,n,'STL',dest,time]))
    def test_unique_schedule_counts_and_no_outcome_dependency(self):
        rows=[self.row('1','0800'),self.row('1','800'),self.row('2','0900'),self.row('3','1000','DL'),self.row('4','1100'),self.row('5','2400'),self.row('6','0800',day='2025-02-01')]
        a=census_rows(rows,'2025-01')
        b=census_rows([dict(r,Cancelled='1',DepDelay='9999',Tail_Number='LEAK') for r in rows],'2025-01')
        self.assertEqual(a,b)
        self.assertEqual(features(a,'2025-01-01','AA','STL','BOS',9),dict(origin_day_departures=4,origin_hour_departures=1,origin_adjacent_hours_departures=3,carrier_origin_hour_departures=1,route_day_departures=4))
    def test_no_invented_schedule_member(self):
        a=census_rows([self.row('1','0800')],'2025-01')
        with self.assertRaises(ValueError):features(a,'2025-01-01','AA','STL','BOS',9)
if __name__=='__main__':unittest.main()
