import json,tempfile,unittest
from pathlib import Path
import pilot_scorecards as sc
def log(folder,rows):
    lines=[]
    for i,(flight,p,y,live) in enumerate(rows):
        key=f"AA|{i}|{flight}|2025-09-16T00:00:00+00:00"
        lines.append(json.dumps({"kind":"prediction","id":key,"probabilities":{"material_60":p},"liveStatusUsed":live,"provenance":{"usualInboundThrough":None}}))
        lines.append(json.dumps({"kind":"outcome","id":key,"material_60":y}))
    (Path(folder)/"shadow-a.jsonl").write_text("\n".join(lines))
class ScorecardTests(unittest.TestCase):
    def test_brier_and_small_flag(self):
        with tempfile.TemporaryDirectory() as d:
            log(d,[("ORD|CMH",.5,1,True),("ORD|CMH",.5,0,False),("DEN|LAX",0.0,0,True)])
            r=sc.build(d,"material_60")
        self.assertEqual(r["flights"],3);self.assertAlmostEqual(r["byRoute"]["ORD-CMH"]["brier"],.25)
        self.assertTrue(r["byRoute"]["ORD-CMH"]["small"]);self.assertAlmostEqual(r["coverage"]["liveStatusUsed"],2/3)
        self.assertEqual(r["coverage"]["usualInboundPresent"],0)
    def test_unmatched_prediction_is_counted_not_scored(self):
        with tempfile.TemporaryDirectory() as d:
            (Path(d)/"shadow-a.jsonl").write_text(json.dumps({"kind":"prediction","id":"AA|1|ORD|CMH|t","probabilities":{"material_60":.1}}))
            r=sc.build(d,"material_60")
        self.assertEqual(r["flights"],0);self.assertEqual(r["unmatchedPredictions"],1)
    def test_refusals_are_counted_by_reason(self):
        with tempfile.TemporaryDirectory() as d:
            (Path(d)/"shadow-a.jsonl").write_text("\n".join(json.dumps({"kind":"refusal","id":str(i),"reason":"no FAA"}) for i in range(3)))
            r=sc.build(d,"material_60")
        self.assertEqual(r["refusedRequests"],{"count":3,"byReason":{"no FAA":3}})
if __name__=="__main__":unittest.main()
