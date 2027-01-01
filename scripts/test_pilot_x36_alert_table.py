import tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np
import pilot_x36_alert_table as x36,pilot_bank_matrix as bm,pilot_bank_experiments as be
from test_pilot_x14_weather_ablation_audit import synth
class X36Tests(unittest.TestCase):
    def test_alert_arithmetic(self):
        y=np.array([1.]*2+[0.]*8);days=[np.arange(10)];ids=np.array([str(i) for i in range(10)]);p=np.linspace(1,0,10)
        t=x36.alert_table(y,days,ids,[int(v) for v in y],p)["0.2"]
        self.assertEqual((t["flagsPer100"],t["caughtPer100"],t["falseAlarmsPer100"],t["missedPer100"]),(20.,20.,0.,0.))
    def test_end_to_end(self):
        d,f,w=synth(150);m,g=bm.assemble(d,f,w);m["localMinute"]=np.tile([360,600,900,1200],len(m))[:len(m)]
        with mock.patch.dict(be.CAT_PARAMS,iterations=15,depth=3,learning_rate=.1),mock.patch.dict(be.PARAMS,n_estimators=15,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            r=x36.run_target(m,g,"material_60",Path(t))
        self.assertIn("slices",r["periods"]["LATER"])
if __name__=="__main__":unittest.main()
