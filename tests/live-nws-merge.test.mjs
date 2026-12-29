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

test('fetchPoint asks only for the families named', async () => {
  const { fetchPoint } = await import('../server/live/nws.mjs');
  const asked = [];
  const T = Date.parse('2026-12-28T23:00:00Z');
  const fetch = async url => { asked.push(url); return { status: 200, ok: true, json: async () => url.includes('vtec') ? { events: [] } : { outlooks: [] } }; };
  const p = await fetchPoint({ lat: 41.98, lon: -87.9 }, T, { fetch, receivedAt: () => T, families: ['spc2', 'vtec'] });
  assert.equal(asked.length, 2);
  assert.ok(asked.some(u => u.includes('day=2')) && asked.some(u => u.includes('vtec_events_bypoint')));
  assert.deepEqual(p.spc2, []); assert.deepEqual(p.vtec, []);
  assert.equal(p.spc1, undefined); assert.equal(p.spc3, undefined);
  const all = await fetchPoint({ lat: 41.98, lon: -87.9 }, T, { fetch, receivedAt: () => T });
  assert.deepEqual([all.spc1, all.spc2, all.spc3, all.vtec], [[], [], [], []]);
});

test('a family that was not asked for keeps its last good copy', async () => {
  const { mergeNwsPoint } = await import('../server/live/nws.mjs');
  const T = Date.parse('2026-12-28T23:00:00Z');
  const old = { spc1: [], spc2: null, spc3: [], vtec: [], fetchedAt: T - 600_000,
    familyFetchedAt: { spc1: T - 600_000, spc3: T - 600_000, vtec: T - 600_000 } };
  const m = mergeNwsPoint(old, { spc2: [], fetchedAt: T }, T);
  assert.deepEqual([m.spc1, m.spc2, m.spc3, m.vtec], [[], [], [], []]);
  assert.equal(m.familyFetchedAt.spc2, T);
  assert.equal(m.familyFetchedAt.spc1, T - 600_000);
});

test('a hung Iowa State try is dropped after the per-try cap and the second try answers; failures report a reason', async () => {
  const { fetchPoint } = await import('../server/live/nws.mjs');
  const T = Date.parse('2026-12-28T23:00:00Z');
  let calls = 0;
  const fetch = (url, { signal }) => {
    calls++;
    if (calls === 1) return new Promise((_, reject) => signal.addEventListener('abort', () => reject(Error('aborted'))));
    return Promise.resolve({ status: 200, ok: true, json: async () => ({ events: [] }) });
  };
  const t0 = performance.now();
  const p = await fetchPoint({ lat: 41.98, lon: -87.9 }, T, { fetch, receivedAt: () => T, families: ['vtec'], requestDeadlineMs: 30000 });
  assert.deepEqual(p.vtec, []);
  assert.equal(calls, 2);
  assert.ok(performance.now() - t0 < 12000);
  const fails = [];
  const bad = async () => ({ status: 503, ok: false, json: async () => ({}) });
  const q = await fetchPoint({ lat: 41.98, lon: -87.9 }, T, { fetch: bad, receivedAt: () => T, families: ['spc1'], requestDeadlineMs: 5000, onFail: (f, why) => fails.push([f, why]) });
  assert.equal(q, null);
  assert.deepEqual(fails, [['spc1', 'NWS point HTTP 503']]);
});
