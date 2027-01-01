# TravelPlex: trial outline and advisor runbook (draft)

Nothing here has been sent to TravelPlex. It describes a research prototype.

## What can be shown today
- A page listing a day's flights by estimated risk of a 60-minute delay or cancellation, with reasons.
- A connection figure: how often similar arrivals were too late for a given layover.
- A waiver check that says which stored waivers are still usable (on January 1: none).

## What cannot be shown
- Live scores: no live flight-status, weather or FAA source is connected.
- A proven live accuracy, or a warning earlier than the airline's own notice.
- Any booking, rebooking or message to a traveler. The tool does none of these.

## Run the demonstration (synthetic flights only)
```bash
python -m pip install -r scripts/requirements-research.txt
PYTHONPATH=scripts python scripts/pilot_demo.py docs/pilot-synthetic-itinerary.json demo.html
```
With the currently saved model the demonstration refuses to score, because weather and FAA inputs are not supplied.
That is deliberate. X81 trains a version that does not need them.

## How an advisor should read the page
1. Start at the top. The number is an estimate, not a forecast of what will happen to that flight.
2. Check the scoring time. Old scores are not current.
3. Where it says the simpler model was used, current flight status was missing.
4. Confirm with the airline before telling a traveler anything.

## Proposed trial (silent first)
| Stage | Length | What happens | Move on when |
|---|---|---|---|
| Shadow | 2 weeks | Predictions are logged and frozen; nobody acts on them | The log is complete and scores are produced on time |
| Advisor view | 4 weeks | Advisors see the list and record whether it helped | Advisors find it worth opening; no harm reported |
| Review | 2 weeks | Compare frozen predictions with outcomes | Decide to continue, change or stop |

Measures fixed before it starts: share of disrupted flights that were in the top list; share of listed flights that
were disrupted; how long before departure; calibration by month; advisor time spent. A 4 to 5 traveler trial is too
small to prove accuracy (about 550 to 800 flights are needed), so it tests workflow only.

## Still needed before any real traveler data
Permission from TravelPlex, a lawful flight-status source with receipt times, and an agreed place to keep booking
data that is not this repository.
