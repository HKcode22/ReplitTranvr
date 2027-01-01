import tempfile,unittest
from datetime import datetime,timedelta,timezone
from pathlib import Path
from unittest import mock
import numpy as np,pandas as pd
import pilot_x17_notice_horizon as x17,pilot_x14_weather_ablation_audit as x14
from test_pilot_x14_weather_ablation_audit import synth
class X17Tests(unittest.TestCase):
    def test_shift_moves_cutoff_earlier_only(self):
        seen=[]
        def faa(index,airport,clock):seen.append(clock);return [0.]*len(x17.FAA),"x"
        s=pd.DataFrame({"date":["2025-03-02"],"origin":["ORD"],"dest":["ATL"],"localMinute":[600]})
        with mock.patch.object(x17,"origin_faa",faa),mock.patch.object(x17,"network_features",lambda *a:([0.]*len(x17.NET_FAA),"x")),mock.patch.object(x17,"weather_features",lambda i,c,h:([0.]*len(x17.COLUMNS),"x")),mock.patch.object(x17,"select_observation",lambda *a:(None,"x")),mock.patch.object(x17,"summarize",lambda o:[0.]*len(x17.PEER_WX)):
            for shift in (0,240):x17.shifted_vectors(s,{},{a:None for a in x17.HUBS},shift)
            with self.assertRaises(ValueError):x17.shifted_vectors(s,{},{},-1)
        self.assertEqual(seen[0]-seen[1],timedelta(minutes=240));self.assertEqual(seen[0],datetime(2025,3,2,16,0,tzinfo=timezone.utc))
    def test_zero_shift_matches_e04_vectors(self):
        from pilot_e04_full_year_rich import vectors
        from metar_history_study import parse_observations
        from pilot_six_hub_methistory import WX
        rows="station,valid,"+",".join(WX)+"\n"
        weather={}
        for a in x17.HUBS:
            body=rows+"".join(f"{a},2025-03-02 {h:02d}:53,"+",".join(["10"]*len(WX))+"\n" for h in range(24))
            weather[a]=parse_observations(body.encode(),a)[0]
        index={a:{"ambiguousSourceMinutes":[],"issueTimes":[],"events":[]} for a in x17.HUBS}
        s=pd.DataFrame({"date":["2025-03-02"]*2,"origin":["ORD","ATL"],"dest":["ATL","LAX"],"localMinute":[900,1200]})
        with mock.patch.object(x17,"network_features",lambda *a:([0.]*len(x17.NET_FAA),"x")),mock.patch("pilot_e04_full_year_rich.network_features",lambda *a:([0.]*len(x17.NET_FAA),"x")):
            f,w,_=vectors(s,index,weather,"2025-03");g,v=x17.shifted_vectors(s,index,weather,0)
        pd.testing.assert_frame_equal(f,g);pd.testing.assert_frame_equal(w,v)
    def test_samples_are_nested(self):
        ids=pd.Series(["%064x"%i for i in range(4000)]);h=x17.subsample(ids,.5);q=x17.subsample(ids,.25)
        self.assertTrue((h|~q).all());self.assertTrue(.46<h.mean()<.54 and .22<q.mean()<.28)
    def test_study_end_to_end(self):
        d,f,w=synth(per_day=150)
        features={h:(f,w) for h in x17.HORIZONS}
        with mock.patch.dict(x14.CAT_PARAMS,iterations=30,depth=4,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            r=x17.study(d,features,"material_60",Path(t)/"m")
        self.assertEqual(len(r["fits"]),7);self.assertEqual(set(r["horizon"]["LATER"]["capture10"]),{"T150","T390","T1470","STATIC"})
        self.assertEqual(r["horizon"]["TEST"]["paired"]["T390-minus-T150"]["capture10"]["difference"],0)
if __name__=="__main__":unittest.main()
