# S199 — detached PRE attestation walk, horizon scope, residual bounds (Dec 25 2026 UTC / Dec 24 PST)

Stage A engineering only. No gate is closed by this checkpoint. No deployment claim is made. Passing offline CI is not deployment.

Baseline: `496cb80` (S198 guard scope fix). Native CI run `51731993176` on that head: `regression`, `pg16-disposable`, `pg16-authentic-sql-contracts` and `complete-main-offline` all `success` (read per job from the run's job list).

## 1. Defect addressed (S198-01, G14/G16)

The protected detached PRE attestation runs as a fresh process per wake. The later-PRE reader keeps its rotation cursor (`previousDay`, `previousShards`, `memberCursors`) in process memory, so every wake starts at the first eligible shard of the first active day. That shard's already-attested members stay eligible until their cutoff. Later shards were therefore never reached while the first shard had eligible members, and their attestation windows could close unattested. The S197 fix widened the page to 96 members but did not change the shard order.

## 2. Change

- `server/collection/detached-pre-walk.mjs` (new). `walkLaterPreInputPages` walks the reader's (day, shard) pages inside one wake, using the reader's own in-process rotation for that wake only. It stores nothing; the attested state is the database's, so a restarted process derives the same walk. Stop reasons: `COVERED` (every eligible shard of every active day visited once), `ISSUE_BOUND` (96 wires), `EXAMINE_BOUND` (384 members examined), `PAGE_BOUND` (24 shard reads), `MEMBER_STOP` (commissioning or abort during a member), `NO_SHARD`, `ABORTED`, `PAGE_UNAVAILABLE`, and `SOFT_DEADLINE` (150 s, a clean stop before the 180 s in-job timer). A call that selects a shard and then fails advances the rotation, and the walk continues: a read failure (`LATER_DAY_READ_UNAVAILABLE`), or a selected shard with no selectable member (`LATER_ROSTER_HELD`). The shard is retried by a later wake, not dropped. A failure before any selection keeps the rules above. Only a first-page failure that does not advance rotation is rethrown, so the existing `SELECTION_UNAVAILABLE` hold is kept.
- `DETACHED_PRE_ATTESTATION_HORIZONS = ["T-6h"]`. The evidence reader refuses every other horizon (`OUTSIDE_T6_CONDITIONAL_STANDALONE_PATH`). T-90m members are in the LATER_PRE lane (`laterOffsets` = T-6h, T-90m), so without a scope they were re-read and refused in every wake, consuming the examine budget.
- `server/collection/signed-day.mjs`. `readProductionSignedLaterPreRoster` accepts an optional `attestHorizons` (only `T-6h`/`T-90m`). Shard eligibility and the member loop apply it only when it is present. Production PRE and enrollment never pass it, so their selection is unchanged. The detached attestation sweep passes `["T-6h"]` and runs the walk. Per-member processing is the same as before; the loop body moved into `processPage`.
- `scripts/uv022-pre-attest-execution.mjs`. The handoff count bounds change. `issued` stays `<= 96` (wires, handoff size). `selected`, `alreadyVerified` and `unverified` are now `<= 384` (the examine budget), because attested members are examined and no longer capped at the issue limit. The issue step logs `walkStopped` and `walkPages`.

## 3. Tests

- `tests/uv022-pre-attest-walk.test.mjs` (11). Successive fresh `node` processes run `tests/uv022-pre-attest-walk-wake.mjs` against a JSON state that stands in for the database (shards, attested members, unissuable members, one-time roster failures). Covered: a fully attested first shard does not block later shards in the same wake; successive fresh processes drain every shard once and never replay; identical state gives identical selections; a held shard does not stop the wake and is retried by the next fresh process; the examine bound is reported and attested members do not consume the issue budget; the page bound is reported; a first-page failure without rotation is rethrown; an abort stops before any read; a soft deadline ends the wake cleanly with the wires already issued (`SOFT_DEADLINE`, not a hold); the reviewed bounds.
- `tests/signed-day.test.mjs`: S199 horizon-scope test on the real reader with the existing fixture. A T-90m member is removed before selection (2 -> 1) and the production call is unchanged; `T-24h` is refused with `LATER_HORIZON_SCOPE`.
- Not tested here: the sweep itself against PostgreSQL 16 (needs database ports); the walk against the live roster; per-member and per-wake timing.

## 4. Residual, not closed

1. **Examine budget (G14/G16).** Attested members are re-examined in every wake because the reader has no durable skip. When more than 384 in-scope members precede the first unattested member, the wake stops with `EXAMINE_BOUND` and the same prefix is examined next wake. The durable fix is either an owner-installed SQL-backed attested skip or a batched presence pre-filter, reviewed independently and measured on hosted PG16. This is an owner decision (D1).
2. **Timer (G16).** The 180 s in-job timer is unchanged, and per-member cost (scoped read, signature check, presence read) was not measured on PG16. The handoff accepts only `DETACHED_PRE_ATTESTATION_BATCH_NO_GO`, so a timer abort (`HOLD`) produces no batch at all. The walk therefore stops cleanly at a 150 s soft budget (`SOFT_DEADLINE`): the wires already issued are handed off as `BATCH_NO_GO`, and the remaining members are accounted as not evaluated. Admission loss still yields `HOLD` and no batch. Before this checkpoint, a wake that exceeded the timer could also lose every wire it had issued; the soft budget removes that loss, but not the examine prefix itself (D1).
3. **Other refusals in the same roster (G14 scope).** Members that are T-6h but not `CONDITIONAL_QUERY_FILTERED_SERVICE`, or that are not standalone no-T24, are refused `OUTSIDE_T6_CONDITIONAL_STANDALONE_PATH` in every wake and still consume the examine budget. They cannot be scoped out before the packet is read, because the tier and standalone flags are inside the packet. Residual until a reviewed scope exists (D2).
4. **T-24h and witnessed T-6h.** T-24h is not in the LATER_PRE lane offsets; it runs in the separate T24 lane. The sweep does not attest it. The witnessed path (`reviewedT24WitnessReceipt`) is refused by the same OUTSIDE_T6 check. These paths are outside this sweep by design, as far as the code shows; the scientific scope text was not re-read in this checkpoint.
5. **POST settlement page (G10/G15, read only).** `createDetachedSettlementReviewPage` (`server/collection/signed-day.mjs`, lines ~1605-1700) pages rows ordered by `retention_not_after_utc` and `logical_path`. Its keyset cursor lives in process memory, so each fresh wake starts at the earliest-expiring rows. Ordering by expiry is deadline-safe: no row is passed by rows that expire later, and rows leave the query at expiry. The page function itself does not filter already-verified rows (no `ALREADY` or presence handling in those lines); the caller's handling was not traced in this pass. Residual: the per-wake page budget can be spent on earlier-expiring rows that are already settled. Not changed. Measure on hosted PG16 before any POST claim.

## 5. Owner decisions

- **D1.** Choose the durable skip for the examine budget: an owner-installed SQL-backed attested skip (preferred; needs independent review and a PG16 test) or a batched presence pre-filter (needs a measured timing on hosted PG16 first).
- **D2.** Confirm the attestation scope for native-tier and non-standalone T-6h members (refused today). A separate reviewed path, or an explicit "not attested" receipt, is a scientific decision.
- **D3.** Confirm that T-90m and T-24h are out of this attestation's scope (the scope filter now removes T-90m before selection).

## 6. Verification record

- `node --check` on the changed modules and tests: pass.
- `node --test tests/uv022-pre-attest-walk.test.mjs tests/uv022-pre-attest-window-coverage.test.mjs tests/signed-day.test.mjs`: 52 of 52 pass (before the horizon-scope test was added; the scope test and the existing later-roster test pass in the targeted run).
- Full local suite on the final tree: 1326 tests, 1316 pass, 0 fail, 10 skipped (exit 0).
- Hosted CI for the code change: recorded in the session summary per job. A docs-only commit cannot record the run for its own head.
