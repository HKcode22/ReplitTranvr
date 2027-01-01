# What TravelPlex asked for, and where we stand (January 1, 2027)

Sources: the December 15 call notes and the pilot deck in the team Drive folder. "Built" means code and tests
exist here. It does not mean it has been used on TravelPlex data: none has been.

| Asked or promised | State | Evidence | Next step | Needs from owner or partner |
|---|---|---|---|---|
| Rules per flight and traveler type; client travel policy | Built; office/after-hours routing and approval flag checked on synthetic cases; traveler-type rules not audited | `server/booking/rules-engine.mjs`, `tests/rules-engine.test.mjs` (6/6 local) | Audit traveler-type rules | Real client policies |
| Check for a waiver code before suggesting a change | Built, but **no stored waiver is active in 2027** (latest travel end 2026-12-15); no live feed | X41 scenarios; private route returns "agent must verify" | Refresh waiver data with dated sources | A permitted waiver source |
| Other airline means a new ticket; fare differences | Built as checks; no live fares | same | X40 | Live fares in the GDS |
| Travelport first, Sabre second | Not connected | `governance/TRAVELPORT_CONNECTION.md`; email import works | Keep email intake for the pilot | Agency admin grants access |
| Concur bookings | Synthetic adapter only | `server/integration/synthetic-concur.mjs` | X5 | A sample export |
| Warn earlier than the 7 AM FlightAware run and 2-hour window | Not demonstrated | Historical only: X17 (accuracy fades with notice), X3 instrument | X31, X42 | Paired live cases |
| Inbound aircraft and route history in the risk score (deck) | Research only; not in the shadow model | X20 history (no gain), X23 inbound (running) | Read X23 | Live aircraft assignment source |
| Check every traveler's flights every 30 minutes (deck) | Not verified end to end | Boards refresh about every 30 minutes in code | Soak test (X43) | Hosted runtime |
| Safer options ready before the airline posts a change (deck) | Options from saved departure boards | `server/live/board-alternatives.mjs` | X44 | Live inventory |
| Agent approves; nothing is booked automatically | Built | advisor-only rules engine | Keep | None |
| Start with 4 or 5 travelers | Too small to measure accuracy (see below) | `scripts/pilot_x32_pilot_size.py` | Agree targets around workflow, not accuracy | Agreement with John |
| Correct the Amadeus statement | Open | call notes item 8 | Confirm and tell John | Owner action |

## How big a pilot must be

Using the historical six-hub rates with 10% of flights flagged (flights treated as independent, which is optimistic):

| Flights watched | Expected serious disruptions | Expected to be flagged in advance |
|---|---|---|
| 20 | 2 to 3 | under 1 |
| 100 | 9 to 13 | 2 to 4 |
| 400 | 37 to 54 | 9 to 14 |

Measuring "what share of disruptions we catch" to within 10 points needs about 550 to 800 flights.
Roughly 2 of 3 flags in summer, and 4 of 5 in autumn, would be false alarms. Tell TravelPlex this before a pilot.
A 4 or 5 traveler trial can test setup, alerts and advisor effort. It cannot prove prediction accuracy.

## Deck wording to fix before anyone relies on it

- "Flag at-risk flights before the airline posts a delay or cancellation" is not demonstrated.
- "A risk score from weather, the inbound aircraft and route history": the inbound aircraft is not in the scoring model.
- The "High · 78" card is labelled sample data; keep that label.
