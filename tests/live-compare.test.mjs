// Dec 28: candidate vs live model on a live run's own frozen inputs (scripts/live-compare.mjs). Offline and SYNTHETIC.
import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from '../server/live/store.mjs';
import { createFeed } from '../server/live/feed.mjs';
import { fakeAdb, fakeFetch, FAKE_NOW, FAKE_WATCHLIST } from '../server/live/fake-sources.mjs';
import { MODEL_DIR } from '../server/live/scoring.mjs';
import { loadCombined } from '../server/ml/combined/combined-model.mjs';
import { auc, brier, topHit, pairRows, metrics, decide, markdown, MIN_ROWS, verifyExportedScoreChain } from '../scripts/live-compare.mjs';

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
  const grades = scores.map((s, i) => ({ ...s, gradedAt:s.departure+3600000, outcome: { dot: i % 2, cancel: 0, material: null } }));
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


test('candidate comparison rejects conflicting receipts and mismatched grade binding; deduplicates exact repeats',async()=>{
 const store=memoryStore(),{adb}=fakeAdb();
 const feed=createFeed({adb,store,fetch:fakeFetch(),now:()=>FAKE_NOW,readTrips:()=>FAKE_WATCHLIST.trips,env:{}});
 await feed.runCycle();
 const scores=[];
 for(const f of await store.list('scores/'))if(f.endsWith('.jsonl'))scores.push(...(await store.read(f)).split('\n').filter(Boolean).map(JSON.parse));
 const r=scores[0],g={...r,gradedAt:r.departure+3600000,outcome:{dot:1,cancel:0,material:0}},c=loadCombined(MODEL_DIR);
 const repeated=pairRows([r,r],[g,g],c);
 assert.equal(repeated.rows.length,1);assert.equal(repeated.audit.duplicateFrozenRecords,1);assert.equal(repeated.audit.duplicateGradeRecords,1);
 const conflict=pairRows([r],[g,{...g,outcome:{dot:0,cancel:0,material:0}}],c);
 assert.equal(conflict.rows.length,0);assert.equal(conflict.audit.conflictingGradeHashes,1);
 const mismatch=pairRows([r],[{...g,flightKey:'wrong'}],c);
 assert.equal(mismatch.rows.length,0);assert.equal(mismatch.audit.invalidBinding,1);
 const second={...r,hash:'a'.repeat(64)},grade2={...g,hash:second.hash};
 const multi=pairRows([r,second],[g,grade2],c);
 assert.equal(multi.rows.length,1);assert.equal(multi.audit.duplicateFlightHorizons,1);
 const bad=pairRows([r,{...r,input:{...r.input,origin:'XXX'}}],[g],c);
 assert.equal(bad.rows.length,0);assert.equal(bad.audit.conflictingFrozenHashes,1);
});
test('mixed frozen artifact identities cannot produce pooled metrics or favorable signal',()=>{
 const rows=Array.from({length:MIN_ROWS},(_,i)=>({horizon:6,artifact:i%2?'a'.repeat(64):'b'.repeat(64),live:{dot:.4},cand:{dot:.3},outcome:{dot:i%2}}));
 const m=metrics(rows);assert.equal(m.all.dot.live.brier,null);assert.equal(m.all.dot.candidate.auc,null);
 assert.equal(decide(m).researchSignal,false);assert.equal(decide(m).promote,false);
 assert.equal(auc([.5,.5],[0,1]),.5);
});

import { canonical, sha256 } from '../server/live/util.mjs';
test('exported score chain requires complete matching head and rejects tampering or forks',()=>{
 const make=(prevHash,n)=>{const body={prevHash,n};return {...body,hash:sha256(canonical(body))}};
 const a=make('genesis',1),b=make(a.hash,2),head={hash:b.hash,count:2};
 assert.equal(verifyExportedScoreChain([b,a,a],head).ok,true);
 assert.equal(verifyExportedScoreChain([a,b],null).reason,'HEAD_MISSING_OR_INVALID');
 assert.equal(verifyExportedScoreChain([a],head).reason,'COUNT_MISMATCH');
 assert.equal(verifyExportedScoreChain([a,{...b,n:3}],head).reason,'HASH_MISMATCH');
 assert.equal(verifyExportedScoreChain([a,b,make(a.hash,3)],head).reason,'CHAIN_FORK');
 assert.equal(verifyExportedScoreChain([a,b],{hash:a.hash,count:2}).reason,'HEAD_OR_LINK_MISMATCH');
});
