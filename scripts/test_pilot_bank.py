import tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np,pandas as pd
import pilot_bank_matrix as bm,pilot_bank_experiments as be
from test_pilot_x14_weather_ablation_audit import synth
class BankTests(unittest.TestCase):
    def test_history_never_sees_the_lag_window_or_the_future(self):
        d,_,_=synth(12);a=bm.history_features(d,7)
        flipped=d.copy();late=flipped.date>="2025-06-01";flipped.loc[late,["cancellation","material_60"]]=1-flipped.loc[late,["cancellation","material_60"]]
        b=bm.history_features(flipped,7)
        early=d.date<="2025-06-07"   # cut = date-7 < 2025-06-01
        pd.testing.assert_frame_equal(a[early],b[early]);self.assertFalse(a[~early].equals(b[~early]))
        first=d.date==d.date.min();self.assertTrue(a.loc[first,"hist7_route_cancellation_rate"].isna().all());self.assertTrue((a.loc[first,"hist7_route_n"]==0).all())
        with self.assertRaises(ValueError):bm.history_features(d,0)
    def test_network_counts_are_label_free(self):
        d,_,_=synth(12);a=bm.network_features_schedule(d)
        b=bm.network_features_schedule(d.assign(cancellation=1.,material_60=1.));pd.testing.assert_frame_equal(a,b)
        self.assertTrue((a.net_carrier_origin_day_share<=1).all())
    def test_beta_map_is_monotone(self):
        rng=np.random.default_rng(0);p=rng.uniform(.01,.9,3000);y=(rng.random(3000)<p).astype(int)
        q=be.beta_map(p,y,np.linspace(.01,.9,50));self.assertTrue((np.diff(q)>=-1e-12).all())
    def test_every_group_runs_end_to_end(self):
        d,f,w=synth(90);w=w.rename(columns={});m,g=bm.assemble(d,f,w)
        small=dict(iterations=25,depth=3,learning_rate=.1)
        with mock.patch.dict(be.CAT_PARAMS,small),mock.patch.dict(be.PARAMS,n_estimators=25,learning_rate=.1):
            for group in be.GROUPS:
                with tempfile.TemporaryDirectory() as t:
                    real=be.fit_cat
                    with mock.patch.object(be,"fit_cat",lambda c,cols,rows,weight=1.,**o:real(c,cols,rows,weight,**{k:v for k,v in o.items() if k not in("iterations","depth","learning_rate")})):
                        r=be.run_group(m,g,"material_60",group,Path(t))
                self.assertEqual(set(r["periods"]),{"TEST","LATER"},group);self.assertTrue(r["periods"]["TEST"]["candidates"],group)
if __name__=="__main__":unittest.main()
