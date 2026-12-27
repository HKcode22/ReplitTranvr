// Dec 27: v3 inbound-origin FAA inputs, live. Offline and SYNTHETIC.
import test from 'node:test';
import assert from 'node:assert/strict';
import { v3InboundOriginFaa } from '../server/live/inputs.mjs';

const H = 3_600_000;
const dep = Date.parse('2026-12-28T18:00:00Z');                       // this flight, out of STL
const prev = { origin: 'DEN', dest: 'STL', schedDep: dep - 4 * H, schedArr: dep - 2 * H, seenAt: dep - 30 * H };
const target = { origin: 'STL', dest: 'ORD', schedDep: dep };
const inbound = { known: true, prevLeg: prev };
const T = dep - 2 * H;                                                // 2 h horizon: T_in = prev departure - 2 h
const gs = (sig, start, end, apt = 'DEN') => ({ apt, fam: 'GS', kind: 'new', sig, start, end, avg: NaN, staff: 0 });
const source = events => ({ events, plans: [], complete: true, fetchedAt: T - 60_000 });

test('a ground stop at the inbound origin, signed by the inbound cutoff, counts', () => {
  const z = v3InboundOriginFaa(source([gs(prev.schedDep - 3 * H, prev.schedDep - H, prev.schedDep + H)]), target, inbound, T);
  assert.equal(z.z_in_o_gs, 1);
  assert.equal(z.z_in_o_prog24, 1);
  assert.equal(z.z_in_o_dly, 0);
});

test('an advisory signed after the inbound cutoff is left out, as in training', () => {
  const z = v3InboundOriginFaa(source([gs(prev.schedDep - H, prev.schedDep - H, prev.schedDep + H)]), target, inbound, T);
  assert.equal(z.z_in_o_gs, 0);
  assert.equal(z.z_in_o_prog24, 0);
});

test('other airports do not count', () => {
  const z = v3InboundOriginFaa(source([gs(prev.schedDep - 3 * H, prev.schedDep - H, prev.schedDep + H, 'ORD')]), target, inbound, T);
  assert.equal(z.z_in_o_gs, 0);
});

test('unknown when the FAA fetch finished after scoring, was incomplete, or the inbound does not feed this flight', () => {
  const ev = [gs(prev.schedDep - 3 * H, prev.schedDep - H, prev.schedDep + H)];
  const nulls = { z_in_o_gs: null, z_in_o_gdp: null, z_in_o_dly: null, z_in_o_dly_avg: null, z_in_o_prog24: null, z_in_o_plan: null };
  assert.deepEqual(v3InboundOriginFaa({ ...source(ev), fetchedAt: T + 1 }, target, inbound, T), nulls);
  assert.deepEqual(v3InboundOriginFaa({ ...source(ev), complete: false }, target, inbound, T), nulls);
  assert.deepEqual(v3InboundOriginFaa(source(ev), target, { known: true, prevLeg: { ...prev, dest: 'MDW' } }, T), nulls);
  assert.deepEqual(v3InboundOriginFaa(source(ev), target, { known: false, prevLeg: prev }, T), nulls);
  assert.deepEqual(v3InboundOriginFaa(null, target, inbound, T), nulls);
  assert.deepEqual(v3InboundOriginFaa(source(ev), target, { known: true, prevLeg: { ...prev, seenAt: T + 1 } }, T), nulls);
});

// Dec 27: inputs live cannot know (national feed, weeks of our own log) take saved parity-row medians.
import zlib from 'node:zlib';
import fs from 'node:fs';
import { loadModel, score, LIVE_UNKNOWN_INPUT_DEFAULTS } from '../server/live/scoring.mjs';
import { scoreCombined } from '../server/ml/combined/combined-model.mjs';

const parity = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../models/combined/v3/parity.json.gz', import.meta.url))));

test('the defaults are the medians of the saved parity rows', () => {
  const rows = parity.flatMap(p => p.rows.map(r => r.input.extra));
  for (const [k, v] of Object.entries(LIVE_UNKNOWN_INPUT_DEFAULTS)) {
    const vals = rows.map(e => e[k]).filter(Number.isFinite).sort((a, b) => a - b);
    assert.equal(vals[Math.floor(vals.length / 2)], v, k);
  }
});

test('no fill-ins: a missing input stays unknown and the score lists it as missing', () => {
  const b = loadModel();
  const p = parity.find(x => x.name === 'h6_dot_c6v3');
  const inp = structuredClone(p.rows[0].input);
  inp.extra = { ...inp.extra, z_tail30_rate: null, z_pad: null };
  const r = score(b, inp, 6);
  assert.equal(r.unknownInputPolicy, 'strict-all-inputs-v1');
  assert.equal(r.qualifiedInput.extra.z_tail30_rate, null);
  assert.equal(r.qualifiedInput.extra.z_pad, null);
  assert.ok(r.missingInputs.includes('z_tail30_rate') && r.missingInputs.includes('z_pad'));
  assert.equal(r.complete, false);
  for (const k of ['z_o_plan', 'z_d_plan', 'z_in_o_plan']) assert.equal(r.qualifiedInput.extra[k], null);
});
