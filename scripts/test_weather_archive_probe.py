import unittest
from datetime import datetime,timezone
from weather_archive_probe import local_schedule_utc,select_forecast,parse_utc

class WeatherTests(unittest.TestCase):
    def test_zone_conversion_and_dst(self):
        self.assertEqual(local_schedule_utc("2026-04-01","1800","STL").isoformat(),"2026-04-01T23:00:00+00:00")
        self.assertIsNone(local_schedule_utc("2026-11-01","0130","STL"))
        self.assertIsNone(local_schedule_utc("2026-03-08","0230","STL"))
        self.assertIsNone(local_schedule_utc("2026-04-01","2400","STL"))
    def test_latest_issue_cutoff_and_validity(self):
        row={"product_id":"P1","ftype":"FM","fx_valid":"2026-04-01T20:00Z","fx_end_valid":"2026-04-02T01:00Z","sknt":"10","visibility":"6.01"}
        schedule=parse_utc("2026-04-01T23:00Z")
        old=parse_utc("2026-04-01T16:00Z")
        later=parse_utc("2026-04-01T16:45Z") # past assumed availability cutoff
        good={old:[row],later:[{**row,"product_id":"P2","sknt":"99"}]}
        data,status=select_forecast(good,schedule)
        self.assertEqual(status,"MATCHED_ARCHIVE_PROXY");self.assertEqual(data["wind_kt"],10)
        good[parse_utc("2026-04-01T16:15Z")]=[{**row,"product_id":"P3","ftype":"TEMPO"}]
        self.assertEqual(select_forecast(good,schedule)[1],"NO_UNAMBIGUOUS_FM_INTERVAL")
if __name__=="__main__":unittest.main()
