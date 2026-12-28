import unittest
from unittest.mock import patch
from datetime import datetime,timezone
import math
import pandas as pd
from pilot_e04_full_year_rich import source_month,station_month,origin_faa,partition,MONTHS

class E04Tests(unittest.TestCase):
    def test_refuse_protected_before_network(self):
        self.assertEqual(len(MONTHS),15)
        with patch('pilot_e04_full_year_rich.fetch') as f,patch('pilot_e04_full_year_rich.retrieve') as r:
            for month in ('2024-04','2026-04','2026-10'):
                with self.assertRaises(ValueError):source_month(month)
                with self.assertRaises(ValueError):station_month(month,'STL')
            f.assert_not_called();r.assert_not_called()
    def test_notice_cutoff_and_missing(self):
        clock=datetime(2025,1,10,12,tzinfo=timezone.utc);cutoff=clock.timestamp()-150*60
        rec=lambda issue:{'issue':issue,'family':'GS','wx':1.,'staff':0.}
        idx={'STL':{'issueTimes':[cutoff-10,cutoff+1],'events':[rec(cutoff-10),rec(cutoff+1)],'ambiguousSourceMinutes':[]}}
        v,s=origin_faa(idx,'STL',clock);self.assertEqual(v[0],1);self.assertEqual(v[1],1)
        idx['STL']['ambiguousSourceMinutes']=[cutoff-1]
        self.assertTrue(all(math.isnan(x) for x in origin_faa(idx,'STL',clock)[0]))
        idx['STL']['ambiguousSourceMinutes']=[];idx['STL']['issueTimes']=[cutoff+1];idx['STL']['events']=[rec(cutoff+1)]
        self.assertTrue(all(math.isnan(x) for x in origin_faa(idx,'STL',clock)[0]))
    def test_role_mismatch(self):
        d=pd.DataFrame({'date':['2025-01-01','2026-01-01','2026-03-01'],'split':['train','calibration','development'],'identity':['a','b','c']})
        self.assertEqual(set(partition(d)),{'train','calibration','development'})
        d.loc[2,'split']='train'
        with self.assertRaises(ValueError):partition(d)
if __name__=='__main__':unittest.main()
