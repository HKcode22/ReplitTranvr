import tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np
import pilot_x31_warning_ladder as x31,pilot_x14_weather_ablation_audit as x14
from test_pilot_x14_weather_ablation_audit import synth
class X31Tests(unittest.TestCase):
    def test_budget_is_shared_and_flights_are_not_counted_twice(self):
        n=100;days=[np.arange(n)];ids=np.array([f"{i:03d}" for i in range(n)]);labels=[1 if i<10 else 0 for i in range(n)]
        same=np.linspace(1,0,n);scores={h:same for h in x31.ORDER}
        c,e=x31.ladder(scores,days,ids,labels,(.03,.03,.04));self.assertEqual((c[0],e[0]),(10,6))
        c,e=x31.ladder(scores,days,ids,labels,(0.,0.,.1));self.assertEqual((c[0],e[0]),(10,0))
    def test_study_end_to_end(self):
        d,f,w=synth(150);features={h:(f,w) for h in x31.ORDER}
        with mock.patch.dict(x14.CAT_PARAMS,iterations=15,depth=3,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            r=x31.study(d,features,"material_60",Path(t)/"m")
        self.assertEqual(set(r["periods"]["TEST"]["policies"]),set(x31.SPLITS))
if __name__=="__main__":unittest.main()
