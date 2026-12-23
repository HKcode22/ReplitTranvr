# Source first-receipt event laundering in V2/V3 flight-board merges — fixed December 22 Pacific

## Actual error discovered in code

The original `server/live/normalize.mjs mergeLegs` merged observations of the same flight, using the newer board's `seenAt` timestamp while carrying forward an earlier response's `actDep` and `actArr`. If the earlier provider payload reported a future actual event at a **receipt timestamp before that event occurred** (a provider estimate/revision or later-injected field), the merged row could falsely assert it was observed by the newer board timestamp even when the new provider response omitted the event. This is *event-time laundering across source receipts*, a concrete predictor leakage/grade trust issue.

For example, a flight scheduled 14:50 has a response seen 14:40 with `actDep=15:15`. A 15:35 subsequent board omits actual departure. Previously the merge could produce `actDep=15:15, seenAt=15:35` and mark departure delay as measured, despite **no provider response ever witnessing the actual event**. That could contaminate Mahid's inbound-aircraft propagation or grade the team's model against an unsupported outcome.

## Implemented behavior

`mergeLegs` now copies each input source row and accepts a physical/proxy `actDep` or `actArr` only if the event value is finite, its **own original observation receipt** is finite, and the event timestamp is no later than **that same original receipt**. An unobserved event is permanently omitted from that source copy, rather than inherited into a later source row. `taxiOutMin` is cleared whenever departure actual was not witnessed. A later source may provide the actual again once truly observed; that newer valid event is accepted. Genuine older observed actuals remain preserved when a same-timetable newer response drops them. Conflicting schedules and routes still quarantine. Raw original objects remain unmodified.

The five new adversarial Node regressions cover source event laundering in both merge orders; independently re-reported actuals; arrival-side outcomes; source object immutability; and same-identity schedule revision quarantine. Two prior historical test fixtures used unrealistic 1970/10ms receipt times and incorrectly expected future actuals to be carried into later boards. Their positive cases were corrected to use genuinely witnessed 2026 event clocks, not weaker assertions.

This does **not** claim any improved retrospective BTS Brier/AUC, live airline-source authorization, or customer readiness: saved original V1/V2/V3 models remain unchanged. Original completed 21-month BTS negative 34-feature result is still preserved and rejected. Only pilot branch is modified; no paid source was called.

## Actual CI readback — two legacy unrealistic 1970 receipt fixtures fixed (December 22 Pacific)

New source merge [offline #51277061727](https://github.com/HKcode22/ReplitTranvr/actions/runs/51277061727) **FAILURE 574 pass / 2 fail**, and original Mahid+Almurtada [integration #51277061808](https://github.com/HKcode22/ReplitTranvr/actions/runs/51277061808) **FAILURE**. Inspected full offline GitHub traceback: the two original legacy source-merge tests created October 2026 `actDep` timestamps but set first-source `seenAt=10`, `20`, `30`, `40` **milliseconds since Unix epoch**. The *new correct receipt-local event validity* therefore rejected those fictional unobserved events, causing two old positive fixture failures. Changed only those fixtures to actual **October 24, 2026 UTC first-source receipts after their actual timestamps**, preserving their intended tests for same-receipt conflicting actuals and quarantined identity. The five new adversarial no-laundering tests were left intact. Exact-head offline and team reruns required; failure preserved and not misreported as green.

