# S205 — T24 roster reader: same durable-rotation fix, shared with later-PRE (G14)

Date: 2026-12-25, about 08:35 UTC.
Base: the S204 release head, `4539af25c2dd2b0baea1beff20e0ba535286570a`.

## 1. What this closes

In the S204 checkpoint, `readAutomaticT24Roster` (actually named `readT24Roster`
in `server/collection/signed-day.mjs`) was flagged, not fixed: "likely has the
identical defect by inspection; not fixed in this commit." This checkpoint is
that fix.

`readT24Roster`'s own shard-selection line was a second, independent copy of
the exact pre-S203 pattern:

```js
const previous=eligible.findIndex(x=>x.route.shardIndex===selector.afterShardIndex),
 item=eligible[(previous+1)%eligible.length];
```

Identical shape, identical consequence: `selector.afterShardIndex` is
in-process-only state, reset every fresh wake, so `findIndex(undefined)` is
always `-1`, so `item` was always `eligible[0]` on every wake's first read of
a day - the same cross-wake starvation the S203 fix addressed for the
later-PRE reader, here affecting T24 witness/PRE member discovery instead.

## 2. The fix

`readT24Roster` now calls the same `selectNextEligibleShard(eligible,
selector.afterShardIndex, now)` the later-PRE reader uses (S203), unchanged.
No new function, no T24-specific logic: the `eligible` array here has the
same shape the shared selector already expects (`{route:{shardIndex}, ...}`),
so the existing, already-tested rotation guarantees apply directly. One line
changed; the explicit-`shardIndex` selection path (where `eligible` is
filtered to exactly one item before this call) is unaffected, as it was for
the later-PRE case.

Sharing the fix rather than copying it is deliberate (AGENTS.md rule 9, added
with this checkpoint): a second copy can drift out of sync with the first, or
hide a second latent defect under a near-identical line. One shared call site
means the nine existing pure-function tests for `selectNextEligibleShard`
already cover T24's rotation behavior; no new rotation math needed testing.

## 3. Testing

`readT24Roster` is reachable only through a live `pg` pool (no existing
verification seam, unlike the later-PRE reader's
`createLaterPreInputForVerification`), so it is exercised only by the
authentic PG16 CI job, not by a local unit test of its own. Added instead: a
source-level regression test in `tests/uv022-later-pre-shard-rotation.test.mjs`
asserting `readT24Roster` calls the shared selector and that the old inline
pattern does not reappear there. The nine existing `selectNextEligibleShard`
tests (S203) already prove the rotation math this call site now uses.

Full local suite: 1366 tests, 1348 pass, 8 fail (the known macOS-only set),
10 skipped - no new failures (1 new test since S204's 1365).

Authentic PG16 confirmation: see the exact-head CI run referenced in this
release's rebind record - this is the real verification for `readT24Roster`
itself, since it only runs against the real pinned schema in that job.

## 4. Scope

- This fixes the T24 shard-selection mechanism only. It does not add any
  T24-specific horizon engineering (witnessed T6, native-tier T6, T90 remain
  as before), and it does not touch the PRE attestation signer or
  association-policy gaps, which remain absent and are not fabricated here.
- Independent audit note, addressed directly: the earlier S203/S204
  checkpoints never claimed the rotation mix *guarantees* bounded-time
  coverage under arbitrary load - only that it removes the specific
  always-the-same-shard failure mode and that coverage is bounded by
  `shardCount x wakeInterval` for a fixed eligible set, which a long-running
  simulation (the independent audit's 50-shard/5-minute/306-wake example)
  is consistent with, not contrary to. A finite-capacity scheduler cannot
  guarantee preservation under unboundedly growing backlog; that is a
  capacity/budget question (G16), not a defect in this selection fix.

## 5. Not touched

Pilot branch, main, UV020 paid operations, TravnrClockRelay managed cron
backup: unchanged. No secret printed, no signer generated, no POST/Cycle 2
package fabricated.
