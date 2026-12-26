# S200 — PRE attestation issuer/publisher bounds, issuance budget within a page, zero-page false idle; G05 reconciliation

Date: Dec 25 2026 UTC / Dec 24 2026 PST. Branch: `phase6b/uv022-clean-restart` only. Stage A engineering. No gate is closed in this checkpoint.

## Owner-directed deadline

The owner set the working deadline to **Friday Dec 25 2026 23:59 PST** (previously Thursday Dec 24 2026 23:59 PST). This changes the working target only. It does not change any external commitment, authority or scientific boundary, and the earlier deadline stays in the history above.

## Reviewer claims checked against source

| Claim | Result |
|---|---|
| Issuer/publisher examine-limit mismatch (Defect A) | Confirmed. `createProtectedSignedReviewTick` checked `selected`, `alreadyVerified` and `notDue` against the 96 wire limit while the issuer allowed 384. Reproduced through the real handoff serializer, parser and tick: tests 1–4 failed before the fix. |
| Issuance overflow within a page (Defect B) | Confirmed and worse than the example. The page processor issued every member of a page; the budget was checked only between pages, so one page could carry up to 384 wires. |
| G05 "CLOSED" in the register | Confirmed. The S134 correction (register line ~290) and the single current status (line ~300) record G05 CLOSED at the owner-attested seven-day recovery level, not an independently refreshed host-console readback. My S198 and S199 "G05 OPEN" statements came from the superseded S127 snapshot (line ~325) and the original table row (line ~423). Both are kept as history; the S198/S199 statements are withdrawn. |
| Cross-wake starvation beyond 384 examined members (Defect C) | Confirmed as a design gap. Not implemented in S200 (see below). |

## Defects reproduced and fixed

**A. Issuer/publisher bound mismatch (P0).** The tick now takes `examineLimit` (PRE only, `limit ≤ examineLimit ≤ 384`). `selected`, `alreadyVerified`, `unverified` and `notDue` are bounded by the examine limit; `issued` stays at 96. The PRE publish call in `scripts/uv022-pre-attest-execution.mjs` passes `DETACHED_PRE_WALK.examineLimit`. Omitting `examineLimit` keeps the old single bound, and POST passes none, so POST behavior is unchanged. A POST caller that passes `examineLimit` is refused with `CONFIG`.

**B. Issuance budget inside a page (P0).** The page processor (`processDetachedPreAttestationPage`, `server/collection/signed-day.mjs`) checks the issue budget before every read and every wire.
- A member read after the budget is spent was never evaluated in this wake. It is removed from `selected` and is read again by a later wake, so the batch counts exactly what it issued and judged. No member is counted as unverified because the budget ended the wake.
- A soft deadline still leaves members read on that page as `NOT_EVALUATED` (unverified), as S199 specified. That is an honest partial result, not a complete one.
- `finishDetachedPreAttestationSweep` fails closed (`DETACHED_PRE_SWEEP_ISSUE_BOUND`) if issuance ever exceeds the bound.

**D. Zero-page soft deadline read as an idle batch (false idle, found in review).** A soft deadline that passed before the first page produced a batch with zero selected, which the tick reported as `NO_DUE_WORK` (exit 0, members still due). `settleDetachedPreAttestationWalk` now makes a walk that read no page a selection hold (`DETACHED_PRE_ATTESTATION_SELECTION_UNAVAILABLE`); an abort becomes `DETACHED_PRE_ATTESTATION_HOLD`. The handoff refuses both statuses.

**E. Walk stop reason (found by the red run).** A page that spent the issue budget on the last shard was reported as `COVERED`. The walk now reports `ISSUE_BOUND` for a page that ends on its budget.

## Structure change

The page processor, the accounting finish, the settlement and the walk sequence are exported functions in `server/collection/signed-day.mjs`. `walkDetachedPreAttestationSweep` runs the walk, settlement and accounting in that order, and the production sweep calls it. The contract fixture calls the same function, so a change to the production call site cannot evade the tests. Existing signed-day tests: 61 of 61 pass.

Note on the red run: the refactor was meant to be behavior-preserving, but the extracted processor already carried the issue bound. The overflow was therefore not reproduced on the refactored tree. The reproduction is shown instead by mutation: with the bound removed, tests 1, 3 and 6 fail; with the settlement removed, test 5 fails. Defect E was reproduced directly (tests 1 and 3 failed with `COVERED` before the walk change).

## Tests

- `tests/uv022-pre-attest-contract.test.mjs` (10): 97 and 384 examined, 96 issued, 384 already verified, mixed outcomes, 385 examined, 97 issued, mismatched totals, malformed fields, examine-limit bounds, POST unchanged. Runs the real `makePreAttestationHandoff`, `parsePreAttestationHandoff` and `createProtectedSignedReviewTick`.
- `tests/uv022-pre-attest-issue-bound.test.mjs` (6): two-page overflow (80 + 40 → 96, `ISSUE_BOUND`, through the handoff and tick); exact exhaustion (one page of 96 reads no further member); mixed outcomes across pages (96 issued, 10 verified, 5 unverified, selected 111, partial); soft deadline inside a page (4 issued, 6 `NOT_EVALUATED`); soft deadline before any page (selection hold, not idle); successive fresh processes (96 + 54 = 150 members, each issued once, `COVERED` on the last wake).
- Mutation checks: removing the issue bound fails tests 1, 3 and 6; removing the settlement fails test 5. Both were restored and the tree re-verified.
- Full local suite on the S200 tree: 1342 tests, 1332 pass, 0 fail, 10 skipped, exit 0 (the same ten skips as S198/S199).

## Defect C: cross-wake starvation beyond the examine budget (NOT implemented)

Each protected wake is a fresh process and re-examines attested members. More than 384 in-scope members ahead of the first unattested one still stop a wake with `EXAMINE_BOUND`. The S200 change does not reduce that residual. Options, with the recommendation:

1. **Batched archive-presence prefilter (recommended first).** The reader role reads the verified-archive presence for a batch of members in one query, and only unattested members enter the walk. It needs no new SQL object and no owner installation, and the rule stays the existing presence rule. It is durable because presence lives in the database. It must be measured on PG16 before it is relied on.
2. **Restricted SQL-backed selector.** A reviewed SQL function that returns members with no committed verified archive row. It needs an owner installation, a least-privilege role and PG16 tests. Choose it only if option 1 cannot meet the timing.

Either option must keep these rules: a skip requires verified immutable archive evidence bound to the same identity, cycle, manifest, rights, packet, exact policy, expiry and independent signer. Conflicting evidence holds the member. Uncertain presence, a transient read failure or an unknown commit is never treated as verified completion. None of this is implemented, and G14 and G16 stay OPEN.

## POST (G10/G15)

The settlement page reader was read again, not changed. It orders rows by retention expiry, and its keyset cursor resets across wakes, so a wake can spend its page budget on earlier-expiring settled rows. Recorded as a residual. No POST behavior was changed.

## Not reconciled in S200

G07/G08 historical narrative (S198-09); the password-shaped literals (S198-08); the banner-keyed skipped tests (S198-19); optional-peer classification (S198-03); the enrollment clock path (S198-04); Cycle 2 (G11); T24 and witnessed-T6 horizon engineering; Phase 7B readiness; deadline-aware retention (G16); remaining directive items.

## Owner actions unchanged

Pin cut to the final green head (runbook step 3), rebind and census (steps 4–5), independent signer and association policy (step 6, on owner hardware), decisions D1–D3. The relay pin still reads `165ffd7ba` as last recorded and must be cut to the final head before any relay admission.
