# S201 — held-shard false idle reproduced and fixed; census HOLD explained; supplemental read error deferred

Date: 2026-12-25, about 07:10 UTC (about 23:10 PST on 2026-12-24).
Deadline: Friday 2026-12-25 23:59 PST (= 2026-12-26 07:59 UTC), per the owner's latest message.
Base for this release: `fbcada09f99593afb2dbb481dab1ec5b0625ec73` (S200, another agent).
Release head: the commit that carries this checkpoint (see section 7).

## 1. Verification of S200 (not re-implemented)

- Exact-head CI on `fbcada09f`, run `51736386395`: all four jobs success (regression,
  pg16-disposable, pg16-authentic-sql-contracts, complete-main-offline).
- P0-A (examine versus issue limits) confirmed by code: `review-wake.mjs:103-106` accepts
  `examineLimit` only for PRE and only in `[limit, 384]`; `:117-121` checks counts against `examine`
  and issued against `limit`; the executor validator (`scripts/uv022-pre-attest-execution.mjs:56`)
  bounds counts by 384 and requires `issued + alreadyVerified + unverified === selected`. The PRE path
  never sets `notDue` (only the POST settlement function does), so that equality holds.
- P0-B (issuance overflow inside a page) confirmed by code: `signed-day.mjs` checks `issued >= limit`
  before every member read; unread members leave `selected`.
- Local, focused, before this change: 16/16 pass across the S200 contract and issue-bound files.

## 2. Census "HOLD" explained (not a code defect)

Census `51739063690` (fbcada09f) shows `HOLD_NOT_PAID_GO` for all seven catalog scopes. The markers come
from the optional independent catalog audit step ("Optional independent exact-code restricted SQL
function/table catalog audit, NO PAID"), together with `SOURCE_CODE_PIN_PREVIOUS_OBSERVED HOLD` and
`PRE_CODE_PIN_PREVIOUS_OBSERVED HOLD`. The artifact (`uv022-sql-role-contract-fbcada09f...`) reports
`reviewCandidateUsable: true`, lanes true, 14 roles, zero missing allowlisted, zero credential matches.

Interpretation: the protected environment still holds the `2eff78e8f` role plan. The catalog audit
compares the exact-code catalog against the installed plan, so the new head reads HOLD until the
owner installs the `fbcada09f` candidate (section 6). The PRE refusal `UV022_BRANCH_PRE_SCOPED_ROLES`
(run `51739736748`) is consistent with the same cause.

Not verified: that installing the candidate clears every HOLD. The next census after the install will
show it. I have not changed any admission guard.

## 3. Defect reproduced: held shard produces a false NO_DUE_WORK

Source: `server/collection/detached-pre-walk.mjs`. A read that fails after selection
(`selectionSummary` names a shard) was counted in `visited` and `heldReads`. `coveredAll()` then treated
the held shard as covered, so the walk stopped `COVERED`.

Executable reproduction on `fbcada09f` (probe through the production sweep and tick, with the parsed
handoff shape: enumerable fields plus a non-enumerable `privateWires`):

- single shard, held read, two members: walk `COVERED` with `heldReads 1`;
- tick result: `NO_DUE_WORK`.

That is a false idle. The new test file fails on the old code at the same point (walk `COVERED`).

## 4. Fix (this release)

- `detached-pre-walk.mjs`: a failed read is recorded as HELD, not visited. Held shards count as attempted
  so the walk still terminates, but never as covered. Stop reason `COVERED_INCOMPLETE` when any shard
  stayed held. Returns `heldShards` and `coverageComplete`. `coverageComplete` is true only for `COVERED`,
  or for `NO_SHARD` with zero active days (a genuinely empty wake, behaviour unchanged).
- `signed-day.mjs`: the sweep settles `heldShards` and `coverageComplete` into the receipt. The finish step
  defaults both (`false`, `0`), so no path leaves coverage undefined.
- `scripts/uv022-pre-attest-execution.mjs`: `coverageComplete` and `heldShards` are required keys in
  `batchKeys` (the exact-key whitelist), in `snapshotBatch` and in the validator. `heldShards` is bounded
  by `DETACHED_PRE_WALK.pageLimit` (24). A receipt that claims complete coverage with a held shard is
  refused.
- `server/collection/review-wake.mjs` (PRE only, POST unchanged):
  - a PRE receipt without boolean `coverageComplete` or valid `heldShards` is refused as `ISSUER_UNVERIFIED`;
  - nothing issued and coverage incomplete returns `SIGNED_REVIEW_ISSUER_PARTIAL`, never `NO_DUE_WORK`;
  - the complete publish status requires no held shard (`heldShards === 0`). A bounded wake that issued
    and stopped at the issue or examine bound with no held shard still publishes as complete for the batch.
    This separates batch completeness from scope coverage on purpose.

Deliberate behaviour changes, for the owner's awareness:
- 384 already-verified members at the examine bound with no issuance is now `SIGNED_REVIEW_ISSUER_PARTIAL`
  (it was `NO_DUE_WORK` in the S200 test). More eligible members may lie beyond the bound, so NO_DUE_WORK
  would be a false idle. A scope that is genuinely complete still returns `NO_DUE_WORK` (new test).
- Until the starvation fix (section 8), a PRE scope larger than the examine bound will report PARTIAL
  each wake rather than an idle success.

## 5. Tests

- New `tests/uv022-pre-attest-held-coverage.test.mjs` (4 tests): held-only scope is not complete and the
  tick is `SIGNED_REVIEW_ISSUER_PARTIAL`; held beside a valid shard; genuinely complete scope stays
  `NO_DUE_WORK`; the walk itself does not stop `COVERED` on a held-only scope.
- `tests/uv022-pre-attest-contract.test.mjs`: 3 new tests (complete scope idle, the held-shard refusal
  for an incorrect coverage claim and for `heldShards > 24`, and valid peers published while a shard is held
  without a complete status). The 384-verified test is renamed and changed to partial, with the reason.
- `tests/uv022-pre-attest-walk.test.mjs` and the wake harness: held-shard expectations changed from
  `COVERED` to `COVERED_INCOMPLETE`, with `heldShards` and `coverageComplete` asserted.
- Fixtures that build PRE receipts by hand now carry the full field set: `review-wake.test.mjs`,
  `scientific-role-runtime.test.mjs`, `uv022-pre-attest-unverified-reasons.test.mjs`,
  `uv022-branch-pre-attest-runtime.test.mjs`.

Results (local, macOS):
- Targeted PRE-contract group (15 files): 155 of 155 pass.
- Full suite with the CI glob `tests/*.test.mjs`: 1349 tests, 1331 pass, 8 fail, 10 skipped.
- The 8 failures are the known macOS-only set: G08 x3 and S114 x4 (durable-intent directory symlink,
  recorded in S180), plus `one-shot Replit simulation` (BSD `mktemp` template with a suffix). The
  replit test also fails on the untouched `fbcada09f` checkout, so it is pre-existing and not from this change.
- Expected CI: hosted Linux run, four jobs. Pending.

## 6. Owner steps (after this release's census)

The new head needs its own role-plan candidate installed. The owner commands will be given after
CI, the pin move, the rebind and the no-paid census. Nothing is installed by this checkpoint.

## 7. Release state

- This checkpoint and the code change are committed together. The relay pin is moved to the new head only
  after exact-head CI is green, through the owner-rebind script.
- Until the pin moves, relay children defer (S195 rule). That is the intended pause, not an outage.

## 8. Still open (not done in this release)

- Supplemental read error classified as absence: `server/collection/review.mjs:157-163`. A failed
  supplemental read leaves `supplemental=[]`, which `production.mjs` treats like "no rows". The fix needs
  the feature disposition in `selectBoundPreFeatures` and a consumer audit of the signed review receipt.
  Deferred to the next batch; not rushed into a scientific classifier before the deadline.
- Cross-wake starvation beyond the 384 examine prefix (P0-C). Design choice still to make: an
  attestation-specific archive-presence prefilter (preferred, bounded, cannot exclude uncertain members)
  versus a restricted SQL selector. Not started in this release.
- G14 remaining horizons (T24, witnessed T6, native-tier T6, T90) and the signer and association policy
  (owner or independent authority).
- G10 / G15 POST: route, settlement and association inputs are still absent. The surrounding software is
  the next engineering target.
- G11 Cycle 2, G16 earliest-expiry scheduling, Phase 7 readiness, S198 items (enrollment clock refusal,
  swallowed errors, the ten skipped tests). Not started in this release.

## 9. Not touched

- Pilot branch (`pilot`): not modified. Main: not modified. UV020 paid operations: not reactivated.
- No secret values printed. No signer generated. No POST packages invented.
- The stale held S196 draft in the worktree was removed (its number is used by commit `5234c0eea`).
