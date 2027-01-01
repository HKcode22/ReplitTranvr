import tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np,pandas as pd
import pilot_x28_observable_sameday as x28,pilot_bank_matrix as bm,pilot_bank_experiments as be
from test_pilot_x14_weather_ablation_audit import synth
class X28Tests(unittest.TestCase):
    def test_later_cancellation_of_an_already_late_flight_cannot_change_inputs(self):
        m=pd.DataFrame({"origin":["ORD"]*3,"dest":["ATL"]*3,"carrier":["AA"]*3,"cancellation":[0.,0.,0.],"material_60":[1.,0.,0.]})
        mins=np.array([0.,100.,500.]);before=x28.observable_features(m,mins)
        after=m.copy();after.loc[0,"cancellation"]=1.   # delayed at the cutoff, cancelled later; material_60 unchanged
        pd.testing.assert_frame_equal(before,x28.observable_features(after,mins))
        self.assertFalse(any("cancellation" in c for c in before.columns))
        self.assertAlmostEqual(before.today_origin_material_60_share.iloc[2],.5)
    def test_end_to_end(self):
        d,f,w=synth(90);m,g=bm.assemble(d,f,w);m["localMinute"]=np.tile([360,600,900,1200],len(m))[:len(m)]
        with mock.patch.dict(be.CAT_PARAMS,iterations=15,depth=3,learning_rate=.1),mock.patch.dict(be.PARAMS,n_estimators=15,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            r=x28.run_target(m,g,"cancellation",Path(t))
        self.assertEqual(len(r["keepsGain"]),6)
if __name__=="__main__":unittest.main()
