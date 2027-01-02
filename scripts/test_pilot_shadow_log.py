import tempfile,unittest
from pathlib import Path
import pilot_shadow_log as log
def flight(n):return {"carrier":"AA","flight":n,"origin":"ORD","dest":"ATL","schedDep":"2027-01-03T18:00:00Z"}
def scored(p):return {"status":"SCORED","liveStatusUsed":True,"targets":{"material_60":{"probability":p}}}
class ShadowTests(unittest.TestCase):
    def test_predictions_are_frozen_ranked_and_compared_with_outcomes(self):
        with tempfile.TemporaryDirectory() as t:
            path=Path(t)/"log.jsonl"
            log.record_prediction(path,flight(1),scored(.1),"2027-01-03T10:00:00Z")
            log.record_prediction(path,flight(2),scored(.6),"2027-01-03T10:00:00Z")
            log.record_prediction(path,flight(1),scored(.9),"2027-01-03T15:30:00Z")
            with self.assertRaises(ValueError):log.record_prediction(path,flight(3),scored(.5),"2027-01-03T18:00:00Z")
            with self.assertRaises(ValueError):log.record_outcome(path,flight(1),"2027-01-03T10:00:00Z",False,0)
            log.record_outcome(path,flight(1),"2027-01-03T20:00:00Z",False,75)
            rows=log.read(path)
            self.assertEqual([r["flight"].split("|")[1] for r in log.shortlist(rows,"material_60","2027-01-03",5)],["1","2"])
            report=log.drift(rows,"material_60")["2027-01"]
            self.assertEqual((report["predictions"],report["withOutcome"],report["said"],report["happened"]),(2,1,.1,1))
            path.write_text(path.read_text().replace("0.6","0.2"))
            with self.assertRaises(ValueError):log.read(path)
    def test_repeats_conflicts_crashes_and_truncation(self):
        with tempfile.TemporaryDirectory() as t:
            path=Path(t)/"log.jsonl";when="2027-01-03T10:00:00Z"
            self.assertTrue(log.record_prediction(path,flight(1),scored(.1),when));self.assertFalse(log.record_prediction(path,flight(1),scored(.1),when))
            with self.assertRaises(ValueError):log.record_prediction(path,flight(1),scored(.2),when)
            log.record_outcome(path,flight(1),"2027-01-03T20:00:00Z",False,0);self.assertFalse(log.record_outcome(path,flight(1),"2027-01-04T20:00:00Z",False,5))
            with self.assertRaises(ValueError):log.record_outcome(path,flight(1),"2027-01-04T20:00:00Z",False,90)
            saved=log.anchor(path)
            with open(path,"a") as out:out.write('{"kind":"predic')
            log.record_prediction(path,flight(2),scored(.3),when);self.assertEqual(len(log.read(path)),3);self.assertTrue(log.verify(path,saved))
            path.write_text(path.read_text().splitlines(True)[0])
            with self.assertRaises(ValueError):log.verify(path,saved)
class RefusalTests(unittest.TestCase):
    def test_refusal_is_recorded_once_and_never_as_a_prediction(self):
        with tempfile.TemporaryDirectory() as t:
            path=Path(t)/"log.jsonl";no={"status":"NO_SCORE","reason":"missing schedule fields: carrier","refusedBy":{"set-a":"no FAA"}}
            self.assertTrue(log.record_refusal(path,flight(1),no,"2027-01-03T10:00:00Z"))
            self.assertFalse(log.record_refusal(path,flight(1),no,"2027-01-03T10:00:00Z"))
            with self.assertRaises(ValueError):log.record_refusal(path,flight(1),scored(.1),"2027-01-03T10:00:00Z")
            rows=log.read(path);self.assertEqual([r["kind"] for r in rows],["refusal"]);self.assertNotIn("probabilities",rows[0])
            self.assertEqual(rows[0]["refusedBy"],{"set-a":"no FAA"})
if __name__=="__main__":unittest.main()
