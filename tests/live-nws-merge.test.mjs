// Dec 28: Iowa State point services time out often; keep each family's last good copy for 2 hours.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeNwsPoint, nwsPointComplete, nwsFeatures } from '../server/live/nws.mjs';

const H = 3_600_000, T = Date.parse('2026-12-28T18:00:00Z');
const full = at => ({ spc1: [], spc2: [], spc3: [], vtec: [], fetchedAt: at });

test('a family that timed out keeps its last good copy for up to 2 hours, with its own receipt time', () => {
  const old = full(T - H);
  const fresh = { spc1: [], spc2: [], spc3: [], vtec: null, fetchedAt: T };
  const m = mergeNwsPoint(old, fresh, T);
  assert.equal(nwsPointComplete(m), true);
  assert.equal(m.fetchedAt, T);
  assert.equal(m.oldestFamilyAt, T - H);
  assert.equal(m.familyFetchedAt.vtec, T - H);
  assert.equal(nwsFeatures(m, T + 2 * H, T).known, true);
});

test('a copy older than 2 hours is dropped, so that family stays missing', () => {
  const m = mergeNwsPoint(full(T - 3 * H), { spc1: [], spc2: [], spc3: [], vtec: null, fetchedAt: T }, T);
  assert.equal(m.vtec, null);
  assert.equal(nwsPointComplete(m), false);
  assert.equal(nwsFeatures(m, T + 2 * H, T).vtecKnown, false);
  assert.equal(mergeNwsPoint(full(T - 3 * H), null, T), null);
});

test('a copy received after the cutoff never counts', () => {
  const m = mergeNwsPoint(full(T + 60_000), null, T);
  assert.equal(m, null);
});
