import math,tempfile,unittest
from datetime import datetime,timezone
from pathlib import Path
from unittest import mock
import numpy as np,pandas as pd
import pilot_x22_forecast_weather as x22,pilot_x14_weather_ablation_audit as x14
from iem_taf_asof_candidates import FIELDS,archive,index_archive_issues
from test_pilot_x14_weather_ablation_audit import synth
def taf(issued,wind):
    row=dict.fromkeys(FIELDS,"");stamp=issued.replace("-","").replace(" ","").replace(":","")
    row.update(station="KORD",valid=issued,fx_valid=issued,fx_valid_end="2025-03-03 12:00",raw="x",is_tempo="False",is_amendment="False",sknt=str(wind),visibility="6.0",skyc="[]",skyl="[]",product_id=stamp+"-KORD",ftype="Forecast")
    return ",".join('"%s"'%row[k] for k in FIELDS)
class X22Tests(unittest.TestCase):
    def source(self):
        body=",".join(FIELDS)+"\n"+taf("2025-03-01 00:00",5)+"\n"+taf("2025-03-02 12:00",25)+"\n"
        g,_=archive(body.encode());return g,index_archive_issues(g)
    def test_earlier_cutoff_uses_earlier_forecast_and_never_the_future(self):
        s=self.source();dep=datetime(2025,3,2,20,0,tzinfo=timezone.utc)
        late=x22.segment_features(s,"ORD",dep,120);early=x22.segment_features(s,"ORD",dep,1440)
        self.assertEqual(late[0],25.);self.assertEqual(early[0],5.);self.assertEqual(late[6],1.)
        before=x22.segment_features(s,"ORD",datetime(2025,2,28,tzinfo=timezone.utc),120)
        self.assertTrue(math.isnan(before[0]));self.assertEqual(before[6],0.)
    def test_overlay_is_a_signal_not_zero_and_missing_source_is_unknown(self):
        overlay=x22.segment_features(({},{}),"ORD",datetime(2025,3,2,tzinfo=timezone.utc),120,selector=lambda *a,**k:{"status":"ACTIVE_TEMPORARY_OR_PROBABILITY_OVERLAY_UNRESOLVED"})
        self.assertEqual(overlay[7],1.);self.assertTrue(math.isnan(overlay[0]))
        self.assertTrue(math.isnan(x22.segment_features(None,"ORD",None,120)[7]))
    def test_study_end_to_end(self):
        d,f,w=synth(per_day=150);rng=np.random.default_rng(2)
        observed={h:(f,w) for h in x22.HORIZON};forecast={h:pd.DataFrame(rng.normal(size=(len(d),len(x22.TAF_COLS))),columns=list(x22.TAF_COLS)) for h in x22.HORIZON}
        with mock.patch.dict(x14.CAT_PARAMS,iterations=20,depth=3,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            r=x22.study(d,observed,forecast,"material_60",Path(t)/"m")
        self.assertEqual(len(r["fits"]),7);self.assertEqual(set(x22.verdict(r)["forecastAddsValueByHorizon"]),set(x22.HORIZON))
if __name__=="__main__":unittest.main()
