// Dec 27: national feed daily summaries and the inputs built from them. Offline and SYNTHETIC.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TOP30, buildNationalDay, nationalFeatures, outcomeDay } from '../server/live/national.mjs';
import { addDays } from '../server/live/util.mjs';
import { memoryStore } from '../server/live/store.mjs';
import { createFeed } from '../server/live/feed.mjs';
import { fakeAdb, fakeFetch, FAKE_NOW, FAKE_WATCHLIST } from '../server/live/fake-sources.mjs';

const H = 3_600_000, M = 60_000;
const all = new Set(TOP30);
const leg = (o) => {
  const dep = o.dep ?? Date.parse(`${o.date}T15:00:00Z`);
  const arr = dep + 2 * H;
  return { key: `${o.flight ?? 'AA1'}|${o.origin ?? 'ORD'}|${o.date}`, carrier: o.carrier ?? 'AA', flight: o.flight ?? 'AA1',
    origin: o.origin ?? 'ORD', dest: o.dest ?? 'DFW', originTz: 'UTC', destTz: 'UTC', schedDep: dep, schedArr: arr,
    actDep: o.cancel ? null : dep + (o.late ?? 0), actArr: o.cancel ? null : arr + (o.late ?? 0),
    cancelled: Boolean(o.cancel), diverted: false, status: o.cancel ? 'Canceled' : 'Arrived', reg: o.reg ?? 'N1', model: o.model ?? 'Boeing 737-800',
    seenAt: arr + 6 * H };
};

test('a daily summary files outcomes under the day they were surely known and counts the schedule by service date', () => {
  const D = '2026-12-20';
  const legs = [leg({ date: D }), leg({ date: D, flight: 'AA2', late: 40 * M }), leg({ date: D, flight: 'AA3', cancel: true }), leg({ date: D, flight: 'UA9', carrier: 'UA', reg: 'N9' })];
  assert.equal(outcomeDay(legs[0]), D);
  const s = buildNationalDay(D, legs, Date.parse('2026-12-21T12:00:00Z'), { outcomeCovered: all, scheduleCovered: all });
  assert.equal(s.complete, true);
  assert.deepEqual(s.byCarrier.AA, { n: 3, b: 2, c: 1 });
  assert.equal(s.schedByCarrier.AA, 3);
  assert.deepEqual(s.byReg.N9, { n: 1, b: 0, c: 0 });
  const partial = buildNationalDay(D, legs, Date.parse('2026-12-21T12:00:00Z'), { outcomeCovered: new Set(['ORD']), scheduleCovered: all });
  assert.equal(partial.complete, false);
  assert.equal(partial.missingAirports.length, 29);
});

test('national inputs use training smoothing, and any uncovered day leaves the window unknown', () => {
  const flightDate = '2026-12-28', day1 = addDays(flightDate, -1), T = Date.parse('2026-12-28T10:00:00Z');
  const days = new Map();
  for (let k = 0; k < 64; k++) {
    const d = addDays(flightDate, 1 - k);
    days.set(d, { schema: 'travnr-national-day-v1', date: d, builtAt: T - H, complete: true, scheduleComplete: true,
      byCarrier: { AA: { n: 100, b: 20, c: 2 } }, byReg: { N1: { n: 5, b: 1, c: 0 } },
      byCarrierModel: { 'AA|Boeing 737-800': { n: 50, b: 10, c: 1 } }, schedByCarrier: { AA: 120 } });
  }
  const target = { carrier: 'AA' };
  const r = nationalFeatures(target, T, day1, flightDate, days, { tailReg: 'N1', model: 'Boeing 737-800', historyModels: ['Boeing 737-800'] });
  assert.deepEqual(r.missing, []);
  assert.equal(r.z.z_car_d1_rate, (20 + 2) / (100 + 10));
  assert.equal(r.z.z_car_d3_rate, (60 + 2) / (300 + 10));
  assert.equal(r.z.z_tail30_n, Math.log1p(150));
  assert.equal(r.z.z_type60_rate, (600 + 2) / (3000 + 10));
  assert.equal(r.z.z_car_day_vs_typ, 1);
  days.set(addDays(day1, -10), { ...days.get(addDays(day1, -10)), complete: false });
  const gap = nationalFeatures(target, T, day1, flightDate, days, { tailReg: 'N1', model: 'Boeing 737-800', historyModels: [] });
  assert.equal(gap.z.z_tail30_rate, null);
  assert.notEqual(gap.z.z_car_d1_rate, null);
  assert.ok(gap.missing.some(m => m.startsWith('z_tail')));
  const late = new Map([...days].map(([d, s]) => [d, { ...s, builtAt: T + 1, complete: true }]));
  assert.equal(nationalFeatures(target, T, day1, flightDate, late).z.z_car_d1_rate, null);
});

test('the feed runs with the national feed on, without counting national pulls as flight errors', async () => {
  const store = memoryStore();
  const { adb } = fakeAdb();
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips,
    env: { LIVE_NATIONAL_FEED: 'on', LIVE_NATIONAL_BACKFILL_DAYS: '3' } });
  const r = await feed.runCycle();
  assert.ok(!r.errors.some(e => /national/.test(e)));
  assert.equal(typeof (r.nationalBoardCalls ?? 0), 'number');
});

import { experimentSettings, estimateUnits } from '../server/live/experiment.mjs';

test('the 90-flight setup: 30 airports, 3 each, about 5,200 units a day', () => {
  const cfg = experimentSettings({ LIVE_EXPERIMENT_AIRPORTS: 'TOP30', LIVE_EXPERIMENT_FLIGHTS_PER_AIRPORT: '3', LIVE_NATIONAL_FEED: 'on',
    LIVE_SCORE_ONLY_AT_HORIZONS: 'on', LIVE_EXPERIMENT_DEST_SCOPE: 'top30', AERODATABOX_CACHING: 'extended', LIVE_RETENTION_DAYS: '62' });
  assert.equal(cfg.airports.length, 30);
  assert.equal(cfg.destScope, 'top30');
  const est = estimateUnits(cfg);
  assert.equal(est.flightsPerDay, 90);
  assert.equal(est.perDay, 90 * 38 + 30 * 52 + 240);
  assert.throws(() => experimentSettings({ LIVE_RETENTION_DAYS: '62' }), /1\.\.6/);
});

test('scoring only at the horizons skips first-sight scoring', async () => {
  const store = memoryStore();
  const { adb, calls } = fakeAdb();
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => FAKE_NOW - 3 * H, readTrips: () => FAKE_WATCHLIST.trips,
    env: { LIVE_SCORE_ONLY_AT_HORIZONS: 'on' } });
  const r = await feed.runCycle();
  assert.equal(r.scored, 0);
  assert.ok(!calls.some(c => c[0] === 'board'));
});

test('an FAA registry that does not reproduce the training rows is not used, and the run goes on', async () => {
  const { writeFileSync, mkdtempSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  const dir = mkdtempSync(join(tmpdir(), 'faa-'));
  writeFileSync(join(dir, 'bad.zip'), 'not a zip');
  const store = memoryStore();
  const { adb } = fakeAdb();
  const lines = [];
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => FAKE_NOW - 3 * H, readTrips: () => FAKE_WATCHLIST.trips,
    env: { FAA_REGISTRY_ZIP: join(dir, 'bad.zip') }, log: l => lines.push(l) });
  const r = await feed.runCycle();
  assert.ok(r.registryErrors?.[0].startsWith('FAA registry:'));
  assert.equal(r.faaRegistry, undefined);
  assert.ok(lines.some(l => l.startsWith('FAA registry:')));
});
