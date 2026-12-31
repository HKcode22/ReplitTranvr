// Dec 30: NOAA LAMP inputs for the 6 h shadow candidate (LIVE_LAMP=on). Offline and SYNTHETIC.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lampInputs, LAMP_AIRPORTS } from '../server/live/feed.mjs';
import { lampRunFor, LAMP_KEYS } from '../server/live/lamp.mjs';

const T = Date.parse('2026-12-30T10:10:00Z'), runtime = lampRunFor(T);
const dep = Date.parse('2026-12-30T16:00:00Z'), arr = Date.parse('2026-12-30T19:00:00Z');
const run = new Map([dep, arr].flatMap(h => [-2, -1, 0, 1, 2].map(k => [h + k * 3600000, [4, 6, 10, 0, 5, 10, 20, 0, 0]])));
const runs = { ORD: { runtime, receivedAt: T - 60000, run }, DFW: { runtime, receivedAt: T - 60000, run } };

test('covered airports with this run give values and no gap', () => {
  const r = lampInputs(runs, { origin: 'ORD', dest: 'DFW', schedDep: dep, schedArr: arr }, T);
  assert.deepEqual(r.gaps, []);
  assert.equal(r.z.z_o_lamp_cig, 4); assert.equal(r.z.z_d_lamp_lp1max, 5);
  assert.equal(Object.keys(r.z).length, LAMP_KEYS.length);
});

test('a covered airport with no run, a later run or a run received after T is a gap', () => {
  assert.equal(lampInputs({ ORD: runs.ORD }, { origin: 'ORD', dest: 'DFW', schedDep: dep, schedArr: arr }, T).gaps.length, 1);
  const late = { ...runs, DFW: { ...runs.DFW, receivedAt: T + 1 } };
  assert.equal(lampInputs(late, { origin: 'ORD', dest: 'DFW', schedDep: dep, schedArr: arr }, T).gaps.length, 1);
  assert.equal(lampInputs(runs, { origin: 'ORD', dest: 'DFW', schedDep: dep, schedArr: arr }, T + 6 * 3600000).gaps.length, 2);
});

test('an airport outside the training files is null, as in training, and no gap', () => {
  assert.ok(!LAMP_AIRPORTS.includes('BOI'));
  const r = lampInputs(runs, { origin: 'ORD', dest: 'BOI', schedDep: dep, schedArr: arr }, T);
  assert.deepEqual(r.gaps, []);
  for (const k of LAMP_KEYS) if (k.startsWith('z_d_')) assert.equal(r.z[k], null);
});

test('the feed fetches LAMP only behind LIVE_LAMP=on with the 6 h shadow, and blocks a LAMP model without it', () => {
  const src = readFileSync(new URL('../server/live/feed.mjs', import.meta.url), 'utf8');
  assert.match(src, /if \(cfg\.lamp && cfg\.usualInbound && cfg\.shadow6Model\) \{/);
  assert.match(src, /if \(!lamp\) gaps\.push\('z_\*_lamp_\* \(LIVE_LAMP off\)'\)/);
});

test('covered airport with impossible receipt or no matching rows is a shadow gap', () => {
  for (const r of [{ ...runs.ORD, receivedAt: runtime - 1 }, { ...runs.ORD, run: new Map() }]) {
    const out = lampInputs({ ...runs, ORD: r }, { origin: 'ORD', dest: 'DFW', schedDep: dep, schedArr: arr }, T);
    assert.equal(out.gaps.length, 1);
    assert.ok(out.gaps[0].startsWith('z_o_lamp_'));
    for (const k of LAMP_KEYS.filter(k => k.startsWith('z_o_'))) assert.equal(out.z[k], null);
    assert.equal(out.z.z_d_lamp_cig, 4);
  }
});

test('covered airport with a received run but no usable target-time values is a shadow gap', () => {
  for (const badRun of [new Map([[dep - 3600000, [4, 6, 10, 0, 5, 10, 20, 0, 0]]]),
    new Map([[dep, Array(9).fill(NaN)]])]) {
    const out = lampInputs({ ...runs, ORD: { ...runs.ORD, run: badRun } }, { origin: 'ORD', dest: 'DFW', schedDep: dep, schedArr: arr }, T);
    assert.deepEqual(out.gaps, ['z_o_lamp_* (no usable target-time forecast values)']);
    assert.ok(LAMP_KEYS.filter(k => k.startsWith('z_o_')).every(k => out.z[k] === null));
    assert.equal(out.z.z_d_lamp_cig, 4);
  }
});
test('partial target-time weather and valid zero remain usable, not a whole-source gap', () => {
  const partial = new Map([[dep, [NaN, NaN, NaN, 0, NaN, NaN, NaN, NaN, NaN]]]);
  const out = lampInputs({ ...runs, ORD: { ...runs.ORD, run: partial } }, { origin: 'ORD', dest: 'DFW', schedDep: dep, schedArr: arr }, T);
  assert.deepEqual(out.gaps, []); assert.equal(out.z.z_o_lamp_gst, 0); assert.equal(out.z.z_o_lamp_cig, null);
});
