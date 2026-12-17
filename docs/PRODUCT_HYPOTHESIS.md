# Travnr customer pilot — product hypothesis and differentiation

**We are not claiming to have invented flight-delay ML.** FlightAware Foresight and other aviation vendors already combine historical, weather and real-time flight information to estimate disruptions/ETAs. Their predictive data may be stronger than our static BTS baseline. A generic "30% late flight" score is not a moat.

## Proposed product: agency-specific disruption decision support
1. Watch 4–5 **consented** actual agency itineraries through the approved existing status source; retain issue-time evidence, never claim a flight is monitored from a historical BTS score.
2. Provide **earlier risk and uncertainty**, with prior baseline and live-source freshness, explicit missing/uncertain state and escalation only when operationally justified. Compare verified alert lead time against existing agency Power Automate/FlightAware notices; time-to-first-action is the key experiment.
3. Distinguish confirmed schedule, actual gate-out, cancellation, aircraft movement and arrival. When tail/turn is known and licensed, link the exact previous operated leg with independently verified aircraft identity; never infer tail from destination/flight number alone.
4. Help human advisor determine what to do within **corporate travel policy, airline fare/waiver/ticket rights, transfer and duty-of-care constraints**, with direct verification from approved booking sources. A waiver must be known for that exact itinerary; never assume free change, interline entitlement, seat, fare or price.
5. Provide one human-readable advisor panel: timestamp, evidence source, risk, uncertainty, missingness, why the decision matters, suggested *review priority* and permissioned next steps. **No autonomous ticketing or traveler messaging.**
6. Measure operational value: actionable warning lead minutes, percent useful notices before current vendor, false-alarm load per 100 watched flights, missed materially disruptive flights, accepted advisor actions, time saved and any confirmed prevented bad connection outcome. Compare against existing workflow, not just AUC.

## Current implementation vs missing
| Capability | Status |
|---|---|
| Official BTS retrospective source + features | Engineered and previously trained |
| CPU baseline and visible evaluation metrics | Implemented, researched, not customer certified |
| Local advisor preview with conservative policy check | Implemented; experimental only |
| Live flight-status provider, issued/receipt clocks | NOT IMPLEMENTED |
| Per-traveler confirmed itinerary, connection feasibility | NOT IMPLEMENTED / customer permission required |
| Verified waiver/ticket/fare inventory, GDS/Concur | NOT IMPLEMENTED |
| Automatic rebooking or published customer alert | NOT IMPLEMENTED and not currently authorized |
| Persistent prospective evidence and privacy deletion | SCHEMA DESIGN ONLY, not deployed |

## Go/no-go
P0 is research/engineering visibility, data validity, and no-risk demonstration. The smallest customer "shadow" event is an advisor-controlled manual review of a consented itinerary with exact airline/status evidence, not a notification. It cannot show calibrated early-warning accuracy from 4–5 examples. Do not quote comparative value or success rates until prospective evidence confirms them.
