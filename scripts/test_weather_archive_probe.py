import unittest
import io
import http.client
from unittest.mock import Mock
from datetime import datetime,timezone
from weather_archive_probe import local_schedule_utc,select_forecast,parse_utc,parse_archive,retrieve,diagnose_bounded_forecast

class WeatherTests(unittest.TestCase):
    def test_bounded_retry_for_observed_remote_disconnect(self):
        opener=Mock(side_effect=[http.client.RemoteDisconnected("closed"),io.BytesIO(b"data")])
        sleeper=Mock()
        self.assertEqual(retrieve("request",opener,sleeper),b"data")
        self.assertEqual(opener.call_count,2)
        sleeper.assert_called_once_with(5)
        opener=Mock(side_effect=http.client.RemoteDisconnected("closed"))
        with self.assertRaises(http.client.RemoteDisconnected):retrieve("request",opener,Mock())
        self.assertEqual(opener.call_count,3)
    def test_zone_conversion_and_dst(self):
        self.assertEqual(local_schedule_utc("2026-04-01","1800","STL").isoformat(),"2026-04-01T23:00:00+00:00")
        self.assertIsNone(local_schedule_utc("2026-11-01","0130","STL"))
        self.assertIsNone(local_schedule_utc("2026-03-08","0230","STL"))
        self.assertIsNone(local_schedule_utc("2026-04-01","2400","STL"))
    def test_observed_source_header_alias(self):
        data=b"station,valid,fx_valid,fx_valid_end,ftype,product_id,sknt,visibility\nKSTL,2026-04-01 16:00,2026-04-01 20:00,2026-04-02 01:00,FM,P1,10,6.01\n"
        groups,errors=parse_archive(data,"KSTL")
        self.assertEqual(errors,{})
        self.assertEqual(select_forecast(groups,parse_utc("2026-04-01T23:00Z"))[1],"MATCHED_ARCHIVE_PROXY")
        with self.assertRaises(ValueError):
            parse_archive(data.replace(b"fx_valid_end",b"unknown_end"),"KSTL")
    def test_bounded_forecast_diagnostic_is_not_eligible_weather(self):
        from datetime import timedelta
        issue=parse_utc("2026-04-01T16:00Z")
        segments=[{"product_id":"P1","ftype":"Forecast","fx_valid":"2026-04-01T20:00Z"},{"product_id":"P1","ftype":"Forecast","fx_valid":"2026-04-02T01:00Z"}]
        groups={issue:segments}
        self.assertEqual(diagnose_bounded_forecast(groups,parse_utc("2026-04-01T23:00Z")),"ADJACENT_FORECAST_BOUNDARY_ONLY")
        self.assertEqual(diagnose_bounded_forecast({issue:segments[:1]},parse_utc("2026-04-01T23:00Z")),"NO_ADJACENT_FORECAST_STARTS")
        self.assertNotEqual(diagnose_bounded_forecast(groups,parse_utc("2026-04-01T23:00Z")),"MATCHED_ARCHIVE_PROXY")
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
