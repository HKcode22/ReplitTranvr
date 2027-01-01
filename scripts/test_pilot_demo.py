import json,tempfile,unittest
from pathlib import Path
import pilot_demo as demo,pilot_scoring_service as svc,pilot_shadow_log as shadow
from pilot_connection_risk import load_table
class DemoTests(unittest.TestCase):
    def test_synthetic_itinerary_is_scored_by_the_saved_models_without_weather(self):
        itinerary=json.loads((Path(__file__).resolve().parent.parent/"docs/pilot-synthetic-itinerary.json").read_text())
        sets=svc.load_sets([demo.MODELS/f for f in demo.FOLDERS]);self.assertEqual([n for n,_ in sets],["SIX_HUB_FORECAST","SIX_HUB","SIX_HUB_STATUS"])
        with tempfile.TemporaryDirectory() as t:
            log=Path(t)/"l.jsonl";results,connections=demo.run(itinerary,sets,log,load_table(demo.MODELS/"pilot-x65-connection"/"table.json"))
            page=demo.page(itinerary,results,connections,shadow.read(log))
        self.assertEqual(results[1]["score"]["status"],"NO_SCORE");self.assertIn("never seen in training",str(results[1]["score"]["refusedBy"]))
        for r in results[:1]:
            self.assertEqual((r["score"]["status"],r["score"]["modelSet"]),("SCORED","SIX_HUB_STATUS"),r)
            self.assertIn("SIX_HUB",r["score"]["refusedBy"])
            for v in r["score"]["targets"].values():self.assertTrue(0<=v["probability"]<=.9)
        self.assertIn("Which model answered",page)
if __name__=="__main__":unittest.main()
