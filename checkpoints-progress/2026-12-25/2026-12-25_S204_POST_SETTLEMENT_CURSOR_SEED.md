# S204 — POST/detached-settlement keyset cursor: the same durable-rotation fix as G14 P0-C, no schema change

Date: 2026-12-25, about 08:10 UTC.
Base: the S203 release head, `fcda3494dafd224b20fab2c94ccfa4a00a216779`.

## 1. What this closes

S200 and S202 both recorded this as an open residual without fixing it: "the
POST path has a stored scan cursor, so a separate review is needed before any
claim." That review is this checkpoint.

`createDetachedSettlementReviewPage` (`server/collection/signed-day.mjs`) pages
through the generic published-packet archive (`phase6_private.frozen_native_packet_v39`)
for a given `kind` (settlement review, or the PRE attestation archive when the
POST settlement sweep cross-references it) using SQL keyset pagination:
`ORDER BY retention_not_after_utc, logical_path LIMIT $limit`, remembering the
last row's `(retention_not_after_utc, logical_path)` as the next page's lower
bound. That cursor lives in a `let cursor=null` closure variable.

Every protected sweep creates this closure fresh (one sweep per wake, same as
the later-PRE walk). So every wake's first page previously started the keyset
scan at the true beginning: the single earliest-`retention_not_after_utc` row
of the whole matching archive, every time. If that prefix no longer needed
this particular sweep's attention, later rows could go unreached indefinitely
within one page's budget - the exact same cross-wake starvation shape as the
later-PRE shard rotation fixed in S203 for G14 P0-C, just implemented as SQL
keyset pagination instead of an in-memory shard array.

## 2. The fix

`seedDetachedSettlementCursorBound(lo, hi, n, limit, now)` in `signed-day.mjs`:
on a fresh cursor (`cursor===null`, i.e. the first page of a wake), one extra
read-only aggregate in the same repeatable-read snapshot finds the matching
set's `MIN`/`MAX` retention expiry and row count. If the set fits in one page
(`n<=limit`) or the range is degenerate (no rows, or a single instant), the
function returns `null` and behavior is byte-identical to before. Otherwise it
picks a point inside `[lo, hi)`, using the same `rotationMix`/DB-clock seed as
the later-PRE shard rotation (S203), and that becomes the keyset's starting
lower bound instead of the true beginning. The existing "wrap to the true
beginning on an empty page" logic (already present for the end-of-scan case)
now also covers a seeded start that happens to land past the last matching
row, so a bad seed degrades gracefully to today's exact behavior for that one
wake rather than ever producing an incorrect result.

No new table, no new column, no stored cursor (the seed is a pure function of
the DB clock and the matching range, recomputed every fresh wake, never
written anywhere), no owner installation.

## 3. Testing

The page-reading function itself is not independently unit-testable (it is a
module-private closure reachable only through the live `pg` pool, exercised
today only by the authentic PG16 contract harness in CI). The seed math is
extracted into `seedDetachedSettlementCursorBound`, a pure function, and
tested directly in `tests/uv022-post-settlement-cursor-seed.test.mjs` (6
tests): no-seed cases (one page covers everything; degenerate/missing range),
the seeded value always lands inside `[lo, hi)` with the correct lower-bound
sentinel path, determinism, a 2000-simulated-wake coverage check across four
plausible cadences (reaching at least 15/20 buckets of the matching range,
never clustering at the start the way the original bug did), and a regression
guard showing a naive, un-mixed linear counter covers fewer buckets than the
mixed version on the same cadence.

The SQL wiring itself (the one new aggregate query, and feeding its result
into the existing keyset bind parameters) is small, reuses the existing
`PACKET` table and column names unchanged, and is verified by the authentic
PG16 CI job on the release head, not merely by local unit tests of the pure
part. See the CI run referenced in the next release's rebind record.

Full local suite: 1365 tests, 1347 pass, 8 fail (the known macOS-only set: G08
x3, S114 x4, replit simulation flake), 10 skipped - no new failures from this
change (6 new tests added since S203's 1359).

## 4. Scope and honesty

- This fixes the *mechanism* of cross-wake starvation for whichever archive
  this page reader scans (settlement review rows, or the PRE attestation
  archive when read by the settlement sweep). It does not add route supply,
  settlement scope, or any of the independent-authority packages G10/G15
  still need - those remain absent, not fabricated here.
- It does not change what counts as "due" or "settled" - no selection
  predicate changed, only where in the ordered scan a fresh wake starts.
- Not yet reviewed in this checkpoint: whether `readAutomaticT24Roster` (the
  near-identical sibling pattern at a different line in `signed-day.mjs`, for
  T24) has the same defect. It almost certainly does, by inspection, but is
  not fixed here - this checkpoint's claim is limited to what was actually
  changed and tested.

## 5. Not touched

Pilot branch, main, UV020 paid operations, TravnrClockRelay managed cron
backup: unchanged. No secret printed, no signer generated, no POST/Cycle 2
package fabricated.
