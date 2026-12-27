# V3 inbound-aircraft predecessor delay: require actually observed status

**Pilot engineering (December 22 Pacific).** The saved peer V3 feature code previously calculated a previous aircraft leg's "waiting" delay from score time minus scheduled departure, even when the last received source response preceded scheduled departure. This fabricated source evidence: an old snapshot at 14:45 could become "80 minutes late" at a 16:10 score without a new provider receipt.

The corrected `inboundState` uses still-open Scheduled, Delayed, Boarding, CheckIn or Expected status only if received **on or after** the previous leg's original scheduled departure, and measures `seenAt - schedDep` as its minimum evidenced delay. It preserves real observed departure actuals, chained delay, cancellation and other feature families. A stale/unknown predecessor creates `sourceUncertain` and a named `missing` reason instead of unsupported numeric lateness. Five adversarial tests prove stale board, genuinely observed +5/+60m, future actual timestamp, confirmed +20m departure and cancellation behavior.

Source availability and V3 model weight hashes remain distinct: this is better temporal feature integrity, **not an independently measured model-lift claim**. The separate actual original BTS [four-LightGBM fitting job #51270270816](https://github.com/HKcode22/ReplitTranvr/actions/runs/51270270816) continues unchanged. No paid collection, actual customer, production inference or UV022 action.

## Original positive test fixture repair

The first [inbound model offline CI #51272277285](https://github.com/HKcode22/ReplitTranvr/actions/runs/51272277285) failed one outdated test requiring a 2026 delay from a 1970 first-seen source row. The combined team CI #51272277370 failed the same legacy test. The test now represents a real 40-minute-late Scheduled status **received at the 2026 scoring cutoff**. Source code and five new adversarial tests were not relaxed. The original 21-month BTS ML fit remains independent.
