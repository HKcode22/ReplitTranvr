import json,unittest
from pathlib import Path
import pilot_booking_adapter as adapter
EXAMPLE=json.loads((Path(__file__).resolve().parent.parent/"examples/integration/booking-synthetic.json").read_text())
class AdapterTests(unittest.TestCase):
    def test_example_booking(self):
        plan,left=adapter.itinerary(EXAMPLE,"2027-01-12T15:00:00Z")
        self.assertEqual([(f["schedDep"],f["schedArr"]) for f in plan["flights"]],[("2027-01-12T18:00:00Z","2027-01-12T20:25:00Z")])
        self.assertIn("originTimeZone",left[0]["reason"])
        self.assertNotIn("ZZTEST",json.dumps(plan));self.assertNotIn("SYNTH-1001",json.dumps(plan))
    def test_codeshare_cancelled_and_impossible_time(self):
        s=dict(EXAMPLE["segments"][0],operatingCarrier="OO",operatingFlightNumber="77")
        self.assertEqual(adapter.itinerary({"segments":[s]},"x")[0]["flights"][0]["carrier"],"OO")
        self.assertEqual(adapter.itinerary(dict(EXAMPLE,status="cancelled"),"x")[0]["flights"],[])
        gap=dict(s,date="2027-03-14",departureLocal="02:30",arrivalDate="2027-03-14")
        self.assertIn("does not exist",adapter.itinerary({"segments":[gap]},"x")[1][0]["reason"])
if __name__=="__main__":unittest.main()
