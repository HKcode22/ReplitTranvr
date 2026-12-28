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

test('a current checked registry copy is reused without reading the FAA file again', async () => {
  const { compactRegistry, buildRegistry } = await import('../server/live/faa-registry.mjs');
  const store = memoryStore();
  const T = FAKE_NOW - 3 * H;
  const reg = buildRegistry({ master: 'N-NUMBER,MFR MDL CODE,YEAR MFR\n8815L,1,2021\n', acftref: 'CODE,MFR,MODEL,NO-ENG,NO-SEATS\n1,BOEING,737-8H4,02,189\n' });
  await store.write('faa/registry-checked.json', JSON.stringify({ schema: 'travnr-faa-registry-checked-v1',
    fileDate: new Date(T - 2 * 86400e3).toISOString().slice(0, 19), fetchedAt: T - 3600e3, from: '/nonexistent/ReleasableAircraft.zip',
    list: ['BOEING|737-8H4'], listSource: 'test', registryName: 'MASTER', registry: compactRegistry(reg) }));
  const { adb } = fakeAdb();
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => T, readTrips: () => FAKE_WATCHLIST.trips,
    env: { FAA_REGISTRY_ZIP: '/nonexistent/ReleasableAircraft.zip' } });
  const r = await feed.runCycle();
  assert.equal(r.registryErrors, undefined);
  assert.equal(r.faaRegistry.aircraftModelList, true);
  // a copy from another source, or a stale one, is not reused
  const feed2 = createFeed({ adb, store, fetch: fakeFetch(), now: () => T, readTrips: () => FAKE_WATCHLIST.trips,
    env: { FAA_REGISTRY_ZIP: '/nonexistent/other.zip' } });
  assert.ok((await feed2.runCycle()).registryErrors?.[0].startsWith('FAA registry:'));
});

test('the slim log legs give the same log inputs as full legs', async () => {
  const { slimLogLeg } = await import('../server/live/feed.mjs');
  const { logFeatures } = await import('../server/live/inputs.mjs');
  const D = 86400e3, T0 = Date.parse('2026-12-28T15:00:00Z');
  const apts = ['ATL', 'DFW', 'ORD'], carriers = ['AA', 'DL', 'UA'];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const legs = [];
  for (let i = 0; i < 3000; i++) {
    const o = apts[i % 3], d = apts[(i + 1) % 3], c = carriers[Math.floor(rnd() * 3)];
    const schedDep = T0 - Math.floor(rnd() * 70) * D + Math.floor(rnd() * 20) * 3600e3, schedArr = schedDep + 2.5 * 3600e3;
    const cancelled = rnd() < 0.03, late = rnd() * 90 * 60e3;
    legs.push({ key: `${c}${i}|${o}|x${i}`, flight: `${c}${i}`, carrier: c, marketing: c, digits: String(i), origin: o, dest: d,
      originTz: 'America/Chicago', destTz: 'America/Chicago', originCountry: 'US', destCountry: 'US', originLoc: { lat: 1, lon: 2 }, destLoc: { lat: 3, lon: 4 },
      originIcao: 'K' + o, destIcao: 'K' + d, schedDep, schedArr, actDep: cancelled ? null : schedDep + late, estDep: null,
      actArr: cancelled ? null : schedArr + late, estArr: null, taxiOutMin: cancelled ? null : 10 + rnd() * 20, status: cancelled ? 'Canceled' : 'Arrived',
      cancelled, cancelUncertain: false, diverted: false, live: true, reg: 'N1', model: 'B738', distanceMiles: 700, seenAt: schedArr + 4 * 3600e3 });
  }
  const target = { carrier: 'AA', origin: 'ATL', dest: 'DFW', originTz: 'America/Chicago', destTz: 'America/Chicago',
    schedDep: T0 + 6 * 3600e3, schedArr: T0 + 8.5 * 3600e3, flight: 'AA1' };
  const covered = () => true;
  for (const T of [T0, T0 + 4 * 3600e3]) {
    const full = logFeatures(target, T, { log: legs, covered });
    const slim = logFeatures(target, T, { log: legs.map(slimLogLeg), covered });
    assert.deepEqual(slim, full);
    assert.ok(Object.values(full.z).some(v => Number.isFinite(v)));
  }
});

test('trimming legs before the merge gives the same merged log as trimming after', async () => {
  const { slimLogLeg, preMergeLeg } = await import('../server/live/feed.mjs');
  const { mergeVisibleLegs } = await import('../server/live/normalize.mjs');
  const base = Date.parse('2026-12-27T15:00:00Z');
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rows = [];
  for (let i = 0; i < 4000; i++) {
    const k = Math.floor(rnd() * 1200), schedDep = base + k * 600e3, late = rnd() < 0.5 ? rnd() * 3600e3 : null;
    rows.push({ key: `AA${k}|ATL|2026-12-27`, flight: `AA${k}`, carrier: 'AA', marketing: 'AA', digits: String(k), origin: 'ATL', dest: rnd() < 0.02 ? 'ORD' : 'DFW',
      originTz: 'America/New_York', destTz: 'America/Chicago', originCountry: 'US', destCountry: 'US', originIcao: 'KATL', destIcao: 'KDFW',
      originLoc: { lat: 33.6, lon: -84.4 }, destLoc: { lat: 32.9, lon: -97 }, schedDep, schedArr: schedDep + (rnd() < 0.02 ? 9e6 : 7.2e6),
      actDep: late === null ? null : schedDep + late, estDep: null, actArr: late === null ? null : schedDep + 7.2e6 + late, estArr: null,
      taxiOutMin: late === null ? null : 12, status: late === null ? (rnd() < 0.1 ? 'Canceled' : 'Expected') : 'Arrived', cancelled: false,
      cancelUncertain: false, diverted: false, live: true, reg: rnd() < 0.05 ? 'N2' : 'N1', model: 'B738', distanceMiles: rnd() < 0.02 ? 800 : 731,
      seenAt: schedDep + Math.floor(rnd() * 12) * 3600e3 });
  }
  const cutoff = base + 30 * 3600e3;
  const after = mergeVisibleLegs(rows, cutoff).map(slimLogLeg);
  const before = mergeVisibleLegs(rows.map(preMergeLeg), cutoff).map(slimLogLeg);
  assert.deepEqual(before, after);
  assert.ok(after.some(l => l.identityConflict));
});

import { planRetention } from '../server/live/retention.mjs';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('the backfill never buys a day that retention would delete after the cycle', async () => {
  // Dec 28: with 64 backfill days and 62 retention days, retention deleted the oldest days after every
  // cycle and the next cycle bought them again.
  const store = memoryStore();
  const { adb, calls } = fakeAdb();
  const R = 10;
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips,
    env: { LIVE_NATIONAL_FEED: 'on', LIVE_NATIONAL_BACKFILL_DAYS: '64', LIVE_NATIONAL_BACKFILL_CALLS: '2000', LIVE_RETENTION_DAYS: String(R) } });
  const r = await feed.runCycle();
  assert.equal(r.nationalBackfillDaysKept, R - 3);
  const dates = [...new Set(calls.filter(c => c[0] === 'board').map(c => String(c[2]).slice(0, 10)))].sort();
  assert.ok(dates.length > 2);
  // the folders those pulls make survive retention now and through the next UTC day
  const root = mkdtempSync(join(tmpdir(), 'ret-'));
  try {
    for (const d of dates) mkdirSync(join(root, 'boards', d), { recursive: true });
    for (const at of [FAKE_NOW, Date.parse(new Date(FAKE_NOW).toISOString().slice(0, 10) + 'T23:59:59Z')])
      assert.deepEqual(planRetention(root, { now: at, days: R, extended: true }).map(p => p.path), []);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('without a retention setting the backfill keeps its configured days', async () => {
  const store = memoryStore();
  const { adb } = fakeAdb();
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips,
    env: { LIVE_NATIONAL_FEED: 'on', LIVE_NATIONAL_BACKFILL_DAYS: '3' } });
  const r = await feed.runCycle();
  assert.equal(r.nationalBackfillDaysKept, undefined);
});
import { writeJson, readJson } from '../server/live/store.mjs';
import { mergeVisibleLegs } from '../server/live/normalize.mjs';
import { slimLogLeg } from '../server/live/feed.mjs';

test('the per-date log cache holds the same merged legs as merging every board at once', async () => {
  // Dec 28: the feed no longer merges 60 days of 30 airports' boards in memory each cycle.
  const store = memoryStore();
  const { adb } = fakeAdb();
  let t = Date.parse('2026-12-23T12:00:00Z');
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => t, readTrips: () => [], env: {} });
  const mk = (flight, origin, dest, date, dep, extra = {}) => ({ key: `${flight}|${origin}|${date}`, flight, carrier: flight.slice(0, 2),
    origin, dest, originTz: 'UTC', destTz: 'UTC', schedDep: dep, schedArr: dep + 2 * H, actDep: null, actArr: null,
    status: 'Scheduled', cancelled: false, diverted: false, reg: 'N1', model: 'Boeing 737-800', ...extra });
  const d19 = Date.parse('2026-12-19T15:00:00Z'), d20 = Date.parse('2026-12-20T23:00:00Z');
  const boards = {
    'boards/2026-12-19/ORD-1.json': { pulledAt: d19 + H, legs: [mk('AA1', 'ORD', 'ATL', '2026-12-19', d19, { actDep: d19 + 20 * M, status: 'Departed', seenAt: d19 + H })] },
    'boards/2026-12-20/ORD-1.json': { pulledAt: d20 + H, legs: [mk('UA2', 'ORD', 'ATL', '2026-12-20', d20, { actDep: d20 + 30 * M, seenAt: d20 + H })] },
    // the arrival of UA2 is seen on the next day's board at the other airport
    'boards/2026-12-21/ATL-0.json': { pulledAt: d20 + 6 * H, legs: [mk('UA2', 'ORD', 'ATL', '2026-12-20', d20, { actDep: d20 + 30 * M, actArr: d20 + 2.5 * H, status: 'Arrived', seenAt: d20 + 6 * H })] },
    'boards/2026-12-19/ATL-1.json': { pulledAt: d19 + 9 * H, legs: [mk('AA1', 'ORD', 'ATL', '2026-12-19', d19, { actDep: d19 + 20 * M, actArr: d19 + 2.2 * H, status: 'Arrived', seenAt: d19 + 9 * H })] }
  };
  for (const [p, r] of Object.entries(boards)) await writeJson(store, p, r);
  const dates = ['2026-12-19', '2026-12-20', '2026-12-21'];
  const got = await feed.refreshDateLogs(dates, t);
  const all = mergeVisibleLegs(Object.values(boards).flatMap(r => r.legs), t).map(slimLogLeg);
  for (const apt of ['ORD', 'ATL']) {
    const cached = [];
    for (const d of dates) if (got.get(d).has(apt)) cached.push(...await readJson(store, `logindex/${d}/apt/${apt}.json`, []));
    const want = all.filter(l => l.origin === apt || l.dest === apt);
    const byKey = a => [...a].sort((x, y) => x.key < y.key ? -1 : 1);
    assert.deepEqual(byKey(cached), byKey(want));
  }
  const ua2 = (await readJson(store, 'logindex/2026-12-20/apt/ATL.json')).find(l => l.key.startsWith('UA2'));
  assert.equal(ua2.actArr, d20 + 2.5 * H);
  // a second pass reads the cache; a board pulled again rebuilds its dates
  const built = (await readJson(store, 'logindex/2026-12-20/meta.json')).builtAt;
  t += H;
  await feed.refreshDateLogs(dates, t);
  assert.equal((await readJson(store, 'logindex/2026-12-20/meta.json')).builtAt, built);
  await writeJson(store, 'boards/2026-12-21/ATL-0.json', { ...boards['boards/2026-12-21/ATL-0.json'], pulledAt: t });
  await writeJson(store, 'logindex/2026-12-21/stamps.json', { ...(await readJson(store, 'logindex/2026-12-21/stamps.json')), 'boards/2026-12-21/ATL-0.json': t });
  t += M;
  await feed.refreshDateLogs(dates, t);
  assert.ok((await readJson(store, 'logindex/2026-12-20/meta.json')).builtAt > built);
});

test('retention deletes the log cache no later than the boards it was read from', () => {
  const root = mkdtempSync(join(tmpdir(), 'ret-'));
  try {
    for (const top of ['boards', 'logindex']) for (const d of ['2026-10-01', '2026-10-02', '2026-10-03']) mkdirSync(join(root, top, d), { recursive: true });
    const now = Date.parse('2026-10-09T12:00:00Z');
    const plan = planRetention(root, { now, days: 6, extended: false }).map(p => p.path).sort();
    // boards of Oct 2 and older go; the cache of Oct 3 (read from the Oct 2 board too) goes with them
    for (const d of ['2026-10-01', '2026-10-02']) assert.ok(plan.includes(join('boards', d)));
    for (const d of ['2026-10-01', '2026-10-02', '2026-10-03']) assert.ok(plan.includes(join('logindex', d)));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('pull-time checks read the day stamps, not the boards, and buy the same boards', async () => {
  // Dec 28: the backfill and summary checks parsed every kept board each cycle just to read pulledAt.
  const env = { LIVE_NATIONAL_FEED: 'on', LIVE_NATIONAL_BACKFILL_DAYS: '8', LIVE_NATIONAL_BACKFILL_CALLS: '2000' };
  const base = memoryStore();
  let boardReads = 0;
  const store = { ...base, read: async k => { if (/^boards\//.test(k)) boardReads++; return base.read(k); } };
  const { adb, calls } = fakeAdb();
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips, env });
  await feed.runCycle();
  const bought = calls.filter(c => c[0] === 'board').length;
  assert.ok(bought > 0);
  // a second cycle at the same time buys nothing new and parses far fewer boards than it keeps
  boardReads = 0;
  await feed.runCycle();
  assert.equal(calls.filter(c => c[0] === 'board').length, bought);
  const kept = (await base.list('boards/')).length;
  assert.ok(boardReads < kept, `${boardReads} board reads for ${kept} kept boards`);
  // a board without a stamp (written before stamps existed) still counts as pulled
  const stampKeys = (await base.list('logindex/')).filter(k => k.endsWith('/stamps.json'));
  for (const k of stampKeys) await base.write(k, '{}');
  const feed2 = createFeed({ adb, store, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips, env });
  await feed2.runCycle();
  assert.equal(calls.filter(c => c[0] === 'board').length, bought);
});
