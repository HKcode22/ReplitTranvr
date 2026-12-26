# S252 — G10 signed-review to prospective-draft preview bridge

**Date:** December 26, 2026 UTC. **Branch:** `phase6b/uv022-clean-restart`. **Parent:** `b561a1f3a29a0c9b39de79ad44b6dd1ec893e247`. **Scope:** Stage A G10 engineering. This is a checkpoint under the existing G10 and S039/F042 causal crosswalk, not a new gate or a change to a closed engineering scope.

## Why and what changed

The owner-side detached review assembler produced a self-verified signed `input` and `trust`, while the protected prospective supply issuer consumed a pinned `v39.uv022.detached-post-route-draft-inventory.v1` with bounded `v39.uv022.detached-post-current-run-review.v1` members. The shape handoff between these two existing components was not implemented. That left a manual rewrite step in the evidence-to-issuer chain and made exact source-rights, code, route and signature binding at that handoff untested.

`scripts/uv022-post-review-draft-preview.mjs` now accepts one to twelve assembled signed reviews, the exact source manifest/rights digests, reviewed code SHA, original day index, publisher login and observation clock. It re-runs the existing production detached review verifier, rejects an opened/closed dispatch window, duplicate request digest, changed code/rights/manifest or malformed scope, and creates the exact draft inventory shape consumed by the existing protected issuer. It removes the review signature only from the draft wire because the protected issuer signs the same approved review preimage with the independently installed reviewer key. The input signature is checked before that removal. The result is a private in-memory byte buffer, SHA-256 preview digest and explicit `NOT_APPROVED_NO_GO` receipt. No package is installed or automatically approved.

This bridge does not source independently reviewed route geometry, physical eligibility, provider contract, price, category budget, settlement scope or protected trust. The resulting digest must be independently reviewed and supplied through the existing protected configuration path before the issuer can use it. It is not continuous route discovery or protected commissioning, so G10 remains OPEN.

## Verification and failure cases

The new synthetic contract test takes the actual owner assembler output through the new bridge and the existing `issueApprovedDetachedPostInventory` function. It checks exact route identity, signature removal from the draft, one issued synthetic inventory member, and zero provider calls, database writes and paid GO. Negative cases reject changed source rights, changed executable SHA, a duplicate request, an elapsed dispatch window and a changed signed budget review field. Existing assembler tests also pass. These are representative offline contracts, not genuine independent route approval or a protected due/NO_DUE run.

The governance verifier passed crosswalk 47, root pins 132, link pages 51 and restored source index 45. Its 16 PRE slots remain `WIRED_NOT_PROVED`. The full serial suite passed on the canonical macOS `/private/tmp` path: 1,441 tests, 1,431 passed, zero failed, ten skipped. A first run with `/tmp`, which aliases `/private/tmp` on this host, failed ten existing strict canonical-path fixtures; the canonical-path rerun passed without relaxing those checks. Exact successor hosted CI is recorded separately when its result exists and must not be inferred from local tests.

## Pilot, ML, Travelplex and customer readiness

The parent `b561a1f3` exact [offline CI run 51898346177](https://github.com/HKcode22/ReplitTranvr/actions/runs/51898346177) passed regression, disposable PG16, authentic SQL PG16 and complete-main offline. That run is the parent baseline, not S252 verification. The branch remains separate from production main `7c17d960b1188ae5ef48dc0cb3021007d9402016`. No production release, approved current physical route, signed Cycle 2, protected S252 rebind, paid POST, Packet B cohort, held-out ML result or customer trial is established by this repair.

Six full-scope predeployment gates G10/G11/G14–G17 remain open. Stage C lawful acquisition and preservation, outcome truth, measured scientific yield, held-out model evaluation and Travelplex/customer acceptance remain separate postdeployment evidence; they are not new G10 acceptance prerequisites. The controlling hard target is December 28, 2026 at 23:59 America/Los_Angeles. Do not compress independent review, rights, STOP, original cutoff, retention or budget to meet that clock.

## Next bounded handoff

1. Verify exact successor CI on the final pushed SHA before adopting it.
2. Obtain authentic reviewed current POST geometry, rights, eligibility, contract, price, category budget and settlement package under the existing independent reviewer/owner path; compare the separately approved reviewer public fingerprint to effective protected trust. Do not infer those decisions from this helper's digest.
3. Feed the approved pinned draft into the existing protected issuer, restricted publisher, selector and scheduled lifecycle. Accept a scoped protected NO_DUE startup when genuine; preserve due originals and independent settlement when they arise. Record exact release, actor, policy, STOP, role and retention readbacks.
4. Keep Cycle 2 independent signed scope and G14–G17 finite commissioning on their own existing acceptance rows. Preserve current lawful routes, existing original windows and historical missingness.

**Effects in this session:** code and offline synthetic tests only; zero provider requests, production database writes, new key or approval, paid activation, model release or customer operation.
