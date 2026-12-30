// Dec 30: NOAA GFS-LAMP inputs (server/live/lamp.mjs). Offline and SYNTHETIC rows in the shape of the
// IEM mos.json answer. Parity with the training builder was checked separately (10,851 cases, 0 mismatches).
import test from 'node:test';
import assert from 'node:assert/strict';
import { lampRunFor, lampUrl, lampRun, lampFeatures, fetchLampRuns, LAMP_KEYS, lampOn } from '../server/live/lamp.mjs';

const H = 3_600_000, run0 = Date.parse('2026-12-30T00:00:00Z');
const row = (fh, o = {}) => ({ runtime_utc: '2026-12-30T00:00:00.000', ftime_utc: new Date(run0 + fh * H).toISOString().slice(0, 23),
  cig: 8, vis: 7, wsp: 10, gst: null, lp1: fh, cp1: 2 * fh, p01: 0, poz: 1, pos: 0, ...o });
const rows = Array.from({ length: 38 }, (_, k) => row(k + 1, k + 1 > 25 ? { lp1: null, cp1: null } : {}));

test('switch and run choice: only 00/06/12/18 UTC runs, usable from runtime + 60 min', () => {
  assert.equal(lampOn({}), false); assert.equal(lampOn({ LIVE_LAMP: 'on' }), true);
  assert.equal(lampRunFor(Date.parse('2026-12-30T06:59:00Z')), run0);
  assert.equal(lampRunFor(Date.parse('2026-12-30T07:00:00Z')), run0 + 6 * H);
  assert.equal(lampUrl('ORD', run0), 'https://mesonet.agron.iastate.edu/api/1/mos.json?station=KORD&model=LAV&runtime=2026-12-30T00:00Z');
});

test('features at the departure and arrival hours, window maxima, nulls past the range', () => {
  const T = run0 + 5 * H, r = { runtime: run0, receivedAt: run0 + 2 * H, run: lampRun(rows, run0) };
  const z = lampFeatures({ ORD: r, SFO: r }, { origin: 'ORD', dest: 'SFO', T, dep: run0 + 7 * H, arr: run0 + 24.5 * H });
  assert.deepEqual(LAMP_KEYS.filter(k => !(k in z)), []);
  assert.equal(z.z_o_lamp_lp1, 7); assert.equal(z.z_o_lamp_lp1max, 9); assert.equal(z.z_o_lamp_cp1max, 18);
  assert.equal(z.z_o_lamp_gst, null);                       // missing is null, never zero
  assert.equal(z.z_d_lamp_lp1, 24);                         // 24.5 h rounds half to even -> 24 h
  assert.equal(z.z_d_lamp_lp1max, 25);                      // 22-26 h window; 26 h is past the lightning range
});

test('a run not yet received by T, or the wrong run, gives nulls', () => {
  const T = run0 + 5 * H, run = lampRun(rows, run0);
  const late = lampFeatures({ ORD: { runtime: run0, receivedAt: T + 1, run } }, { origin: 'ORD', dest: 'X', T, dep: T + 2 * H, arr: T + 4 * H });
  assert.equal(late.z_o_lamp_cig, null);
  const old = lampFeatures({ ORD: { runtime: run0 - 6 * H, receivedAt: run0, run } }, { origin: 'ORD', dest: 'X', T, dep: T + 2 * H, arr: T + 4 * H });
  assert.equal(old.z_o_lamp_cig, null);
});

test('fetch: one request per airport and run, cached, failures leave the airport out', async () => {
  const seen = [], store = new Map();
  const fetch = async url => { seen.push(url); return url.includes('KBAD') ? { ok: false } : { ok: true, json: async () => ({ data: rows }) }; };
  const cache = { get: async k => store.get(k) ?? null, set: async (k, v) => { store.set(k, v); } };
  const T = run0 + 5 * H;
  const a = await fetchLampRuns(['ORD', 'ORD', 'BAD'], T, { fetch, cache, receivedAt: () => run0 + H });
  assert.deepEqual(Object.keys(a), ['ORD']); assert.equal(seen.length, 2);
  await fetchLampRuns(['ORD'], T, { fetch, cache });
  assert.equal(seen.length, 2);
});

// Fail closed when a cache receipt claims to predate the actual forecast run.
test('impossible pre-run receipt and empty matching run never become forecast values', () => {
  const T = run0 + 5 * H, run = lampRun(rows, run0);
  for (const r of [{ runtime: run0, receivedAt: run0 - 1, run }, { runtime: run0, receivedAt: run0 + H, run: new Map() }]) {
    const z = lampFeatures({ ORD: r }, { origin: 'ORD', dest: 'SFO', T, dep: T + 2 * H, arr: T + 4 * H });
    assert.ok(Object.values(z).every(v => v === null));
  }
});

test('invalid cache envelope is refreshed, wrong-run body never cached', async () => {
  const T = run0 + 5 * H, seen = [], store = new Map();
  store.set('lamp/ORD/' + run0, { runtime: run0 - 6 * H, receivedAt: run0 + H, rows });
  store.set('lamp/SFO/' + run0, { runtime: run0, receivedAt: run0 - 1, rows });
  const cache = { get: async k => store.get(k), set: async (k, v) => { store.set(k, v); } };
  const fetch = async url => { seen.push(url); return { ok: true, json: async () => ({ data: url.includes('KBAD') ? [row(2, { runtime_utc: '2026-12-29T18:00:00.000' })] : rows }) }; };
  const out = await fetchLampRuns(['ORD', 'SFO', 'BAD'], T, { fetch, cache, receivedAt: () => run0 + H });
  assert.deepEqual(Object.keys(out), ['ORD', 'SFO']); assert.equal(seen.length, 3);
  assert.equal(store.get('lamp/ORD/' + run0).runtime, run0);
  assert.equal(store.get('lamp/SFO/' + run0).receivedAt, run0 + H);
  assert.equal(store.has('lamp/BAD/' + run0), false);
});

test('HTTP deadline covers response body and aborted bodies cannot enter cache', async () => {
  const T = run0 + 5 * H, writes = [];
  const fetch = async (_url, { signal }) => ({ ok: true, json: () => new Promise(resolve => {
    signal.addEventListener('abort', () => resolve({ data: rows }), { once: true });
    setTimeout(() => resolve({ data: rows }), 100);
  }) });
  const out = await fetchLampRuns(['ORD'], T, { fetch, timeoutMs: 5, receivedAt: () => run0 + H,
    cache: { get: async () => null, set: async (...args) => { writes.push(args); } } });
  assert.deepEqual(out, {}); assert.equal(writes.length, 0);
});
