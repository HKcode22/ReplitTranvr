// Dec 30: 6 h shadow candidate (LIVE_SHADOW_6H_MODEL). Offline and SYNTHETIC. Any packaged combined model with a
// 6 h horizon stands in here; the test checks the wiring: one shadow record per 6 h point, kept apart, live run unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from '../server/live/store.mjs';
import { createFeed } from '../server/live/feed.mjs';
import { fakeAdb, fakeFetch, FAKE_WATCHLIST } from '../server/live/fake-sources.mjs';
import { UI_FEATURES } from '../server/live/usual-inbound.mjs';

const NOW6 = Date.parse('2026-12-22T12:10:00Z'); // 5 h 50 min before the watched flight leaves
const cand = 'models/candidates/coct-2026-10';
async function run(env) {
  const store = memoryStore();
  const { adb } = fakeAdb();
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => NOW6, readTrips: () => FAKE_WATCHLIST.trips, env });
  const report = await feed.runCycle();
  const read = async prefix => { const o = {}; for (const f of await store.list(prefix)) o[f] = await store.read(f); return o; };
  return { report, scores: await read('scores/'), frozen: await read('frozen/'), shadow: await read('shadow/') };
}

test('a 6 h shadow candidate scores beside the run and leaves live scores and frozen records unchanged', async () => {
  const base = await run({ LIVE_USUAL_INBOUND: 'on' });
  const on = await run({ LIVE_USUAL_INBOUND: 'on', LIVE_SHADOW_6H_MODEL: cand });
  assert.deepEqual(Object.keys(base.shadow).filter(f => f.startsWith('shadow/ui6h/')), []);
  assert.deepEqual(on.scores, base.scores);
  assert.deepEqual(on.frozen, base.frozen);
  const files = Object.keys(on.shadow).filter(f => f.startsWith('shadow/ui6h/'));
  assert.equal(files.length, 1);
  const rec = JSON.parse(on.shadow[files[0]]);
  assert.equal(rec.schema, 'travnr-shadow-6h-score-v1');
  assert.ok(Array.isArray(rec.gaps));
  if (!rec.gaps.length) for (const h of ['dot', 'cancel', 'material']) assert.ok(rec.p[h] >= 0 && rec.p[h] <= 1);
  assert.deepEqual(Object.keys(rec.uiInputs).sort(), [...UI_FEATURES].sort());
});

test('without the usual-inbound switch or the model, no 6 h shadow record', async () => {
  const a = await run({ LIVE_SHADOW_6H_MODEL: cand });
  const b = await run({ LIVE_USUAL_INBOUND: 'on' });
  for (const r of [a, b]) assert.deepEqual(Object.keys(r.shadow).filter(f => f.startsWith('shadow/ui6h/')), []);
});
