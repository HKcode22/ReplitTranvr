import tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np
import pilot_x27_feed_delay as x27,pilot_bank_matrix as bm,pilot_bank_experiments as be
from test_pilot_x14_weather_ablation_audit import synth
class X27Tests(unittest.TestCase):
    def test_delay_settings_are_fixed_and_never_shorter_than_x26(self):
        self.assertEqual(x27.LEADS,(210,330,450));self.assertEqual(min(x27.LEADS),x27.x26.LEAD)
    def test_end_to_end(self):
        d,f,w=synth(90);m,g=bm.assemble(d,f,w);m["localMinute"]=np.tile([360,600,900,1200],len(m))[:len(m)]
        with mock.patch.dict(be.CAT_PARAMS,iterations=15,depth=3,learning_rate=.1),mock.patch.dict(be.PARAMS,n_estimators=15,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            r=x27.run_target(m,g,"material_60",Path(t))
        self.assertEqual(set(r["keepsGain"]),{"MEAN_TODAY_210","MEAN_TODAY_330","MEAN_TODAY_450"})
if __name__=="__main__":unittest.main()
