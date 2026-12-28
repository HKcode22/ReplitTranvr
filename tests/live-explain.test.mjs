// Dec 28: per-flight explanations of live scores (scripts/live-explain.mjs). Offline and SYNTHETIC.
import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from '../server/live/store.mjs';
import { createFeed } from '../server/live/feed.mjs';
import { fakeAdb, fakeFetch, FAKE_NOW, FAKE_WATCHLIST } from '../server/live/fake-sources.mjs';
import { loadModel } from '../server/live/scoring.mjs';
import { explain, markdown, verdict } from '../scripts/live-explain.mjs';

test('verdicts follow the alert level and what happened to the flight', () => {
  assert.equal(verdict('act', { material: 1, cancel: 0, dot: 1 }).kind, 'caught');
  assert.equal(verdict('normal', { material: 1, cancel: 1, dot: 1 }).event, 'cancelled');
  assert.equal(verdict('normal', { material: 1, cancel: 0, dot: 1 }).kind, 'missed');
  assert.equal(verdict('act', { material: 0, cancel: 0, dot: 0 }).kind, 'false alarm');
  assert.equal(verdict('normal', null).kind, 'not graded yet');
});

test('each frozen score gets its level, verdict and the inputs that moved it', async () => {
  const store = memoryStore();
  const { adb } = fakeAdb();
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips, env: {} });
  await feed.runCycle();
  const scores = [];
  for (const f of await store.list('scores/')) if (f.endsWith('.jsonl')) scores.push(...(await store.read(f)).split('\n').filter(Boolean).map(l => JSON.parse(l)));
  const ex = explain(loadModel(), scores, [{ hash: scores[0].hash, outcome: { material: 1, cancel: 0, dot: 1, depDelayMin: 80, arrDelayMin: 75 } }]);
  assert.equal(ex.length, 1);
  assert.ok(['caught', 'flagged (watch)', 'missed'].includes(ex[0].verdict.kind));
  assert.ok(ex[0].drivers.length > 0 && ex[0].drivers.every(d => d.input && Number.isFinite(d.pushedUp.material)));
  assert.match(markdown(ex), /Moved the score most/);
});
