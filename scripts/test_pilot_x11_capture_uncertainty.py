import tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np
import pilot_x9_routed_ranker as x9,pilot_x11_capture_uncertainty as x11
from test_pilot_x9_x10_synthetic_e2e import synth
class X11Tests(unittest.TestCase):
    def test_percentile_rank_and_daily_counts(self):
        ids=np.array(["b","a","c","d"]);days=x11.day_index(["d1","d1","d1","d2"])
        self.assertEqual(x11.percentile_rank([.5,.5,.1,.9],days,ids).tolist(),[2/3,1.0,1/3,1.0])  # tie broken by identity
        self.assertEqual(x11.daily_caught(np.array([.5,.5,.1,.9]),days,ids,[0,1,None,1],.3).tolist(),[1,1])
    def test_block_interval_is_deterministic_and_conserves_difference(self):
        d=np.r_[np.ones(30),np.zeros(31)];a=x11.block_interval(d);b=x11.block_interval(d)
        self.assertEqual(a,b);self.assertEqual(a["difference"],30);self.assertTrue(a["interval95"][0]<=30<=a["interval95"][1])
        z=x11.block_interval(np.zeros(20));self.assertEqual(z["interval95"],[0.0,0.0])
        with self.assertRaises(ValueError):x11.block_interval(np.zeros(3))
    def test_synthetic_end_to_end_reconciles(self):
        d,x=synth()
        with mock.patch.dict(x9.CAT_PARAMS,iterations=80,depth=4,learning_rate=.1),mock.patch.object(x11,"BLOCK",2):
            with tempfile.TemporaryDirectory() as t:
                real=x11.block_interval
                with mock.patch.object(x11,"block_interval",lambda diff:real(diff,200,2)):
                    r,res=x11.observed_train(d,x,"cancellation",Path(t))
        self.assertEqual(set(res),set(x9.SCENARIOS))
        for v in res.values():
            c=v["capacity"]["0.1"];self.assertEqual(set(c["caught"]),{"BINARY","RANK_MEAN","BLEND","ROUTED_MEAN"})
            if v["route"]=="BINARY":self.assertEqual(c["minusBinary"]["ROUTED_MEAN"]["difference"],0)
if __name__=="__main__":unittest.main()
