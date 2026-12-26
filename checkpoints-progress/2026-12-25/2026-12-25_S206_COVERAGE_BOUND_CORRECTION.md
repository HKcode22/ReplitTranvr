# S206 — correction: the S203/S205 checkpoints overstated the rotation fix's coverage bound

Date: 2026-12-25, about 08:50 UTC. This is a correction, not a reopening of S203/S205's
code changes, which stand as implemented and tested. It does not rewrite those checkpoint
files; it corrects a specific claim in their prose.

## 1. The overclaim

`2026-12-25_S203_DURABLE_SHARD_ROTATION_NO_SCHEMA_CHANGE.md` and
`2026-12-25_S205_T24_ROSTER_ROTATION_SHARED_FIX.md` both state that the rotation-mix
fix bounds worst-case starvation of any one shard to "roughly `shardCount ×
wakeInterval` of wall-clock time." That is incorrect as a worst-case bound, and an
independent audit (reading the S205 checkpoint) correctly caught it: a 50-shard,
5-minute-cadence simulation of the actual selector took 306 wakes (about 25h25m) to
select every starting shard at least once, not the ~4h10m the stated bound implies.

## 2. Why the stated bound was wrong, and what the real one is

`selectNextEligibleShard`'s fresh-process seed is `rotationMix(floor(now/period)) %
eligible.length`. `rotationMix` is a deliberately well-mixed 32-bit hash, chosen
precisely so that no real external wake cadence can resonate with it (proven by the
regression-guard tests in both test files). But a well-mixed hash's output, read modulo
N, behaves like an independent uniform random draw from `{0,...,N-1}` on each wake - not
a clean round-robin that visits every residue exactly once every N wakes.

The correct way to reason about "wakes until every residue has been seen at least once"
for independent uniform draws is the coupon collector problem: the *expected* number of
draws is `N × H(N)` (`H(N)` = the N-th harmonic number, `≈ ln(N) + 0.577`), not `N`. For
N=50, `H(50) ≈ 4.5`, so the expected count is about 225 draws, with the actual count for
any one run varying around that (306 is within normal variance for a single simulated
run - it is not evidence of a defect, but it does falsify the specific "roughly
shardCount × wakeInterval" claim).

This is consistent with, not contrary to, every test added in S203/S205: those tests
were written with sample counts well above `N` precisely because full coverage needs
more than N samples (`tests/uv022-later-pre-shard-rotation.test.mjs` uses 400-600 samples
for 30-50 shards, and the comment calling it "bounded" undersold the actual margin
needed). No test asserted the false `N`-wake bound; only the checkpoint prose did.

## 3. Why a hash mix was still the right choice, not a mistake to reverse

A genuinely deterministic full-coverage-in-exactly-N-wakes scheme exists (a
multiplicative Weyl sequence with a step coprime to `eligible.length`), but it only
keeps that exact guarantee when the real-world wake-to-wake stride is known and
controlled. The actual wake cadence here is set by an external cron-style scheduler, not
by this code, and is not guaranteed to avoid every unlucky stride that would make even a
"deterministic" generator resonate (the regression-guard tests already demonstrate this
failure mode for a *naive* linear counter; a fixed-step multiplicative scheme has the
identical exposure under an adversarial or merely coincidental real cadence). A
well-mixed hash is the more robust choice specifically because no external stride can
make it resonate - at the honest cost of a probabilistic coupon-collector bound instead
of a false deterministic one.

## 4. Corrected claim

The rotation-mix fix (S203, extended to T24 in S205) guarantees:
- No shard is excluded forever (the original bug: `eligible[0]`, every wake, by
  construction `-1` always resolving to the first residue).
- Full coverage of a fixed eligible set is **expected** within `O(N log N)` wakes, for
  any real-world wake cadence, with no resonance failure mode - not a worst-case `O(N)`
  guarantee.
- This is a genuine improvement over "never" (the pre-S203 state for an already-exhausted
  first shard), but it is **not** a deadline-ordered scheduler. The `eligible` array is
  sorted by deadline before this selection step, but the fresh-process start index does
  not prefer the earliest-deadline shard over the others - it is as likely to start at the
  most urgent shard as the least.

## 5. What this means for G15/G16

The independent audit's conclusion stands and is accepted as correct: this change does
not establish deadline-safe preservation, and G15/G16 are not closed by it. A selector
that is both starvation-free *and* deadline-priority-respecting - always preferring the
earliest-deadline eligible item, while still guaranteeing no item is excluded forever -
needs either (a) excluding already-settled items from `eligible` before selection (the
A-prime / durable-eligibility design already recorded in the S203 crosswalk, which needs
a schema change, independent SQL review, and an owner install), or (b) a weighted
selection that favors the earliest-deadline item most of the time without ever reducing
any other item's long-run selection probability to zero. Neither is implemented. This
checkpoint does not implement either; it only corrects the prior claim about what the
already-shipped fix provides.

## 6. Not touched

No code changed in this checkpoint. Pilot branch, main, UV020, TravnrClockRelay managed
cron backup: unaffected. No secret printed, no signer generated, no POST/Cycle 2 package
fabricated.
