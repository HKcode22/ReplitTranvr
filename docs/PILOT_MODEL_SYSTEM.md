# Travnr pilot: the models as one system (proposal, research only)

Nothing here is connected to a live feed or approved for a customer. V3.1 stays the incumbent shadow model.

| Layer | Purpose | Model | Needs at prediction time | State |
|---|---|---|---|---|
| Incumbent | reference | V3.1 | its own inputs | unchanged |
| Early warning | about 6.5 hours before | X59 / X71 (6.5 hour variants, not saved) | schedule, earlier-flight statuses, forecasts | historical results only |
| Short term | 2.5 hours before | X71 (saved), then X56 (saved) | schedule, FAA notices, weather, statuses, usual inbound; X71 adds forecasts | both replay-verified on historical data; refuse without weather and FAA |
| Reduced source | any US airport, status only | X84 (CI artifact only, too large for Git) | origin departure board, usual inbound status | passed its rule; not replayed |
| Reduced source | six hubs without FAA/weather | X81 (saved) | schedule, statuses | replay-verified on historical data |
| Cancellation | rare events | X81 reduced-source, ranking only | schedule, statuses | weak (X95); monthly retraining did not help (X89) |
| Connection | layover risk | X65 table (saved) | carrier, airports, time band, layover | delay proxy, not a miss probability |

## Choosing what answers
1. Use the richest model whose inputs are actually present and fresh.
2. Never fill a missing group with blanks in a model that was not tested that way: answer NO_SCORE or use a model
   trained without that group.
3. Report which model answered, its fingerprint, what status it saw and when it was pulled.

The service routes between model sets for each target: sets that used live status come first, then richest inputs
first (forecasts, then weather and FAA, then status only). It reports which set answered each target and why others
refused. This order is a design choice; X94 later compared them on identical flights: X71 was better on material-60 in both periods. Models for every input combination are still open (plan item A3b).

## Comparing with V3.1 (plan item A7)
The saved V3 manifest says it was trained on BTS October 2025 to August 2026 and mapped on September 2026. Our test
months October-December 2025 are inside that training, so a comparison there would favour V3.1. July-September 2025 is
outside it (earlier than its training) and is the only candidate window; it still needs V3.1's own inputs rebuilt for
those flights. Later 2026 months are restricted or protected by the data standard. No comparison has been run.

## Saved artifacts
`python scripts/pilot_candidate_inventory.py` verifies hashes, feature order and calibration maps of every saved
candidate. Today: X56 material-60 (76 reference and 90 candidate inputs, 300 trees each for reference, CatBoost and
LightGBM) and the X65 connection table. The cancellation X56 model failed its acceptance rule and is not saved here.
