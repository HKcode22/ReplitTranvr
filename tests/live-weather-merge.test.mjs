// Dec 28: a failed aviationweather.gov family keeps each airport's last good rows,
// with their original receipt times, and the usual age limits still apply.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchWeather, mergeWeather, metarAt, tafAt } from '../server/live/weather.mjs';

const T = Date.parse('2026-12-28T21:00:00Z');
const MIN = 60_000, H = 3_600_000;
const metar = (obs, extra = {}) => ({ icaoId: 'KSTL', obsTime: obs / 1000, visib: '10', clouds: [], ...extra });
const taf = issue => ({ icaoId: 'KSTL', issueTime: new Date(issue).toISOString(),
  fcsts: [{ timeFrom: (issue) / 1000, timeTo: (issue + 30 * H) / 1000, fcstChange: 'FM', visib: '6+', clouds: [] }] });
const ok = (rows) => Promise.resolve({ status: 200, ok: true, json: async () => rows });
const fail = () => Promise.resolve({ status: 503, ok: false, json: async () => ({}) });

test('fetchWeather marks which family answered', async () => {
  const wx = await fetchWeather(['KSTL'], { fetch: url => url.includes('/metar?') ? fail() : ok([taf(T - H)]),
    receivedAt: () => T, requestDeadlineMs: 200, maxAttempts: 1 });
  assert.equal(wx.KSTL.metarsOk, false);
  assert.equal(wx.KSTL.tafsOk, true);
  assert.deepEqual(Object.keys(wx.KSTL), ['metars', 'tafs']);
});

test('a failed family keeps the last good rows with their own receipt time', async () => {
  const first = await fetchWeather(['KSTL'], { fetch: url => ok(url.includes('/metar?') ? [metar(T - 20 * MIN)] : [taf(T - 3 * H)]),
    receivedAt: () => T - 10 * MIN });
  const m1 = mergeWeather({}, first, T - 10 * MIN);
  const second = await fetchWeather(['KSTL'], { fetch: url => url.includes('/metar?') ? ok([metar(T - 5 * MIN)]) : fail(),
    receivedAt: () => T, requestDeadlineMs: 200, maxAttempts: 1 });
  const m2 = mergeWeather(m1, second, T);
  // reports answered: only the fresh rows
  assert.equal(m2.KSTL.metars.length, 1);
  assert.equal(m2.KSTL.metars[0].obsTime, (T - 5 * MIN) / 1000);
  // forecasts failed: the earlier forecast, still stamped with its first receipt
  assert.equal(m2.KSTL.tafs.length, 1);
  assert.equal(m2.KSTL.tafs[0].receiverObservedAtMs, T - 10 * MIN);
  assert.equal(tafAt(m2.KSTL.tafs, T, T + 3 * H).known, true);
  assert.equal(metarAt(m2.KSTL.metars, T).known, true);
});

test('kept rows age out, and a family that answered replaces the old rows whole', () => {
  const old = { KSTL: { metars: [{ ...metar(T - 2 * H), receiverObservedAtMs: T - 2 * H }],
    tafs: [{ ...taf(T - 7 * H), receiverObservedAtMs: T - 7 * H }] } };
  const failed = { KSTL: { metars: [], tafs: [] } };
  Object.defineProperty(failed.KSTL, 'metarsOk', { value: false });
  Object.defineProperty(failed.KSTL, 'tafsOk', { value: false });
  const m = mergeWeather(old, failed, T);
  assert.deepEqual(m.KSTL.metars, []); // older than 90 min
  assert.deepEqual(m.KSTL.tafs, []);   // older than 6 h
  // an answered family with a corrected report: the old copy is not kept beside it
  const corrected = { KSTL: { metars: [{ ...metar(T - 30 * MIN, { visib: '2' }), receiverObservedAtMs: T }], tafs: [] } };
  const prev = { KSTL: { metars: [{ ...metar(T - 30 * MIN), receiverObservedAtMs: T - 10 * MIN }], tafs: [] } };
  const r = mergeWeather(prev, corrected, T);
  assert.equal(r.KSTL.metars.length, 1);
  assert.equal(metarAt(r.KSTL.metars, T).known, true);
  assert.equal(metarAt(r.KSTL.metars, T).cat, 'IFR');
});

test('a whole failed fetch keeps every station from the last good copy', () => {
  const old = { KSTL: { metars: [{ ...metar(T - 20 * MIN), receiverObservedAtMs: T - 10 * MIN }],
    tafs: [{ ...taf(T - 3 * H), receiverObservedAtMs: T - 10 * MIN }] } };
  const m = mergeWeather(old, null, T);
  assert.equal(m.KSTL.metars.length, 1);
  assert.equal(m.KSTL.tafs.length, 1);
  assert.equal(m.KSTL.metarsOk, false);
});

test('rows received after T are never used', () => {
  const old = { KSTL: { metars: [{ ...metar(T - 20 * MIN), receiverObservedAtMs: T + MIN }], tafs: [] } };
  const failed = { KSTL: { metars: [], tafs: [] } };
  Object.defineProperty(failed.KSTL, 'metarsOk', { value: false });
  assert.deepEqual(mergeWeather(old, failed, T).KSTL.metars, []);
});
