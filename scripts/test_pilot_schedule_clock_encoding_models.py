import unittest
import numpy as np
import pandas as pd
from pilot_schedule_clock_encoding_models import clock_features,NEW
class ClockEncoding(unittest.TestCase):
    def test_clock_cycle_and_leap_year(self):
        s=pd.DataFrame({'date':['2025-01-01','2025-01-01','2024-12-31','2024-01-01'],
            'localMinute':[0,1439,720,0]},index=[2,4,6,8])
        x=clock_features(s)
        self.assertEqual(list(x.columns),list(NEW))
        self.assertTrue(x.index.equals(s.index))
        self.assertTrue(np.isfinite(x.to_numpy()).all())
        self.assertAlmostEqual(x.iloc[0].departure_clock_sin,0)
        self.assertAlmostEqual(x.iloc[0].departure_clock_cos,1)
        self.assertGreater(x.iloc[1].departure_clock_cos,.99)
        self.assertAlmostEqual(x.iloc[2].departure_clock_cos,-1)
        self.assertAlmostEqual(x.iloc[2].service_year_phase_sin,np.sin(2*np.pi*365/366))
    def test_reject_leaky_or_invalid_inputs(self):
        s=pd.DataFrame({'date':['2025-01-01'],'localMinute':[60]})
        for bad in [s.assign(cancellation=1),s.assign(localMinute=1440),
                    s.assign(localMinute=1.5),s.assign(localMinute=np.nan),
                    s.assign(date='2025-02-30'),s.assign(date='2025-1-1')]:
            with self.assertRaises(ValueError):clock_features(bad)
if __name__=='__main__':unittest.main()
