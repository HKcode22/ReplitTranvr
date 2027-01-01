# Checkpoint 353: the owner's data audit of production

Read by the owner, January 1, 2027, 4:12 AM Pacific (`scripts/uv022-owner-data-audit.mjs`).

## Proven for this cycle
30 saved records; 30 linked to a source flight, 30 with the stored response, a paid request and bytes matching the
acquisition receipt, 30 with the flight found in the response. 29 verified on time, 29 with extra inputs.
Rebuilt from the bytes: 1,775 of 1,775 values equal, and 116 of 116 worked out without the collector's code.
The rebuild covers board and airport inputs, not weather, FAA, history or the six signed values.

## Older records
316 from before this cycle (277 T-24h, 37 T-6h, 2 T-90m). Their source links are removed, so they cannot be
traced again. As the design stands no outcome can be attached to them, so they cannot be supervised training
rows. 0 labelled bundles exist.

## Empty inputs in the 29
| Inputs | Reason | Confirmed? |
|---|---|---|
| Weather, destination weather | records cut before weather saving began | yes (run times) |
| FAA | timing rule rejected every report | yes, repaired |
| Airport, airline, route history | first day: no earlier window | expected; check Day 2 |
| Change since earlier reading | first reading of each flight | expected; check T-6h |
| Predicted times, provider update age | probably not sent for these flights | no: item 196 |
| Same-gate previous flight | no gate assigned 24 hours ahead | yes (gate_assigned all 0) |

Constant values (status Expected, delay shares 0, gate and runway 0) are what a 24-hour-ahead board shows.

## Repaired after reading it
The export included the unconfirmed record. It is now excluded (item 195).

## Failures of January 1, recorded here (the tier register is fingerprint-locked and unchanged)
| Failure | State | Items |
|---|---|---|
| Day 1 lost 22 of 51 due records (21 never claimed, 1 unconfirmed write) | repairs in; not proven | 164, 170, 177 |
| Releases refused old-version workers | order changed; not proven | 191 |
| A release stopped halfway: a new test was not run in CI's overlay copy; workers paused from about 3:55 AM | fixed; releasing. Run the overlay form locally first | 189 |
| The export would have trained on the unverified record | excluded; note still to write | 195 |
| Day 1 records lack weather, destination weather, FAA | repaired; not proven | 158, 165 |
