import tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np
import pilot_x38_rolling_recalibration as x38,pilot_bank_matrix as bm,pilot_bank_experiments as be
from test_pilot_x14_weather_ablation_audit import synth
class X38Tests(unittest.TestCase):
    def test_shift_matches_recent_rate_and_ignores_today_and_yesterday(self):
        dates=np.repeat([f"2025-03-{d:02d}" for d in range(1,11)],600);p=np.full(len(dates),.1)
        y=np.tile(np.r_[np.ones(180),np.zeros(420)],10)
        out=x38.rolling(dates,p,y,7);self.assertAlmostEqual(out[-1],.3,places=3);self.assertAlmostEqual(out[0],.1)
        changed=y.copy();changed[-1200:]=1
        self.assertEqual(x38.rolling(dates,p,changed,7)[-1],out[-1])
    def test_end_to_end(self):
        d,f,w=synth(150);m,g=bm.assemble(d,f,w)
        with mock.patch.dict(be.CAT_PARAMS,iterations=15,depth=3,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            r=x38.run_target(m,g,"material_60",Path(t))
        self.assertEqual(set(r["helpsBothPeriods"]),{"ROLL_7","ROLL_14","ROLL_30"})
if __name__=="__main__":unittest.main()
