import unittest
from unittest.mock import patch
from datetime import datetime,timezone
import math
import pandas as pd
from pilot_e04_full_year_rich import source_month,station_month,origin_faa,partition,MONTHS,audit_target_nesting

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
    def test_nested_composite_and_unknown_outcomes(self):
        d=pd.DataFrame({'cancellation':[1.,0.,0.,float('nan'),1.,float('nan')],
                        'material_60':[1.,0.,1.,1.,float('nan'),float('nan')]})
        result=audit_target_nesting(d)
        self.assertEqual(result,{'bothKnown':3,'unknownEither':3,
            'cancelledWithKnownMaterial60':1,'cancelKnown':4,'material60Known':4,
            'nestedViolations':0})
        self.assertTrue(pd.isna(d.loc[4,'material_60']))
        self.assertTrue(pd.isna(d.loc[5,'cancellation']))
    def test_cancel_positive_material60_negative_refuses_before_fit(self):
        d=pd.DataFrame({'cancellation':[0,1,0],'material_60':[0,0,1]})
        with self.assertRaisesRegex(ValueError,'not nested'):
            audit_target_nesting(d)
    def test_composite_nonbinary_and_missing_columns_refuse(self):
        for bad in (pd.DataFrame({'cancellation':[0,2],'material_60':[0,1]}),
                    pd.DataFrame({'cancellation':[0],'material_60':[float('inf')]}),
                    pd.DataFrame({'cancellation':[0]})):
            with self.subTest(columns=tuple(bad.columns)):
                with self.assertRaises(ValueError):audit_target_nesting(bad)
    def test_partition_rechecks_target_nesting(self):
        d=pd.DataFrame({'date':['2025-01-01','2026-01-01','2026-03-01'],
                        'split':['train','calibration','development'],
                        'identity':['a','b','c'],'cancellation':[0.,1.,0.],
                        'material_60':[0.,0.,1.]})
        with self.assertRaisesRegex(ValueError,'not nested'):partition(d)
        d.loc[1,'material_60']=1.
        self.assertEqual(set(partition(d)),{'train','calibration','development'})
    def test_role_mismatch(self):
        d=pd.DataFrame({'date':['2025-01-01','2026-01-01','2026-03-01'],'split':['train','calibration','development'],'identity':['a','b','c']})
        self.assertEqual(set(partition(d)),{'train','calibration','development'})
        d.loc[2,'split']='train'
        with self.assertRaises(ValueError):partition(d)
if __name__=='__main__':unittest.main()
