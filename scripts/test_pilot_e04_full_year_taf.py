import unittest
from unittest.mock import patch
import numpy as np,pandas as pd
from pilot_e04_full_year_taf import acquire,vectors,admitted,TAF_NAMES,AIRPORTS

class FullYearTafTests(unittest.TestCase):
    def test_protected_or_unapproved_before_network(self):
        with patch('pilot_e04_full_year_taf.urlopen') as f:
            for month,apt in [('2024-04','STL'),('2026-04','ORD'),('2025-01','DEN')]:
                with self.assertRaises(ValueError):acquire(month,apt)
            f.assert_not_called()
    def test_retry_exhaustion_is_explicit_missing(self):
        with patch('pilot_e04_full_year_taf.urlopen',side_effect=TimeoutError),patch('pilot_e04_full_year_taf.time.sleep'):
            data,rec=acquire('2025-12','STL')
        self.assertIsNone(data);self.assertEqual(rec['status'],'SOURCE_UNAVAILABLE')
        self.assertEqual(len(rec['failedAttempts']),3)
    def test_missing_source_retains_rows_nan(self):
        d=pd.DataFrame({'date':['2025-12-01','2025-12-01'],'origin':['STL','ORD'],'localMinute':[600,600]})
        w,s,by=vectors(d,{a:None for a in AIRPORTS},'2025-12')
        self.assertEqual(list(w.columns),list(TAF_NAMES));self.assertEqual(len(w),2)
        self.assertTrue(np.isnan(w.to_numpy()).all());self.assertEqual(s['SOURCE_UNAVAILABLE_OR_QUARANTINED'],2)
        self.assertEqual(by['STL']['SOURCE_UNAVAILABLE_OR_QUARANTINED'],1)
        with self.assertRaises(ValueError):vectors(d.assign(origin='DEN'),{a:None for a in AIRPORTS},'2025-12')
    def test_real_flight_support_required_each_role(self):
        good={'scheduled':1000,'boundedForecast':100}
        c={k:dict(good) for k in ['train','calibration','development']}
        self.assertTrue(admitted(c));c['calibration']['boundedForecast']=99;self.assertFalse(admitted(c))
        c['calibration']={'scheduled':10000,'boundedForecast':100};self.assertFalse(admitted(c))
if __name__=='__main__':unittest.main()
