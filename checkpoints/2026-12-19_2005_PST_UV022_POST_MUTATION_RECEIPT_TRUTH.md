# UV022 I413/T410 — post-mutation activity receipt and no-replay truth
**Timestamp:** 2026-12-19 20:05 PST. **Repository:** `HKcode22/ReplitTranvr`. **Authorized branch:** `phase6b/uv022-clean-restart`.

## Actual engineering cause and repair
The shared `server/collection/receipt.mjs` worker projection already rejects hidden critical descriptors, malformed nested outcome counters, overdue statuses, and STOP flags, but previously **accepted basic actor progress/verification counters** with untrusted types. A falsely nominal `PRE_TICK_COMPLETE` with `selected:"2"` or `verified:-1` could survive this first no-replay decision boundary. The real owner/report must not treat such a return as completed custody or use it to authorize another action.

I413 adds strict nonnegative safe-integer validation for selected, processed, removed, issued, published, insertAttempts, batches, providerCalls and databaseWrites; accepts verified either as a true per-peer boolean or a nonnegative aggregate count; validates providerResponseObserved, originalVerified, prearmVerified, outcomeAcknowledged as real booleans; and rejects `processed>selected` and `verified>processed` only when those counters are simultaneously present at the same grain.

The single existing `snapshotWorkerReceipt` boundary already feeds both bounded and continuous execution, so this is one code change, no duplicate validator or scheduling logic. The existing `LANE_RESULT_INVALID_NO_REPLAY` path retains red per-lane evidence and prevents reissuing unknown mutations. New T410 in `tests/receipt-retention-boundary.test.mjs` verifies malformed/negative/NaN/infinite activity across both owners with exactly one attempt, contradictory counters and genuinely valid historical per-peer booleans.

## Predecessor evidence
The immediately preceding I412/T409 SHA was `0c856b8b80c07996aa817cd8d554cf7bde087a03`; all four jobs in [exact-head CI 50578569455](https://github.com/HKcode22/ReplitTranvr/actions/runs/50578569455) passed (Node 949 passed / 4 skipped / 0 failed; disposable PG16; authentic original-main PG16; complete-main staging). This is predecessor verification and **not** automatic I413 acceptance.

## Governance and boundaries
F026/F042/F048, Phase 5B/6B, Amendment C+D/E and Packet A/B: no paid GET, physical label fabrication, SOURCE/PRE/POST recovery replay, independent role/rights/STOP change, data collection cancellation, database write, production grant, or full-main/pilot modification. W213/H213 causal repair; S044 common-path simplification; I413/T410 implementation/test registration; all four register SHA pins updated atomically in `CURRENT_GOVERNANCE/MANIFEST.json`.

## Next acceptance stages
(A) Hosted Node, disposable PG16, authentic SQL PG16 and full-main compatibility at the **new** head. (B) Existing owner-selected protected role and actual catalog, signed code/time/rights, current STOP/budget, relay/lease and retention startup. (C) Lawful prospective SOURCE/PREPARE/PRE/POST evidence, actual per-slot 6 FIDS / 4 NOAA / 2 ADS-B / 4 history and same-leg physical gate-out, and eligible Phase7B research yield; later-run evidence is not a prerequisite to code verification.
