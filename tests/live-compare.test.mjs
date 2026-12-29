// Dec 28: candidate vs live model on a live run's own frozen inputs (scripts/live-compare.mjs). Offline and SYNTHETIC.
import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from '../server/live/store.mjs';
import { createFeed } from '../server/live/feed.mjs';
import { fakeAdb, fakeFetch, FAKE_NOW, FAKE_WATCHLIST } from '../server/live/fake-sources.mjs';
import { MODEL_DIR } from '../server/live/scoring.mjs';
import { loadCombined } from '../server/ml/combined/combined-model.mjs';
import { auc, brier, topHit, pairRows, metrics, decide, markdown, MIN_ROWS } from '../scripts/live-compare.mjs';

test('ranking, calibration and top-10% helpers', () => {
  assert.equal(auc([0.9, 0.1, 0.8, 0.2], [1, 0, 1, 0]), 1);
  assert.equal(auc([0.1, 0.2], [0, 0]), null);
  assert.equal(brier([1, 0], [1, 0]), 0);
  assert.equal(topHit([0.9, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1], [1, 0, 0, 0, 0, 0, 0, 0, 0, 0]), 1);
});

test('the same model scored again on the frozen inputs matches the live score and is not promoted', async () => {
  const store = memoryStore();
  const { adb } = fakeAdb();
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips, env: {} });
  await feed.runCycle();
  const scores = [];
  for (const f of await store.list('scores/')) if (f.endsWith('.jsonl')) scores.push(...(await store.read(f)).split('\n').filter(Boolean).map(l => JSON.parse(l)));
  assert.ok(scores.length > 0);
  const grades = scores.map((s, i) => ({ hash: s.hash, outcome: { dot: i % 2, cancel: 0, material: null } }));
  const { rows } = pairRows(scores, grades, loadCombined(MODEL_DIR));
  assert.equal(rows.length, scores.length);
  for (const r of rows) assert.ok(Math.abs(r.live.dot - r.cand.dot) < 1e-9);
  const d = decide(metrics(rows));
  assert.equal(d.promote, false);
  // Flights at or before the training cut-off never count.
  const cut = new Date(Math.max(...scores.map(s => s.departure))).toISOString().slice(0, 10);
  assert.equal(pairRows(scores, grades, loadCombined(MODEL_DIR), { trainedThrough: cut }).rows.length, 0);
});

test('a better calibrated candidate is a favorable diagnostic only; promotion stays held', () => {
  const mk = (live, cand, y) => ({ horizon: 6, live: { dot: live, cancel: 0.01 }, cand: { dot: cand, cancel: 0.01 }, outcome: { dot: y, cancel: 0 } });
  const rows = [];
  for (let i = 0; i < MIN_ROWS; i++) { const y = i % 4 === 0 ? 1 : 0; rows.push(mk(y ? 0.4 : 0.3, y ? 0.7 : 0.1, y)); }
  assert.equal(decide(metrics(rows)).promote, false);
  assert.equal(decide(metrics(rows)).researchSignal, true);
  const worse = rows.map(r => ({ ...r, live: r.cand, cand: r.live }));
  assert.equal(decide(metrics(worse)).promote, false);
  assert.equal(decide(metrics(rows.slice(0, 20))).promote, false);
  assert.match(markdown({ run: 'x', candidate: { version: 'c', dir: 'd' }, trainedThrough: null, rows: rows.length, seenInTraining: 0, metrics: metrics(rows), decision: decide(metrics(rows)) }), /HOLD.*favorable diagnostic signal/);
});


test('Material60 is evaluated and invalid labels or probabilities are excluded', () => {
 const rows=[{horizon:2,live:{dot:.4,cancel:.1,material:.3},cand:{dot:.3,cancel:.1,material:.2},outcome:{dot:1,cancel:0,material:1}},
 {horizon:2,live:{dot:.4,cancel:.1,material:1.2},cand:{dot:.3,cancel:.1,material:.2},outcome:{dot:1,cancel:0,material:0}},
 {horizon:2,live:{material:.4},cand:{material:.3},outcome:{material:2}}];
 assert.equal(metrics(rows).all.material.n,1);
 assert.equal(metrics(rows).all.material.events,1);
 assert.equal(decide(metrics(rows)).promote,false);
});
test('invalid cutoff is refused before a comparison',()=>{
 assert.throws(()=>pairRows([],[],null,{trainedThrough:'2026-02-30'}),/Invalid candidate training cutoff/);
 assert.throws(()=>pairRows([],[],null,{trainedThrough:'invalid'}),/Invalid candidate training cutoff/);
});
