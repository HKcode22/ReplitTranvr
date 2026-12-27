import unittest
import numpy as np,pandas as pd
from pilot_corrected_weather_fallback import assemble,FAA,FAA_PEERS,ORIGIN_WX,PEER_WX,VARIANTS
class TestWeatherFallback(unittest.TestCase):
 def test_matched_inventory_and_unknown_values(self):
  x=pd.DataFrame({k:[0.,np.nan] for k in (*FAA,*FAA_PEERS)})
  for i in range(45-len(x.columns)):x['static'+str(i)]=1.
  ow=np.full((2,len(ORIGIN_WX)),np.nan);pw=np.zeros((2,len(PEER_WX)))
  result=assemble(x,ow,pw)
  self.assertEqual({k:len(v.columns) for k,v in result.items()},VARIANTS)
  self.assertFalse(set(result['WEATHER_FALLBACK'])&set((*FAA,*FAA_PEERS)))
  self.assertTrue(result['FULL_WEATHER'][list(ORIGIN_WX)].isna().all().all())
  self.assertEqual(len(x.columns),45)
  with self.assertRaises(ValueError):assemble(x,ow[:1],pw)
