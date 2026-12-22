# Live shadow test with AeroDataBox (draft, round 2)

Goal: score real upcoming flights at 24, 6 and 2 hours before departure, freeze each score with a hash before the flight leaves, and grade the scores after the flights land. Nothing reaches a customer. This is the honest check that the history test can't give.

## What Karim sets up in Replit

1. Pick an AeroDataBox plan (api.market listing, Dec 2026 prices):
   - Ultra, $37.50 a month, 50,000 units, 3 calls a second. Enough for the plan below.
   - Pro2, $15 a month, 15,000 units, if we cut to 3 airports.
2. In Replit, open Tools, then Secrets, and add `AERODATABOX_API_KEY` with the key. The key never goes in chat, code or git.
3. Turn on Replit Object Storage (one bucket). Scheduled jobs in Replit lose their files between runs, so snapshots and frozen scores go to the bucket.
4. Add a Scheduled Deployment that runs `node scripts/live-shadow.mjs` every hour at minute 5. Claude writes the script as a new file on the work branch; nothing existing changes.

## What the job does each hour

- Pulls the departure and arrival boards for 10 large airports (ATL, ORD, DFW, DEN, LAX, JFK, EWR, LGA, SFO, BOS). One board call covers up to 12 hours and costs 2 units however many flights it lists.
- Pulls the FAA advisory list (fly.faa.gov, free), NWS warnings and SPC outlooks (free), and the FAA aircraft registry once a month (free).
- Scores every flight that is now 24, 6 or 2 hours (plus or minus 30 minutes) from departure, saves the scores with a SHA-256 hash, and never changes them.
- A second step reads the actual times from later boards and grades the frozen scores: top-10% hit rate, recall, AUC, Brier skill, calibration.

## Units

10 airports x 2 boards x 24 hours x 2 units = 960 units a day, about 29,000 a month. Spot lookups for planes coming from outside the 10 airports add about 10,000 a month at most. Total about 40,000: Ultra.

## How long until we know

- The 10 airports have about 6,000 departures a day. Each flight gets one score per horizon.
- The top 10% at each horizon is about 600 flights a day, so after one week each horizon has about 4,000 flagged flights. That is enough for a hit rate with a margin of about plus or minus 1.5 points.
- First readout: day 8. A steadier readout: day 21, because one week can be all sunshine or all storms.
- 2, 6 and 24 hours run side by side from the same calls, so they finish at the same time.

## Open checks for day 1

- Confirm the board response carries the plane's registration before departure for each airline, and how early.
- Confirm the board keeps actual departure and arrival times for flights that already left, so grading needs no extra calls.
