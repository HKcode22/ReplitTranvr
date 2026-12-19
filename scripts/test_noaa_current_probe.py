import unittest,io,json
from noaa_current_probe import collect
class Response(io.BytesIO):
    status=200
class ProbeTests(unittest.TestCase):
    def test_receipt_and_no_made_up_history(self):
        times=iter(["2026-12-19T06:00:00Z","2026-12-19T06:00:01Z"])
        result=collect("taf",lambda req,timeout:Response(json.dumps([{"rawTAF":"TAF KSTL ...","issueTime":"2026-12-19T05:50:00Z"}]).encode()),lambda:next(times))
        self.assertEqual(result["row_count"],1)
        self.assertEqual(result["as_of_flight_snapshot_qualified"],False)
        self.assertIn("rawTAF",result["observed_field_names"])
        self.assertNotIn("TAF KSTL ...",json.dumps(result))
        self.assertEqual(result["started_receipt_utc"],"2026-12-19T06:00:00Z")
    def test_bad_schema_fails(self):
        with self.assertRaises(ValueError):
            collect("metar",lambda req,timeout:Response(b'{"wrong":"shape"}'),lambda:"2026-12-19T00:00:00Z")
if __name__=="__main__":unittest.main()
