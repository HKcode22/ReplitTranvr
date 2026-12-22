# UV022 detached POST HTTP 200 and prospective due accounting — 2026-12-19 18:53 PST

Branch: `phase6b/uv022-clean-restart`
Base: `2863a6a7e9524ad76c1b793afb3a93db7276d1e5`
Engineering/test: **I404/T401**, W204/H204, S019/S039 follow-up, Phase 5B/6B, Packet A, C+D bounded original, Amendment E.

## Why
POST's already-authenticated one-use source child recognized actual provider HTTP 200 but exposed only an independently stored original or a NO_REPLAY hold, losing the raw 200 denominator. Only non-200 HTTP status counts were summarized. A valid authenticated future signed route reported a generic completed acquisition, not the actual pending due time. Neither issue prevented the existing database from preserving genuine originals, but both distort operational yield accounting.

## Actual implementation
1. Retain `httpStatus:200` and `providerResponseObserved:true` on each post-transport 200 path: malformed original, uncertain custody COMMIT, unknown independent readback, and verified temporary original. A provider response does not imply a verified original or physical gate-out.
2. In the same existing detached POST acquisition wake, report `http200Observed` only for actual observed transport 200; maintain separate `captured`, `recoveredCaptures`, non-200 and unacknowledged receipt counts. No synthetic recovered 200 is counted as a fresh response.
3. For a future signed POST route with zero due work, emit `POST_ACQUISITION_AWAITING_DUE` with the existing bounded `nextWakeMs`; perform zero provider or reservation calls.

## Evidence and invariants
- Unit fixture: independently reviewed future route, zero paid/admission writes, correct next wake and HTTP 200 count zero.
- Actual production contract on disposable PostgreSQL 16: existing one-use POST HTTP 200 and independent original readback now assert one observed HTTP 200 with no fabricated non-200 or outcome ACK.
- The preceding SHA passed all four [offline CI 50572213987](https://github.com/HKcode22/ReplitTranvr/actions/runs/50572213987). The successor must separately pass its exact-head Node, disposable PG16, authentic prior SQL and complete-main integration jobs before this entry is marked CI verified.
- Packet A custody, readback, immutable request key, source rights, database clock, STOP, budget, no-replay, Packet B independently reviewed release, expiry and physical milestone meaning remain unchanged. Actual commissioning and prospective scientific yield require their own lawful execution and cannot be invented before launch.
