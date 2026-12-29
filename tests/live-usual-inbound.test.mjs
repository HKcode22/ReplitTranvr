// Dec 29: free "usual inbound" 2 h inputs (server/live/usual-inbound.mjs). Offline and SYNTHETIC.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dayPairs, rankInbound, usualInboundInputs, UI_FEATURES } from '../server/live/usual-inbound.mjs';
import { memoryStore } from '../server/live/store.mjs';
import { createFeed } from '../server/live/feed.mjs';
import { fakeAdb, fakeFetch, FAKE_NOW, FAKE_WATCHLIST } from '../server/live/fake-sources.mjs';

const H = 3600000, M = 60000;
const day = d => Date.parse(d + 'T00:00:00Z');
const leg = (o) => ({ carrier: 'AA', originTz: 'UTC', cancelled: false, seenAt: 0, ...o,
  flight: `AA${o.digits}`, key: `AA${o.digits}|${o.origin}|${new Date(o.schedDep).toISOString().slice(0, 10)}` });

function history(dates, inboundDigits = '100') {
  const legs = [];
  dates.forEach((d, i) => {
    const b = day(d) + 12 * H;
    legs.push(leg({ digits: inboundDigits, origin: 'LGA', dest: 'ORD', schedDep: b, schedArr: b + 2 * H, actDep: b, reg: 'N' + i }));
    legs.push(leg({ digits: '200', origin: 'ORD', dest: 'DFW', schedDep: b + 3 * H, schedArr: b + 5 * H, actDep: b + 3 * H, reg: 'N' + i }));
  });
  return legs;
}

test('day pairs come only from departed legs with a named plane, same carrier, into the next origin', () => {
  const legs = history(['2026-12-01']);
  assert.deepEqual(dayPairs(legs, '2026-12-01').pairs, [['AA200|ORD', 'AA100|LGA']]);
  // not departed, cancelled, another carrier, or no plane: no pair
  const b = day('2026-12-01') + 12 * H;
  for (const change of [{ actDep: null }, { cancelled: true }, { carrier: 'UA' }, { reg: null }]) {
    const l2 = [leg({ digits: '100', origin: 'LGA', dest: 'ORD', schedDep: b, schedArr: b + 2 * H, actDep: b, reg: 'N1', ...change }),
      leg({ digits: '200', origin: 'ORD', dest: 'DFW', schedDep: b + 3 * H, schedArr: b + 5 * H, actDep: b + 3 * H, reg: 'N1' })];
    assert.deepEqual(dayPairs(l2, '2026-12-01').pairs, [], JSON.stringify(change));
  }
});

test('ranking prefers the same weekday and gives shares', () => {
  const pairDays = new Map();
  // 2026-12-29 is a Tuesday; 12-22 and 12-15 are Tuesdays
  for (const d of ['2026-12-28', '2026-12-27', '2026-12-26']) pairDays.set(d, { pairs: [['AA200|ORD', 'AA300|BOS']] });
  for (const d of ['2026-12-22', '2026-12-15']) pairDays.set(d, { pairs: [['AA200|ORD', 'AA100|LGA']] });
  const target = { carrier: 'AA', flight: 'AA200', origin: 'ORD', originTz: 'UTC', schedDep: day('2026-12-29') + 15 * H };
  const r = rankInbound(target, pairDays);
  assert.equal(r.sameWeekday, true);
  assert.deepEqual(r.ranked.map(x => [x.flight, x.origin, x.share]), [['AA100', 'LGA', 1]]);
});

test('inputs use only rows seen by T; a plane is named only from a flight that has left', () => {
  const D = '2026-12-29', dates = Array.from({ length: 14 }, (_, k) => new Date(day(D) - (k + 1) * 86400000).toISOString().slice(0, 10));
  const pairDays = new Map(dates.map(d => [d, dayPairs(history([d]), d)]));
  const b = day(D) + 12 * H;
  const target = leg({ digits: '200', origin: 'ORD', dest: 'DFW', schedDep: b + 3 * H, schedArr: b + 5 * H });
  const T = target.schedDep - 2 * H; // 13:00, inbound due out 12:00
  const inbound = leg({ digits: '100', origin: 'LGA', dest: 'ORD', schedDep: b, schedArr: b + 2 * H, actDep: b + 20 * M, reg: 'N999', seenAt: b + 25 * M });
  const other = leg({ digits: '400', origin: 'MSP', dest: 'ORD', schedDep: b + 30 * M, schedArr: b + 120 * M, seenAt: b });
  const { inputs, provenance } = usualInboundInputs({ target, T, legs: [inbound, other], pairDays });
  assert.deepEqual(Object.keys(inputs).sort(), [...UI_FEATURES].sort());
  assert.equal(inputs.ui1_share, 1); assert.equal(inputs.ui1_found, 1); assert.equal(inputs.ui1_left, 1);
  assert.equal(inputs.ui1_dly, 20);
  assert.equal(inputs.ui1_slack, 60 - 20); // dep 15:00 - (arr 14:00 + 20 min)
  assert.equal(inputs.ui2_share, 0); assert.equal(inputs.ui2_found, 0); assert.equal(inputs.ui2_dly, null);
  assert.equal(inputs.uip_n, 2); assert.equal(inputs.uip_n_left, 1);
  assert.equal(inputs.uip_max_dly, 30); // the MSP flight was due out 12:30 and has not left by 13:00
  assert.equal(inputs.uip_n_tight, 0);
  assert.equal(inputs.ui_has_pairs, 1);
  assert.equal(provenance.candidates[0].plane, 'N999');
  // the same departure, reported after T, is not used
  const late = usualInboundInputs({ target, T, legs: [{ ...inbound, seenAt: T + M }], pairDays });
  assert.equal(late.inputs.ui1_found, 0); assert.equal(late.inputs.ui1_dly, null);
  // no history: unknown pairing inputs, not zeros
  const none = usualInboundInputs({ target, T, legs: [inbound], pairDays: new Map() });
  assert.equal(none.inputs.ui1_share, null); assert.equal(none.inputs.ui_has_pairs, 0);
});

async function cycle(env) {
  const store = memoryStore();
  const { adb } = fakeAdb();
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips, env });
  const report = await feed.runCycle();
  const read = async prefix => { const o = {}; for (const f of await store.list(prefix)) o[f] = await store.read(f); return o; };
  return { report, scores: await read('scores/'), frozen: await read('frozen/'), shadow: await read('shadow-ui/') };
}

test('the switch is off by default and turning it on changes no live score or frozen record', async () => {
  const off = await cycle({});
  const on = await cycle({ LIVE_USUAL_INBOUND: 'on' });
  assert.deepEqual(Object.keys(off.shadow), []);
  assert.deepEqual(on.scores, off.scores);
  assert.deepEqual(on.frozen, off.frozen);
  const files = Object.keys(on.shadow);
  assert.equal(files.length, 1, 'one 2 h shadow record for the watched flight');
  const rec = JSON.parse(on.shadow[files[0]]);
  assert.equal(rec.schema, 'travnr-shadow-ui-v1'); assert.equal(rec.horizonHours, 2);
  assert.deepEqual(Object.keys(rec.inputs).sort(), [...UI_FEATURES].sort());
});

test('the pairs index is built at the end of a cycle from stored boards of final days only', async () => {
  const store = memoryStore();
  const mk = (D, digits, origin, dest, hh, reg) => {
    const sd = Date.parse(`${D}T${hh}:00:00Z`);
    return { key: `WN${digits}|${origin}|${D}`, flight: `WN${digits}`, carrier: 'WN', origin, dest, originTz: 'UTC',
      schedDep: sd, schedArr: sd + H, actDep: sd + 5 * M, reg, cancelled: false, seenAt: sd + 6 * H };
  };
  const D = '2026-12-15';
  await store.write(`boards/${D}/STL-0.json`, JSON.stringify({ legs: [mk(D, '100', 'MDW', 'STL', '14', 'N1'), mk(D, '1234', 'STL', 'DEN', '16', 'N1')] }));
  // yesterday (Dec 21) is final at FAKE_NOW (after 03:00 Pacific on Dec 22)
  await store.write('boards/2026-12-21/STL-0.json', JSON.stringify({ legs: [mk('2026-12-21', '100', 'MDW', 'STL', '14', 'N2'), mk('2026-12-21', '1234', 'STL', 'DEN', '16', 'N2')] }));
  const { adb } = fakeAdb();
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips,
    env: { LIVE_USUAL_INBOUND: 'on', LIVE_USUAL_INBOUND_BUILD_DAYS: '30' } });
  await feed.runCycle();
  const idx = JSON.parse(await store.read(`uiindex/${D}/pairs.json`));
  assert.deepEqual(idx.pairs, [['WN1234|STL', 'WN100|MDW']]);
  assert.equal(JSON.parse(await store.read('uiindex/2026-12-21/pairs.json')).pairs.length, 1);
  // before 03:00 Pacific on Dec 22, Dec 21's boards are not final: not cached
  const early = memoryStore();
  await early.write('boards/2026-12-21/STL-0.json', JSON.stringify({ legs: [mk('2026-12-21', '100', 'MDW', 'STL', '14', 'N2'), mk('2026-12-21', '1234', 'STL', 'DEN', '16', 'N2')] }));
  const feedEarly = createFeed({ adb: fakeAdb().adb, store: early, fetch: fakeFetch(), now: () => Date.parse('2026-12-22T09:00:00Z'),
    readTrips: () => FAKE_WATCHLIST.trips, env: { LIVE_USUAL_INBOUND: 'on', LIVE_USUAL_INBOUND_BUILD_DAYS: '30' } });
  await feedEarly.runCycle();
  assert.equal(await early.read('uiindex/2026-12-21/pairs.json'), null);
  // off: nothing written
  const store2 = memoryStore();
  await store2.write(`boards/${D}/STL-0.json`, JSON.stringify({ legs: [mk(D, '100', 'MDW', 'STL', '14', 'N1')] }));
  const feed2 = createFeed({ adb: fakeAdb().adb, store: store2, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips, env: {} });
  await feed2.runCycle();
  assert.deepEqual(await store2.list('uiindex/'), []);
});

// Dec 29: the usual-inbound shadow candidate (LIVE_UI_SHADOW_MODEL). Any packaged combined model can stand
// in here; the test checks the wiring: one shadow score per 2 h point, kept apart, live run unchanged.
test('a shadow candidate scores beside the run and leaves live scores and frozen records unchanged', async () => {
  const cand = 'models/candidates/coct-2026-10';
  const run = async env => {
    const store = memoryStore();
    const { adb } = fakeAdb();
    const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips, env });
    const report = await feed.runCycle();
    const read = async prefix => { const o = {}; for (const f of await store.list(prefix)) o[f] = await store.read(f); return o; };
    return { report, scores: await read('scores/'), frozen: await read('frozen/'), shadow: await read('shadow/') };
  };
  const base = await run({ LIVE_USUAL_INBOUND: 'on' });
  const on = await run({ LIVE_USUAL_INBOUND: 'on', LIVE_UI_SHADOW_MODEL: cand });
  assert.deepEqual(Object.keys(base.shadow), []);
  assert.deepEqual(on.scores, base.scores);
  assert.deepEqual(on.frozen, base.frozen);
  const files = Object.keys(on.shadow).filter(f => f.startsWith('shadow/ui2h/'));
  assert.equal(files.length, 1);
  const rec = JSON.parse(on.shadow[files[0]]);
  assert.equal(rec.schema, 'travnr-shadow-ui-score-v1');
  assert.equal(typeof rec.flightKey, 'string');
  assert.ok(Array.isArray(rec.gaps));
  if (!rec.gaps.length) for (const h of ['dot', 'cancel', 'material']) assert.ok(rec.p[h] >= 0 && rec.p[h] <= 1);
  assert.deepEqual(Object.keys(rec.uiInputs).sort(), [...UI_FEATURES].sort());
  // without the switch the model is never read
  const off = await run({ LIVE_UI_SHADOW_MODEL: cand });
  assert.deepEqual(Object.keys(off.shadow), []);
});
