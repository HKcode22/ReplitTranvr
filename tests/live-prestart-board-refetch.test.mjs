import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prestartBoardCopy, halfCovered } from '../server/live/feed.mjs';

// Dec 30: DL113 (Dec 30) was refused 12 min after local midnight because the run held a copy of the new day's
// first half fetched before midnight; that copy cannot cover a started half, and the 30 min refresh kept it.
const M = 60_000, start = Date.parse('2026-12-30T05:00:00Z'); // midnight Eastern

test('a copy fetched before its half began is stale once the half has begun', () => {
  assert.equal(prestartBoardCopy(start - 10 * M, start, start + 12 * M), true);
});

test('before the half begins, or for a copy fetched after it began, nothing changes', () => {
  assert.equal(prestartBoardCopy(start - 10 * M, start, start - M), false);
  assert.equal(prestartBoardCopy(start + M, start, start + 12 * M), false);
  assert.equal(prestartBoardCopy(NaN, start, start + M), false);
  assert.equal(prestartBoardCopy(start - M, NaN, start + M), false);
});

test('the prestart copy really fails coverage and a refetched one passes', () => {
  const T = start + 12 * M;
  assert.equal(halfCovered({ pulledAt: start - 10 * M }, '2026-12-30', 0, 'America/New_York', T), false);
  assert.equal(halfCovered({ pulledAt: start + 11 * M }, '2026-12-30', 0, 'America/New_York', T), true);
});

test('pullBoard skips the refresh wait for such a copy, behind a switch', () => {
  const src = readFileSync(new URL('../server/live/feed.mjs', import.meta.url), 'utf8');
  assert.match(src, /refetchPrestartBoard: env\.LIVE_REFETCH_PRESTART_BOARD !== '0'/);
  assert.match(src, /if \(old && !force && !prestartCopy && Number\.isFinite\(old\.pulledAt\)/);
});
