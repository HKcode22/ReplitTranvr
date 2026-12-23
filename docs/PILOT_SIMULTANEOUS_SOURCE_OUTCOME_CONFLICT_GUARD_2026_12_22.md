# Pilot live source-board merge: simultaneous outcome conflict quarantine

**When:** 2026-12-23T05:46:20.604Z UTC (Tuesday, December 22, 2026 at 9:46:20 PM PST), source branch parent `8694027a95653812c5ca02bfa18216e797f4fa21`. Synthetic test-only source engineering.

## Observed bug

The live board merger already quarantined changed flight numbers/routes/schedule versions and ambiguous aircraft registration ties, but it still chose provider actual departure, actual arrival, cancellation or diversion from whichever **same-time** board copy happened to be iterated last. This can produce order-dependent operational features and an inconsistent departure/arrival outcome proxy without any factual basis to select one provider response. Additionally, when one copy already had `identityConflict=true` and appeared *second* with an older receipt, an earlier merge path could inherit its actual timestamps while silently dropping that conflict flag.

## Code change

In `server/live/normalize.mjs`, a same first-received instant with **two different non-null actual departure or arrival clocks**, different definite cancellation/diversion, or conflicting uncertain cancellation is **unrankable**. `mergeLegs` now emits `identityConflict=true`, clears `actDep`, `actArr`, `taxiOutMin`, `reg`, and `model`. Either operand's existing quarantine flag remains sticky in both merge orders. The prior exact-timetable and same flight/carrier checks remain. A missing actual on one copy is not a contradiction; newer genuine distinct-timestamp updates are still usable.

This protects the already-connected `inboundState`, airport state, frozen source evidence and `outcomeOf` paths from invented simultaneous actual state. It is *not* proof that estimated provider revised times are BTS actual gate-out, nor that source data arrived before a historical T−2; those scientific gates remain open. No provider call, real traveler input, model refit or production DB change.

## Synthetic tests

Added two adversarial tests in `tests/live-feed.test.mjs`: contradictory actuals, cancelled/diverted/uncertain states at identical receipt clocks, both iteration orders, later-corrected state and sticky quarantine propagation across board copies. These tests do not measure model AUC/Brier or source improvement. Original team artifacts and research receipts preserved.

## Measured research context, not promotion

The original 64-fit 7-day BTS/FAA/TAF experiment remains **retrospective, already exposed**, with material60 T−2 source+static catching 41 of 256 events at 428 review slots versus same-algorithm STATIC 24. A uniform random selection from 4,266 known test schedules would expect approximately **25.68** material events at 428 review slots. The FAA+TAF candidate is above this descriptive null while the static control is slightly below it; however its raw AUC is 0.523 versus static 0.541, so higher two-day catches are not stable evidence of broad ranking improvement. No intervention effect or customer-approved calibration is proven.

[Normalizer](../server/live/normalize.mjs) · [tests](../tests/live-feed.test.mjs) · [source experiment](PILOT_SEVEN_DAY_64_FIT_VERIFIED_SOURCE_DECISIONS_2026_12_22.md).
