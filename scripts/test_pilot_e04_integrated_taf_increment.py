import unittest
import tempfile
from pathlib import Path
import numpy as np,pandas as pd
from pilot_e04_integrated_taf_increment import sets_for,previous_roster,FIELDS,FAA,NET_FAA,COLUMNS,PEER_WX,DEST,TAF_NAMES
class IntegrationTests(unittest.TestCase):
    def setUp(self):
        self.d=pd.DataFrame({k:['STL' if k=='origin' else 'x'] for k in FIELDS})
        self.f=pd.DataFrame([[1.]*len(FAA+NET_FAA)],columns=FAA+NET_FAA)
        self.w=pd.DataFrame([[2.]*(len(COLUMNS)+len(PEER_WX)+len(DEST))],columns=tuple(COLUMNS)+tuple(PEER_WX)+DEST)
        self.t=pd.DataFrame([[np.nan]*len(TAF_NAMES)],columns=TAF_NAMES)
    def test_matched_increment_keeps_missing_forecast(self):
        x=sets_for(self.d,self.f,self.w,self.t)
        self.assertEqual(len(x['JOINT_TAF']),1)
        self.assertEqual(list(x['JOINT_TAF'].columns),list(x['JOINT'].columns)+list(TAF_NAMES))
        self.assertTrue(x['JOINT_TAF'][list(TAF_NAMES)].isna().all().all())
        with self.assertRaises(ValueError):sets_for(self.d,self.f,self.w,self.t.set_axis([1]))
        with self.assertRaises(ValueError):sets_for(self.d.assign(origin='LAX'),self.f,self.w,self.t)
    def test_reject_unpinned_archive_before_read(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'wrong.zip';p.write_bytes(b'wrong')
            with self.assertRaisesRegex(ValueError,'digest'):previous_roster(p)
if __name__=='__main__':unittest.main()
