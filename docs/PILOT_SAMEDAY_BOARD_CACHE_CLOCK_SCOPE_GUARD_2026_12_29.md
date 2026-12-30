# E12 / same-day source admission — cached board clock and identity guard

**Authored:** December 29, 2026 Pacific / December 30 UTC. **Scope:** `pilot` research supervisor only.

## Reproducible defect before this patch

In `scripts/live-experiment.mjs`, the separate paid-cap-gated 2-hour same-day research sampler read either the feed's board cache or its own board cache. Its existing helper `fresh = r => r?.legs?.length && Number.isFinite(r.pulledAt) && now-r.pulledAt<=SAMEDAY_BOARD_MAX_AGE` had **no lower bound on cache age**. If `pulledAt` was **in the future**, `now-r.pulledAt` was negative and the cache was accepted as “fresh.” It also did not validate the cache's airport/date/half against the requested board or the individual legs' `seenAt <= pulledAt` clocks.

This matters because a wrong/future cached movement can cause a fictional or cross-scope same-day flight to be enrolled in the 2-hour watchlist, and the apparently “fresh” source can bypass a new provider pull. The independent original source/rights and airline T-minus qualification remain unsolved; this is a local source-read consistency safeguard, not a cure for upstream veracity.

## Finite implementation

- `server/live/experiment.mjs`: new pure `sameDayCachedBoardFresh` with strict airport/date/half, canonical ISO service date, valid nonfuture `pulledAt` bounded by actual `now`, valid nonfuture leg `seenAt` not exceeding the parent board timestamp, and bounded nonnegative 30-minute freshness. A nonempty record with an invalid time/identity/scope throws `SAME_DAY_BOARD_SOURCE_HOLD`, rather than silently treating the invalid original as a missing cache and triggering new paid calls.
- For the feed's native board cache, require **both** `responseShapeQualified === true` and `responseAirportScopeQualified === true` from the existing source-scope verifier. For the independent same-day cache, the identical airport/date/half and per-leg clock checks apply; that file's own saved original normalized rows exist only after the separate provider's `boardResponseScopeQualified` check. The latter still does **not** certify provider authenticity or rights.
- `scripts/live-experiment.mjs`: the same-day lane now calls the pure verifier separately for feed-board and same-day-board cache paths. Invalid feed cache refuses **before** looking at fallback cache or requesting more paid provider data. A valid-but-stale cache preserves existing fallback/refresh behavior under the existing owner paid, daily and experiment-cap gates.
- `tests/live-sameday-units-reserve.test.mjs`: synthetic positive/negative tests for exact board half, wrong airport/date, future wrapper, future leg, missing/invalid/malformed source clocks, false feed scope flags, stale 31-minute fallback, own cache positive with no fabricated native feed scope qualification, invalid calendar day and source kind, plus direct runner wiring.

This is a **reproducible software correctness defect**, no new algorithmic model features or training, no real traveler/PNR input, no original provider calls or paid spend made by the test, no change to same-day activation/default budget cap, no outbound email or booking.

## Evidence and remaining requirements

- Code and tests: `server/live/experiment.mjs`, `scripts/live-experiment.mjs`, `tests/live-sameday-units-reserve.test.mjs`.
- Exact new branch CI, outcome and commit: **PENDING** at authoring. Do not mark the scoped item complete until the exact offline/synthetic integration and ML/blind guard checks finish.
- Further work: qualified original provider-response receipt/rights, independent authorized airline operating identity, source issue and durable reception time, real source-wide flight selection coverage, owner-approved paid execution and independently matured customer outcomes. The existing `LIVE_CUSTOMER_HOLD` persists for TravelPlex L1/L2 and any unqualified live forecast.

**Nonnegotiable:** `pilot` only. No protected April2024 labels, paid AeroDataBox activation, external provider access, customer data, production database, model promotion or automatic ticket action.
