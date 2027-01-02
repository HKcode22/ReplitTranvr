import json,tempfile,unittest
from pathlib import Path
import pilot_t2c_weather_inputs as t2c, pilot_t2e_coverage as t2e

class StageTests(unittest.TestCase):
    def test_t2c_records_weather_is_not_rebuilt(self):
        with tempfile.TemporaryDirectory() as t:
            t2c.main(t);r=json.loads((Path(t)/"report.json").read_text())
            self.assertFalse(r["built"]);self.assertIn("weather_inputs",r);self.assertGreater(len(r["weather_inputs"]),0)

    def test_t2e_merges_t2b_t2d_and_lists_limitations(self):
        with tempfile.TemporaryDirectory() as t:
            root=Path(t);(root/"t2b").mkdir();(root/"t2d").mkdir()
            (root/"t2b/report.json").write_text(json.dumps({"built":{f"z_x{i}":1.0 for i in range(40)}}))
            (root/"t2d/report.json").write_text(json.dumps({"built":{f"z_o_gs":0.05,"z_o_plan":0.8}}))
            out=root/"out";t2e.main(root,out)
            r=json.loads((out/"report.json").read_text())
            self.assertEqual(r["rebuilt"]["t2b_history_and_registry"],40)
            self.assertEqual(r["rebuilt"]["t2d_faa_notices"],2)
            self.assertIn("noWeather",r["comparisonLimitations"])

if __name__=="__main__":unittest.main()
