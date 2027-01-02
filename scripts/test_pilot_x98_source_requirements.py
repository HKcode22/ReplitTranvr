import json,unittest
import pilot_x98_source_requirements as x98
class X98Tests(unittest.TestCase):
    def test_every_saved_input_belongs_to_exactly_one_family(self):
        columns=json.loads((x98.MODEL/"model.json").read_text())["candidateColumns"];got=x98.variants(columns)
        self.assertEqual(len(got),6)
        self.assertFalse(any("_full_taf_" in c for c in got["NO_FORECAST"]))
        self.assertIn("origin",got["NO_TODAY_STATUS"])
    def test_unknown_input_is_refused(self):
        with self.assertRaises(ValueError):x98.variants(["origin","mystery_input"])
if __name__=="__main__":unittest.main()
