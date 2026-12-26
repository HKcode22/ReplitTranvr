# S209 — bias fresh-process shard selection toward the earliest deadline (G15/G16)

Date: 2026-12-25, about 09:00-09:15 UTC.

## 1. What this responds to

The independent audit's point 3 (first raised against S204, repeated against S205/S206) was correct and
accepted at the time: the S203 rotation-mix fix removes permanent starvation, but its fresh-process seed
picks uniformly among all eligible shards, even though `eligible` is sorted by deadline before selection.
A fresh process was exactly as likely to start at the most urgent shard as the least. This checkpoint is a
real, bounded, tested improvement on that - not a claim that G15/G16 are closed.

## 2. What changed

`selectNextEligibleShard` in `server/collection/signed-day.mjs`: the fresh-process branch
(`afterShardIndex===undefined`) now calls a new, module-private `weightedFreshStart(eligible, now)`
instead of `rotationMix(...) % eligible.length`. `weightedFreshStart` gives index 0 (the earliest
deadline, since `eligible` arrives pre-sorted) double the uniform weight - `n+1` effective slots instead
of `n`, with index 0 taking 2 of them and every other index keeping exactly 1 - via the same `rotationMix`
seed, so it inherits the existing no-resonance guarantee. The explicit-`afterShardIndex` branch (resuming
within a wake) is untouched, byte-for-byte.

## 3. A steeper design was tried and rejected in the same sitting

A full triangular weighting (`weight(i) = n - i`, so index 0 is picked `n` times more often than the last
index) was implemented first. Verified via the existing test suite that it pushes the least-urgent item's
expected coverage time up by roughly `n` versus the uniform case (effectively `O(n^2)` wakes to be
confident every index has been seen at least once, instead of `O(n log n)`) - a real, uncalibrated behavior
change this checkpoint is not confident enough to ship without more time than a live release cycle should
get. It was reverted in favor of the much gentler 2x bias above before committing anything. No code from
the triangular attempt is in this commit.

## 4. What this does not do

It does not make selection deadline-ordered (always pick the most urgent). It does not close G15 or G16.
It does not touch the POST settlement cursor seed (`seedDetachedSettlementCursorBound`, S204), which has
its own, separate, already-accepted starvation fix with no deadline-ordering claim attached to it either.
It does not exclude already-settled items from `eligible` (the A-prime / durable-eligibility design, which
needs a schema change and is not attempted here). A genuinely deadline-respecting, non-starving scheduler
- one where the most urgent item is picked *every* time capacity allows, not just more often - is still
open; this is a real step in that direction, not the destination.

## 5. Verification

New tests in `tests/uv022-later-pre-shard-rotation.test.mjs`:
- index 0 gets roughly double the uniform share (verified against a computed expectation with tolerance,
  not an exact match, since this is a probabilistic selector).
- every index, including the 50th (least urgent) of 50, remains reachable - no new starvation introduced.
- the explicit-afterShardIndex branch is verified byte-identical to its pre-S209 behavior.

The existing 30-shard/multi-cadence coverage test's wake budget was raised from 400 to 700: the new
distribution dilutes every non-zero index's share slightly (1/(n+1) instead of 1/n), so the old budget sat
too close to the coupon-collector expectation for some cadences and occasionally missed one shard by
chance (observed directly: 29/30 at a 400 and 500 wake budget before the fix). Scanned 500/700/900/1200/1500
across all seven cadences in the test; 700 is the first value with no misses across the scan, confirmed by
direct simulation before editing the test, not guessed.

Full local suite: 1369 tests (3 new), 1352 pass, 7 fail (6 of the known 8 macOS-sandbox file-permission
flakes - S114 x4, G08 x3 - the Replit-simulation mktemp flake did not reproduce this run, which is itself
expected flake behavior, not a change), 10 skip (unchanged from the corrected S208 baseline). No new
failures. Governance check passes.

## 6. Not done here

G10, G11 (confirmed blocked on real signed authority, not engineering - see this session's G11 read),
G14's remaining horizons, the rest of G16 (workload-capacity proof against the real authorized schedule),
and G17's Phase 7 engineering remain open, as before.
