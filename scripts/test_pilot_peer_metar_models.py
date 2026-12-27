import unittest
from datetime import datetime,timedelta,timezone
import numpy as np
from pilot_peer_metar_models import summarize,peer_vector,NAMES,HUBS
from metar_history_study import WX,proxy_cutoff

class PeerWeather(unittest.TestCase):
    def test_partial_and_missing(self):
        def obs(vis,w,g,temp,dew):
            return dict(vsby=vis,sknt=w,gust=g,tmpf=temp,dwpf=dew)
        values=[obs(.5,30,40,30,29),obs(10,10,None,34,33),
                obs(2,20,None,20,10),None,None]
        x=dict(zip(NAMES,summarize(values)))
        self.assertEqual(x['peer_wx_observed_count'],3)
        self.assertAlmostEqual(x['peer_wx_low_visibility_share'],1/3)
        self.assertEqual(x['peer_wx_max_wind'],30)
        self.assertAlmostEqual(x['peer_wx_freezing_moisture_share'],1/3)
        self.assertTrue(np.isnan(x['peer_wx_max_gust']))
        empty=dict(zip(NAMES,summarize([None]*5)))
        self.assertEqual(empty['peer_wx_visibility_known'],0)
        self.assertTrue(np.isnan(empty['peer_wx_low_visibility_share']))
        with self.assertRaises(ValueError):summarize([None]*4)
    def test_same_utc_cutoff_excludes_future_conflict_and_origin(self):
        scheduled=datetime(2025,1,2,12,tzinfo=timezone.utc)
        cut=proxy_cutoff(scheduled,120)
        def row(vis):
            return tuple(dict(tmpf=40,dwpf=35,sknt=5,gust=8,vsby=vis)[k] for k in WX)
        indices={}
        for apt in HUBS:
            indices['2025-01',apt]=([cut,cut+timedelta(seconds=1)],
                {cut:row(10),cut+timedelta(seconds=1):row(.1)})
        # Origin severe observation MUST not be counted in peer data.
        indices['2025-01','ORD']=([cut],{cut:row(.1)})
        indices['2025-01','STL']=([cut],{cut:None})
        stale=cut-timedelta(hours=3,seconds=1)
        indices['2025-01','ATL']=([stale],{stale:row(.1)})
        x=dict(zip(NAMES,peer_vector(indices,'2025-01','ORD',scheduled)))
        self.assertEqual(x['peer_wx_observed_count'],3)
        self.assertEqual(x['peer_wx_low_visibility_share'],0)
        self.assertEqual(x['peer_wx_min_visibility'],10)
        self.assertTrue(np.isnan(peer_vector(indices,'2025-01','ORD',None)).all())
        del indices['2025-01','DEN']
        with self.assertRaises(ValueError):peer_vector(indices,'2025-01','ORD',scheduled)

if __name__=='__main__':unittest.main()
