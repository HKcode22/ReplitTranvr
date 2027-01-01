import tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np,pandas as pd
import pilot_x26_sameday_conditions as x26,pilot_bank_matrix as bm,pilot_bank_experiments as be
from test_pilot_x14_weather_ablation_audit import synth
class X26Tests(unittest.TestCase):
    def frame(self):
        return pd.DataFrame({"origin":["ORD"]*5,"dest":["ATL"]*5,"carrier":["AA"]*5,"cancellation":[1.,0.,1.,1.,0.],"material_60":[1.,0.,1.,1.,0.]})
    def test_only_flights_already_resolved_at_the_cutoff_count(self):
        m=self.frame();mins=np.array([0.,100.,290.,291.,500.])
        f=x26.sameday_features(m,mins)
        # Flight at 500 may use s<=290: rows 0,1,2 (row 3 at 291 is one minute too late).
        self.assertEqual(f.today_origin_n.iloc[4],3);self.assertAlmostEqual(f.today_origin_material_60_share.iloc[4],2/3)
        self.assertTrue(np.isnan(f.today_origin_material_60_share.iloc[0]));self.assertEqual(f.today_origin_n.iloc[1],0)
        changed=m.copy();changed.loc[[3,4],["cancellation","material_60"]]=1-changed.loc[[3,4],["cancellation","material_60"]]
        pd.testing.assert_series_equal(x26.sameday_features(changed,mins).iloc[4],f.iloc[4])
        with self.assertRaises(ValueError):x26.sameday_features(m,mins,lead=150)
    def test_destination_scope_uses_departures_from_destination_and_window_expires(self):
        m=self.frame();m.loc[0,"origin"]="ATL";m.loc[0,"dest"]="ORD"
        f=x26.sameday_features(m,np.array([0.,100.,2000.,2001.,2300.]))
        self.assertEqual(f.today_dest_departures_n.iloc[1],0);self.assertEqual(f.today_origin_n.iloc[4],2)  # 2000 and 2001 are resolved; 0 and 100 are outside the 12-hour window
        self.assertEqual(f.today_origin_n.iloc[2],0)  # everything earlier has expired
    def test_end_to_end(self):
        d,f,w=synth(90);m,g=bm.assemble(d,f,w);m["localMinute"]=np.tile([360,600,900,1200],len(m))[:len(m)]
        with mock.patch.dict(be.CAT_PARAMS,iterations=20,depth=3,learning_rate=.1),mock.patch.dict(be.PARAMS,n_estimators=20,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            r=x26.run_target(m,g,"material_60",Path(t))
        self.assertEqual(set(r["beatsReferenceBothPeriods"]),{"CAT_TODAY","LGB_TODAY","MEAN_CAT_LGBM","MEAN_TODAY"})
if __name__=="__main__":unittest.main()
